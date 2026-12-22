/* Leitor de texto nativo: PaddleOCR (detecção + reconhecimento) sobre a API C do ONNX Runtime. */
#include <jni.h>
#include <stdlib.h>
#include <string.h>
#include "onnxruntime_c_api.h"

#define ERRSZ 400
typedef struct { OrtSession *s; char *in, *out; void *model; } Net;
typedef struct { const OrtApi *a; OrtEnv *env; OrtMemoryInfo *mem; OrtAllocator *al; Net det, rec; char err[ERRSZ]; } Ctx;

static int bad(Ctx *c, OrtStatus *st) {
    if (!st) return 0;
    const char *m = c->a->GetErrorMessage(st);
    int i = 0;
    for (; m[i] && i < ERRSZ - 1; i++) c->err[i] = m[i];
    c->err[i] = 0;
    c->a->ReleaseStatus(st);
    return 1;
}

static int openNet(JNIEnv *e, Ctx *c, Net *n, jbyteArray model, int threads) {
    const OrtApi *a = c->a;
    jsize len = (*e)->GetArrayLength(e, model);
    n->model = malloc(len);
    if (!n->model) return 1;
    (*e)->GetByteArrayRegion(e, model, 0, len, (jbyte *) n->model);
    OrtSessionOptions *o = 0;
    if (bad(c, a->CreateSessionOptions(&o))) return 1;
    int r = bad(c, a->SetIntraOpNumThreads(o, threads)) || bad(c, a->SetInterOpNumThreads(o, 1))
            || bad(c, a->SetSessionGraphOptimizationLevel(o, ORT_ENABLE_ALL))
            || bad(c, a->AddSessionConfigEntry(o, "session.intra_op.allow_spinning", "0"))
            || bad(c, a->CreateSessionFromArray(c->env, n->model, len, o, &n->s))
            || bad(c, a->SessionGetInputName(n->s, 0, c->al, &n->in)) || bad(c, a->SessionGetOutputName(n->s, 0, c->al, &n->out));
    a->ReleaseSessionOptions(o);
    return r;
}

static void closeCtx(Ctx *c) {
    if (c->det.s) c->a->ReleaseSession(c->det.s);
    if (c->rec.s) c->a->ReleaseSession(c->rec.s);
    if (c->mem) c->a->ReleaseMemoryInfo(c->mem);
    if (c->env) c->a->ReleaseEnv(c->env);
    free(c->det.model); free(c->rec.model); free(c);
}

static void fail(JNIEnv *e, const char *m) {
    jclass k = (*e)->FindClass(e, "java/lang/IllegalStateException");
    if (k) (*e)->ThrowNew(e, k, m);
}

JNIEXPORT jlong JNICALL Java_app_manhwavoz_NativeOcr_open(JNIEnv *e, jclass k, jbyteArray det, jbyteArray rec, jint threads) {
    const OrtApi *a = OrtGetApiBase()->GetApi(ORT_API_VERSION);
    if (!a) { fail(e, "ORT"); return 0; }
    Ctx *c = malloc(sizeof(Ctx));
    if (!c) { fail(e, "mem"); return 0; }
    memset(c, 0, sizeof(Ctx));
    c->a = a;
    if (bad(c, a->CreateEnv(ORT_LOGGING_LEVEL_ERROR, "ocr", &c->env)) || bad(c, a->CreateCpuMemoryInfo(OrtArenaAllocator, OrtMemTypeDefault, &c->mem))
        || bad(c, a->GetAllocatorWithDefaultOptions(&c->al)) || openNet(e, c, &c->det, det, threads) || openNet(e, c, &c->rec, rec, threads)) {
        fail(e, c->err);
        closeCtx(c);
        return 0;
    }
    return (jlong) (size_t) c;
}

JNIEXPORT void JNICALL Java_app_manhwavoz_NativeOcr_close(JNIEnv *e, jclass k, jlong h) { if (h) closeCtx((Ctx *) (size_t) h); }

