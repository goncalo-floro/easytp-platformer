"""Lê os ficheiros de data/. É lá que está o jogo: aqui em src/ está só o que o faz mexer."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Num .exe, o que se guarda fica ao lado dele.
SAVES = Path(sys.executable).parent if getattr(sys, "frozen", False) else ROOT
TILE = 16


def load(path):
    with open(ROOT / "data" / path, encoding="utf-8") as file:
        return json.load(file)


def load_all(folder):
    """{nome do ficheiro: conteúdo} de uma pasta de data/."""
    return {path.stem: load(f"{folder}/{path.name}") for path in sorted((ROOT / "data" / folder).glob("*.json"))}


def exists(path):
    return (ROOT / "data" / path).is_file()
