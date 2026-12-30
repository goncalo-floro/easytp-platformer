"""Experimenta a interface dos jogos em 3D no site próprio, e joga o que sai de lá. Uso: python tests/ui3d.py [chromium firefox webkit]"""
import http.server
import io
import json
import os
import pathlib
import struct
import subprocess
import sys
import tempfile
import threading
import zipfile

import run
import ui as flat_ui
from PIL import Image
from playwright.sync_api import expect, sync_playwright

SHOTS = os.environ.get("SHOTS", "")


def glb(path):
    """Um modelo .glb pequenino: um triângulo grosso, com uma animação chamada Idle."""
    points = struct.pack("<9f", -.4, 0, 0, .4, 0, 0, 0, 1.2, 0) + struct.pack("<3H", 0, 1, 2) + b"\0\0" + struct.pack("<2f", 0, 1) + struct.pack("<6f", 0, 0, 0, 0, .2, 0)
    data = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "Corpo"}], "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1}]}],
            "animations": [{"name": "Idle", "channels": [{"sampler": 0, "target": {"node": 0, "path": "translation"}}], "samplers": [{"input": 2, "output": 3}]}], "buffers": [{"byteLength": len(points)}],
            "bufferViews": [{"buffer": 0, "byteLength": 36}, {"buffer": 0, "byteOffset": 36, "byteLength": 6}, {"buffer": 0, "byteOffset": 44, "byteLength": 8}, {"buffer": 0, "byteOffset": 52, "byteLength": 24}],
            "accessors": [{"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3", "min": [-.4, 0, 0], "max": [.4, 1.2, 0]}, {"bufferView": 1, "componentType": 5123, "count": 3, "type": "SCALAR"}, {"bufferView": 2, "componentType": 5126, "count": 2, "type": "SCALAR", "min": [0], "max": [1]}, {"bufferView": 3, "componentType": 5126, "count": 2, "type": "VEC3"}]}
    text = json.dumps(data).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(text) + 8 + len(points)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(points), b"BIN\0") + points)


def touch(browser, folder, name):
    """No telemóvel: o analógico anda, e o botão salta."""
    context = browser.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1, is_mobile=True, has_touch=True, user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36")
    page = context.new_page()
    page.goto(pathlib.Path(folder, "index.html").as_uri() + "#level=1")
    page.wait_for_function("document.getElementById('message').hidden", timeout=120000)
    page.wait_for_timeout(2500)
    before = page.screenshot(path=os.path.join(SHOTS, f"{name}-3d-telemovel.png") if SHOTS else None)
    finger = context.new_cdp_session(page)
    move = lambda kind, *points: finger.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)]})  # noqa: E731
    move("touchStart", (90, 300))
    move("touchMove", (90, 230))
    page.wait_for_timeout(700)
    after = page.screenshot(path=os.path.join(SHOTS, f"{name}-3d-telemovel-2.png") if SHOTS else None)
    move("touchEnd")
    assert before != after, "o analógico não mexe o boneco"
    look = lambda: Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((160, 74))  # noqa: E731
    page.wait_for_timeout(1200)
    before = look()
    move("touchStart", (480, 120))
    for x in range(470, 280, -20):
        move("touchMove", (x, 120))
    page.wait_for_timeout(800)
    move("touchEnd")
    after = look()
    if SHOTS:
        page.screenshot(path=os.path.join(SHOTS, f"{name}-3d-telemovel-3.png"))
    moved = sum(max(abs(a - b) for a, b in zip(p, q)) > 40 for p, q in zip(before.getdata(), after.getdata()))
    assert moved > 2000, f"arrastar o dedo não vira a câmara: {moved}"
    context.close()