/* RGBA -> CHW (BGR), com média por bloco quando reduz e bilinear quando amplia. */
static void resize(const uint8_t *src, int stride, int sw, int sh, float *out, int W, int dw, int dh, const float *mean, const float *std, int plane) {
    float xr = (float) sw / dw, yr = (float) sh / dh;
    int kx = (int) (xr + 0.5f), ky = (int) (yr + 0.5f);
    if (kx < 1) kx = 1; if (ky < 1) ky = 1;
    float inv = 1.0f / (kx * ky) / 255.0f, sc[3], of[3];
    for (int i = 0; i < 3; i++) { sc[i] = inv / std[i]; of[i] = mean[i] / std[i]; }
    int n = dw * kx, *X = malloc(sizeof(int) * n);
    float *TX = malloc(sizeof(float) * n);
    if (!X || !TX) { free(X); free(TX); return; }
    for (int i = 0; i < n; i++) {
        float fx = (i + 0.5f) / kx * xr - 0.5f;
        if (fx < 0) fx = 0; if (fx > sw - 1) fx = sw - 1;
        X[i] = (int) fx; TX[i] = fx - X[i];
        if (X[i] >= sw - 1) { X[i] = sw > 1 ? sw - 2 : 0; TX[i] = sw > 1 ? 1 : 0; }
    }
    int nx = sw > 1 ? 4 : 0;
    for (int y = 0; y < dh; y++) {
        float *b = out + y * W, *g = b + plane, *r = g + plane;
        for (int x = 0; x < dw; x++) b[x] = g[x] = r[x] = 0;
        for (int j = 0; j < ky; j++) {
            float fy = (y + (j + 0.5f) / ky) * yr - 0.5f;
            if (fy < 0) fy = 0; if (fy > sh - 1) fy = sh - 1;
            int y0 = (int) fy, y1 = y0 + 1 < sh ? y0 + 1 : y0;
            float ty = fy - y0;
            const uint8_t *p = src + (size_t) y0 * stride, *q = src + (size_t) y1 * stride;
            for (int x = 0, i = 0; x < dw; x++) for (int m = 0; m < kx; m++, i++) {
                const uint8_t *u = p + X[i] * 4, *v = q + X[i] * 4;
                float tx = TX[i], w00 = (1 - tx) * (1 - ty), w01 = tx * (1 - ty), w10 = (1 - tx) * ty, w11 = tx * ty;
                r[x] += u[0] * w00 + u[nx] * w01 + v[0] * w10 + v[nx] * w11;
                g[x] += u[1] * w00 + u[nx + 1] * w01 + v[1] * w10 + v[nx + 1] * w11;
                b[x] += u[2] * w00 + u[nx + 2] * w01 + v[2] * w10 + v[nx + 2] * w11;
            }
        }
        for (int x = 0; x < dw; x++) { b[x] = b[x] * sc[0] - of[0]; g[x] = g[x] * sc[1] - of[1]; r[x] = r[x] * sc[2] - of[2]; }
    }
    free(X); free(TX);
}

static float *infer(Ctx *c, Net *n, float *data, int H, int W, OrtValue **out) {
    const OrtApi *a = c->a;
    int64_t dim[4] = {1, 3, H, W};
    OrtValue *in = 0;
    float *res = 0;
    if (bad(c, a->CreateTensorWithDataAsOrtValue(c->mem, data, sizeof(float) * 3 * H * W, dim, 4, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &in))) return 0;
    const char *ni[1] = {n->in}, *no[1] = {n->out};
    const OrtValue *vi[1] = {in};
    if (!bad(c, a->Run(n->s, 0, ni, vi, 1, no, 1, out))) bad(c, a->GetTensorMutableData(*out, (void **) &res));
    a->ReleaseValue(in);
    return res;
}

#define MAXB 400
static float fmaxf_(float a, float b) { return a > b ? a : b; }
static float fminf_(float a, float b) { return a < b ? a : b; }

