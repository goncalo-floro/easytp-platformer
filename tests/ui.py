"""Usa a interface dentro do Easy Templates, como uma pessoa. Uso: python tests/ui.py [chromium firefox webkit] (precisa do Playwright e do Pillow)

Com GODOT=caminho, joga também o projeto que a interface criou.
"""
import http.server
import io
import json
import math
import os
import pathlib
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
import wave
import zipfile

from easy_templates.server import make_server
from PIL import Image
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run  # noqa: E402

SHOTS = os.environ.get("SHOTS")


# As janelas do sistema não se controlam num teste: devolvem uma pasta verdadeira do armazenamento do browser.
FOLDER = """delete window.showOpenFilePicker; window.showDirectoryPicker = () => navigator.storage.getDirectory();"""


# Os outros testes são de quem já viu o tutorial em todas as abas.
SEEN = """(() => { let real = null; try { real = localStorage; } catch { /* dentro do Easy Templates não há */ }
  Object.defineProperty(window, "localStorage", { value: { getItem: key => key === "platformer-tutorial" ? '["player","enemies","projectiles","world","levels","screens","particles","sounds", "3d-player", "3d-enemies", "3d-world", "3d-levels", "3d-screens", "3d-sounds"]' : real?.getItem(key) ?? null, setItem: (key, value) => real?.setItem(key, value), removeItem: key => real?.removeItem(key) } }); })()"""


def launch(playwright, name, tutorial=False):  # com WebGL, mesmo sem placa gráfica
    options = {"chromium": {"args": ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]},
               "firefox": {"headless": not os.environ.get("CI"), "firefox_user_prefs": {"webgl.force-enabled": True, "webgl.disabled": False, "webgl.disable-fail-if-major-performance-caveat": True}}}
    browser = getattr(playwright, name).launch(**options.get(name, {}))
    if not tutorial:
        for kind in ("new_page", "new_context"):
            def make(*args, real=getattr(browser, kind), **kwargs):
                made = real(*args, **kwargs)
                made.add_init_script(SEEN)
                return made
            setattr(browser, kind, make)
    return browser


def flat(ui):
    """Da primeira vez, a ferramenta pergunta se o jogo é em 2D ou em 3D."""
    ui.locator("body.ready").wait_for()
    if ui.locator("dialog.kinds").count():
        ui.locator("dialog.kinds button[value='2d']").click()


