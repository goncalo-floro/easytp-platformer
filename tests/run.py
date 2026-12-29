"""Cria projetos com a ferramenta e joga-os no Godot e em Pygame. Uso: GODOT=caminho python tests/run.py [pasta para capturas]"""
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

from easy_templates import tools

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GODOT = os.environ.get("GODOT", "godot")
CASES = [
    ("Teste", {}),
    ('Gato no "deserto"', {"hero": "cat", "theme": "desert", "double-jump": True, "wall-jump": True, "jump": 4, "speed": 7.5, "language": "en", "lives": 5}),
    ("Neve", {"hero": "robot", "theme": "snow", "speed": 7}),
]


def godot(project, *args, before=(), **env):
    result = subprocess.run([*before, GODOT, *args, "--path", project], capture_output=True, text=True, encoding="utf-8", timeout=600, env={**os.environ, **env})
    return result.stdout + result.stderr


def play(project, shots=""):
    """Importa, junta o jogador automático e devolve o que ele escreveu."""
    out = godot(project, "--headless", "--import")
    with open(os.path.join(ROOT, "tests", "play.gd"), encoding="utf-8") as file, open(os.path.join(project, "play.gd"), "w", encoding="utf-8") as copy:
        copy.write(file.read())
    path = os.path.join(project, "project.godot")
    with open(path, encoding="utf-8") as file:
        text = file.read()
    with open(path, "w", encoding="utf-8") as file:
        file.write(text.replace("[autoload]\n", '[autoload]\n\nPlay="*res://play.gd"', 1))
    if shots:
        os.makedirs(shots, exist_ok=True)
        return out + godot(project, "--resolution", "1280x720", "--audio-driver", "Dummy", "--rendering-driver", "opengl3", "--fixed-fps", "60", "--quit-after", "40000",
                           before=("xvfb-run", "-a") if sys.platform == "linux" else (), SHOTS=os.path.abspath(shots))
    return out + godot(project, "--headless", "--fixed-fps", "60", "--quit-after", "40000", SHOTS="")


def play3d(project, shots=""):
    """Joga todos os caminhos que a ferramenta diz que existem, e experimenta as regras do jogo em 3D."""
    out = godot(project, "--headless", "--import")
    with open(os.path.join(project, "caminhos.json"), "w", encoding="utf-8") as file:
        file.write(subprocess.run(["node", os.path.join(ROOT, "tests", "path3d.mjs")], check=True, capture_output=True, text=True).stdout)
    shutil.copy(os.path.join(ROOT, "tests", "play3d.gd"), project)
    path = os.path.join(project, "project.godot")
    with open(path, encoding="utf-8") as file:
        text = file.read()
    out += godot(project, "--headless", "res://src/check.tscn")
    with open(path, "w", encoding="utf-8") as file:
        file.write(text.replace("[autoload]\n", '[autoload]\n\nPlay="*res://play3d.gd"', 1))
    return out + godot(project, "--headless", "--fixed-fps", "60")


def installed(folder):
    """O que o Easy Templates instala: o .zip que o GitHub faz, sem o que o .gitattributes tira. Devolve a pasta.

    Os ficheiros novos só contam depois de git add.
    """
    git = lambda *args: subprocess.run(["git", "-C", ROOT, *args], check=True, capture_output=True).stdout  # noqa: E731
    with zipfile.ZipFile(io.BytesIO(git("archive", "--worktree-attributes", "--format=zip", git("stash", "create").decode().strip() or "HEAD"))) as file:
        programs = [n for n in file.namelist() if n.lower().endswith((".exe", ".dll", ".so", ".dylib", ".msi", ".scr", ".bat", ".cmd", ".ps1", ".vbs", ".jar", ".apk"))]
        assert not programs, f"A lista de ferramentas não aceita programas: {programs}"
        file.extractall(folder)
    return folder


def play_pygame(project, shots=""):
    result = subprocess.run([sys.executable, os.path.join(ROOT, "tests", "play_pygame.py"), project, *([os.path.abspath(shots)] if shots else [])], capture_output=True, text=True, encoding="utf-8", timeout=600)
    return result.stdout + result.stderr


def main():
    failed = False
    only = os.environ.get("BASE")  # godot ou pygame, para testar só um
    with tempfile.TemporaryDirectory() as temp:
        source = installed(os.path.join(temp, "ferramenta"))
        tool = tools.read(source)
        for i, (name, options, base) in enumerate((n, o, b) for b in ("godot", "godot3d", "pygame") if only in (None, b) for n, o in CASES):
            project = tools.create(source, tool, temp, f"{name} {base}".replace('"', ""), "Um jogo de teste", base=base, options=options)["path"]
            out = {"godot": play, "godot3d": play3d, "pygame": play_pygame}[base](project, os.path.join(sys.argv[1], str(i)) if len(sys.argv) > 1 else "")
            problems = [line for line in out.splitlines() if re.search(r"SCRIPT ERROR|Parse Error|^ERROR|^Traceback|FALHOU", line) and "resources still in use" not in line and line != 'ERROR: Parameter "m" is null.']  # esse é do Godot 4.3 sem janela
            good = not problems and "\nOK" in out
            failed = failed or not good
            print(f"== {base}: {name} {json.dumps(options)}: {'OK' if good else 'FALHOU'}")
            print("\n".join(line for line in out.splitlines() if line.startswith("ok ")) if good else out[-5000:])
    sys.exit(failed)


if __name__ == "__main__":
    main()
