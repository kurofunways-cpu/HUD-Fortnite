"""Usa o Kuro como uma pessoa usaria, num Android descartável: entra em cada categoria, ativa,
derruba uma e confere se as outras continuam. uso: emulador.py APK [pasta das imagens]"""
import base64, os, re, subprocess as sp, sys, time
import xml.etree.ElementTree as ET

P = "app.kuro"
SVC = {"leitor": "app.manhwavoz.AssistService", "janela": "app.bolha.BubbleService", "apps": "io.github.kurofunways.orbit.OrbitService"}
failed = []


def sh(c, t=90):
    return sp.run(["adb", "shell", c], text=True, timeout=t, stdout=sp.PIPE, stderr=sp.STDOUT, errors="replace").stdout.strip()


def nodes():
    if "dumped" not in sh("uiautomator dump /sdcard/k.xml"):
        return []
    try:
        return list(ET.fromstring(sh("cat /sdcard/k.xml")).iter("node"))
    except ET.ParseError:
        return []


def label(n):
    return (n.get("text") or n.get("content-desc") or "").strip()


def find(texts, timeout=25, exact=False):
    texts = [texts] if isinstance(texts, str) else texts
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        for n in nodes():
            l = label(n).casefold()
            for t in texts:
                if (l == t.casefold()) if exact else l.startswith(t.casefold()):
                    return n
        time.sleep(0.7)
    return None


def tap(texts, timeout=25, exact=False):
    n = find(texts, timeout, exact)
    if n is None and timeout > 10:
        print("  na tela:", [label(x) for x in nodes() if label(x)][:25], flush=True)
    if n is None:
        return False
    x, y, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
    sh(f"input tap {(x + x2) // 2} {(y + y2) // 2}")
    return True


def pid(part):
    return sh(f"pidof {P}:{part}" if part else f"pidof {P}")


def on(part):
    return "isForeground=true" in sh(f"dumpsys activity services {P}/{SVC[part]}")


def wait(cond, timeout):
    t = time.monotonic()
    while time.monotonic() - t < timeout:
        if cond():
            return round(time.monotonic() - t)
        time.sleep(1)
    return None


def result(name, ok, detail=""):
    print(("PASSOU " if ok else "FALHOU ") + name + (" · " + str(detail) if detail != "" else ""), flush=True)
    if not ok:
        failed.append(name)
        where()
    return ok


def photo(name):
    """Imagem pequena no próprio registro, para eu conferir o visual."""
    try:
        from PIL import Image
        import io
        raw = sp.run(["adb", "exec-out", "screencap", "-p"], stdout=sp.PIPE, timeout=30).stdout
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        im.thumbnail((400, 900))
        b = io.BytesIO()
        im.save(b, "JPEG", quality=60)
        s = base64.b64encode(b.getvalue()).decode()
        print(f"IMAGEM {name} " + " ".join(s[i:i + 4000] for i in range(0, len(s), 4000)), flush=True)
    except Exception as e:
        print("sem imagem:", repr(e), flush=True)


def home():
    sh(f"am start -W -n {P}/.HomeActivity")


def where():
    print("  tarefa:", re.findall(r"ActivityRecord\{\S+ u0 (\S+)", sh("dumpsys activity activities | grep -E 'Hist +#|topResumed'"))[:8],
          "| foco:", sh("dumpsys window | grep mCurrentFocus")[-90:], flush=True)
    print("  " + "\n  ".join(l[19:200] for l in sh("logcat -d | grep -E ' I Kuro |chromium.*CONSOLE|ActivityTaskManager: (START|Force)|FATAL|Caused by' | tail -14").splitlines()), flush=True)


def enter(name):
    home()
    for _ in range(3):
        n = find("Voltar para as categorias", 2)
        if n is not None:
            tap("Voltar para as categorias")
        if find(name + ". ", 8) is not None:
            return tap(name + ". ")
        print("  não achei", name, "| voltar em", n.get("bounds") if n is not None else None, flush=True)
        where()
    return False