def tutorial(playwright, name, address, find=lambda page: page):
    """Aparece uma vez em cada aba, passa à frente com um clique, e salta tudo se se mantiver o botão."""
    browser = launch(playwright, name, tutorial=True)
    page = browser.new_page(viewport={"width": 1366, "height": 820}, locale="pt-PT")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(address)
    ui = find(page)
    flat(ui)
    box, title, hold = ui.locator("dialog.tutorial"), ui.locator("dialog.tutorial h2"), ui.locator("dialog.tutorial .hold")

    def press(seconds):
        place = hold.bounding_box()
        page.mouse.move(place["x"] + place["width"] / 2, place["y"] + place["height"] / 2)
        page.mouse.down()
        page.wait_for_timeout(seconds * 1000)
        page.mouse.up()
    expect(title).to_have_text("Olá! Vamos fazer um jogo", timeout=20000)
    steps = 0
    while box.count() and steps < 20:  # todos os passos, um a um, com o balão sempre dentro do ecrã e sem tapar o que mostra
        steps += 1
        page.wait_for_timeout(600)
        fits = lambda: ui.locator("dialog.tutorial").evaluate("""d => { const c = d.querySelector(".card").getBoundingClientRect(), h = d.querySelector(".hold").getBoundingClientRect(), o = d.querySelector(".hole").getBoundingClientRect();
          return c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= h.top && o.width > 20 && o.height > 20 && (!d.querySelector(".card").dataset.side || c.right <= o.left || c.left >= o.right || c.bottom <= o.top || c.top >= o.bottom); }""")
        for _ in range(16):  # num computador lento, o balão ainda vai a caminho
            if fits():
                break
            page.wait_for_timeout(250)
        assert fits(), title.inner_text()
        ui.locator("dialog.tutorial .card").click()
        page.wait_for_timeout(600)
    assert steps == 9, steps
    ui.get_by_role("tab", name="Inimigos").click()
    expect(title).to_have_text("Os inimigos do jogo")
    press(0.8)  # pouco tempo não chega, e também não passa à frente
    page.wait_for_timeout(500)
    expect(title).to_have_text("Os inimigos do jogo")
    press(2.4)
    expect(box).to_have_count(0)
    ui.get_by_role("tab", name="Sons").click()
    page.keyboard.press("ArrowRight") if box.count() else expect(box).to_be_visible()
    page.wait_for_timeout(1500)
    page.keyboard.press("Escape")
    expect(box).to_have_count(0)
    page.wait_for_timeout(4000)  # grava sozinho pouco depois, e o CI é lento
    page.goto("about:blank")
    page.goto(address)
    expect(ui.get_by_role("tab", name="Personagem")).to_be_visible()
    for tab in ("Personagem", "Inimigos", "Sons"):  # já vistas
        ui.get_by_role("tab", name=tab).click()
        page.wait_for_timeout(500)
        expect(box).to_have_count(0)
    ui.get_by_role("tab", name="Níveis").click()
    expect(title).to_have_text("Os teus níveis")
    page.keyboard.press("Escape")
    expect(box).to_have_count(0)
    ui.get_by_role("tab", name="Inimigos").click()
    switch = ui.get_by_role("switch", name="Tutorial")
    expect(switch).to_have_attribute("aria-checked", "true")  # ainda há abas por ver
    switch.click()
    expect(switch).to_have_attribute("aria-checked", "false")
    ui.get_by_role("tab", name="Mundo").click()  # desligado, não aparece nem numa aba nova
    page.wait_for_timeout(4000)  # grava sozinho pouco depois, e o CI é lento
    expect(box).to_have_count(0)
    page.goto("about:blank")
    page.goto(address)
    expect(switch).to_have_attribute("aria-checked", "false")
    page.wait_for_timeout(700)
    expect(box).to_have_count(0)
    ui.get_by_role("tab", name="Inimigos").click()
    switch.click()
    expect(switch).to_have_attribute("aria-checked", "true")
    expect(title).to_have_text("Os inimigos do jogo")
    page.keyboard.press("Escape")
    expect(box).to_have_count(0)
    ui.get_by_role("tab", name="Níveis").click()  # voltou a ligar em todas
    expect(title).to_have_text("Os teus níveis")
    page.set_viewport_size({"width": 390, "height": 780})
    for _ in range(5):
        page.wait_for_timeout(600)
        for _ in range(20):  # quando a janela encolhe, o balão desliza para o sítio: numa máquina lenta, demora mais
            inside = box.evaluate("""d => { const c = d.querySelector(".card").getBoundingClientRect(); return c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight; }""")
            if inside:
                break
            page.wait_for_timeout(250)
        assert inside, title.inner_text()
        ui.locator("dialog.tutorial .card").click()
        page.wait_for_timeout(500)
    expect(box).to_have_count(0)
    assert not errors, errors
    browser.close()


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


def export(ui, title, platforms):
    """A janela de exportar: o que se leva e para que plataformas."""
    dialog = ui.locator("dialog[open]").last
    dialog.locator(".target", has_text=title).get_by_role("radio").check()
    for label in dialog.locator(".platforms label").all():
        label.locator("input").set_checked(label.inner_text().strip() in platforms)
    dialog.get_by_role("button", name="Exportar").click()


