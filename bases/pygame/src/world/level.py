"""Um nível, tal como está em data/levels/. No mapa, # é chão e = é uma plataforma que se atravessa por baixo."""
from .. import data
from ..characters.enemy import Enemy
from ..characters.player import Player
from ..data import TILE
from ..view import HEIGHT, WIDTH
from .particles import Particles
from .physics import Rect, Solid
from .things import Checkpoint, Coin, Exit, Projectile, Prop, Trap


class Level:
    def __init__(self, game, number):
        info = data.load(f"levels/level_{number}.json")
        self.game, self.view, self.sound = game, game.view, game.sound
        self.title, self.env, self.zones = info["title"], info["env"], info["zones"]
        self.tiles = info["tiles"]
        self.columns, self.rows = len(self.tiles[0]), len(self.tiles)
        self.world = data.load(f"worlds/{info['world']}.json")
        self.timers = []
        self.player, self.enemies, self.props, self.things, self.shots = None, [], [], [], []
        kinds = {folder: data.load_all(folder) for folder in ("enemies", "props", "traps", "projectiles")}
        self._projectiles = kinds["projectiles"]
        self.boss = None  # o boss que está à vista
        for number, thing in enumerate(info["objects"]):
            kind, x, y = thing["type"], thing["x"] * TILE + 8.0, (thing["y"] + 1) * TILE + 0.0
            travel = (thing.get("dx", 0) * TILE + 0.0, thing.get("dy", 0) * TILE + 0.0)
            if kind == "player":
                self.player = Player(self, data.load("player.json"), x, y)
            elif kind == "enemy":
                self.enemies.append(Enemy(self, kinds["enemies"][thing["ref"]], x, y, travel))
            elif kind == "prop":
                self.props.append(Prop(self, kinds["props"][thing["ref"]], x, y, travel))
            elif kind == "trap":
                self.things.append(Trap(self, kinds["traps"][thing["ref"]], x, y, travel, thing.get("delay", 0.0)))
            elif kind == "coin":
                if number not in game.taken:
                    self.things.append(Coin(self, data.load("coin.json"), x, y))
                    self.things[-1].number = number
            elif kind == "checkpoint":
                self.things.append(Checkpoint(self, data.load("checkpoint.json"), x, y))
                self.things[-1].number = number
            elif kind == "exit":
                self.things.append(Exit(self, data.load("exit.json"), x, y, thing.get("to", -1)))
        busy = {(round(thing["x"]), round(thing["y"])) for thing in info["objects"]}
        self._cells = [[self._cell(x, y, busy) for x in range(self.columns)] for y in range(self.rows)]
        for thing in self.things:  # quem volta a tentar começa no último ponto de controlo
            if isinstance(thing, Checkpoint) and thing.number == game.checkpoint:
                thing.light()
                self.player.start_at(thing.x, thing.y)
        self.announced = 0.0  # segundos que ainda se vê o nome do nível
        self.camera_jump()
        self.particles = Particles(self, info)
        self.sound.play_music(info["music"])

    # ---------- azulejos ----------
    def _at(self, x, y):
        return self.tiles[y][x] if 0 <= x < self.columns and 0 <= y < self.rows else "."

    def _is_ground(self, x, y):
        return x < 0 or x >= self.columns or y >= self.rows or self._at(x, y) == "#"  # o chão continua para fora do mapa

    def _cell(self, x, y, busy):
        """(coluna, linha) em tiles.png. O chão escolhe o desenho pelos vizinhos, e alguns sítios ganham um enfeite."""
        key = self._at(x, y)
        if key == "#":
            return (self._at(x, y - 1) == "#") + 2 * self._is_ground(x + 1, y), self._is_ground(x, y + 1) + 2 * self._is_ground(x - 1, y)
        if key == "=":
            left, right = self._at(x - 1, y) == "=", self._at(x + 1, y) == "="
            return (2 if right else 3) if left else (1 if right else 0), 4
        if self._at(x, y + 1) == "#" and y > 0 and (x, y) not in busy:
            chance = (x * 7919 + y * 104729) % 17
            if chance < 6:
                return (0, 0, 1, 2, 3, 0)[chance], 5
        return None

    def solids(self, area):
        """Tudo o que é sólido e está por perto."""
        for y in range(max(0, int(area.top // TILE)), min(self.rows - 1, int(area.bottom // TILE)) + 1):
            row = self.tiles[y]
            for x in range(max(0, int(area.left // TILE)), min(self.columns - 1, int(area.right // TILE)) + 1):
                if row[x] == "#":
                    yield Solid(x * TILE, y * TILE, (x + 1) * TILE, (y + 1) * TILE)
                elif row[x] == "=":
                    yield Solid(x * TILE, y * TILE, (x + 1) * TILE, y * TILE + 5, True)
        for prop in self.props:
            solid = prop.solid
            if solid and solid.left <= area.right and solid.right >= area.left and solid.top <= area.bottom and solid.bottom >= area.top:
                yield solid

    def ground_at(self, x, y, depth=4.0):
        """Se há chão logo abaixo de (x, y)."""
        line = Rect(x, y - 2.0, x, y + depth)
        return any(solid.left <= x <= solid.right and solid.top <= line.bottom and solid.bottom >= line.top for solid in self.solids(line))

    # ---------- o que se pede ao nível ----------
    def actors(self, group):
        return [self.player] if group == "player" else self.enemies

    def shoot(self, name, x, y, facing, targets):
        if name in self._projectiles:
            self.shots.append(Projectile(self, self._projectiles[name], x, y, facing, targets))
            self.particles.trail(self._projectiles[name].get("trail"), self.shots[-1])

    def after(self, seconds, what):
        self.timers.append([seconds, what])

    def announce(self):
        self.announced = 2.5 if self.title else 0.0

    # ---------- a cada passo ----------
    def update(self, delta):
        player = self.player
        player.x = min(max(player.x, 6.0), self.columns * TILE - 6.0)
        if player.y > self.rows * TILE + 24.0:
            player.fall()
        for enemy in self.enemies:
            if enemy.info["boss"] and not enemy.dead:  # uma investida não o pode tirar do nível
                enemy.x = min(max(enemy.x, enemy.width / 2), self.columns * TILE - enemy.width / 2)
        for actor in (player, *self.enemies):
            for zone in self.zones:
                inside = Rect(zone["x"] * TILE, zone["y"] * TILE, (zone["x"] + zone["w"]) * TILE, (zone["y"] + zone["h"]) * TILE).touches(actor.rect)
                if inside != (zone in actor.zones):
                    (actor.zones.append if inside else actor.zones.remove)(zone)
        for group in (self.props, self.things, self.enemies, [player], self.shots):
            for thing in list(group):
                thing.update(delta)
                thing.sprite.update(delta)
        for group in (self.things, self.enemies, self.shots):
            group[:] = [thing for thing in group if not thing.gone]
        self.particles.update(delta)
        self.announced = max(0.0, self.announced - delta)
        self._follow(min(1.0, 6.0 * delta))
        for timer in list(self.timers):
            timer[0] -= delta
            if timer[0] <= 0.0:
                self.timers.remove(timer)
                timer[1]()

    def camera_jump(self):
        self._follow(1.0)

    def _follow(self, part):
        """A câmara vai atrás do boneco devagarinho, sem sair do nível."""
        wide, high = max(self.columns * TILE, WIDTH), self.rows * TILE
        x = min(max(self.player.x - WIDTH / 2, 0.0), wide - WIDTH)
        y = min(max(self.player.y - 24.0 - HEIGHT / 2, min(0, high - HEIGHT)), high - HEIGHT)
        if part >= 1.0:
            self.camera = (x, y)
        self.camera = (self.camera[0] + (x - self.camera[0]) * part, self.camera[1] + (y - self.camera[1]) * part)

    def draw(self, view):
        view.x, view.y = self.camera
        view.background(self.world, self.camera[0])
        first, last = int(self.camera[0] // TILE), int((self.camera[0] + WIDTH) // TILE)
        ground = []
        for y, row in enumerate(self._cells):
            for x in range(max(0, first), min(self.columns, last + 1)):
                if row[x] and row[x][1] == 5:
                    view.tile(self.world["tiles"], *row[x], x, y)  # os enfeites ficam atrás de tudo
                elif row[x]:
                    ground.append((x, y, row[x]))
        for prop in self.props:
            if prop.layer < 0:
                prop.draw(view)
        self.particles.draw(view, behind=True)
        for x, y, cell in ground:
            view.tile(self.world["tiles"], *cell, x, y)
        layers = [(0, t) for t in self.props if t.layer == 0] + [(0, t) for t in self.things] + [(1, t) for t in self.enemies] + [(2, self.player)] + [(3, t) for t in self.shots] + [(4, t) for t in self.props if t.layer == 4]
        for _, thing in layers:
            thing.draw(view)
        self.particles.draw(view)
        if self.announced > 0.0:
            view.text(self.title, 20, 46, 280, 24, 18, "#ffffff", "#2b2238", 1, 1.5, shrink=True)
