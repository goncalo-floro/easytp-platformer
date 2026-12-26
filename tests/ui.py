"""Usa a interface dentro do Easy Templates, como uma pessoa. Uso: python tests/ui.py [chromium firefox webkit] (precisa do Playwright)

Com GODOT=caminho, joga também o projeto que a interface criou.
"""
import os
import sys
import tempfile
import threading

from easy_templates.server import make_server
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run  # noqa: E402

SHOTS = os.environ.get("SHOTS")
# O mesmo jogador simples de play.gd, mas no "Experimentar" da interface.
FINISH = """n => {
  const play = new Play(Levels.EXAMPLES[n], { lives: 3, speed: 7, jump: 3, doubleJump: false }), keys = { right: true };
  for (let i = 0; i < 6000 && !play.over; i++) {
    const x = Math.floor(play.x / 16), y = Math.floor((play.y - 4) / 16), at = (a, b) => play.map[b]?.[a] ?? ".";
    const ground = play.onFloor(), gap = [1, 2, 3, 4].every(d => ".oF^".includes(at(x + 1, y + d)) || y + d > 11), wall = at(x + 1, y) === "#";
    const danger = play.enemies.some(e => e.x > play.x && e.x < play.x + 34 && Math.abs(e.y - play.y) < 24) || at(x + 1, y) === "^" || at(x + 2, y) === "^";
    if (ground && (gap || wall || danger)) keys.jump = !(play.held && play.vy >= 0); else if (play.vy > 0 || ground) keys.jump = false;
    play.step(keys);
  }
  return [play.over, play.lives];
}"""


def main(playwright, name):
    with tempfile.TemporaryDirectory() as temp:
        home = os.path.realpath(temp)
        server = make_server(0, os.path.join(home, "mine"), os.path.join(home, "tools"))
        server.tools.install({"kind": "folder", "path": run.ROOT})
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = getattr(playwright, name).launch()
        page = browser.new_page(viewport={"width": 1280, "height": 860}, locale="pt-PT")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        shot = lambda n: SHOTS and page.screenshot(path=os.path.join(SHOTS, n + ".png"))  # noqa: E731
        page.goto(f"http://127.0.0.1:{server.server_port}/#ferramenta-platformer")
        ui = page.frame_locator("iframe.tool")
        frame = page.locator("iframe.tool").element_handle().content_frame()

        # Boneco, mundo e regras
        expect(ui.get_by_role("radio", name="Rebento")).to_be_visible()
        page.wait_for_timeout(500)
        shot("look")
        ui.get_by_role("radio", name="Gato").click()
        ui.get_by_role("radio", name="Neve").click()
        ui.get_by_label("Salto duplo").check()
        ui.get_by_label("Vidas").fill("5")
        page.wait_for_timeout(300)
        shot("look2")

        # Níveis: apagar um, fazer outro, desenhar com o rato e com o teclado
        ui.get_by_role("tab", name="Níveis").click()
        page.wait_for_timeout(300)
        shot("levels")
        for n in range(2):
            assert frame.evaluate(FINISH, n)[0] == "won", f"o nível {n + 1} não se passa na interface"
        ui.get_by_role("button", name="Nível 2").click()
        ui.get_by_role("button", name="Apagar nível").click()
        ui.get_by_role("button", name="Apagar mesmo?").click()
        expect(ui.get_by_role("button", name="Nível 2")).to_have_count(0)
        ui.get_by_role("button", name="Novo nível").click()
        level = ui.locator("#map")
        cell = lambda x, y: {"x": (x + 0.5) * level.bounding_box()["height"] / 12, "y": (y + 0.5) * level.bounding_box()["height"] / 12}  # noqa: E731
        ui.get_by_role("radio", name="Moeda").click()
        level.click(position=cell(5, 9))
        ui.get_by_role("radio", name="Começo").click()
        level.click(position=cell(3, 9))
        ui.get_by_role("radio", name="Borracha").click()
        a, b, box = cell(10, 10), cell(11, 11), level.bounding_box()
        page.mouse.move(box["x"] + a["x"], box["y"] + a["y"])
        page.mouse.down()
        page.mouse.move(box["x"] + b["x"], box["y"] + a["y"])
        page.mouse.move(box["x"] + b["x"], box["y"] + b["y"])
        page.mouse.move(box["x"] + a["x"], box["y"] + b["y"])
        page.mouse.up()
        rows = frame.evaluate("map()")
        assert rows[9][:6] == "...P.o" and rows[10][8:14] == "##..##" and rows[11][8:14] == "##..##", rows
        ui.get_by_role("radio", name="Meta").click()
        ui.get_by_role("radio", name="Borracha").click()
        goal = rows[9].index("F")
        frame.evaluate("x => { state.cursor = [x, 9]; }", goal)
        level.press("Space")
        expect(ui.locator("#problem")).to_have_text("Nível 2: falta a meta.")
        expect(ui.locator("#create")).to_be_disabled()
        ui.get_by_role("button", name="Desfazer").click()
        expect(ui.locator("#problem")).to_have_text("")
        shot("draw")

        # Experimentar
        ui.get_by_role("button", name="Experimentar").click()
        page.keyboard.down("ArrowRight")
        page.wait_for_timeout(700)
        shot("play")
        assert frame.evaluate("state.play.x") > 60
        page.keyboard.up("ArrowRight")
        ui.get_by_role("button", name="Voltar a desenhar").click()

        # Criar, com uma imagem da pessoa
        ui.get_by_role("tab", name="Boneco e mundo").click()
        ui.get_by_label("Usar uma imagem minha").set_input_files(os.path.join(run.ROOT, "common", "assets", "sprites", "heart.png"))
        expect(ui.get_by_role("radio", name="A minha")).to_be_checked()
        ui.get_by_role("button", name="Criar projeto").click()
        page.get_by_label("Nome do projeto").fill("Feito na interface")
        page.get_by_label("Criar em").fill(home)
        page.get_by_role("button", name="Criar projeto").click()
        expect(page.locator(".done")).to_contain_text("Projeto criado")
        project = os.path.join(home, "Feito na interface")
        assert sorted(os.listdir(os.path.join(project, "src", "levels"))) == ["background.tscn", "level.gd", "level_1.tscn", "level_2.tscn", "tiles.tres"]
        assert not errors, errors
        if os.environ.get("GODOT"):
            out = run.play(project, os.path.join(SHOTS, "game") if SHOTS else "")
            assert "\nOK" in out and "ERROR: Fail" not in out, out[-3000:]
        print(f"OK {name} {browser.version}", flush=True)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    with sync_playwright() as p:
        for browser_name in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
            main(p, browser_name)