def play_web(browser, folder, name):
    """Abre a página exportada como quem lhe dá dois cliques, e joga."""
    if name == "webkit" and not os.environ.get("CI"):
        return
    page = browser.new_page(viewport={"width": 960, "height": 540})
    problems = []
    page.add_init_script("const real = AudioWorklet.prototype.addModule; window.sound = 0; AudioWorklet.prototype.addModule = function (...a) { return real.apply(this, a).then(() => { window.sound++; }); };")
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" else None)
    page.goto(pathlib.Path(folder, "index.html").as_uri())
    page.wait_for_function("document.getElementById('message').hidden || !/carregar|Loading/.test(document.getElementById('message').textContent)", timeout=120000)
    assert page.evaluate("document.getElementById('message').hidden"), page.locator("#message").inner_text()
    page.wait_for_timeout(2500)
    look = lambda: Image.open(io.BytesIO(page.screenshot(path=os.path.join(SHOTS, f"{name}-web.png") if SHOTS else None))).convert("RGB")  # noqa: E731
    menu = look()
    assert page.title() == os.path.basename(os.path.dirname(folder)) and len(menu.getcolors(1 << 24)) > 12, "a página está em branco"
    page.keyboard.press("Enter")
    page.wait_for_timeout(1500)
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(1500)
    assert page.evaluate("window.sound") >= 1, "o som não arrancou"
    assert look().tobytes() != menu.tobytes(), "o jogo não saiu do menu"
    assert not problems, problems
    page.close()
    if name == "firefox":  # não sabe fazer de telemóvel
        return
    context = browser.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36")
    page = context.new_page()
    page.goto(pathlib.Path(folder, "index.html").as_uri())
    page.wait_for_function("document.getElementById('message').hidden", timeout=120000)
    page.wait_for_timeout(2000)
    k = 390 / 180  # o jogo ocupa a altura toda, ao meio
    tap = lambda x, y: page.touchscreen.tap((844 - 320 * k) / 2 + x * k, y * k)  # noqa: E731
    tap(90, 130)  # o botão Jogar, que o teste arrastou para a esquerda
    page.wait_for_timeout(1500)
    if SHOTS:
        page.screenshot(path=os.path.join(SHOTS, f"{name}-phone.png"))
    context.close()