JNIEXPORT jintArray JNICALL Java_app_manhwavoz_NativeOcr_detect(JNIEnv *e, jclass k, jlong handle, jbyteArray rgba, jint w, jint h, jint tw) {
    Ctx *c = (Ctx *) (size_t) handle;
    int W = ((tw + 16) / 32) * 32, H = ((int) ((float) h * W / w + 16) / 32) * 32;
    if (W < 32) W = 32; if (H < 32) H = 32;
    int N = W * H, nr = 0, nt = 0, nb = 0, (*raw)[4] = 0, (*thin)[4] = 0;
    float *data = malloc(sizeof(float) * 3 * N);
    uint8_t *seen = malloc(N);
    int *stack = malloc(sizeof(int) * N);
    raw = malloc(sizeof(int) * 4 * MAXB); thin = malloc(sizeof(int) * 4 * MAXB);
    jint *box = malloc(sizeof(jint) * 4 * MAXB);
    OrtValue *ov = 0;
    jintArray ret = 0;
    if (!data || !seen || !stack || !raw || !thin || !box) { fail(e, "mem"); goto end; }
    memset(seen, 0, N);
    {
        static const float mean[3] = {0.485f, 0.456f, 0.406f}, std[3] = {0.229f, 0.224f, 0.225f};
        jbyte *px = (*e)->GetPrimitiveArrayCritical(e, rgba, 0);
        if (!px) goto end;
        resize((const uint8_t *) px, w * 4, w, h, data, W, W, H, mean, std, N);
        (*e)->ReleasePrimitiveArrayCritical(e, rgba, px, JNI_ABORT);
    }
    float *prob = infer(c, &c->det, data, H, W, &ov);
    if (!prob) { fail(e, c->err); goto end; }
    for (int s = 0; s < N; s++) {
        if (seen[s] || prob[s] < 0.3f) continue;
        int top = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, cnt = 0;
        float sum = 0;
        stack[top++] = s; seen[s] = 1;
        while (top) {
            int q = stack[--top], qx = q % W, qy = q / W;
            cnt++; sum += prob[q];
            if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
            if (qx > 0 && !seen[q - 1] && prob[q - 1] >= 0.3f) { seen[q - 1] = 1; stack[top++] = q - 1; }
            if (qx < W - 1 && !seen[q + 1] && prob[q + 1] >= 0.3f) { seen[q + 1] = 1; stack[top++] = q + 1; }
            if (qy > 0 && !seen[q - W] && prob[q - W] >= 0.3f) { seen[q - W] = 1; stack[top++] = q - W; }
            if (qy < H - 1 && !seen[q + W] && prob[q + W] >= 0.3f) { seen[q + W] = 1; stack[top++] = q + W; }
        }
        int bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        if (cnt < 12 || bh < 3 || sum / cnt < 0.5f) continue;
        int (*t)[4] = bh > bw * 1.6f ? thin : raw, *m = bh > bw * 1.6f ? &nt : &nr;
        if (*m < MAXB) { t[*m][0] = x0; t[*m][1] = y0; t[*m][2] = x1; t[*m][3] = y1; (*m)++; }
    }
    /* "I" sozinho na ponta da linha: junta com a linha vizinha */
    for (int i = 0; i < nt; i++) {
        int *t = thin[i], best = -1, th = t[3] - t[1] + 1, rn = nr;
        float bg = 1.3f * th;
        for (int j = 0; j < rn; j++) {
            int *b = raw[j], bh = b[3] - b[1] + 1, over = (t[3] < b[3] ? t[3] : b[3]) - (t[1] > b[1] ? t[1] : b[1]) + 1, g1 = b[0] - t[2], g2 = t[0] - b[2], gap = g1 > g2 ? g1 : g2;
            if (over > 0.6f * (th < bh ? th : bh) && th < 1.6f * bh && th > 0.5f * bh && gap < bg) { bg = gap; best = j; }
        }
        if (best >= 0) { if (t[0] < raw[best][0]) raw[best][0] = t[0]; if (t[2] > raw[best][2]) raw[best][2] = t[2]; }
        else if (th <= (t[2] - t[0] + 1) * 2.2f && nr < MAXB) { for (int q = 0; q < 4; q++) raw[nr][q] = t[q]; nr++; }
    }
    for (int i = 0; i < nr; i++) {
        float x0 = raw[i][0], y0 = raw[i][1], x1 = raw[i][2], y1 = raw[i][3], bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        float pad = bw * bh * 1.7f / (2 * (bw + bh)), sx = (float) w / W, sy = (float) h / H;
        int X0 = (int) fmaxf_(0, (x0 - pad) * sx), X1 = (int) fminf_(w, (x1 + 1 + pad) * sx + 0.999f), Y0 = (int) fmaxf_(0, (y0 - pad) * sy), Y1 = (int) fminf_(h, (y1 + 1 + pad) * sy + 0.999f);
        if (X1 - X0 < 10 || Y1 - Y0 < 8) continue;
        box[nb * 4] = X0; box[nb * 4 + 1] = Y0; box[nb * 4 + 2] = X1; box[nb * 4 + 3] = Y1; nb++;
    }
    ret = (*e)->NewIntArray(e, nb * 4);
    if (ret) (*e)->SetIntArrayRegion(e, ret, 0, nb * 4, box);
end:
    if (ov) c->a->ReleaseValue(ov);
    free(data); free(seen); free(stack); free(raw); free(thin); free(box);
    return ret;
}

