"""Desenha tudo. O jogo pensa num ecrã de 320 por 180 pontos, e aqui isso passa ao tamanho da janela."""
import math

import pygame

from .data import ROOT

WIDTH, HEIGHT = 320, 180
WHITE = (1.0, 1.0, 1.0)


class View:
    def __init__(self, window, smooth=False):
        self.smooth = smooth  # imagens suaves, para desenhos que não são pixel art
        self.x = self.y = 0.0  # o canto de cima à esquerda do que se vê do nível
        self._images = {}
        self._ready = {}  # imagens já no tamanho, cor e lado certos
        self._fonts = {}
        self.window = None
        self.resize(window)

    def resize(self, window):
        scale = min(window.get_width() / WIDTH, window.get_height() / HEIGHT)
        self.window = window
        self.scale = scale
        self.left = round((window.get_width() - WIDTH * scale) / 2)
        self.top = round((window.get_height() - HEIGHT * scale) / 2)
        self.area = pygame.Rect(self.left, self.top, round(WIDTH * scale), round(HEIGHT * scale))
        self._ready.clear()
        self._fonts.clear()

    def begin(self):
        self.window.set_clip(None)
        self.window.fill((0, 0, 0))
        self.window.set_clip(self.area)

    # ---------- imagens ----------
    def image(self, path):
        if path not in self._images:
            self._images[path] = pygame.image.load(str(ROOT / path)).convert_alpha()
        return self._images[path]

    def size(self, frame):
        """Largura e altura de um quadro [imagem, qual, quantos há na tira]."""
        sheet = self.image(frame[0])
        return sheet.get_width() // frame[2], sheet.get_height()

    def _get(self, frame, width, height, flip=False, upside_down=False, turn=0, tint=WHITE):
        key = (*frame, width, height, flip, upside_down, turn, tint)
        ready = self._ready.get(key)
        if ready is None:
            if len(self._ready) > 3000:
                self._ready.clear()
            w, h = self.size(frame)
            ready = self.image(frame[0]).subsurface((frame[1] * w, 0, w, h))
            # Aumentar mantém os quadradinhos. Diminuir uma imagem grande fica melhor suave.
            soft = self.smooth or width < w or height < h
            ready = _smooth(ready, max(1, width), max(1, height)) if soft else pygame.transform.scale(ready, (max(1, width), max(1, height)))
            if flip or upside_down:
                ready = pygame.transform.flip(ready, flip, upside_down)
            if turn:
                ready = pygame.transform.rotozoom(ready, -turn, 1.0) if self.smooth else pygame.transform.rotate(ready, -turn)
            if tint != WHITE:
                ready = _tinted(ready, tint)
            self._ready[key] = ready
        return ready

    def sprite(self, frame, x, y, size=1.0, alpha=1.0, **how):
        """Um quadro com o centro em (x, y) do nível."""
        w, h = self.size(frame)
        s = self.scale
        width, height = round(w * size * s), round(h * size * s)
        left = self.left + round(x * s) - round(self.x * s)
        top = self.top + round((y + h * size / 2) * s) - round(self.y * s) - height  # os pés ficam sempre certos
        if left + width < self.area.left - width or left - width > self.area.right:
            return
        ready = self._get(frame, width, height, **how)
        place = ready.get_rect(center=(left, top + height // 2)) if how.get("turn") else (left - width // 2, top)
        self._blit(ready, place, alpha)

    def _blit(self, ready, place, alpha=1.0):
        if alpha < 1.0:
            ready.set_alpha(round(alpha * 255))
            self.window.blit(ready, place)
            ready.set_alpha(255)
        else:
            self.window.blit(ready, place)

    def spot(self, x, y):
        """Um ponto do nível, em pontos da janela."""
        s = self.scale
        return self.left + round(x * s) - round(self.x * s), self.top + round(y * s) - round(self.y * s)

    def tile(self, path, column, row, x, y):
        """Um azulejo de 16 por 16."""
        side = math.ceil(16 * self.scale)
        key = (path, column, row)
        ready = self._ready.get(key)
        if ready is None:
            ready = self.image(path).subsurface((column * 16, row * 16, 16, 16))
            ready = self._ready[key] = _smooth(ready, side, side) if self.smooth else pygame.transform.scale(ready, (side, side))
        s = self.scale
        self.window.blit(ready, (self.left + round(x * 16 * s) - round(self.x * s), self.top + round(y * 16 * s) - round(self.y * s)))

    def background(self, world, camera=0.0):
        """O céu parado e duas imagens que andam mais devagar do que o nível."""
        if world.get("sky"):
            self.window.blit(self._get((world["sky"], 0, 1), self.area.width, self.area.height), self.area)
        for part, speed in (("far", 0.2), ("near", 0.45)):
            if not world.get(part):
                continue
            frame = (world[part], 0, 1)
            w, h = self.size(frame)
            x = -(camera * speed) % w - w
            while x < WIDTH:
                self.window.blit(self._get(frame, math.ceil(w * self.scale), round(h * self.scale)), self.pixels(x, HEIGHT - h, w, h))
                x += w

    # ---------- ecrãs ----------
    def pixels(self, x, y, w, h):
        """Um retângulo do ecrã de 320 por 180, em pontos da janela."""
        s = self.scale
        left, top = round(x * s), round(y * s)
        return pygame.Rect(self.left + left, self.top + top, round((x + w) * s) - left, round((y + h) * s) - top)

    def fit(self, frame, x, y, w, h, cover=False):
        """Um quadro inteiro dentro de um retângulo. Com cover, enche-o todo."""
        width, height = self.size(frame)
        k = (max if cover else min)(w / width, h / height) * self.scale
        ready = self._get(frame, round(width * k), round(height * k))
        self.window.blit(ready, ready.get_rect(center=self.pixels(x, y, w, h).center))

    def stretch(self, frame, x, y, w, h):
        place = self.pixels(x, y, w, h)
        self.window.blit(self._get(frame, place.width, place.height), place)

    def shade(self, color, alpha=1.0):
        layer = pygame.Surface(self.area.size)
        layer.fill(color)
        layer.set_alpha(round(alpha * 255))
        self.window.blit(layer, self.area)

    def box(self, rect, color, border=None, width=0, radius=0, bottom=None):
        s = self.scale
        place = self.pixels(*rect)
        round_ = round(radius * s)
        if width:
            pygame.draw.rect(self.window, border, place, border_radius=round_)
            line = max(1, round(width * s))
            low = line if bottom is None else max(1, round(bottom * s))
            place = pygame.Rect(place.left + line, place.top + line, place.width - 2 * line, place.height - line - low)
            round_ = max(0, round_ - line)
        pygame.draw.rect(self.window, color, place, border_radius=round_)

    def text(self, text, x, y, w, h, size, color, outline=None, align=1, thick=0.0, shrink=False):
        """align: 0 à esquerda, 1 ao meio, 2 à direita."""
        place = self.pixels(x, y, w, h)
        ready = self._text(text, round(size * self.scale), color, outline, round(thick * self.scale), place.width if shrink else 0, align)
        at = ready.get_rect(center=place.center)
        if align == 0:
            at.left = place.left - round(thick * self.scale)
        elif align == 2:
            at.right = place.right + round(thick * self.scale)
        self.window.blit(ready, at)

    def _text(self, text, size, color, outline, thick, limit, align):
        key = ("text", text, size, color, outline, thick, limit, align)
        if key in self._ready:
            return self._ready[key]
        lines = text.split("\n")
        while True:
            font = self._font(size)
            width = max(font.size(line)[0] for line in lines)
            if not limit or width <= limit or size <= 6:
                break
            size -= 1
        high = font.get_linesize()
        ready = pygame.Surface((max(1, width + 2 * thick), high * len(lines) + 2 * thick), pygame.SRCALPHA)
        for i, line in enumerate(lines):
            left = thick + (width - font.size(line)[0]) * align // 2
            if outline and thick:
                edge = font.render(line, True, outline)
                steps = max(8, thick * 6)
                for step in range(steps):
                    turn = math.tau * step / steps
                    ready.blit(edge, (left + round(math.cos(turn) * thick), thick + i * high + round(math.sin(turn) * thick)))
            ready.blit(font.render(line, True, color), (left, thick + i * high))
        self._ready[key] = ready
        return ready

    def _font(self, size):
        if size not in self._fonts:
            self._fonts[size] = pygame.font.Font(None, max(6, round(size * 1.45)))  # a letra do pygame é mais pequena do que o número que se pede
        return self._fonts[size]


def _smooth(image, width, height):
    """Muda o tamanho com suavidade. Antes, a cor das bordas passa para os pontos transparentes, senão ficava um risco escuro à volta."""
    colors = image.copy()
    for far in (1, 2, 4, 8):
        wider = colors.copy()
        for x, y in ((far, 0), (-far, 0), (0, far), (0, -far)):
            wider.blit(colors, (x, y))
        wider.blit(colors, (0, 0))
        colors = wider
    colors.fill((0, 0, 0, 255), special_flags=pygame.BLEND_RGBA_MAX)
    shape = image.copy()
    shape.fill((255, 255, 255, 0), special_flags=pygame.BLEND_RGBA_MAX)
    colors.blit(shape, (0, 0), special_flags=pygame.BLEND_RGBA_MULT)
    return pygame.transform.smoothscale(colors, (width, height))


def _tinted(image, tint):
    """Multiplica pela cor. Acima de 1 fica mais claro."""
    out = image.copy()
    out.fill([round(min(c, 1.0) * 255) for c in tint], special_flags=pygame.BLEND_RGB_MULT)
    more = [max(0.0, c - 1.0) for c in tint]
    while max(more) > 0.0:
        layer = image.copy()
        layer.fill([round(min(c, 1.0) * 255) for c in more], special_flags=pygame.BLEND_RGB_MULT)
        out.blit(layer, (0, 0), special_flags=pygame.BLEND_RGB_ADD)
        more = [max(0.0, c - 1.0) for c in more]
    return out
