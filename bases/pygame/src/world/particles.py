"""As partículas de um nível. Cada ficheiro de data/particles/ diz como é uma e, em on, quando aparece."""
import math
import random

import pygame

from .. import data
from ..data import TILE
from ..view import HEIGHT, WIDTH

SLIPPERY = 0.5  # abaixo deste atrito, o chão conta como gelo
BREEZE = 8.0  # um vento mais fraco do que isto não se sente, e não conta
MOST = 600  # as que pode haver ao mesmo tempo
STEPS = 16  # em quantos passos muda a cor e o tamanho


class Grain:
    __slots__ = ("info", "x", "y", "vx", "vy", "age", "behind")


class Particles:
    def __init__(self, level, info):
        self.level = level
        self.kinds = data.load_all("particles")
        self.grains = []
        self._trails = []  # [quais, quem seguem, o que falta sair]
        self._debt = {}
        self._looks, self._scale = {}, None
        self._covers = []  # as que enchem uma zona, ou o que se vê: [quais, zona, direção, o que falta sair]
        for area, own in [(None, info), *((zone, zone) for zone in level.zones)]:
            env = own["env"]
            if own.get("particles") in self.kinds:
                self._covers.append([self.kinds[own["particles"]], area, None, 0.0])
            if math.hypot(env["wind_x"], env["wind_y"]) > BREEZE:
                self._covers += [[kind, area, math.degrees(math.atan2(-env["wind_y"], env["wind_x"])), 0.0] for kind in self._on("wind")]
        for cover in self._covers:  # quando se chega, já lá andam
            for _ in range(round(self._each_second(cover) * cover[0]["life"])):
                grain = self._cover(cover)
                if grain:
                    self._age(grain, random.uniform(0.0, cover[0]["life"]))

    def _on(self, event):
        return [kind for kind in self.kinds.values() if event in kind["on"]]

    # ---------- lançar ----------
    def burst(self, event, x, y, facing=1.0):
        """Uma vez, num sítio. facing vira-as para o lado de quem as faz."""
        for kind in self._on(event):
            for _ in range(kind["amount"]):
                self._throw(kind, x, y, facing)

    def spawn(self, name, x, y, facing=1.0):
        for _ in range(self.kinds[name]["amount"] if name in self.kinds else 0):
            self._throw(self.kinds[name], x, y, facing)

    def trail(self, name, who):
        """Um rasto atrás de alguém, até esse alguém desaparecer."""
        if name in self.kinds:
            self._trails.append([self.kinds[name], who, 0.0])

    def _throw(self, kind, x, y, facing=1.0, angle=None, area=None, behind=False):
        if len(self.grains) >= MOST:
            return None
        wide, high = area or (kind["area"], kind["area"])
        turn = math.radians((kind["angle"] if angle is None else angle) + random.uniform(-0.5, 0.5) * kind["spread"])
        speed = kind["speed"] * TILE * random.uniform(0.5, 1.0)
        grain = Grain()
        grain.info, grain.age, grain.behind = kind, 0.0, behind
        grain.x, grain.y = x + random.uniform(-0.5, 0.5) * wide, y + random.uniform(-0.5, 0.5) * high
        grain.vx, grain.vy = math.cos(turn) * speed * facing, -math.sin(turn) * speed
        self.grains.append(grain)
        return grain

    # ---------- as que não param: aqui a quantidade é por segundo ----------
    def _place(self, area):
        if area:
            return (area["x"] + area["w"] / 2) * TILE, (area["y"] + area["h"] / 2) * TILE, area["w"] * TILE, area["h"] * TILE
        x, y = self.level.camera
        return x + WIDTH / 2, y + HEIGHT / 2, WIDTH + 40, HEIGHT + 40

    def _each_second(self, cover):
        _, _, wide, high = self._place(cover[1])
        return min(cover[0]["amount"] * wide * high / (WIDTH * HEIGHT), 400 / cover[0]["life"])

    def _cover(self, cover):
        x, y, wide, high = self._place(cover[1])
        return self._throw(cover[0], x, y, angle=cover[2], area=(wide, high), behind=True)

    def _keep(self, event, on, x, y, delta):
        for kind in self._on(event):
            debt = self._debt.get((event, id(kind)), 0.0) + kind["amount"] * delta if on else 0.0
            while debt >= 1.0:
                self._throw(kind, x, y, -self.level.player.facing)  # ficam para trás
                debt -= 1.0
            self._debt[event, id(kind)] = debt

    def _age(self, grain, delta):
        grain.age += delta
        grain.vy += 700.0 * grain.info["gravity"] * delta
        grain.x, grain.y = grain.x + grain.vx * delta, grain.y + grain.vy * delta

    def update(self, delta):
        player = self.level.player
        walking = player.on_floor and abs(player.vx - player.settings["wind_x"]) > 20.0 and not player.dead
        self._keep("run", walking, player.x - player.facing * 5.0, player.y, delta)
        self._keep("ice", walking and player.settings["friction"] < SLIPPERY, player.x, player.y, delta)
        self._keep("wall_slide", player.sliding, player.x + player.facing * 5.0, player.y - player.height / 2, delta)
        for cover in self._covers:
            cover[3] += self._each_second(cover) * delta
            while cover[3] >= 1.0:
                self._cover(cover)
                cover[3] -= 1.0
        for trail in self._trails:
            trail[2] += trail[0]["amount"] * delta
            while trail[2] >= 1.0:
                self._throw(trail[0], trail[1].x, trail[1].y, trail[1].facing)
                trail[2] -= 1.0
        self._trails = [trail for trail in self._trails if not trail[1].gone]
        for grain in self.grains:
            self._age(grain, delta)
        self.grains = [grain for grain in self.grains if grain.age < grain.info["life"]]

    # ---------- desenhar ----------
    def draw(self, view, behind=False):
        if self._scale != view.scale:
            self._looks, self._scale = {}, view.scale
        for grain in self.grains:
            if grain.behind != behind or not (view.x - 20 < grain.x < view.x + WIDTH + 20 and view.y - 20 < grain.y < view.y + HEIGHT + 20):
                continue
            kind, part = grain.info, int(grain.age / grain.info["life"] * STEPS) / STEPS
            size, alpha = kind["size"] + (kind["size_end"] - kind["size"]) * part, 1.0 - part if kind["fade"] else 1.0
            turn = round(360.0 * kind["spin"] * grain.age / 15) * 15 % 360
            if kind["shape"] == "image" and kind["image"]:
                view.sprite(kind["image"], grain.x, grain.y, max(size, 0.5) / max(view.size(kind["image"])), alpha, turn=turn)
                continue
            if kind["shape"] == "line":
                turn = round(math.degrees(math.atan2(grain.vy, grain.vx)) / 5) * 5 % 180
            key = (id(kind), part, turn)
            if key not in self._looks:
                self._looks[key] = self._look(kind, part, size, alpha, turn)
            look = self._looks[key]
            view.window.blit(look, look.get_rect(center=view.spot(grain.x, grain.y)))

    def _look(self, kind, part, size, alpha, turn):
        first, last = pygame.Color(kind["color"]), pygame.Color(kind["color_end"])
        color = (*(round(a + (b - a) * part) for a, b in zip(first[:3], last[:3])), round(255 * alpha))
        side = max(1, round(size * self._scale))
        look = pygame.Surface((side * 6 if kind["shape"] == "line" else side, side), pygame.SRCALPHA)
        if kind["shape"] == "circle":
            pygame.draw.circle(look, color, (side / 2, side / 2), side / 2)
        else:
            look.fill(color)
        return pygame.transform.rotate(look, -turn) if turn else look