/* Devolve [passosPorPixel, (classe, prob, início, fim)...] já sem repetições do CTC. */
JNIEXPORT jfloatArray JNICALL Java_app_manhwavoz_NativeOcr_recognize(JNIEnv *e, jclass k, jlong handle, jbyteArray rgba, jint iw, jint x0, jint y0, jint x1, jint y1) {
    Ctx *c = (Ctx *) (size_t) handle;
    int w = x1 - x0, h = y1 - y0, dw = (int) (48.0f * w / h + 0.5f);
    if (dw < 16) dw = 16; if (dw > 1600) dw = 1600;
    int W = ((dw < 48 ? 48 : dw) + 31) / 32 * 32, plane = 48 * W;
    float *data = malloc(sizeof(float) * 3 * plane), *r = 0;
    OrtValue *ov = 0;
    OrtTensorTypeAndShapeInfo *ti = 0;
    jfloatArray ret = 0;
    if (!data) { fail(e, "mem"); return 0; }
    memset(data, 0, sizeof(float) * 3 * plane);
    {
        static const float half[3] = {0.5f, 0.5f, 0.5f};
        jbyte *px = (*e)->GetPrimitiveArrayCritical(e, rgba, 0);
        if (!px) goto end;
        resize((const uint8_t *) px + ((size_t) y0 * iw + x0) * 4, iw * 4, w, h, data, W, dw, 48, half, half, plane);
        (*e)->ReleasePrimitiveArrayCritical(e, rgba, px, JNI_ABORT);
    }
    float *d = infer(c, &c->rec, data, 48, W, &ov);
    int64_t dim[3] = {0, 0, 0};
    if (!d || bad(c, c->a->GetTensorTypeAndShape(ov, &ti)) || bad(c, c->a->GetDimensions(ti, dim, 3))) { fail(e, c->err); goto end; }
    int T = (int) dim[1], C = (int) dim[2], last = 0, n = 0;
    r = malloc(sizeof(float) * (1 + 4 * T));
    if (!r) { fail(e, "mem"); goto end; }
    r[0] = (float) W / T * ((float) w / dw);
    for (int t = 0; t < T; t++, d += C) {
        int best = 0;
        float bv = -1;
        for (int i = 0; i < C; i++) if (d[i] > bv) { bv = d[i]; best = i; }
        if (best && best != last) { float *q = r + 1 + 4 * n++; q[0] = best; q[1] = bv; q[2] = t; q[3] = t; }
        else if (best && n) r[1 + 4 * (n - 1) + 3] = t;
        last = best;
    }
    ret = (*e)->NewFloatArray(e, 1 + 4 * n);
    if (ret) (*e)->SetFloatArrayRegion(e, ret, 0, 1 + 4 * n, r);
end:
    if (ti) c->a->ReleaseTensorTypeAndShapeInfo(ti);
    if (ov) c->a->ReleaseValue(ov);
    free(data); free(r);
    return ret;
}