def main(playwright, name):
    with tempfile.TemporaryDirectory() as temp:
        home = os.path.realpath(temp)
        server = make_server(0, os.path.join(home, "mine"), os.path.join(home, "tools"))
        server.tools.install({"kind": "folder", "path": run.installed(os.path.join(home, "fonte"))})
        threading.Thread(target=server.serve_forever, daemon=True).start()
        tutorial(playwright, name, f"http://127.0.0.1:{server.server_port}/#ferramenta-platformer", lambda page: page.frame_locator("iframe.tool"))
        browser = launch(playwright, name)
        page = browser.new_page(viewport={"width": 1366, "height": 820}, locale="pt-PT")
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda e: errors.append(f"{e} {e.stack}"))
        page.on("console", lambda m: errors.append(m.text) if "SCRIPT ERROR" in m.text or "Failed loading" in m.text else None)
        address = f"http://127.0.0.1:{server.server_port}/#ferramenta-platformer"
        page.goto(address)
        page.evaluate("home => localStorage.setItem('files', home)", home)
        ui = page.frame_locator("iframe.tool")
        flat(ui)
        frame = page.locator("iframe.tool").element_handle().content_frame()
        press = lambda text, **k: ui.get_by_role("button", name=text, **k).first.click()  # noqa: E731
        tab = lambda text: ui.get_by_role("tab", name=text).click()  # noqa: E731
        shown = lambda: ui.locator("main:not([hidden])")  # noqa: E731
        shot = lambda n: SHOTS and page.screenshot(path=os.path.join(SHOTS, f"{name}-{n}.png"))  # noqa: E731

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
        shown().get_by_label("Imagens suaves").check()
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
        shown().get_by_role("button", name="Geral", exact=True).click()
        shown().get_by_label("É um boss").check()
        shown().get_by_label("Fases").fill("2")
        press("Movimento novo")
        shown().get_by_label("Só a partir da fase").fill("2")
        assert frame.evaluate("(e => [e.boss, e.phases, e.moves[0].phase])(M().enemies.at(-1))") == [True, 2, 2]
        shown().get_by_role("button", name="Geral", exact=True).click()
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
        shown().get_by_role("button", name="Ponto de controlo").click()
        shown().get_by_role("button", name="Apagado").click()
        shot("world")
        shown().get_by_role("button", name="Moeda").click()

        # Níveis: outro nível, com chão, objetos, percurso, zona e saída
        tab("Níveis")
        press("Novo nível")
        level = shown().locator(".view canvas")
        level.scroll_into_view_if_needed()

        def at(x, y):
            b = level.bounding_box()
            size = b["height"] / frame.evaluate("M().levels[3].tiles.length")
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
        assert frame.evaluate("M().levels[3].tiles[10].slice(6, 12)") == "##..##"
        shown().get_by_role("button", name="Moeda").click()
        page.mouse.click(*at(5, 9))
        shown().get_by_role("button", name="Perseguidor").click()
        page.mouse.click(*at(14, 9))
        shown().get_by_role("button", name="Cola").click()
        page.mouse.click(*at(6, 9))
        shown().get_by_role("button", name="Ponto de controlo").click()
        page.mouse.click(*at(3, 9))
        shown().get_by_role("button", name="Nuvem").click()
        page.mouse.click(*at(4, 6))
        shown().get_by_label("Para baixo").fill("-1.5")
        assert frame.evaluate("(o => [o.dx, o.dy])(M().levels[3].objects.at(-1))") == [4, -1.5]
        shown().get_by_role("button", name="Zona").click()
        drag((10, 4), (15, 9))
        shown().get_by_label("Gravidade").fill("0.3")
        zone = frame.evaluate("M().levels[3].zones[0]")
        assert [zone[key] for key in "xywh"] == [10, 4, 6, 6] and zone["env"]["gravity"] == 0.3, zone
        shown().get_by_role("button", name="Mexer").click()
        page.mouse.click(*at(5, 9))
        level.press("Delete")
        assert not frame.evaluate("M().levels[3].objects.some(o => o.type === 'coin')")
        shot("levels")

        # Ecrãs e sons
        tab("Ecrãs")
        shown().get_by_role("button", name="{game}").click()
        shown().get_by_label("Texto", exact=True).fill("A minha aventura")
        screen, x = shown().locator(".screen").bounding_box(), frame.evaluate("M().screens.main.elements[3].x")
        point = lambda px, py: (screen["x"] + px / 320 * screen["width"], screen["y"] + py / 180 * screen["height"])  # noqa: E731
        page.mouse.move(*point(120, 120))
        page.mouse.down()
        page.mouse.move(*point(50, 126), steps=5)
        page.mouse.up()
        assert abs(frame.evaluate("M().screens.main.elements[3].x") - x + 70) <= 2
        shot("screens")
        tab("Partículas")
        moments = shown().locator(".moments")
        expect(moments.get_by_role("button", name="Aterrar", exact=True)).to_have_attribute("aria-pressed", "true")  # a primeira, a poeira
        press("Nova partícula")
        shown().get_by_label("Nome", exact=True).fill("Neve fina")
        shown().get_by_label("Nome", exact=True).blur()
        wait("M().particles.at(-1).id === 'neve_fina'")
        for name in ("Saltar no ar", "Golpe", "Nível 4", "Faísca"):
            moments.get_by_role("button", name=name, exact=True).click()
        shown().locator(".panel select").first.select_option("circle")
        assert frame.evaluate("[M().particles.at(-1).on.join(), effectOf(M().player.moves[0]).particles, M().levels[3].particles, M().projectiles[0].trail].join()") == "double_jump,neve_fina,neve_fina,neve_fina"
        page.wait_for_timeout(700)
        shot("particles")
        shown().get_by_label("Nome", exact=True).fill("Neve")
        shown().get_by_label("Nome", exact=True).blur()
        wait("M().levels[3].particles === 'neve' && M().projectiles[0].trail === 'neve'")

        tab("Sons")
        for field, sound in (("Carregar num botão", "clique.wav"), ("Nível 4", "tema.wav"), ("Saltar", "boing.wav")):
            beep(os.path.join(home, sound))
            shown().get_by_label(field, exact=True).select_option("+")
            choose(sound)
            page.wait_for_timeout(500)
        shot("sounds")
        wait("M().sounds.jump.id === 'boing'")

        # Desfazer e refazer
        page.wait_for_timeout(500)
        ui.get_by_role("tab", name="Sons").press("Control+z")
        assert frame.evaluate("M().sounds.jump.id") == ""
        ui.get_by_role("tab", name="Sons").press("Control+y")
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
        page.wait_for_timeout(4000)  # grava sozinho pouco depois, e o CI é lento
        page.goto("about:blank")
        page.goto(address)
        frame = page.locator("iframe.tool").element_handle().content_frame()
        expect(ui.get_by_role("tab", name="Personagem")).to_be_visible()
        saved = frame.evaluate("[M().hero, M().levels.length, M().player.moves[3].name, Object.keys(M().assets).sort().join()]")
        assert saved == ["cat", 4, "Pontapé", "boing,clique,cola,corrida,tema"], saved

        # Um ficheiro que mudou de sítio: a ferramenta pede-o outra vez, e procura os outros ao lado
        os.mkdir(os.path.join(home, "sons"))
        for sound in ("boing.wav", "clique.wav"):
            os.rename(os.path.join(home, sound), os.path.join(home, "sons", sound))
        press("Exportar")
        expect(ui.locator("dialog .row")).to_have_count(2)
        ui.locator("dialog").get_by_role("button", name="Procurar").first.click()
        page.locator("#picker").get_by_role("button", name="sons", exact=True).click()
        choose("boing.wav")

        # Criar
        export(ui, "Godot", ["Windows", "Linux", "Mac", "Browser e telemóvel", "App Android"])
        page.get_by_label("Nome do projeto").fill("Feito na interface")
        page.get_by_label("Criar em").fill(home)
        page.get_by_role("button", name="Criar projeto").click()
        expect(page.locator(".done")).to_contain_text("Projeto criado")
        project = os.path.join(home, "Feito na interface")
        for path in ("src/levels/level_4.tscn", "src/characters/enemies/perseguidor/perseguidor.tscn", "src/world/traps/cola.tscn", "assets/sprites/corrida.png", "assets/audio/sfx/boing.wav", "assets/audio/ui/clique.wav", "assets/audio/music/tema.wav", "platformer.json", "assets/icon.png"):
            assert os.path.isfile(os.path.join(project, *path.split("/"))), path
        with open(os.path.join(project, "platformer.json"), encoding="utf-8") as file:
            text = file.read()
        assert json.loads(text)["player"]["wallJump"] is True and '"file"' not in text and home not in text
        # Continuar a partir do projeto criado
        page.goto(address)
        press("Abrir ou recomeçar")
        press("Abrir um ficheiro")
        page.locator("#picker").get_by_role("button", name="Subir um nível").click()
        page.locator("#picker").get_by_role("button", name="Feito na interface", exact=True).click()
        choose("platformer.json")
        frame = page.locator("iframe.tool").element_handle().content_frame()
        page.wait_for_timeout(2500)
        assert frame.evaluate("Object.values(M().assets).every(a => a.file)") and ui.locator("dialog").count() == 0
        # O mesmo jogo em Pygame e na Web
        for target, title, platforms in (("Pygame", "Em Python", ["Windows"]), ("Já pronto a jogar", "Pronto", ["Browser e telemóvel"])):
            press("Exportar")
            export(ui, target, platforms)
            page.get_by_label("Nome do projeto").fill(title)
            page.get_by_label("Criar em").fill(home)
            page.get_by_role("button", name="Criar projeto").click()
            expect(page.locator(".done")).to_contain_text("Projeto criado", timeout=60000)
            page.goto("about:blank")
            page.goto(address)
            expect(ui.get_by_role("tab", name="Personagem")).to_be_visible()
        python, web = os.path.join(home, "Em Python"), os.path.join(home, "Pronto", "browser")
        assert sorted(os.listdir(python)) == [".easytp.json", ".gitignore", "AGENTS.md", "CLAUDE.md", "README.md", "assets", "build.py", "check.py", "data", "main.py", "platformer.json", "requirements.txt", "src"], os.listdir(python)
        assert not [f for _, _, files in os.walk(python) for f in files if f.endswith((".tscn", ".gd", ".tres"))]
        for path in ("data/levels/level_4.json", "data/enemies/perseguidor.json", "data/traps/cola.json", "assets/sprites/corrida.png", "assets/audio/sfx/boing.wav"):
            assert os.path.isfile(os.path.join(python, *path.split("/"))), path
        assert sorted(os.listdir(web)) == [".github", "GODOT.txt", "README.md", "game.data.js", "game.js", "icon.png", "index.html", "manifest.json", "web-tests"], os.listdir(web)
        assert sorted(os.listdir(os.path.join(home, "Pronto"))) == [".easytp.json", "browser"], "a app não leva programas"
        with open(os.path.join(project, "export_presets.cfg"), encoding="utf-8") as file:
            assert file.read().count("platform=") == 5
        if SHOTS:  # para o correr depois num Windows a sério
            shutil.make_archive(os.path.join(SHOTS, f"{name}-pronto"), "zip", home, "Pronto")
        os.environ["SIMPLE"] = "1"
        out = run.play_pygame(python, os.path.join(SHOTS, "pygame") if SHOTS else "")
        assert "\nOK" in out, out[-3000:]
        play_web(browser, web, name)
        assert not errors, errors
        if os.environ.get("GODOT"):
            out = run.play(project, os.path.join(SHOTS, "game") if SHOTS else "")
            assert "\nOK" in out and "SCRIPT ERROR" not in out, "\n".join(line for line in out.splitlines() if not line.startswith(("ERROR: Tex", "   at:")))[-3000:]
        print(f"OK {name} {browser.version}", flush=True)
        browser.close()
        server.shutdown()


