"""Exporta um projeto do Godot para as plataformas pedidas, com o que a ferramenta lá deixou pronto. Uso: GODOT=caminho python tests/exports.py windows linux mac web android

Precisa dos modelos de exportação do Godot e, para Android, do SDK.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import zipfile

import run
from easy_templates import tools


def node(script, *args):
    """Corre um bocado da interface sem browser."""
    names = json.dumps([os.path.join(run.ROOT, "ui", f"{n}.js") for n in ("tileset", "model", "figures", "model3d", "godot", "godot3d", "targets")])
    return json.loads(subprocess.run(["node", "-e", f"for (const n of {names}) require(n); {script}", *args], capture_output=True, text=True, encoding="utf-8", check=True).stdout)


def main():
    three = "3d" in sys.argv  # o jogo em 3D
    platforms = [p for p in sys.argv[1:] if p != "3d"]
    files = node("console.log(JSON.stringify(Targets.presets(process.argv.slice(1))))", *platforms)
    with tempfile.TemporaryDirectory() as temp:
        project = tools.create(run.ROOT, tools.read(run.ROOT), temp, "O meu jogo", base="godot3d" if three else "godot", files=files)["path"]
        run.godot(project, "--headless", "--import")
        for name, path in re.findall(r'\nname="(.+?)".*?export_path="(.+?)"', files["export_presets.cfg"], re.S):
            out = run.godot(project, "--headless", "--export-debug" if name == "Android" else "--export-release", name)
            target = os.path.join(project, *path.split("/"))
            if not os.path.isfile(target) or re.search(r"^(SCRIPT )?ERROR", out, re.M):
                raise SystemExit(f"FALHOU: {name}\n{out[-4000:]}")
            if path.endswith((".apk", ".zip")):
                assert zipfile.ZipFile(target).testzip() is None
            if name == "Linux":
                played = subprocess.run([target, "--headless", "--quit-after", "300"], capture_output=True, text=True, timeout=60)
                assert played.returncode == 0 and "ERROR" not in played.stderr, played.stderr
            print(f"OK {name}: {os.path.getsize(target) / 1e6:.0f} MB", flush=True)


if __name__ == "__main__":
    main()
