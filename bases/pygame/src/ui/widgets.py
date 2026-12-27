"""As peças dos ecrãs em que se carrega: botões, volumes, ecrã inteiro e teclas."""
import pygame

from ..settings import key_label


class Widget:
    def __init__(self, screen, info):
        self.screen, self.game, self.info = screen, screen.game, info
        self.x, self.y, self.w, self.h = info["x"], info["y"], info["w"], info["h"]

    @property
    def rect(self):
        return self.x, self.y, self.w, self.h

    @property
    def enabled(self):
        return True

    @property
    def chosen(self):
        return self.screen.chosen is self

    def press(self):
        pass

    def slide(self, side):
        """Setas para os lados. Devolve False se não servirem para nada aqui."""
        return False

    def drag(self, x):
        pass

    def _button(self, view, rect, text, size):
        style = self.game.style
        width = style["border_width"]
        view.box(rect, style["chosen"] if self.chosen else style["button"], style["border"], width, style["radius"], width + 1 if width else 0)
        view.text(text, rect[0] + 3, rect[1], rect[2] - 6, rect[3], size, style["text"], shrink=True)


class Button(Widget):
    def __init__(self, screen, info):
        super().__init__(screen, info)
        self._enabled = info["action"] != "continue" or self.game.progress() is not None  # sem nada guardado, não há o que continuar

    @property
    def enabled(self):
        return self._enabled

    def press(self):
        self.game.sound.play("button_press")
        if self.info["action"] == "back":
            self.screen.close()
        else:
            self.game.do(self.info["action"])

    def draw(self, view):
        place = view.pixels(*self.rect).clip(view.area)
        behind = None if self.enabled else view.window.subsurface(place).copy()
        self._button(view, self.rect, self.info["text"], self.info["size"])
        if behind:  # apagado: vê-se o que está por trás
            behind.set_alpha(150)
            view.window.blit(behind, place)


class Volume(Widget):
    @property
    def track(self):
        return self.info["bus"].lower()

    def _set(self, value):
        value = round(min(1.0, max(0.0, value)) * 20) / 20
        settings = self.game.settings
        if value != settings.volumes[self.track]:
            settings.volumes[self.track] = value
            settings.save()
            self.game.sound.update_volumes()
            self.game.sound.sample(self.track)

    def slide(self, side):
        self._set(self.game.settings.volumes[self.track] + side * 0.05)
        return True

    def drag(self, x):
        self._set((x - self.x - 4) / (self.w - 8))

    def draw(self, view):
        style, value = self.game.style, self.game.settings.volumes[self.track]
        middle = self.y + self.h / 2
        view.box((self.x, middle - 3, self.w, 6), style["border"], style["button"], 1)
        view.box((self.x + 1, middle - 2, (self.w - 2) * value, 4), style["chosen"])
        view.box((self.x + (self.w - 8) * value, middle - 5, 8, 10), style["chosen"] if self.chosen else style["button"], style["border"], 1)


class Fullscreen(Widget):
    def press(self):
        self.game.set_fullscreen(not self.game.settings.fullscreen)

    def slide(self, side):
        if self.game.settings.fullscreen != (side > 0):
            self.press()
        return True

    def draw(self, view):
        style, on = self.game.style, self.game.settings.fullscreen
        top = self.y + self.h / 2 - 5
        view.box((self.x + 6, top, 24, 10), style["chosen"] if on else style["border"], style["button"], 1)
        view.box((self.x + (20 if on else 6), top, 10, 10), style["chosen"] if self.chosen else style["button"], style["border"], 1)


class KeyRow(Widget):
    """Uma linha da lista de controlos. Carrega-se nela, e a tecla seguinte passa a ser a desse botão."""
    HIGH, SPACE = 20, 3

    def __init__(self, screen, info, action, number, total):
        super().__init__(screen, info)
        self.action, self.number, self.total = action, number, total
        self.waiting = False

    @property
    def rect(self):
        return self.x, self.y + self.number * (self.HIGH + self.SPACE) - self.screen.scroll, self.w, self.HIGH

    def scroll_to(self):
        top = self.number * (self.HIGH + self.SPACE)
        self.screen.scroll = min(max(self.screen.scroll, top + self.HIGH - self.h), top)

    def press(self):
        self.game.sound.play("button_press")
        self.waiting = True

    def set_key(self, key):
        self.waiting = False
        self.game.settings.set_key(self.action["action"], key)

    def draw(self, view):
        x, y, w, h = self.rect
        view.window.set_clip(view.pixels(self.x, self.y, self.w, self.h).clip(view.area))
        view.text(self.action["label"], x, y, w - 80, h, 10, "#ffffff", self.game.style["border"], 0, 1)
        text = self.info["text"] if self.waiting else key_label(self.game.settings.keys[self.action["action"]])
        self._button(view, (x + w - 80, y, 74, h), text, 10)
        high = self.total * (self.HIGH + self.SPACE)
        if high > self.h:  # quanto falta ver
            pygame.draw.rect(view.window, self.game.style["button"], view.pixels(x + w - 3, self.y + self.screen.scroll / high * self.h, 2, self.h * self.h / high))
        view.window.set_clip(view.area)


class BossBar:
    """A barra de vida do boss. Aparece quando ele vê o boneco."""
    _boss, _shown = None, 0.0  # a vida desenhada vai atrás da verdadeira

    def draw(self, view, info, boss):
        if boss is not self._boss:
            self._boss, self._shown = boss, 0.0
        if not boss or (boss.dead and self._shown <= 0.01):
            return
        share = boss.health / boss.info["health"]
        self._shown += min(0.025, max(-0.025, share - self._shown))
        x, y, w, h = info["x"], info["y"], info["w"], info["h"]
        high = h * 0.4
        view.text(boss.info["name"], x, y, w, h - high, h * 0.5, "#ffffff", "#2b2238", 1, 1)
        view.box((x, y + h - high, w, high), "#2b2238")
        if self._shown > 0.0:
            view.box((x + 1, y + h - high + 1, (w - 2) * self._shown, high - 2), info["color"])
        for i in range(1, boss.info["phases"]):
            view.box((x + w * i / boss.info["phases"] - 0.5, y + h - high, 1, high), "#2b2238")
