# A voz do "muda muda" (src/muda.js): uma voz sintética livre (Kokoro, Apache 2.0) diz "muda" sem parar, e aqui ela vira um grito: mais aguda, mais tensa, rouca e curta.
# Nada vem do anime. Precisa de kokoro-v1.0.int8.onnx e voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx) e: pip install kokoro-onnx pyworld soundfile scipy. uso: python arte/muda.py PASTA_DO_MODELO SAIDA
import sys, os, base64, subprocess, numpy as np, soundfile as sf, pyworld as pw
from scipy.signal import butter, sosfiltfilt, resample_poly
from kokoro_onnx import Kokoro
D, O = sys.argv[1], sys.argv[2]; K = Kokoro(D + '/k.onnx', D + '/v.bin'); SR = 24000; os.makedirs(O, exist_ok=True); rng = np.random.default_rng(5)
band = lambda x, a, b: sosfiltfilt(butter(3, [a, b], 'band', fs=SR, output='sos'), x)
def env(x, ms=6): n = int(SR * ms / 1000); return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same') + 1e-12)
def grita(x, f0alvo, dur=None, F=1.07, rouco=0.26):
    """x: a fala. f0alvo(u): altura em Hz ao longo do trecho (u de 0 a 1). dur: segundos que ele passa a ter, ou uma função que leva u novo para u velho."""
    x = x.astype(np.float64); f0, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=500, frame_period=2.5); f0 = pw.stonemask(x, f0, t, SR); sp = pw.cheaptrick(x, f0, t, SR); ap = pw.d4c(x, f0, t, SR); n0 = len(f0); n = int((dur or len(x) / SR) / 0.0025); u = np.arange(n) / max(1, n - 1); v = grita.mapa(u) if grita.mapa else u; i = np.clip(v * (n0 - 1), 0, n0 - 1); a = i.astype(int); b = np.minimum(a + 1, n0 - 1); w = (i - a)[:, None]
    S = np.exp((1 - w) * np.log(sp[a] + 1e-16) + w * np.log(sp[b] + 1e-16)); A = (1 - w) * ap[a] + w * ap[b]; voz = np.maximum(f0[a], f0[b]) > 0; m = S.shape[1]; fr = np.arange(m) / (m - 1) * SR / 2
    S = np.stack([np.interp(fr / F, fr, s) for s in S]); g = np.interp(fr, [0, 250, 700, 1500, 3000, 5000, 9000, 12000], [-9, -5, 0, 7, 11, 8, 2, 0]); S *= 10 ** (g / 10)  # quem grita tem os formantes mais altos e muito mais brilho
    f = np.where(voz, f0alvo(u) * (1 + 0.012 * np.convolve(rng.standard_normal(n), np.ones(5) / 5, 'same')), 0.0); y = pw.synthesize(f, S.copy(order='C'), np.clip(A, 0, 1).copy(order='C'), SR, frame_period=2.5)
    fase = np.cumsum(np.interp(np.arange(len(y)) / SR, np.arange(n) * 0.0025, np.where(f > 0, f, 200))) / SR; y *= 1 - rouco + rouco * np.cos(2 * np.pi * fase / 2) + 0.10 * np.cos(2 * np.pi * fase / 3 + 1)  # a rouquidão: metade da frequência da voz
    return y
grita.mapa = None
def aperta(y, forte=1.9):
    y = band(y, 170, 9500); e = env(y, 14); y = y / (e + 0.30 * e.max()) ** 0.40; y = y / np.abs(y).max(); y = np.tanh(y * forte) / np.tanh(forte); y = band(y, 160, 9000); return y / np.abs(y).max() * 0.92
def golpe(y):
    """O d precisa estalar mesmo na rajada: um buraco curto antes da vogal aberta e um estalo na saída."""
    a = env(band(y, 650, 1500), 9); i = int(np.argmax(a > 0.45 * a.max())); n = len(y); t = (np.arange(n) - i) / SR; g = 1 - 0.88 * np.exp(-((t + 0.026) / 0.013) ** 2); g *= np.where(t < -0.03, 0.62, 1.0) + 0.55 * np.exp(-np.abs(t - 0.002) / 0.012) * (t > -0.012); return y * np.convolve(g, np.ones(40) / 40, 'same')