def languages(browser, address):
    """A língua do browser, a escolhida à mão, e uma que não temos."""
    context = browser.new_context(viewport={"width": 1366, "height": 820}, locale="es-ES")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(address)
    flat(page)
    choice = page.locator("#language")
    expect(page.get_by_role("tab", name="Personaje")).to_be_visible()
    assert page.evaluate("document.documentElement.lang") == "es"
    for code, tab, enemy in (("de", "Gegner", "Käfer"), ("fr", "Ennemis", "Scarabée"), ("en", "Enemies", "Beetle"), ("pt", "Inimigos", "Escaravelho")):
        with page.expect_navigation():
            choice.select_option(code)
        page.get_by_role("tab", name=tab).click()  # sem nada mudado, o exemplo também muda de língua
        expect(page.locator("main:not([hidden]) .side").get_by_role("button", name=enemy, exact=True)).to_be_visible()
        expect(choice).to_have_value(code)
    page.get_by_role("tab", name="Personagem").click()
    page.get_by_label("Corações", exact=True).fill("7")
    page.get_by_label("Corações", exact=True).press("Tab")
    with page.expect_navigation():
        choice.select_option("fr")  # logo a seguir, antes de se guardar sozinho
    expect(page.get_by_label("Cœurs", exact=True)).to_have_value("7")
    with page.expect_navigation():
        choice.select_option("")
    expect(page.get_by_role("tab", name="Personaje")).to_be_visible()
    context.close()
    for translator in (True, False):
        context = browser.new_context(locale="it-IT")
        context.add_init_script("""self.Translator = { availability: async () => "available", create: async ({ sourceLanguage: a, targetLanguage: b }) => ({ translate: async text => `${a}>${b} ${text}` }) };""" if translator else "delete self.Translator;")
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(address)
        flat(page)
        expect(page.get_by_role("tab", name="en>it Enemies" if translator else "Enemies", exact=True)).to_be_visible()
        context.close()
    assert not errors, errors


