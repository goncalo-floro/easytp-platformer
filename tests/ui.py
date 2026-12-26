"""Usa a interface dentro do Easy Templates, como uma pessoa. Uso: python tests/ui.py [chromium firefox webkit] (precisa do Playwright e do Pillow)

Com GODOT=caminho, joga também o projeto que a interface criou.
"""
import io
import json
import math
import os
import struct
import sys
import tempfile
import threading
import time
import wave

from easy_templates.server import make_server
from PIL import Image
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run  # noqa: E402

SHOTS = os.environ.get("SHOTS")


def picture(path, width, height, frames=1):
    image = Image.new("RGBA", (width * frames, height))
    for i in range(frames):
        image.paste((220, 60 + 40 * i, 90, 255), (i * width + 4, 4 + i, i * width + width - 4, height))
    image.save(path)
    return path


def beep(path):
    with wave.open(path, "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(22050)
        file.writeframes(b"".join(struct.pack("<h", int(9000 * math.sin(i / 8))) for i in range(4000)))
    return path


def main(playwright, name):
    with tempfile.TemporaryDirectory() as temp:
        home = os.path.realpath(temp)
        server = make_server(0, os.path.join(home, "mine"), os.path.join(home, "tools"))
        server.tools.install({"kind": "folder", "path": run.ROOT})
        threading.Thread(target=server.serve_forever, daemon=True).start()
        args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] if name == "chromium" else []
        browser = getattr(playwright, name).launch(args=args)
        page = browser.new_page(viewport={"width": 1366, "height": 820}, locale="pt-PT")
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda e: errors.append(f"{e} {e.stack}"))
        page.on("console", lambda m: errors.append(m.text) if "SCRIPT ERROR" in m.text or "Failed loading" in m.text else None)
        address = f"http://127.0.0.1:{server.server_port}/#ferramenta-platformer"
        page.goto(address)
        page.evaluate("home => localStorage.setItem('files', home)", home)
        ui = page.frame_locator("iframe.tool")
        frame = page.locator("iframe.tool").element_handle().content_frame()
        press = lambda text, **k: ui.get_by_role("button", name=text, **k).first.click()  # noqa: E731
        tab = lambda text: ui.get_by_role("tab", name=text).click()  # noqa: E731
        shown = lambda: ui.locator("main:not([hidden])")  # noqa: E731
        shot = lambda n: SHOTS and page.screenshot(path=os.path.join(SHOTS, n + ".png"))  # noqa: E731

        def wait(script, seconds=15):  # wait_for_function precisa de eval, que a interface não tem
            for _ in range(seconds * 5):
                if frame.evaluate(script):
                    return
                page.wait_for_timeout(200)
            raise AssertionError(script)

        def choose(*paths):  # a janela do Easy Templates, que começa na última pasta usada
            picker = page.locator("#picker")
            for path in paths:
                picker.get_by_role("button", name=os.path.basename(path), exact=True).click()
            picker.get_by_role("button", name="Usar", exact=True).click()

        def upload(button, *paths, frames=None):
            shown().get_by_role("button", name=button, exact=True).first.click()
            choose(*paths)
            if frames:
                expect(ui.locator("dialog input")).to_be_visible()
                assert ui.locator("dialog input").input_value() == str(frames), "não adivinhou os quadros"
                ui.get_by_role("button", name="Usar").click()

        # Personagem: desenho, regras, sprites trocados e um movimento novo
        press("Gato")
        shown().get_by_label("Tamanho do desenho").fill("1.5")
        shown().get_by_label("Saltos extra no ar").fill("1")
        shown().get_by_label("Saltar nas paredes").check()
        press("Andar")
        upload("Trocar todas", picture(os.path.join(home, "corrida.png"), 40, 40, 3), frames=3)
        expect(shown().locator(".frames button")).to_have_count(3)
        shown().get_by_role("button", name="Novo movimento").click()
        shown().get_by_label("Nome").fill("Pontapé")
        shown().get_by_label("Tecla").select_option("Z")
        shown().locator(".frames button").nth(1).click()
        shown().get_by_label("Anda sozinho").check()
        shown().get_by_label("Para a frente", exact=True).fill("150")
        shown().get_by_label("Bate em quem está perto").check()
        shown().get_by_label("Atordoa (s)").fill("0.7")
        shown().get_by_label("Dispara").select_option("spark")
        effect = "M().player.moves[3].effects[1]"
        box, before = shown().locator(".stage").bounding_box(), frame.evaluate(f"[{effect}.x, {effect}.y, {effect}.w]")
        k = frame.evaluate(f"(() => {{ const c = document.querySelector('#player .stage'); return Math.max(1, Math.floor(Math.min(10, c.height * .55 / 36, c.width * .7 / 48))) * 1.5; }})()")
        middle = lambda x, y: (box["x"] + box["width"] / 2 + x * k, box["y"] + round(box["height"] * 0.72) + y * k)  # noqa: E731
        page.mouse.move(*middle(before[0] + 3, before[1] + 3))
        page.mouse.down()
        page.mouse.move(*middle(before[0] + 13, before[1] - 1), steps=4)
        page.mouse.up()
        after = frame.evaluate(f"[{effect}.x, {effect}.y, {effect}.w]")
        assert abs(after[0] - before[0] - 10) <= 1 and abs(after[1] - before[1] + 4) <= 1 and after[2] == before[2], (before, after)
        shot("player")
        shown().get_by_role("button", name="Duplicar").click()
        assert frame.evaluate("M().player.moves[3].effects.length === M().player.moves[3].anim.frames.length")

        # Inimigos, projéteis, objetos e armadilhas
        tab("Inimigos")
        shown().get_by_role("button", name="Novo inimigo").click()
        shown().get_by_label("Nome").fill("Perseguidor")
        shown().get_by_label("Comportamento").select_option("3")
        shown().get_by_role("button", name="Novo movimento").click()
        shot("enemies")
        tab("Projéteis")
        press("Semente")
        shown().get_by_label("Ressaltos").fill("2")
        tab("Mundo")
        shown().get_by_role("button", name="Nova armadilha").click()
        shown().get_by_label("Nome").fill("Cola")
        shown().get_by_label("Prende (s)").fill("0.6")
        upload("Trocar todas", picture(os.path.join(home, "cola.png"), 30, 10), frames=3)
        shown().get_by_role("button", name="Novo objeto").click()
        shown().get_by_label("Nome").fill("Nuvem")
        shown().get_by_label("Mexe-se").check()
        shown().get_by_role("button", name="Moeda").click()

        # Níveis: outro nível, com chão, objetos, percurso, zona e saída
        tab("Níveis")
        press("Novo nível")
        level = shown().locator(".view canvas")
        level.scroll_into_view_if_needed()

        def at(x, y):
            b = level.bounding_box()
            size = b["height"] / frame.evaluate("M().levels[2].tiles.length")
            return b["x"] + (x + 0.5) * size, b["y"] + (y + 0.5) * size

        def drag(a, b):
            page.mouse.move(*at(*a))
            page.mouse.down()
            page.mouse.move(*at(*b), steps=5)
            page.mouse.up()
        frame.evaluate("document.querySelector('.view').scrollTop = 1e6")
        shown().get_by_role("button", name="Borracha").click()
        drag((8, 10), (9, 10))
        drag((8, 11), (9, 11))
        assert frame.evaluate("M().levels[2].tiles[10].slice(6, 12)") == "##..##"
        shown().get_by_role("button", name="Moeda").click()
        page.mouse.click(*at(5, 9))
        shown().get_by_role("button", name="Perseguidor").click()
        page.mouse.click(*at(14, 9))
        shown().get_by_role("button", name="Cola").click()
        page.mouse.click(*at(6, 9))
        shown().get_by_role("button", name="Nuvem").click()
        page.mouse.click(*at(4, 6))
        shown().get_by_label("Para baixo").fill("-1.5")
        assert frame.evaluate("(o => [o.dx, o.dy])(M().levels[2].objects.at(-1))") == [4, -1.5]
        shown().get_by_role("button", name="Zona").click()
        drag((10, 4), (15, 9))
        shown().get_by_label("Gravidade").fill("0.3")
        zone = frame.evaluate("M().levels[2].zones[0]")
        assert [zone[key] for key in "xywh"] == [10, 4, 6, 6] and zone["env"]["gravity"] == 0.3, zone
        shown().get_by_role("button", name="Mexer").click()
        page.mouse.click(*at(5, 9))
        level.press("Delete")
        assert not frame.evaluate("M().levels[2].objects.some(o => o.type === 'coin')")
        shot("levels")

        # Ecrãs e sons
        tab("Ecrãs")
        shown().get_by_role("button", name="{game}").click()
        shown().get_by_label("Texto", exact=True).fill("A minha aventura")
        screen, x = shown().locator(".screen").bounding_box(), frame.evaluate("M().screens.main.elements[2].x")
        point = lambda px, py: (screen["x"] + px / 320 * screen["width"], screen["y"] + py / 180 * screen["height"])  # noqa: E731
        page.mouse.move(*point(120, 104))
        page.mouse.down()
        page.mouse.move(*point(50, 110), steps=5)
        page.mouse.up()
        assert abs(frame.evaluate("M().screens.main.elements[2].x") - x + 70) <= 2
        shot("screens")
        tab("Sons")
        for field, sound in (("Carregar num botão", "clique.wav"), ("Nível 3", "tema.wav"), ("Saltar", "boing.wav")):
            beep(os.path.join(home, sound))
            shown().get_by_label(field, exact=True).select_option("+")
            choose(sound)
            page.wait_for_timeout(500)
        shot("sounds")
        wait("M().sounds.jump.id === 'boing'")

        # Desfazer e refazer
        page.wait_for_timeout(500)
        press("Desfazer")
        assert frame.evaluate("M().sounds.jump.id") == ""
        press("Refazer")
        assert frame.evaluate("M().sounds.jump.id") == "boing"
        expect(ui.locator("#problem")).to_have_text("")

        # Experimentar: é o Godot a sério
        tab("Níveis")
        press("Experimentar")
        if name != "webkit" or os.environ.get("CI"):
            wait("/^Setas|não arrancou/.test(document.getElementById('game-log').textContent)", 120)
            assert "não arrancou" not in ui.locator("#game-log").inner_text(), ui.locator("#game-log").inner_text()
            page.wait_for_timeout(3000)
            colors = Image.open(io.BytesIO(ui.locator("#game-box iframe").screenshot())).convert("RGB").getcolors(1 << 24)
            assert len(colors) > 12, "o jogo está em branco"
            shot("play")
        press("Voltar a editar")

        # Fica guardado sozinho
        page.wait_for_timeout(1800)
        page.goto("about:blank")
        page.goto(address)
        frame = page.locator("iframe.tool").element_handle().content_frame()
        expect(ui.get_by_role("tab", name="Personagem")).to_be_visible()
        saved = frame.evaluate("[M().hero, M().levels.length, M().player.moves[3].name, Object.keys(M().assets).sort().join()]")
        assert saved == ["cat", 3, "Pontapé", "boing,clique,cola,corrida,tema"], saved

        # Um ficheiro que mudou de sítio: a ferramenta pede-o outra vez, e procura os outros ao lado
        os.mkdir(os.path.join(home, "sons"))
        for sound in ("boing.wav", "clique.wav"):
            os.rename(os.path.join(home, sound), os.path.join(home, "sons", sound))
        press("Criar projeto")
        expect(ui.locator("dialog .row")).to_have_count(2)
        ui.locator("dialog").get_by_role("button", name="Procurar").first.click()
        page.locator("#picker").get_by_role("button", name="sons", exact=True).click()
        choose("boing.wav")

        # Criar
        page.get_by_label("Nome do projeto").fill("Feito na interface")
        page.get_by_label("Criar em").fill(home)
        page.get_by_role("button", name="Criar projeto").click()
        expect(page.locator(".done")).to_contain_text("Projeto criado")
        project = os.path.join(home, "Feito na interface")
        for path in ("src/levels/level_3.tscn", "src/characters/enemies/perseguidor/perseguidor.tscn", "src/world/traps/cola.tscn", "assets/sprites/corrida.png", "assets/audio/sfx/boing.wav", "assets/audio/ui/clique.wav", "assets/audio/music/tema.wav", "platformer.json", "assets/icon.png"):
            assert os.path.isfile(os.path.join(project, *path.split("/"))), path
        with open(os.path.join(project, "platformer.json"), encoding="utf-8") as file:
            text = file.read()
        assert json.loads(text)["player"]["wallJump"] is True and '"file"' not in text and home not in text
        # Continuar a partir do projeto criado
        page.goto(address)
        press("Abrir ou recomeçar")
        press("Abrir um platformer.json")
        page.locator("#picker").get_by_role("button", name="Subir um nível").click()
        page.locator("#picker").get_by_role("button", name="Feito na interface", exact=True).click()
        choose("platformer.json")
        frame = page.locator("iframe.tool").element_handle().content_frame()
        page.wait_for_timeout(2500)
        assert frame.evaluate("Object.values(M().assets).every(a => a.file)") and ui.locator("dialog").count() == 0
        assert not errors, errors
        if os.environ.get("GODOT"):
            os.environ["SIMPLE"] = "1"
            out = run.play(project, os.path.join(SHOTS, "game") if SHOTS else "")
            assert "\nOK" in out and "SCRIPT ERROR" not in out, out[-3000:]
        print(f"OK {name} {browser.version}", flush=True)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    started = time.time()
    with sync_playwright() as p:
        for browser_name in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
            main(p, browser_name)
    print(f"{time.time() - started:.0f} s")
