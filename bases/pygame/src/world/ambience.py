"""Mostra o que não se via: o chão que escorrega e o vento. Desenha tudo por código, sem imagens."""
import math

import pygame

from ..data import TILE
from ..view import HEIGHT, WIDTH

SLIPPERY = 0.5  # abaixo deste atrito, o chão pinta-se de gelo
BREEZE = 8.0  # um vento mais fraco do que isto não se sente, e não se desenha


class Ambience:
    def __init__(self, level):
        self.level, self.time = level, 0.0
        self._ice = [(x, y) for y in range(level.rows) for x in range(level.columns) if level.tiles[y][x] in "#=" and (y == 0 or level.tiles[y - 1][x] not in "#=") and self._env(x, y - 0.25)["friction"] < SLIPPERY]
        self._gusts = [(area, (env["wind_x"], env["wind_y"])) for area, env in [(None, level.env), *((zone, zone["env"]) for zone in level.zones)] if math.hypot(env["wind_x"], env["wind_y"]) > BREEZE]
        self._block = None

    def _env(self, x, y):
        here = self.level.env
        for zone in self.level.zones:
            if zone["x"] <= x + 0.5 < zone["x"] + zone["w"] and zone["y"] <= y < zone["y"] + zone["h"]:
                here = zone["env"]
        return here

    def update(self, delta):
        self.time += delta

    def draw_ice(self, view):
        if not self._ice:
            return
        if not self._block or self._block[0] != view.scale:
            s, side = view.scale, math.ceil(TILE * view.scale)
            block = pygame.Surface((side, math.ceil(5 * s)), pygame.SRCALPHA)
            block.fill((184, 237, 255, 204))
            block.fill((255, 255, 255, 217), (0, 0, side, max(1, round(s))))
            glint = block.copy()
            for x in (5, 8):
                pygame.draw.line(glint, (255, 255, 255, 217), (x * s, 4.5 * s), ((x + 3) * s, 1.5 * s), max(1, round(s)))
            self._block = (view.scale, block, glint)
        for x, y in self._ice:
            if view.x - TILE < x * TILE < view.x + WIDTH:
                view.window.blit(self._block[1 + (x % 2 == 0)], view.spot(x * TILE, y * TILE))

    def draw_wind(self, view):
        for zone, (wx, wy) in self._gusts:
            left, top, wide, high = (view.x - 24, view.y - 24, WIDTH + 48, HEIGHT + 48) if zone is None else (zone["x"] * TILE, zone["y"] * TILE, zone["w"] * TILE, zone["h"] * TILE)
            if left > view.x + WIDTH or left + wide < view.x:
                continue
            force = math.hypot(wx, wy)
            ax, ay, speed = wx / force, wy / force, min(max(force * 2.5, 70.0), 260.0)
            for i in range(min(max(int(wide * high / 1800), 4), 60)):
                go = speed * (0.8 + 0.1 * (i % 5)) * self.time
                x, y = left + (i * 83.7 % wide + ax * go - left) % wide, top + (i * 47.3 % high + ay * go - top) % high
                points = []
                for step in range(5):
                    back, sway = step * (3.0 + i % 3), math.sin(self.time * 4.0 + i + step * 0.9) * 1.2
                    px, py = x - ax * back - ay * sway, y - ay * back + ax * sway
                    if not (left <= px < left + wide and top <= py < top + high) or self.level._at(int(px // TILE), int(py // TILE)) in "#=":
                        break  # não atravessa o chão
                    points.append(view.spot(px, py))
                if len(points) > 1:
                    pygame.draw.lines(view.window, (205, 212, 232), False, points, max(1, round(view.scale * 0.7)))
