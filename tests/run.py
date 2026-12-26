"""Cria projetos com a ferramenta e joga-os no Godot e em Pygame. Uso: GODOT=caminho python tests/run.py [pasta para capturas]"""
import json
import os
import re
import subprocess
import sys
import tempfile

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


def play_pygame(project, shots=""):
    result = subprocess.run([sys.executable, os.path.join(ROOT, "tests", "play_pygame.py"), project, *([os.path.abspath(shots)] if shots else [])], capture_output=True, text=True, encoding="utf-8", timeout=600)
    return result.stdout + result.stderr


def main():
    tool = tools.read(ROOT)
    failed = False
    only = os.environ.get("BASE")  # godot ou pygame, para testar só um
    with tempfile.TemporaryDirectory() as temp:
        for i, (name, options, base) in enumerate((n, o, b) for b in ("godot", "pygame") if only in (None, b) for n, o in CASES):
            project = tools.create(ROOT, tool, temp, f"{name} {base}".replace('"', ""), "Um jogo de teste", base=base, options=options)["path"]
            out = (play if base == "godot" else play_pygame)(project, os.path.join(sys.argv[1], str(i)) if len(sys.argv) > 1 else "")
            problems = [line for line in out.splitlines() if re.search(r"SCRIPT ERROR|Parse Error|^ERROR|^Traceback|FALHOU", line) and "resources still in use" not in line]
            good = not problems and "\nOK" in out
            failed = failed or not good
            print(f"== {base}: {name} {json.dumps(options)}: {'OK' if good else 'FALHOU'}")
            print("\n".join(line for line in out.splitlines() if line.startswith("ok ")) if good else out[-5000:])
    sys.exit(failed)


if __name__ == "__main__":
    main()
