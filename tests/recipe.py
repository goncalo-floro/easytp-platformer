"""Cria jogos a partir de uma descrição, como RECIPE.md ensina, e joga-os. Uso: [GODOT=caminho] python tests/recipe.py"""
import base64
import hashlib
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import wave

from PIL import Image

import run
from easy_templates import tools

GAME = os.path.join(run.ROOT, "game.mjs")


def game(*args, ok=True, cwd=None):
    result = subprocess.run(["node", GAME, *args], capture_output=True, text=True, encoding="utf-8", cwd=cwd, env={**os.environ, "LC_ALL": "pt_PT.UTF-8"})
    out = result.stdout + result.stderr
    assert (result.returncode == 0) == ok, out
    return out


def save(path, value):
    with open(path, "w", encoding="utf-8") as file:
        json.dump(value, file)
    return path


def check(project, base):
    if base == "pygame":
        out = subprocess.run([sys.executable, "check.py"], cwd=project, capture_output=True, text=True, encoding="utf-8")
        assert out.returncode == 0, out.stdout + out.stderr
    elif os.environ.get("GODOT"):
        run.godot(project, "--headless", "--import")
        out = run.godot(project, "--headless", "--fixed-fps", "60", "res://src/check.tscn")
        assert "OK: " in out and "ERROR" not in out, out[-3000:]


def same_as_easy_templates():
    """O projeto montado aqui é igual ao que o Easy Templates monta."""
    script = """const { skeleton } = await import(process.argv[1]), [base, options] = JSON.parse(process.argv[2]);
      console.log(JSON.stringify(Object.fromEntries(Object.entries(skeleton(base, options, "Olá Jogo", 'um "teste"')).map(([k, v]) => [k, v.toString("base64")]))));"""
    tool = tools.read(run.ROOT)
    for base, options in (("godot", {"hero": "cat", "jump": 4, "double-jump": True}), ("pygame", {"language": "en", "windows": True, "theme": "snow"}), ("ready", {"windows": True, "web": True, "tests": True, "hero": "robot"})):
        there = tools.plan(run.ROOT, tool, "Olá Jogo", 'um "teste"', base=base, options=options)
        here = json.loads(subprocess.run(["node", "--input-type=module", "-e", script, pathlib.Path(GAME).as_uri(), json.dumps([base, options])], capture_output=True, text=True, check=True).stdout)
        assert set(there) == set(here), set(there) ^ set(here)
        for path, data in there.items():
            mine = base64.b64decode(here[path])
            assert mine == data or path == ".easytp.json" and json.loads(mine) == json.loads(data), path
    print("OK igual ao Easy Templates")