# ---------- a rajada: "muda" sem parar, cortada no começo de cada m
x, _ = K.create('mˈɯda mˈɯda mˈɯda mˈɯda mˈɯda mˈɯda mˈɯda mˈɯda mˈɯda!', voice='am_fenrir', speed=1.15, is_phonemes=True); x = np.asarray(x, float)
a = env(band(x, 650, 1300), 12); q = a > 0.33 * np.percentile(a, 97); ini = [i for i in range(1, len(q)) if q[i] and not q[i - 1]]; fim = [i for i in range(1, len(q)) if not q[i] and q[i - 1]]
VOG = [(i, min([f for f in fim if f > i] or [len(x) - 1])) for i in ini]; VOG = [v for v in VOG if v[1] - v[0] > 0.035 * SR]; print('vogais "a":', [(round(i / SR, 3), round(f / SR, 3)) for i, f in VOG])
corte = [v[1] for v in VOG]; peda = [(corte[k], corte[k + 1]) for k in range(len(corte) - 1)]; print('pedaços:', [round((b - c) / SR, 3) for c, b in peda])
sai = []
for k, (c, b) in enumerate(peda):
    if not 0.12 * SR < b - c < 0.32 * SR: continue
    folga = int(0.02 * SR); s = x[max(0, c - folga):b + folga]; alto = [262, 278, 254, 286, 268, 292, 258, 274][k % 8]; y = grita(s, lambda u, h=alto: h * (0.90 + 0.16 * np.clip((u - 0.35) / 0.3, 0, 1) - 0.10 * np.clip((u - 0.75) / 0.25, 0, 1)), dur=0.185); y = golpe(y); y = aperta(y); m = int(0.008 * SR); r = np.ones(len(y)); r[:m] = np.linspace(0, 1, m); r[-2 * m:] = np.linspace(1, 0, 2 * m); sai.append(y * r)
sai = sai[1:7]
# ---------- o grito do fim: "mudaaa!"
x, _ = K.create('mˈɯdˈaː!', voice='am_fenrir', speed=1.0, is_phonemes=True); x = np.asarray(x, float); e = env(x, 10); z = np.where(e > 0.04 * e.max())[0]; x = x[z[0]:z[-1]]; a = env(band(x, 650, 1300), 12); i0 = int(np.argmax(a > 0.4 * a.max())); f = i0 / len(x); print('fim: a vogal começa em', round(f, 2), 'de', round(len(x) / SR, 2), 's')
T = 1.0; cons = 0.17 / T; grita.mapa = lambda u: np.where(u < cons, u / cons * f, f + (np.clip((u - cons) / (1 - cons), 0, 1) ** 1.0) * (0.86 - f)); y = grita(x, lambda u: 250 + 95 * np.clip((u - 0.1) / 0.25, 0, 1) - 70 * np.clip((u - 0.7) / 0.3, 0, 1) + 7 * np.sin(u * 40) * (u > 0.35), dur=T, rouco=0.34); grita.mapa = None; y = golpe(y); y = aperta(y, 2.3); m = int(0.01 * SR); r = np.ones(len(y)); r[:m] = np.linspace(0, 1, m); r[-int(0.22 * SR):] = np.linspace(1, 0, int(0.22 * SR)) ** 1.4; sai.append(y * r)
tudo = np.concatenate([np.concatenate([s, np.zeros(int(0.03 * SR))]) for s in sai]); pontos = []; p = 0
for s in sai: pontos.append([round(p / SR, 4), round(len(s) / SR, 4)]); p += len(s) + int(0.03 * SR)
sf.write(O + '/tudo.wav', tudo, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', O + '/tudo.wav', '-ac', '1', '-c:a', 'libopus', '-b:a', '56k', '-application', 'audio', O + '/tudo.ogg'], check=True); b = open(O + '/tudo.ogg', 'rb').read(); print(len(b), 'bytes', pontos)
raj = np.zeros(int(SR * 3)); [raj.__setitem__(slice(int(j * 0.168 * SR), int(j * 0.168 * SR) + len(s)), raj[int(j * 0.168 * SR):int(j * 0.168 * SR) + len(s)] + s) for j, s in enumerate([sai[j % 6] for j in range(10)])]; g = sai[-1]; i = int(10 * 0.168 * SR); raj[i:i + len(g)] += g; sf.write(O + '/rajada.wav', raj * 0.7, SR)
open(O + '/muda.js', 'w').write('// A voz do "muda muda", feita por arte/muda.py. Cada pedaço: [começo, duração] em segundos; o último é o grito do fim.\nexport const PEDACOS = ' + str(pontos) + ';\nexport const VOZ = \'' + base64.b64encode(b).decode() + '\';\n')
