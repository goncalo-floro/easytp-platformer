"""Arranca o jogo: python main.py"""
try:
    import pygame  # noqa: F401
except ImportError:
    raise SystemExit("Falta o pygame. Instala-o com: python -m pip install -r requirements.txt")

from src.game import Game

NAME = "{{nome}}"

if __name__ == "__main__":
    Game(NAME).run()