def site(playwright, name, folders=False):
    """O site próprio (making/site.mjs), sem o Easy Templates. LIVE=endereço usa o que já está publicado."""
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
        browser = launch(playwright, name)
        if not folders:
            tutorial(playwright, name, os.environ.get("LIVE") or f"http://127.0.0.1:{server.server_port}/")
            languages(browser, os.environ.get("LIVE") or f"http://127.0.0.1:{server.server_port}/")
        context = browser.new_context(viewport={"width": 1366, "height": 820}, locale="pt-PT", accept_downloads=True)
        context.add_init_script(FOLDER if folders else "delete window.showDirectoryPicker; delete window.showOpenFilePicker;")
        page = context.new_page()
        page.set_default_timeout(40000 if os.environ.get("LIVE") else 20000)
        errors = []
        page.on("pageerror", lambda e: errors.append(f"{e} {e.stack}"))
        page.on("console", lambda m: errors.append(m.text) if "SCRIPT ERROR" in m.text or "Failed loading" in m.text or "Security Policy" in m.text else None)
        page.goto(os.environ.get("LIVE") or f"http://127.0.0.1:{server.server_port}/")
        ui, picker = page, page.locator("dialog.host")
        flat(ui)

        def drop(*paths):
            expect(picker.locator(".drop")).to_be_visible()
            data = []
            for path in paths:
                with open(path, "rb") as file:
                    data.append([os.path.basename(path), list(file.read())])
            page.evaluate("""files => { const data = new DataTransfer(); for (const [name, bytes] of files) data.items.add(new File([new Uint8Array(bytes)], name));
              document.querySelector("dialog.host .drop").dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true })); }""", data)
        ui.get_by_role("button", name="Andar").first.click()
        ui.get_by_role("button", name="Trocar todas", exact=True).first.click()
        drop(picture(os.path.join(home, "corrida.png"), 40, 40, 3))
        ui.get_by_role("button", name="Usar").click()
        expect(ui.locator("main:not([hidden]) .frames button")).to_have_count(3)
        ui.get_by_role("tab", name="Sons").click()
        ui.get_by_label("Saltar", exact=True).select_option("+")
        drop(beep(os.path.join(home, "boing.wav")))
        expect(ui.get_by_label("Saltar", exact=True)).to_have_value("boing")
        if name != "webkit" or os.environ.get("CI"):
            ui.get_by_role("button", name="Experimentar").click()
            expect(ui.locator("#game-log")).to_contain_text("Setas", timeout=120000)
            page.wait_for_timeout(3000)
            colors = Image.open(io.BytesIO(ui.locator("#game-box iframe").screenshot())).convert("RGB").getcolors(1 << 24)
            assert len(colors) > 12, "o jogo está em branco"
            if SHOTS:
                page.screenshot(path=os.path.join(SHOTS, f"{name}-site.png"))
            ui.get_by_role("button", name="Voltar a editar").click()
        page.wait_for_timeout(4000)  # grava sozinho pouco depois, e o CI é lento
        page.reload()
        ui.get_by_role("tab", name="Sons").click()
        expect(ui.get_by_label("Saltar", exact=True)).to_have_value("boing")
        expect(ui.locator("dialog")).to_have_count(0)
        ui.get_by_role("button", name="Exportar").click()
        export(ui, "Já pronto a jogar" if folders else "Godot", ["Windows"])
        picker.get_by_label("Nome do projeto").fill("Do site")
        if folders:
            for text in ("Criado em", "Já existe"):
                picker.get_by_role("button", name="Escolher pasta e criar").click()
                expect(picker).to_contain_text(text)
            made = page.evaluate("""async () => { const root = await navigator.storage.getDirectory(), out = {};
              const walk = async (folder, path) => { for await (const [name, item] of folder.entries()) item.kind === "file" ? out[path + name] = (await item.getFile()).size : await walk(item, path + name + "/"); };
              await walk(root, ""); return out; }""")
            made = {path[path.index("Do site/") + 8:]: size for path, size in made.items() if "Do site/" in path}
            assert made["windows/Do site.exe"] == os.path.getsize(os.path.join(run.ROOT, "extras", "windows@ready", "windows", "{{nome}}.exe")) and made["windows/game/game.zip"] > 10000, made
            print(f"OK site em {name}, com pastas", flush=True)
            browser.close()
            return server.shutdown()
        with page.expect_download(timeout=60000) as download:
            page.get_by_role("button", name="Descarregar .zip").click()
        path = os.path.join(home, "site.zip")
        download.value.save_as(path)
        with zipfile.ZipFile(path) as file:
            assert file.testzip() is None
            for item in ("assets/sprites/corrida.png", "assets/audio/sfx/boing.wav"):
                with open(os.path.join(home, os.path.basename(item)), "rb") as original:
                    assert file.read(f"Do site/{item}") == original.read(), item
            file.extractall(os.path.join(home, "out"))
        # Abrir esse projeto: o browser não deixa ver os vizinhos, por isso pede-se os ficheiros
        picker.get_by_role("button", name="Fechar").click()
        ui.get_by_role("button", name="Abrir ou recomeçar").click()
        ui.get_by_role("button", name="Abrir um ficheiro").click()
        project = os.path.join(home, "out", "Do site")
        drop(os.path.join(project, "platformer.json"))
        expect(ui.locator("dialog .row")).to_have_count(2)
        ui.locator("dialog").get_by_role("button", name="Procurar").first.click()
        drop(os.path.join(project, "assets", "sprites", "corrida.png"), os.path.join(project, "assets", "audio", "sfx", "boing.wav"))
        expect(ui.locator("dialog")).to_have_count(0)
        # Um nível a partir da fotografia de um desenho
        before = page.evaluate("M().levels.length")
        ui.get_by_role("tab", name="Níveis").click()
        ui.locator("#from-drawing").click()
        drop(os.path.join(run.ROOT, "tests", "desenho.jpg"))
        expect(ui.locator(".sketch-row")).to_have_count(7, timeout=30000)
        expect(ui.get_by_label("inimigo", exact=True)).to_have_value("enemy:walker")
        ui.get_by_role("button", name="Fazer o nível").click()
        expect(ui.locator("dialog")).to_have_count(0)
        level = page.evaluate("(l => ({ n: M().levels.length, kinds: l.objects.map(o => o.type).sort().join(), wide: l.tiles.every(r => r.length === l.tiles[0].length), ground: l.tiles.at(-1).includes('#######') }))(M().levels.at(-1))")
        assert level == {"n": before + 1, "kinds": "coin,coin,coin,coin,coin,enemy,enemy,exit,player,trap", "wide": True, "ground": True}, level
        ui.get_by_role("button", name="Desfazer").click()
        assert page.evaluate("M().levels.length") == before
        # O que uma IA escreve: com erros diz quais são, e certo abre logo, com as imagens pedidas à pessoa
        def paste(text):
            page.reload()
            ui.get_by_role("button", name="Abrir ou recomeçar").click()
            ui.get_by_label("O texto do jogo").fill(text)
            ui.get_by_role("button", name="Abrir o texto colado").click()
        paste('{"levels": [{"map": ["P.o"]}], "heroi": 1}')
        expect(ui.get_by_label("O que está mal")).to_have_value(re.compile("recipe.heroi: não existe"))
        paste("{ name: x }")
        expect(ui.get_by_label("O que está mal")).to_have_value(re.compile("não é um JSON certo"))
        with open(os.path.join(run.ROOT, "FORMAT.md"), encoding="utf-8") as file:
            sample = re.search(r"```json\n.*?```", file.read(), re.S)[0]
        paste(f"Aqui está o jogo:\n\n{sample}\n\nBoa sorte!")
        expect(ui.locator("dialog")).to_have_count(0)
        ui.get_by_role("tab", name="Níveis").click()
        expect(ui.locator("#levels").get_by_label("Nome", exact=True)).to_have_value("The lake")
        page.wait_for_timeout(4000)  # grava sozinho pouco depois, e o CI é lento
        page.reload()  # o nome também fica guardado
        ui.get_by_role("button", name="Exportar").click()
        export(ui, "Godot", ["Windows"])
        expect(picker.get_by_label("Nome do projeto")).to_have_value("Thin Ice")
        paste(json.dumps({"player": {"image": "corrida.png", "frames": 3}}))
        ui.locator("dialog").get_by_role("button", name="Procurar").click()
        drop(os.path.join(home, "corrida.png"))
        expect(ui.locator("dialog")).to_have_count(0)
        ui.get_by_role("tab", name="Personagem").click()
        ui.get_by_role("button", name="Parado").first.click()
        expect(ui.locator("main:not([hidden]) .frames button")).to_have_count(3)
        if name == "webkit":  # o Playwright não consegue responder por nós aos pedidos de worklets
            errors = [e for e in errors if "Cross-origin script load denied" not in e and "apply a stylesheet" not in e]  # o estilo é o que ele põe para tirar fotografias
        assert not errors, errors
        if os.environ.get("GODOT"):
            os.environ["SIMPLE"] = "1"
            out = run.play(project, "")
            assert "\nOK" in out and "SCRIPT ERROR" not in out, "\n".join(line for line in out.splitlines() if not line.startswith(("ERROR: Tex", "   at:")))[-3000:]
        print(f"OK site em {name}", flush=True)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    started = time.time()
    with sync_playwright() as p:
        for browser_name in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
            if not os.environ.get("SITE"):
                main(p, browser_name)
            site(p, browser_name)
            if browser_name == "chromium" and not os.environ.get("LIVE"):
                site(p, browser_name, True)
    print(f"{time.time() - started:.0f} s")
