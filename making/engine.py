"""Exporta o jogo para a web, para se experimentar dentro da interface. Uso: GODOT=caminho python making/engine.py [packs | 3d]

Precisa do Easy Templates e dos export templates web (nothreads) da mesma versão do Godot.
"""
import gzip
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

from easy_templates import tools

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "ui", "engine")
GODOT = os.environ.get("GODOT", "godot")
PRESET = """[preset.0]

name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
export_path="out/godot.html"

[preset.0.options]

variant/extensions_support=false
variant/thread_support=false
vram_texture_compression/for_desktop=false
vram_texture_compression/for_mobile=false
html/export_icon=false
"""


def prepare(base, temp):
    """O projeto de exemplo, pronto a que o jogo da pessoa fique por cima dele."""
    project = tools.create(ROOT, tools.read(ROOT), temp, "Platformer", base=base)["path"]
    shutil.copy(os.path.join(ROOT, "making", "preview.gd"), project)
    shutil.copy(os.path.join(ROOT, "making", "film3d.gd" if base == "godot3d" else "film.gd"), os.path.join(project, "film.gd"))
    path = os.path.join(project, "project.godot")
    with open(path, encoding="utf-8") as file:
        text = file.read()
    text = text.replace("[autoload]\n", '[autoload]\n\nPreview="*res://preview.gd"', 1)
    text += "\n[editor]\n\nexport/convert_text_resources_to_binary=false\n"  # para o jogo da pessoa poder ficar por cima
    with open(path, "w", encoding="utf-8") as file:
        file.write(text)
    for level in pathlib.Path(project, "src", "levels").glob("level_*.tscn"):  # senão, a saída do último nível da pessoa ia parar a um do exemplo
        if level.stem != "level_1":
            level.unlink()
    with open(os.path.join(project, "export_presets.cfg"), "w", encoding="utf-8") as file:
        file.write(PRESET)
    os.mkdir(os.path.join(project, "out"))
    open(os.path.join(project, "out", ".gdignore"), "w").close()
    subprocess.run([GODOT, "--headless", "--path", project, "--import"], check=True, capture_output=True)
    return project


def pack(kind=""):
    """Só os ficheiros do jogo de exemplo, sem o motor: kind é "" ou "3d", e os dois correm no mesmo motor."""
    with tempfile.TemporaryDirectory() as temp:
        name = f"godot{kind}.pck"
        project = prepare("godot" + kind, temp)
        result = subprocess.run([GODOT, "--headless", "--path", project, "--export-pack", "Web", "out/" + name], capture_output=True, text=True)
        made = os.path.join(project, "out", name)
        if not os.path.exists(made):
            raise SystemExit(result.stdout + result.stderr)
        shutil.copy(made, OUT)
        shutil.copy(made, os.path.join(ROOT, "extras", f"windows{kind}@ready", "windows", "{{nome}}.pck"))


def packs(*kinds):
    for kind in kinds:
        pack(kind)
    subprocess.run(["node", os.path.join(ROOT, "making", "build.mjs"), "--engine"], check=True)  # fica escrito de que versão foi feito


def main():
    with tempfile.TemporaryDirectory() as temp:
        project = prepare("godot", temp)
        result = subprocess.run([GODOT, "--headless", "--path", project, "--export-release", "Web"], capture_output=True, text=True)
        if not os.path.exists(os.path.join(project, "out", "godot.pck")):
            raise SystemExit(result.stdout + result.stderr)
        shutil.rmtree(OUT, ignore_errors=True)
        os.makedirs(OUT)
        for name in os.listdir(os.path.join(project, "out")):
            if name.endswith((".js", ".pck")):
                shutil.copy(os.path.join(project, "out", name), OUT)
        shutil.copy(os.path.join(OUT, "godot.pck"), os.path.join(ROOT, "extras", "windows@ready", "windows", "{{nome}}.pck"))
        # Comprimido, porque são 40 MB. A interface descomprime-o.
        with open(os.path.join(project, "out", "godot.wasm"), "rb") as file, open(os.path.join(OUT, "godot.wasm.gz"), "wb") as out:
            out.write(gzip.compress(file.read(), 9, mtime=0))
    packs("3d")
    hashes()


def hashes():
    big = ["godot.js", "godot.pck", "godot3d.pck", "godot.wasm.gz"]  # não cabem num plugin, que os descarrega e confirma com isto
    with open(os.path.join(OUT, "sha256.json"), "w", encoding="utf-8") as file:
        found = {name: hashlib.sha256(pathlib.Path(OUT, name).read_bytes()).hexdigest() for name in big}
        file.write(json.dumps(found, indent=2) + "\n")
    for name in sorted(os.listdir(OUT)):
        print(name, os.path.getsize(os.path.join(OUT, name)))


if __name__ == "__main__":
    if "3d" in sys.argv:
        packs("3d")
        hashes()
    elif "packs" in sys.argv:  # só os jogos, que não precisam dos export templates. O motor fica como está
        packs("", "3d")
        hashes()
    else:
        main()
