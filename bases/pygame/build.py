"""Faz um programa para dares a quem não tem o Python. Uso: python build.py

Cada sistema só faz programas para si próprio: o .exe tem de se fazer no Windows.
"""
import importlib.util
import os
import subprocess
import sys

NAME = "{{nome}}"
HERE = os.path.dirname(os.path.abspath(__file__))

if __name__ == "__main__":
    if not importlib.util.find_spec("PyInstaller"):
        subprocess.run([sys.executable, "-m", "pip", "install", "pyinstaller"], check=True)
    icon = ["--icon", "assets/icon.png"] if importlib.util.find_spec("PIL") else []  # o PyInstaller precisa do Pillow para o converter
    subprocess.run([sys.executable, "-m", "PyInstaller", "--noconsole", "--noconfirm", "--name", NAME, *icon,
                    "--add-data", "assets:assets", "--add-data", "data:data", "main.py"], check=True, cwd=HERE)
    print("\nPronto. Está em " + os.path.join(HERE, "dist", NAME) + "\nPara o dares a alguém, manda essa pasta toda.")
