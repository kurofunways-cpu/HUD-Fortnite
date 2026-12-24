"""Quantos toques até o app abrir em janela? Toca na bola e no app, como uma pessoa, e lê o modo da
tarefa no Android. uso: janela.py APK [sem-uso] [relatorio]"""
import re, sys, time
import subprocess as sp
from emulador import sh, tap, find, nodes, label, photo, P

APPS = ["Cobaia fixo"] if "so-fixo" in sys.argv else ["Cobaia normal", "Cobaia primeira", "Cobaia salto", "Cobaia lento", "Cobaia fixo", "Cobaia teimoso", "Settings", "Clock", "Contacts"]
PKG = {"Settings": "com.android.settings", "Clock": "com.android.deskclock", "Contacts": "com.android.contacts"}
flags = sys.argv[2:]


def tasks(pkg):
    out, mode = [], "?"
    for l in sh("am stack list").splitlines():
        m = re.search(r"mWindowingMode=(\w+)", l)
        if m: mode = m[1]
        m = re.search(r"taskId=(\d+): (\S+?)/.*visible=(\w+)", l)
        if m and (m[2] == pkg or "topActivity=ComponentInfo{" + pkg + "/" in l):
            out.append((m[1], mode, m[3] == "true"))
    return out


def how(pkg):
    v = [t for t in tasks(pkg) if t[2]]
    return "janela" if v and v[0][1] == "freeform" else "cheia" if v else "nada"


def clean(pkg):
    for t in tasks(pkg): sh("am stack remove " + t[0])
    sh("am force-stop " + pkg)
    sh("input keyevent KEYCODE_HOME")
    time.sleep(2)


def ball():
    """Centro da bola, pela janela dela."""
    for w in re.split(r"\n\s*Window #", sh("dumpsys window windows")):
        f = re.search(r" frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", w)
        if P in w and "APPLICATION_OVERLAY" in w and "isVisible=true" in w and f:
            x, y, x2, y2 = map(int, f.groups())
            if 40 < x2 - x < 300 and 40 < y2 - y < 300: return (x + x2) // 2, (y + y2) // 2


def choose(name):
    for _ in range(3):
        b = ball()
        if b:
            sh(f"input tap {b[0]} {b[1]}")
            if tap(name, 8, True): return True
        time.sleep(1)
    return False


def watch(pkg, limit):
    """Segundos até ficar em janela, exigindo que continue assim no fim."""
    t0, at = time.monotonic(), None
    while time.monotonic() - t0 < limit:
        h = how(pkg)
        if h == "janela": at = at or round(time.monotonic() - t0, 1)
        else: at = None
        time.sleep(0.3)
    return at


def main(apk):
    sp.run(["adb", "root"]); time.sleep(3); sp.run(["adb", "wait-for-device"])
    sh("settings put global hide_error_dialogs 1; settings put global enable_freeform_support 1; settings put global force_resizable_activities 0")
    time.sleep(8)
    sh("setprop sys.boot_completed 0; stop; sleep 3; start"); time.sleep(15)
    for _ in range(90):
        if sh("getprop sys.boot_completed") == "1" and "mCurrentFocus=Window" in sh("dumpsys window | grep mCurrentFocus"): break
        time.sleep(2)
    time.sleep(15)
    import glob, os
    for a in [apk] + sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "cobaias/apk/*.apk"))):
        sp.run(["adb", "install", a], check=True, stdout=sp.DEVNULL)
    sh(f"appops set {P} SYSTEM_ALERT_WINDOW allow; pm grant {P} android.permission.POST_NOTIFICATIONS; dumpsys deviceidle whitelist +{P}")
    if "sem-uso" not in flags: sh(f"appops set {P} GET_USAGE_STATS allow")
    sh("wm dismiss-keyguard; svc power stayon true; logcat -G 8M")
    print("== API", sh("getprop ro.build.version.sdk"), "versão", re.search(r"versionName=(\S+)", sh(f"dumpsys package {P}"))[1], " ".join(flags), "| janelas ligadas", sh("settings get global enable_freeform_support"), flush=True)
    sh(f"am start-foreground-service -n {P}/app.bolha.BubbleService"); time.sleep(4)
    bad = []
    for name in APPS:
        pkg = PKG.get(name, name.lower().replace(" ", "."))
        clean(pkg)
        used, times = 0, []
        for _ in range(3):
            if not choose(name): times.append("não achei na bola"); break
            used += 1
            at = watch(pkg, 16)
            times.append(f"{at} s" if at is not None else how(pkg))
            if at is not None: break
            sh("input keyevent KEYCODE_HOME"); time.sleep(1.5)
        # segunda abertura, com o app já conhecido
        again = "-"
        if times and times[-1].endswith(" s"):
            sh("input keyevent KEYCODE_HOME"); time.sleep(1.5)
            again = (choose(name) and watch(pkg, 9))
        print(f"RESULTADO {name:16} toques {used} | {' > '.join(times):28} | de novo {again}", flush=True)
        if name in ("Cobaia primeira", "Cobaia salto", "Settings"): photo(name.replace(" ", "_"))
        if name == "Cobaia fixo":  # não aceita janela: o certo é desistir e avisar
            said = "Cobaia fixo (cobaia.fixo): tela cheia" in sh("logcat -d -s Bolha:I")
            print("          avisou que só abre em tela cheia:", said, flush=True)
            print("DETALHE\n  " + "\n  ".join(l[6:260] for l in sh("logcat -d | grep -E 'Bolha *:|START u0.*fixo|(Killing|died|crash|ANR|Force finish|freez).*(kuro|fixo)|AndroidRuntime' | tail -40").splitlines()), flush=True)
            if not said and "sem-uso" not in flags: bad.append(name)
        elif name == "Cobaia lento" and "sem-uso" in flags: pass
        elif not (used == 1 and times[-1].endswith(" s")): bad.append(name)
        clean(pkg)
    # O botão Testar, de dentro da própria tela do Kuro
    sh(f"am start -W -n {P}/.HomeActivity"); tap("Abrir em janela. ", 15); time.sleep(4)
    for _ in range(6):
        n = find(["Testar"], 3, False)
        if n is not None: break
        sh("input swipe 500 1700 500 700 300"); time.sleep(1)
    tap("Testar", 6); at = watch("com.android.settings", 16)
    print("RESULTADO botão Testar     ", f"{at} s" if at is not None else how("com.android.settings"), flush=True); photo("testar")
    if at is None: bad.append("Testar")
    print("Registro:\n  " + "\n  ".join(l[33:200] for l in sh("logcat -d | grep -E ' [IE] Bolha|Process: app.kuro' | tail -90").splitlines()), flush=True)
    print("Resumo:", "todos em janela com 1 toque" if not bad else "não abriram em janela com 1 toque: " + ", ".join(bad), flush=True)
    sys.exit(1 if bad and "relatorio" not in flags else 0)


if __name__ == "__main__":
    main(sys.argv[1])