def shown(want):
    """Volta ao início e lê o estado das categorias. Com a voz baixando, a tela muda sem parar e o uiautomator precisa insistir."""
    home()
    got = []
    for _ in range(8):
        if "HomeActivity" not in sh("dumpsys window | grep mCurrentFocus"):
            if find("Voltar para as categorias", 4):
                tap("Voltar para as categorias")
            else:
                sh("input keyevent KEYCODE_BACK")
            time.sleep(2)
            continue
        got = sorted(label(n).split(".")[0] for n in nodes() if label(n).endswith("Ativado."))
        if len(got) == want:
            break
        time.sleep(2)
    return got


def reading():
    """Uma página com balões em inglês, para ver a barra de pronúncia aparecer."""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("RGB", (1080, 1900), "#8894a8")
    d = ImageDraw.Draw(im)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 46)
    for y, lines in ((160, ["I CANNOT BELIEVE", "YOU SURVIVED", "THE DUNGEON!"]), (760, ["THE KNIGHT WILL", "SURELY RETURN", "TO THE CASTLE."])):
        d.ellipse((90, y, 900, y + 420), fill="white", outline="black", width=6)
        for i, t in enumerate(lines):
            d.text((495, y + 130 + i * 70), t, font=font, fill="black", anchor="mm")
    im.save("/tmp/pagina.png")
    sp.run(["adb", "push", "/tmp/pagina.png", "/sdcard/Pictures/pagina.png"], stdout=sp.DEVNULL)
    sh("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/pagina.png")
    print("  " + sh("am start -W -a android.intent.action.VIEW -d file:///sdcard/Pictures/pagina.png -t image/png").replace("\n", " | ")[:300], flush=True)
    for i in range(2):
        time.sleep(15)
        photo(f"leitura{i + 1}")
    sh("input keyevent KEYCODE_HOME")