def main(playwright, name):
    with tempfile.TemporaryDirectory() as home:
        ready = os.path.join(home, "pronto")
        subprocess.run(["node", os.path.join(run.ROOT, "making", "site.mjs"), ready], check=True, capture_output=True)

        class Files(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args):
                super().__init__(*args, directory=ready)

            def log_message(self, *args):
                pass
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Files)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = flat_ui.launch(playwright, name)
        context = browser.new_context(viewport={"width": 1366, "height": 860}, locale="pt-PT", accept_downloads=True)
        context.add_init_script("delete window.showDirectoryPicker; delete window.showOpenFilePicker;")
        page = context.new_page()
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda e: errors.append(f"{e} {e.stack}") if "Cross-origin script load" not in str(e) else None)  # o som: o motor do Safari recusa a primeira maneira, e o jogo usa a segunda
        page.on("console", lambda m: errors.append(m.text) if any(t in m.text for t in ("SCRIPT ERROR", "Failed loading", "Security Policy", "Não consegui")) else None)
        address = f"http://127.0.0.1:{server.server_port}/"
        page.goto(address)
        press = lambda text, **k: page.get_by_role("button", name=text, **k).first.click()  # noqa: E731
        tab = lambda text: page.get_by_role("tab", name=text).click()  # noqa: E731
        shown = lambda: page.locator("main:not([hidden])")  # noqa: E731
        kind = lambda text: page.locator("#kinds").get_by_role("button", name=text)  # noqa: E731
        shot = lambda n: SHOTS and page.screenshot(path=os.path.join(SHOTS, f"{name}-3d-{n}.png"))  # noqa: E731

        # ---------- escolher 3D ao começar ----------
        page.locator("dialog.kinds button[value='3d']").click()
        expect(page.get_by_role("tab")).to_have_count(6)
        expect(kind("3D")).to_have_attribute("aria-pressed", "true")
        shown().get_by_label("Velocidade", exact=True).fill("8")
        shown().locator("select").first.select_option(label="Gato")
        expect(shown().get_by_label("Camisola")).to_be_visible()
        tab("Mundo")
        press("+ Novo objeto")
        shown().get_by_label("Nome", exact=True).fill("Barril")
        shown().get_by_label("Nome", exact=True).press("Tab")
        with page.expect_file_chooser() as chooser:
            press("Usar um modelo meu (.glb)")
            page.locator("dialog.host").get_by_role("button").first.click()
        glb(os.path.join(home, "barril.glb"))
        chooser.value.set_files(os.path.join(home, "barril.glb"))
        expect(shown().get_by_text("barril.glb")).to_be_visible()

        # ---------- até ao horizonte ----------
        page.locator(".side").get_by_role("button", name="Deserto").first.click()
        shown().get_by_label("O que há à volta").select_option(label="Nuvens")
        page.evaluate("() => { const g = document.createElement('canvas').getContext('2d'); for (const around of [0, 1, 2]) for (const above of [false, true]) Paint3D.sky(g, 90, 50, { ...M().worlds[0], around }, above); }")  # mar, nuvens e terra, de lado e de cima
        assert page.evaluate("M().worlds.map(w => w.around).join()") == "0,1,1"
        shot("mundo")

        # ---------- um nível ----------
        tab("Níveis")
        press("+ Nível")
        expect(shown().get_by_label("Nome", exact=True)).to_have_value("Nível 4")

        def at(x, y, z):  # onde está um ponto do nível, no ecrã
            page.wait_for_timeout(300)  # até se ter desenhado o que mudou
            page.evaluate("async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); }")  # numa máquina lenta demora mais
            box = page.locator("#view3d").bounding_box()
            px, py = page.evaluate("([x, y, z]) => { const c = document.getElementById('view3d'), [a, b] = App.tabs.levels.view().at(x, y, z); return [a / c.width, b / c.height]; }", [x, y, z])
            return box["x"] + px * box["width"], box["y"] + py * box["height"]
        page.wait_for_timeout(400)
        tools = shown().locator(".tools")
        tools.get_by_role("button", name="Subir").click()
        page.mouse.click(*at(3, 1, 3))
        assert page.evaluate("M().levels[3].tiles[3][3]") == "2"
        page.mouse.click(*at(3, 2, 3))
        tools.get_by_role("button", name="Água").click()
        page.mouse.click(*at(7, 1, 5))
        tools.get_by_role("button", name="Moeda").click()
        page.mouse.click(*at(5, 1, 4))
        tools.get_by_role("button", name="Barril").click()
        page.mouse.click(*at(2, 1, 6))
        made = page.evaluate("[M().levels[3].tiles[3][3], M().levels[3].tiles[5][7], M().levels[3].objects.map(o => o.type + o.ref).join()]")
        assert made == ["3", "~", "exit,player,coin,propbarril"], made
        # ---------- o botão direito: arrastar roda a vista, um clique apaga ----------
        look_at, tiles = "[App.tabs.levels.state.yaw, App.tabs.levels.state.pitch]", "JSON.stringify(M().levels[3])"
        was, drawn = page.evaluate(look_at), page.evaluate(tiles)
        page.mouse.move(*at(4, 1, 4))
        page.mouse.down(button="right")
        page.mouse.move(at(4, 1, 4)[0] + 90, at(4, 1, 4)[1] + 40, steps=5)
        page.mouse.up(button="right")
        turned = page.evaluate(look_at)
        assert abs(turned[0] - was[0]) > .3 and abs(turned[1] - was[1]) > .1 and page.evaluate(tiles) == drawn, (was, turned)
        shot("vista-rodada")
        page.evaluate("([a, b]) => Object.assign(App.tabs.levels.state, { yaw: a, pitch: b })", was)
        page.mouse.click(*at(6, 1, 6), button="right")
        assert page.evaluate("M().levels[3].tiles[6][6]") == ".", "um clique com o botão direito apaga"
        page.locator("#undo").click()
        assert page.evaluate(tiles) == drawn
        # ---------- uns por cima dos outros: um andar, e plataformas no mesmo quadrado ----------
        press("+ Andar por cima")
        height = page.evaluate("App.tabs.levels.state.height")
        for x in (4, 5, 6):
            page.mouse.click(*at(x, height, 3))
        assert page.evaluate("M().levels[3].floors[0].tiles[3]") == "....666....", page.evaluate("M().levels[3].floors[0].tiles")
        assert page.evaluate("M().levels[3].tiles[3].slice(4, 7)") == "111", "o chão de baixo não pode mudar"
        tools.get_by_role("button", name="Escaravelho", exact=True).click()
        page.mouse.click(*at(5, height, 3))
        page.locator(".floors").get_by_role("button", name="Chão").click()
        shown().get_by_label("Altura a pintar").fill("3")
        tools.get_by_role("button", name="Plataforma").click()
        page.mouse.click(*at(2, 1, 8))
        shown().get_by_label("Altura a pintar").fill("5")
        page.mouse.click(*at(2, 1, 8))
        tools.get_by_role("button", name="Moeda").click()
        page.mouse.click(*at(2, 5, 8))  # em cima da plataforma mais alta
        things = page.evaluate("M().levels[3].objects.slice(-4).map(o => [o.ref || o.type, o.x, o.z, o.y, o.floor])")
        assert things == [["walker", 5, 3, None, 1], ["platform", 2, 8, 3, 0], ["platform", 2, 8, 5, 0], ["coin", 2, 8, 5, 0]], things
        shot("andares")
        page.wait_for_timeout(300)
        expect(shown().locator(".hint").last).to_contain_text("Carrega no mapa")
        page.evaluate("M().levels[3].objects[2].y = 14; touch()")  # longe demais: avisa
        expect(shown().locator(".hint").last).to_contain_text("fora do alcance")
        shot("editor")
        page.evaluate("M().levels[3].objects[2].y = null; touch()")
        page.locator("#undo").click()
        page.locator("#redo").click()

        # ---------- jogar aqui ----------
        page.locator("#try").click()
        expect(page.locator("#game-log")).to_contain_text("Setas ou WASD", timeout=90000)
        page.wait_for_timeout(5000)
        shot("jogo")
        assert page.evaluate("Try.problems") == []
        if name == "chromium":  # o rato só vira a câmara com o botão direito carregado
            frame = page.locator("#game-box iframe").element_handle().content_frame()
            look = lambda: Image.open(io.BytesIO(page.locator("#game-box iframe").screenshot())).convert("RGB").resize((160, 90))  # noqa: E731
            changed = lambda a, b: sum(max(abs(m - n) for m, n in zip(p, q)) > 40 for p, q in zip(a.getdata(), b.getdata()))  # noqa: E731
            box = page.locator("#game-box iframe").bounding_box()
            x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            page.mouse.move(x, y)
            page.wait_for_timeout(1500)
            before = look()
            page.mouse.move(x + 300, y + 30, steps=10)
            page.wait_for_timeout(500)
            assert changed(before, look()) < 1500, "mexer o rato sem carregar não pode virar a câmara"
            page.mouse.down(button="right")
            page.mouse.move(x - 100, y - 10, steps=10)
            page.mouse.up(button="right")
            page.wait_for_timeout(1500)
            shot("camara")
            moved = changed(before, look())
            assert moved > 2500, f"a câmara não virou com o rato: {moved}"
            before = look()
            page.keyboard.press("v", delay=120)
            page.wait_for_timeout(1500)
            shot("primeira-pessoa")
            assert changed(before, look()) > 2500, "V não mudou para a primeira pessoa"
            assert not frame.evaluate("!!document.pointerLockElement"), "o rato tem de ficar solto"
            page.keyboard.press("Escape", delay=120)
            page.wait_for_timeout(1500)
            shot("pausa")
        press("Voltar a editar")

        # ---------- 2D à parte: pergunta, começa um novo, e nada se perde ----------
        kind("2D").click()
        expect(page.get_by_role("heading", name="Começar um projeto novo em 2D?")).to_be_visible()
        press("Ficar aqui")
        assert page.evaluate("is3d()")
        kind("2D").click()
        press("Começar em 2D")
        expect(page.get_by_role("tab", name="Partículas")).to_be_visible()
        shown().get_by_label("Corações", exact=True).fill("9")
        page.wait_for_timeout(1800)
        page.reload()  # os dois ficaram guardados
        expect(page.get_by_role("tab", name="Partículas")).to_be_visible()
        expect(shown().get_by_label("Corações", exact=True)).to_have_value("9")
        kind("3D").click()
        press("Abrir o meu projeto")
        tab("Personagem")
        expect(shown().get_by_label("Velocidade", exact=True)).to_have_value("8")
        assert page.evaluate("[M().levels.length, App.other.player.health]") == [4, 9]
        for text in ("Inimigos", "Mundo", "Níveis", "Ecrãs", "Sons"):
            tab(text)
            page.wait_for_timeout(150)

        # ---------- exportar ----------
        def take(project, base):
            press("Exportar")
            page.locator(f"dialog input[value='{base}']").check()
            page.locator("dialog").get_by_role("button", name="Exportar").click()
            page.locator("dialog.host input[type=text]").first.fill(project)
            with page.expect_download(timeout=90000) as download:
                page.get_by_role("button", name="Descarregar .zip").click()
            download.value.save_as(os.path.join(home, f"{base}.zip"))
            with zipfile.ZipFile(os.path.join(home, f"{base}.zip")) as file:
                file.extractall(os.path.join(home, base))
            page.locator("dialog.host").get_by_role("button", name="Fechar").click()
            return os.path.join(home, base, project)
        page.evaluate("askTarget.last = { base: 'godot3d', platforms: ['web', 'windows'], tests: true }")
        project = take("Ilhas", "godot3d")
        for item in ("src/levels/level_4.tscn", "src/world/props/barril.tscn", "assets/models/barril.glb", "platformer.json", "export_presets.cfg", "project.godot"):
            assert os.path.isfile(os.path.join(project, item)), item
        if os.environ.get("GODOT"):
            out = run.godot(project, "--headless", "--import") + run.godot(project, "--headless", "res://src/check.tscn")
            assert "OK: 4" in out and "SCRIPT ERROR" not in out and "Não consegui" not in out, out
        folder = take("Pronto", "ready")
        assert sorted(os.listdir(os.path.join(folder, "browser")))[-1] == "web-tests" and not os.path.exists(os.path.join(folder, "platformer.json"))
        assert os.path.getsize(os.path.join(folder, "windows", "Pronto.exe")) > 30e6 and os.path.getsize(os.path.join(folder, "windows", "game", "game.zip")) > 10000
        if name == "chromium":
            touch(browser, os.path.join(folder, "browser"), name)

        # ---------- voltar a abrir, e uma descrição curta ----------
        with open(os.path.join(run.ROOT, "RECIPE3D.md"), encoding="utf-8") as file:
            recipe = file.read().split("```json\n")[1].split("```")[0]
        press("Abrir ou recomeçar")
        page.get_by_label("O texto do jogo").fill(recipe)
        press("Abrir o texto colado")
        expect(page.locator("dialog")).to_have_count(0)
        assert page.evaluate("[M().project, M().levels.length, M().player.figure, App.other.player.health]") == ["Cat Islands", 1, "cat", 9]
        press("Abrir ou recomeçar")
        press("Jogo novo")
        page.locator("dialog.kinds button[value='2d']").click()
        expect(page.get_by_role("heading", name="Passar para o teu projeto em 2D?")).to_be_visible()  # já havia um: não se perde sem perguntar
        press("Começar outro do zero")
        expect(page.get_by_role("tab", name="Partículas")).to_be_visible()
        assert page.evaluate("[is3d(), M().player.health, App.other.project]") == [False, 3, "Cat Islands"]
        assert not errors, errors
        print(f"OK 3D em {name}", flush=True)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
    with sync_playwright() as playwright:
        for browser_name in sys.argv[1:] or ("chromium", "firefox", "webkit"):
            main(playwright, browser_name)
