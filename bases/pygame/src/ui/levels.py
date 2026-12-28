"""Escolher por que nível se começa, entre aqueles a que já se chegou. Aparece ao carregar em Jogar."""
import pygame

from .. import data
from .screen import Screen
from .widgets import Button

ROW, SIDE = 7, 32


class LevelButton(Button):
    def __init__(self, screen, info, number):
        super().__init__(screen, info)
        self.number = number
        self._enabled = number <= screen.game.reached()


class Levels(Screen):
    def __init__(self, game):
        super().__init__(game, "levels", music=False, info={"background": {"kind": "color", "color": "#1a1324", "dim": 0}, "music": None, "sound": "", "elements": []})
        count = game.count_levels()
        columns, rows = min(count, ROW), -(-count // ROW)
        high = min(24, 96 // rows - 4)  # com muitos níveis, os botões ficam mais baixos
        left = 160 - (columns * (SIDE + 4) - 4) / 2
        for i in range(count):
            place = {"x": left + i % ROW * (SIDE + 4), "y": 46 + i // ROW * (high + 4), "w": SIDE, "h": high}
            self.widgets.append(LevelButton(self, {**place, "text": str(i + 1), "size": 10, "action": f"level {i + 1}"}, i + 1))
        self.widgets.append(Button(self, {"x": 12, "y": 146, "w": 28, "h": 22, "text": "<", "size": 10, "action": "back"}))
        self.chosen = self.widgets[game.reached() - 1]
        self._titles = [data.load(f"levels/level_{i + 1}.json")["title"] for i in range(count)]

    def read(self, event, code):
        """Para cima e para baixo muda de linha."""
        number = getattr(self.chosen, "number", None)
        for side, codes in ((-ROW, (("key", pygame.K_UP), ("button", 11))), (ROW, (("key", pygame.K_DOWN), ("button", 12)))):
            if code in codes and number and 0 < number + side <= len(self._titles) and self.widgets[number + side - 1].enabled:
                self.choose(self.widgets[number + side - 1])
                return
        super().read(event, code)

    def draw(self, view):
        super().draw(view)
        number = getattr(self.chosen, "number", None)
        if number:
            view.text(f"{number}. {self._titles[number - 1]}", 20, 14, 280, 20, 14, "#ffffff", "#2b2238", 1, 1.2, shrink=True)