def main():
    same_as_easy_templates()
    with tempfile.TemporaryDirectory() as temp:
        art = os.path.join(temp, "arte")
        os.mkdir(art)
        for name, mode in (("cores.png", "RGBA"), ("paleta.png", "P"), ("foto.jpg", "RGB")):
            sheet = Image.new("RGBA", (96, 24))
            for i in range(4):
                sheet.paste((60 * i, 200, 90, 255), (i * 24 + 4, 4 + i, i * 24 + 20, 24))
            sheet.convert(mode).save(os.path.join(art, name))
        with wave.open(os.path.join(art, "som.wav"), "wb") as file:
            file.setparams((1, 2, 22050, 0, "NONE", ""))
            file.writeframes(bytes(4000))
        # O exemplo do guia tem de funcionar, tal como está escrito.
        with open(os.path.join(run.ROOT, "RECIPE.md"), encoding="utf-8") as file:
            example = json.loads(re.search(r"```json\n(\{.*?\n\})\n```", file.read(), re.S)[1])
        full = {"name": "Tudo", "smooth": True, "checkpoint": {"image": "arte/cores.png", "frames": 4}, "language": "en", "hero": "robot", "texts": {"won": "Escaped!"}, "player": {"health": 5, "wall_jump": True, "size": 1.2, "anims": {"win": {"image": "arte/foto.jpg", "frames": 4, "from": 1, "to": 2}}, "moves": {
                    "dash": None, "uppercut": {"key": "L", "where": "ground", "anim": {"image": "arte/cores.png", "frames": 4, "fps": 12}, "effects": {"1": {"hitbox": [4, -26, 18, 26], "damage": 2, "velocity": [0, -200], "particles": "faisca", "sound": "arte/som.wav"}, "2": {"projectile": "bola", "at": [10, -8]}}}}},
                "enemies": {"rato": {"image": "arte/paleta.png", "frames": 4, "behaviour": "chase", "contact": {"stun": 0.5}}, "walker": {"health": 3}, "chefe": {"from": "king", "phases": 2, "moves": {"spit": {"phase": 1}}}},
                "particles": {"neve": {"amount": 30, "life": 4, "angle": -90}, "faisca": {"from": "shards", "image": "arte/cores.png", "on": ["land", "run"]}, "ice": None}, "projectiles": {"bola": {"from": "seed", "trail": "neve", "bounces": 2, "impact": {"slow": 1}}}, "traps": {"fogo": {"image": "arte/cores.png", "frames": 4, "time_on": 1, "impact": {"damage": 2}}}, "props": {"mesa": {"solid": "top"}},
                "worlds": {"noite": {"from": "snow", "name": "Noite"}}, "world": "noite", "coin": {"size": 1.5}, "sounds": {"jump": {"file": "arte/som.wav", "volume": 0.5}}, "screens": {"main": {"music": "arte/som.wav"}, "won": {"color": "#224466"}}, "style": {"radius": 4}, "keys": {"jump": "W"},
                "levels": [{"legend": {"r": "rato", "z": {"use": "fogo", "delay": 0.5}, "m": "mesa", "F": {"use": "exit", "to": "end"}}, "particles": "neve", "env": {"wind": [5, 0]}, "zones": [{"x": 2, "y": 0, "w": 3, "h": 2, "env": {"gravity": 0.5}}], "map": [".P..o..m....r.C.z..B..F.", "#" * 24]}]}
        for recipe in (example, full, {}):
            source = save(os.path.join(temp, "recipe.json"), recipe)
            assert "OK" in game("check", source)
            for base in ("godot", "pygame"):
                project = game("new", source, temp, "--base", base, "--name", f"{recipe.get('name', 'Vazio')} {base}").strip().splitlines()[0]
                check(project, base)
                levels = os.path.join(project, "src" if base == "godot" else "data", "levels")
                assert len([n for n in os.listdir(levels) if n.startswith("level_")]) == len(recipe.get("levels", "123")), os.listdir(levels)  # nada do exemplo
                # Continuar a partir da cópia que ficou no projeto, noutro sítio qualquer.
                moved = shutil.move(project, os.path.join(temp, "outro " + os.path.basename(project)))
                with open(os.path.join(moved, "recipe.json"), encoding="utf-8") as file:
                    inside = json.load(file)
                if inside.get("levels"):
                    inside["levels"] = inside["levels"] * 2
                    save(os.path.join(moved, "recipe.json"), inside)
                with open(os.path.join(moved, "README.md"), "a", encoding="utf-8") as file:
                    file.write("meu")
                game("update", "recipe.json", cwd=moved)
                check(moved, base)
                with open(os.path.join(moved, "README.md"), encoding="utf-8") as file:
                    assert file.read().endswith("meu")
                folder = os.path.join(moved, "src" if base == "godot" else "data", "levels")
                assert os.path.isfile(os.path.join(folder, "level_2." + ("tscn" if base == "godot" else "json")))
                if inside.get("levels"):
                    save(os.path.join(moved, "recipe.json"), {**inside, "levels": inside["levels"][:1]})
                    game("update", "recipe.json", cwd=moved)
                    assert not os.path.isfile(os.path.join(folder, "level_2." + ("tscn" if base == "godot" else "json")))
                    check(moved, base)
            print(f"OK {recipe.get('name', 'sem nada')}", flush=True)
        full["player"].pop("anims")  # aqui as imagens têm de ser PNG
        source = save(os.path.join(temp, "recipe.json"), full)
        ready = game("new", source, temp, "--base", "ready", "--for", "windows,web", "--name", "Pronto").splitlines()[0]
        assert os.path.getsize(os.path.join(ready, "browser", "game.data.js")) > 5_000_000 and os.path.isfile(os.path.join(ready, "windows", "Pronto.exe"))
        with open(os.path.join(ready, "browser", "web-tests", "tests.json"), encoding="utf-8") as file:
            assert json.load(file)["tests"][0]["do"] == ["open /", "gone #message"]  # leva os testes
        bare = game("new", source, temp, "--base", "ready", "--no-tests", "--name", "Sem testes").splitlines()[0]
        assert not os.path.exists(os.path.join(bare, "browser", "web-tests")) and not os.path.exists(os.path.join(bare, "browser", ".github"))
        if os.environ.get("BROWSER"):
            from playwright.sync_api import sync_playwright

            import ui
            with sync_playwright() as playwright:
                ui.play_web(ui.launch(playwright, "chromium"), os.path.join(ready, "browser"), "firefox")
        assert "Já existe" in game("new", source, temp, "--base", "ready", "--name", "Pronto", ok=False)
        for recipe, text in (({"hero": "cao"}, "hero"), ({"player": {"jumpp": 1}}, "player.jumpp"), ({"player": {"jump": "alto"}}, "player.jump"), ({"enemies": {"x": {"from": "y"}}}, "enemies.x.from"), ({"enemies": {"x": {"image": "nada.png"}}}, "nada.png"),
                             ({"levels": [{"map": [".P.?", "####"]}]}, "“?” (linha 1, coluna 4)"), ({"levels": [{"map": [".P..", "####"]}]}, "falta um F"), ({"levels": [{"map": ["F...", "####"]}]}, "um P"), ({"levels": []}, "levels"), ({"smooth": 1}, "smooth"), ({"particles": {"x": {"on": ["voar"]}}}, "particles.x.on"), ({"particles": {"x": {"color": "azul"}}}, "particles.x.color"), ({"projectiles": {"seed": {"trail": "nada"}}}, "seed.trail"), ({"player": {"moves": {"attack": {"phase": 2}}}}, "attack.phase"), ({"texts": None}, ""), ({"player": {"moves": {"a": {"effects": {"9": {}}}}}}, "effects.9"),
                             ([], "objeto"), ({"levels": [None]}, "levels[0]"), ({"levels": [{"map": [".P.F", "####"], "zones": [{}]}]}, "zones[0]")):
            out = game("check", save(os.path.join(temp, "recipe.json"), recipe), ok=recipe == {"texts": None})
            assert text in out and "at file" not in out, (recipe, out)
        out = game("check", save(os.path.join(temp, "recipe.json"), {"levels": [{"map": [".P................F.", "###..............###"]}]}))
        assert "não se consegue chegar à saída" in out, out
        with open(os.path.join(temp, "sinais.json"), "w", encoding="utf-8-sig") as file:  # com a marca que o Bloco de Notas põe
            json.dump({"name": "Fase 2: O Regresso?", "levels": [{"map": [".P...F", "######"]}]}, file)
        assert game("new", os.path.join(temp, "sinais.json"), temp, "--base", "pygame").splitlines()[-1].endswith("Fase 2 O Regresso")
        print("OK erros")
        here = os.path.dirname(os.path.abspath(__file__))
        drawn = os.path.join(temp, "drawn.json")
        out = game("draw", os.path.join(here, "desenho.jpg"), drawn, "--name", "Desenhado")
        with open(drawn, encoding="utf-8") as file:
            rows = "".join(json.load(file)["levels"][0]["map"])
        assert [rows.count(c) for c in "PFow^"] == [1, 1, 5, 2, 1] and "aviso" not in out, out
        assert "Já existe" in game("draw", os.path.join(here, "desenho.jpg"), drawn, ok=False)
        made = game("new", drawn, temp, "--base", "ready").splitlines()[0]
        assert "Dá para apanhar tudo" in out, out
        if os.environ.get("CHROMIUM"):
            assert game("try", made).startswith("OK"), made
            page = os.path.join(made, "browser", "game.data.js")
            os.rename(page, page + "x")
            assert "Falta o game.data.js" in game("try", made, ok=False)
        # Do desenho ao jogo num comando só, e na língua do desenho. Depois muda-se a descrição que ficou lá dentro.
        out = game("new", os.path.join(here, "desenho.jpg"), temp, "--base", "ready")
        whole = os.path.join(temp, "Jogo do desenho")
        assert "Dá para apanhar tudo" in out and whole in out, out
        own = os.path.join(whole, "recipe.json")
        with open(own, encoding="utf-8") as file:
            recipe = json.load(file)
        assert recipe["language"] == "pt" and os.path.isfile(os.path.join(whole, "browser", "web-tests", "run.mjs"))
        with open(os.path.join(whole, "browser", "game.data.js"), "rb") as file:
            before = file.read()
        assert "3 ficheiros escritos" in game("update", save(own, {**recipe, "player": {"health": 5}}), whole)
        with open(os.path.join(whole, "browser", "game.data.js"), "rb") as file:
            assert file.read() != before
        # O motor não pode trazer níveis do exemplo: a saída do último nível da pessoa ia lá parar
        with open(os.path.join(run.ROOT, "ui", "engine", "godot.pck"), "rb") as file:
            assert b"level_2" not in file.read()
        # O plugin não leva os ficheiros grandes do motor: descarrega-os, e só aceita os certos
        with open(os.path.join(run.ROOT, "ui", "engine", "sha256.json"), encoding="utf-8") as file:
            for name, wanted in json.load(file).items():
                with open(os.path.join(run.ROOT, "ui", "engine", name), "rb") as data:
                    raw = data.read()
                    raw = raw.replace(b"\r\n", b"\n") if name.endswith(".js") else raw  # o git em Windows muda os fins de linha
                    assert hashlib.sha256(raw).hexdigest() == wanted, name
        print("OK desenho")


if __name__ == "__main__":
    main()
