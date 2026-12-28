"""Exporta o jogo para a web, para se experimentar dentro da interface. Uso: GODOT=caminho python making/engine.py

Precisa do Easy Templates e dos export templates web (nothreads) da mesma versão do Godot.
"""
import gzip
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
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


def main():
    with tempfile.TemporaryDirectory() as temp:
        project = tools.create(ROOT, tools.read(ROOT), temp, "Platformer")["path"]
        shutil.copy(os.path.join(ROOT, "making", "preview.gd"), project)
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
    big = ["godot.js", "godot.pck", "godot.wasm.gz"]  # não cabem num plugin, que os descarrega e confirma com isto
    with open(os.path.join(OUT, "sha256.json"), "w", encoding="utf-8") as file:
        hashes = {name: hashlib.sha256(pathlib.Path(OUT, name).read_bytes()).hexdigest() for name in big}
        file.write(json.dumps(hashes, indent=2) + "\n")
    for name in sorted(os.listdir(OUT)):
        print(name, os.path.getsize(os.path.join(OUT, name)))


if __name__ == "__main__":
    main()
