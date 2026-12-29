"""Confirma que os programas abrem e continuam abertos: o que se faz a partir do Pygame e, em Windows, o que já vai pronto. Uso: python tests/exe.py"""
import os
import subprocess
import sys
import tempfile
import time
import zipfile

import exports
import run
from easy_templates import tools

WINDOWS = os.name == "nt"
SHOTS = os.path.join(run.ROOT, "fotos")


def stays_open(path, cwd, *args, shot=None):
    program = subprocess.Popen([path, *args], cwd=cwd)  # noqa: S603
    try:
        program.wait(12)
        raise SystemExit(f"FALHOU: {path} fechou-se sozinho, com {program.returncode}")
    except subprocess.TimeoutExpired:
        if shot:
            from PIL import ImageGrab
            os.makedirs(SHOTS, exist_ok=True)
            picture = ImageGrab.grab()
            picture.save(os.path.join(SHOTS, shot))
            assert len(picture.convert("RGB").getcolors(1 << 24)) > 12, "o jogo está em branco"
    finally:
        program.kill()
        program.wait()


with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
    tool = tools.read(run.ROOT)
    project = tools.create(run.ROOT, tool, temp, "Olá Programa", base="pygame", options={"windows": True})["path"]
    if WINDOWS:  # como quem dá dois cliques
        subprocess.run(["cmd", "/c", os.path.join(project, "criar-exe.bat")], stdin=subprocess.DEVNULL, check=True, capture_output=True)
    else:
        subprocess.run([sys.executable, "build.py"], cwd=project, check=True, capture_output=True)
    stays_open(os.path.join(project, "dist", "Olá Programa", "Olá Programa" + (".exe" if WINDOWS else "")), temp)
    print("OK Pygame", flush=True)

    if WINDOWS:
        flat = "const m = Model.create('pt'); m.screens.main.elements[0].text = '{game}!'; m.screens.main.background = { ...m.screens.main.background, world: 'snow' }; console.log(JSON.stringify(Godot.build(m, { preview: true })))"
        solid = "const m = Model3D.create('pt'); m.screens.main.elements[0].text = '{game}!'; m.screens.main.background.world = 'snow'; console.log(JSON.stringify(Godot3D.build(m, { preview: true })))"
        for title, option, script in (("Olá Jogo", "windows", flat), ("Olá 3D", "windows3d", solid)):
            folder = os.path.join(tools.create(run.ROOT, tool, temp, title, base="ready", options={option: True})["path"], "windows")
            # O jogo da pessoa, com um título diferente do que o motor leva dentro.
            files = exports.node(script)
            with zipfile.ZipFile(os.path.join(folder, "game", "game.zip"), "w") as file:
                for path, text in files.items():
                    file.writestr(path, text)
            log = os.path.join(temp, f"{option}.txt")
            stays_open(os.path.join(folder, f"{title}.exe"), temp, "--rendering-driver", "opengl3_angle", "--log-file", log, shot=f"{option}.png")
            time.sleep(1)
            with open(log, encoding="utf-8", errors="replace") as file:
                text = file.read()
            print(text)
            assert "SCRIPT ERROR" not in text and "Failed loading" not in text and "is_null" not in text, text
            print(f"OK {title}, pronto a jogar", flush=True)