def main(apk):
    sp.run(["adb", "root"], check=True)
    time.sleep(3)
    sp.run(["adb", "wait-for-device"], check=True)
    # Uma falha do próprio emulador não pode cobrir as nossas telas.
    sh("settings put global hide_error_dialogs 1; settings put secure anr_show_background 0")
    time.sleep(20)
    tap("Wait", 3, True)
    sh("svc power stayon true; wm dismiss-keyguard; input keyevent KEYCODE_WAKEUP")
    sh(f"pm uninstall {P}")
    sp.run(["adb", "install", apk], check=True)
    print("== Kuro no Android API", sh("getprop ro.build.version.sdk"), sh("wm size"), sh("wm density"), flush=True)
    for op in ("SYSTEM_ALERT_WINDOW", "GET_USAGE_STATS"):
        sh(f"appops set {P} {op} allow")
    sh(f"pm grant {P} android.permission.POST_NOTIFICATIONS; logcat -G 16M; logcat -c")

    home()
    names = ["Ler manhwa", "Abrir em janela", "Apps abertos", "Vídeo com letra"]
    result("tela inicial com as categorias", all(find(n, 20) is not None for n in names))
    photo("inicio")

    result("entra em Abrir em janela", enter("Abrir em janela") and find("Ativar", 25, True) is not None)
    photo("janela")
    tap("Ativar", exact=True)
    if tap(["Allow", "Permitir"], 8, True):
        print("  bateria liberada pela pergunta do Android", flush=True)
    result("ativa Abrir em janela", wait(lambda: on("janela"), 25) is not None)
    result("botão vira Desativar", find("Desativar", 15, True) is not None)

    result("entra em Apps abertos", enter("Apps abertos") and find("Ativar", 25, True) is not None) or sys.exit(1)
    photo("apps")
    tap("Ativar", exact=True)
    result("ativa Apps abertos", wait(lambda: on("apps"), 25) is not None)

    result("entra em Ler manhwa", enter("Ler manhwa") and find("Ativar", 30, True) is not None)
    photo("leitor")
    tap("Ativar", exact=True)
    time.sleep(3)
    photo("pedido")
    tap(["Start", "Next", "Começar"], 15, True)
    result("ativa Ler manhwa", wait(lambda: on("leitor"), 25) is not None)

    got = shown(3)
    result("início mostra as 3 ativadas", len(got) == 3, got)
    photo("tres")
    sh("input keyevent KEYCODE_HOME")
    time.sleep(4)
    photo("bolas")
    # As bolas de cada processo não podem nascer uma sobre a outra.
    balls = []
    for w in re.split(r"\n\s*Window #", sh("dumpsys window windows")):
        f = re.search(r" frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", w)
        if P in w and "APPLICATION_OVERLAY" in w and "isVisible=true" in w and f:
            x, y, x2, y2 = map(int, f.groups())
            if 40 < x2 - x < 300 and 40 < y2 - y < 300:
                balls.append((y, y2))
    balls.sort()
    result("três bolas separadas", len(balls) == 3 and all(a[1] <= b[0] for a, b in zip(balls, balls[1:])), balls)
    print("Memória (KB):", {k or "início": (re.search(r"TOTAL(?: PSS)?:?\s+(\d+)", sh(f"dumpsys meminfo {pid(k)}")) or [0, "?"])[1] for k in ("", "leitor", "janela", "apps") if pid(k)}, flush=True)

    reading()

    # Uma categoria cai: as outras duas não podem ser afetadas.
    time.sleep(20)
    for part in ("apps", "janela", "leitor"):
        before = {k: pid(k) for k in SVC}
        sh("kill -9 " + before[part])
        time.sleep(3)
        result(f"{part} caiu, as outras seguem", all(pid(k) == v and on(k) for k, v in before.items() if k != part and v and not (part == "leitor" and k == part)))
        if part != "leitor":
            back = wait(lambda: on(part), 60)
            result(f"{part} volta sozinha", back is not None, f"{back} s")
    got = shown(2)
    result("início mostra só as 2 que continuam", got == ["Abrir em janela", "Apps abertos"], got)

    # Parado por gerenciador: as verificações periódicas trazem as duas de volta.
    sh("input keyevent KEYCODE_HOME")
    time.sleep(25)
    sh(f"am stop-app {P}")
    time.sleep(3)
    print("  processos depois da parada:", [k for k in SVC if pid(k)] or "nenhum", flush=True)
    for job in (7, 41):
        print("  " + sh(f"cmd jobscheduler run -f {P} {job}"), flush=True)
    for part in ("janela", "apps"):
        result(f"{part} volta depois de parada", wait(lambda: on(part), 60) is not None)

    # Atualizar o app não pode desligar o que estava ativado.
    sp.run(["adb", "install", "-r", apk], check=True)
    for part in ("janela", "apps"):
        result(f"{part} continua depois de atualizar", wait(lambda: on(part), 60) is not None)

    result("desativa Abrir em janela", enter("Abrir em janela") and tap("Desativar", exact=True) and wait(lambda: not on("janela"), 20) is not None)
    sh("input keyevent KEYCODE_HOME")
    sh(f"cmd jobscheduler run -f {P} 7")
    time.sleep(12)
    result("desativada continua desativada, a outra segue", not on("janela") and on("apps"))

    result("abre Vídeo com letra", enter("Vídeo com letra") and find("Baixar e instalar", 15) is not None)
    photo("letra")
    log = sh("logcat -d")
    fatal = [l for l in log.splitlines() if "AndroidRuntime: Process: app.kuro" in l]
    result("nenhum erro fatal", not fatal, fatal[:8])
    # Sem a biblioteca ARM no emulador, "leitor nativo" e "voz" são esperados.
    ours = [l[33:200] for l in log.splitlines() if re.search(r" [EW] (Kuro|Bolha|ManhwaVoz)", l) and "\tat " not in l]
    print("Avisos dos nossos códigos:", sorted(set(ours)), flush=True)
    print("Resumo:", "tudo passou" if not failed else "falhou em: " + "; ".join(failed), flush=True)


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except Exception:
        print(sh("logcat -d -t 800 | grep -E 'FATAL|AndroidRuntime|app.kuro' | tail -40"), flush=True)
        raise
    sys.exit(1 if failed else 0)
