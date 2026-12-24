import re, subprocess as sp, sys, time
P = "app.kuro"
def sh(c, t=90): return sp.run(["adb", "shell", c], text=True, timeout=t, stdout=sp.PIPE, stderr=sp.STDOUT, errors="replace").stdout.strip()
def raw(): return sh("am stack list")
def tasks(pkg):
    """[(tarefa, modo, visível)] pelo gerenciador de tarefas do Android."""
    out, mode = [], "?"
    for l in raw().splitlines():
        m = re.search(r"mWindowingMode=(\w+)", l)
        if m: mode = m[1]
        m = re.search(r"taskId=(\d+): (\S+?)/.*visible=(\w+)", l)
        if m and (m[2] == pkg or "topActivity=ComponentInfo{" + pkg + "/" in l): out.append((m[1], mode, "vis" if m[3] == "true" else "oculta"))
    return out
def boot():
    for _ in range(90):
        if sh("getprop sys.boot_completed") == "1" and "mCurrentFocus" in sh("dumpsys window | grep mCurrentFocus"): return
        time.sleep(2)
sp.run(["adb", "root"]); time.sleep(3); sp.run(["adb", "wait-for-device"])
sh("settings put global hide_error_dialogs 1; settings put global enable_freeform_support 1; settings put global force_resizable_activities 1")
time.sleep(8)  # as configurações são gravadas aos poucos
sh("setprop sys.boot_completed 0; stop; sleep 3; start"); time.sleep(15); boot(); time.sleep(15)
sp.run(["adb", "install", sys.argv[1]], check=True)
for op in ("SYSTEM_ALERT_WINDOW", "GET_USAGE_STATS"): sh(f"appops set {P} {op} allow")
sh("wm dismiss-keyguard; svc power stayon true; logcat -G 8M")
print("== API", sh("getprop ro.build.version.sdk"), "freeform", sh("settings get global enable_freeform_support"), sh("pm list features | grep -i freeform"), flush=True)
print(sh(f"am start-foreground-service -n {P}/app.bolha.BubbleService"), flush=True); time.sleep(4)
apps = [a for a in ("com.android.settings", "com.android.deskclock", "com.android.contacts", "com.android.calendar", "com.android.messaging", "com.android.camera2") if a in sh("pm list packages")]
sh(f"am start -W -a android.settings.SETTINGS --windowingMode 5"); time.sleep(3)
print("AMOSTRA\n  " + "\n  ".join(l[:330] for l in raw().splitlines()[:14]), "\n  lido:", tasks("com.android.settings"), flush=True)
if not tasks("com.android.settings"): sys.exit("medidor não leu a tarefa")
def lab(pkg, how): sh(f"am startservice -n {P}/app.bolha.BubbleService -a lab --es pkg {pkg} --es how {how}")
def clean(pkg):
    for t in tasks(pkg): sh("am stack remove " + t[0])
    sh("am force-stop " + pkg); sh("input keyevent KEYCODE_HOME"); time.sleep(1.5)
def best(t):
    v = [x for x in t if x[2] == "vis"]
    return "JANELA" if any(x[1] == "freeform" for x in v) else "cheia" if v else "nada"
for how in sys.argv[2:] or ("atual", "duas", "multi", "limpa", "reset", "semlimites", "ponte", "lancador"):
    row = []
    for pkg in apps:
        clean(pkg); lab(pkg, how); time.sleep(4); a = best(tasks(pkg))
        lab(pkg, how); time.sleep(3); b = best(tasks(pkg))
        clean(pkg); sh(f"monkey -p {pkg} -c android.intent.category.LAUNCHER 1"); time.sleep(3); sh("input keyevent KEYCODE_HOME"); time.sleep(2)
        lab(pkg, how); time.sleep(4); t = tasks(pkg); c = best(t)
        lab(pkg, how); time.sleep(3); d = best(tasks(pkg))
        row.append(f"{pkg.split('.')[-1]}: fechado {a}>{b} | ja aberto {c}>{d} ({len(t)} tarefas)")
        clean(pkg)
    print(f"{how:10} " + "\n           ".join(row), flush=True)
print(sh("logcat -d | grep -E ' E Bolha|Background activity' | tail -8")[:1500], flush=True)
