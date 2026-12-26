"""Faz o programa como diz o README do jogo em Pygame, e confirma que abre e continua aberto. Uso: python tests/exe.py"""
import os
import subprocess
import sys
import tempfile

import run
from easy_templates import tools

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
    project = tools.create(run.ROOT, tools.read(run.ROOT), temp, "Programa", base="pygame")["path"]
    with open(os.path.join(project, "README.md"), encoding="utf-8") as file:
        line = next(line for line in file if line.startswith("python -m PyInstaller"))
    subprocess.run(line.strip().replace("python", f'"{sys.executable}"', 1), cwd=project, shell=True, check=True, capture_output=True)
    program = subprocess.Popen([os.path.join(project, "dist", "main", "main" + (".exe" if os.name == "nt" else ""))], cwd=temp)
    try:
        program.wait(8)
        raise SystemExit(f"FALHOU: fechou-se sozinho, com {program.returncode}")
    except subprocess.TimeoutExpired:
        print("OK")
    finally:
        program.kill()
        program.wait()
