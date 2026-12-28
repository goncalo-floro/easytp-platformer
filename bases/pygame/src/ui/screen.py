"""Um ecrã de data/screens/: menu, opções, controlos, pausa, vitória, derrota, ou o que se vê por cima do nível."""
import pygame

from .. import data
from .widgets import BossBar, Button, Fullscreen, KeyRow, Volume


class Screen:
    def __init__(self, game, name, music=True, info=None):
        self.game, self.name = game, name
        self.info = info or data.load(f"screens/{name}.json")
        back = self.info["background"]
        self._world = data.load(f"worlds/{back['world']}.json") if back["kind"] == "world" else None
        self.widgets = []
        self._boss = BossBar()
        self.scroll = 0.0  # da lista de controlos
        self._held = None  # o volume que se está a arrastar
        for item in self.info["elements"]:
            if item["type"] == "button":
                self.widgets.append(Button(self, item))
            elif item["type"] == "volume":
                self.widgets.append(Volume(self, item))
            elif item["type"] == "fullscreen":
                self.widgets.append(Fullscreen(self, item))
            elif item["type"] == "keys":
                actions = game.settings.actions
                self.widgets += [KeyRow(self, item, action, i, len(actions)) for i, action in enumerate(actions)]
        self.chosen = next((w for w in self.widgets if w.enabled), None)
        if self.info["music"] and music:
            game.sound.play_music(self.info["music"])
        if self.info["sound"]:
            game.sound.play(self.info["sound"])

    def close(self):
        if self in self.game.overlays:
            self.game.overlays.remove(self)

    # ---------- escolher ----------
    def choose(self, widget):
        if widget is not self.chosen:
            self.chosen = widget
            self.game.sound.play("button_focus")

    def _step(self, side):
        if self.chosen:
            able = [w for w in self.widgets if w.enabled]
            self.choose(able[(able.index(self.chosen) + side) % len(able)])
            if isinstance(self.chosen, KeyRow):
                self.chosen.scroll_to()

    def _under(self, position):
        view = self.game.view
        for widget in self.widgets:
            if widget.enabled and view.pixels(*widget.rect).collidepoint(position):
                if not isinstance(widget, KeyRow) or view.pixels(widget.x, widget.y, widget.w, widget.h).collidepoint(position):
                    return widget
        return None

    def read(self, event, code):
        """code é o que se acabou de carregar: ("key", tecla) ou ("button", botão)."""
        waiting = next((w for w in self.widgets if isinstance(w, KeyRow) and w.waiting), None)
        if waiting:
            if code and code[0] == "key":
                waiting.set_key(code[1])
            elif event.type == pygame.MOUSEBUTTONDOWN:
                waiting.waiting = False
            return
        if event.type == pygame.MOUSEMOTION:
            if self._held:
                self._held.drag((event.pos[0] - self.game.view.left) / self.game.view.scale)
            else:
                under = self._under(event.pos)
                if under:
                    self.choose(under)
        elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
            under = self._under(event.pos)
            if under:
                self.choose(under)
                under.press()
                if isinstance(under, Volume):
                    self._held = under
                    under.drag((event.pos[0] - self.game.view.left) / self.game.view.scale)
        elif event.type == pygame.MOUSEBUTTONUP:
            self._held = None
        elif event.type == pygame.MOUSEWHEEL:
            rows = [w for w in self.widgets if isinstance(w, KeyRow)]
            if rows:
                most = rows[0].total * (KeyRow.HIGH + KeyRow.SPACE) - rows[0].h
                self.scroll = min(max(self.scroll - event.y * 12, 0.0), max(most, 0.0))
        elif code in (("key", pygame.K_UP), ("button", 11)):
            self._step(-1)
        elif code in (("key", pygame.K_DOWN), ("key", pygame.K_TAB), ("button", 12)):
            self._step(1)
        elif code in (("key", pygame.K_LEFT), ("button", 13)):
            if self.chosen and not self.chosen.slide(-1):
                self._step(-1)
        elif code in (("key", pygame.K_RIGHT), ("button", 14)):
            if self.chosen and not self.chosen.slide(1):
                self._step(1)
        elif code in (("key", pygame.K_RETURN), ("key", pygame.K_SPACE), ("button", 0)) and self.chosen:
            self.chosen.press()

    # ---------- desenhar ----------
    def draw(self, view):
        back = self.info["background"]
        if back["kind"] == "world":
            view.background(self._world)
        elif back["kind"] == "color":
            view.shade(back["color"])
        elif back["kind"] == "image" and back["image"]:
            view.fit([back["image"], 0, 1], 0, 0, 320, 180, cover=True)
        if back["dim"] > 0:
            view.shade("#191323", back["dim"])
        for item in self.info["elements"]:
            place = item["x"], item["y"], item["w"], item["h"]
            if item["type"] == "text":
                thick = max(3, round(item["size"] / 3)) / 4
                view.text(self.game.fill(item["text"]), *place, item["size"], item["color"], item["outline"], item["align"], thick)
            elif item["type"] == "image" and item["image"]:
                view.fit(item["image"], *place)
            elif item["type"] == "hearts" and item["full"] and item["empty"]:
                x = item["x"]
                for i in range(self.game.max_health):
                    frame = item["full"] if i < self.game.health else item["empty"]
                    width = view.size(frame)[0]
                    view.stretch(frame, x, item["y"], width, item["h"])
                    x += width
            elif item["type"] == "boss" and self.game.level:
                self._boss.draw(view, item, self.game.level.boss)
        for widget in self.widgets:
            widget.draw(view)
