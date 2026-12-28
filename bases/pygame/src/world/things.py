"""O que há num nível além do chão e das personagens: objetos, armadilhas, moedas, saídas e projéteis."""
import math

from ..animation import Sprite
from ..data import TILE
from .physics import Rect, Solid, back_and_forth, ray


class Thing:
    layer = 0  # os maiores ficam à frente

    def __init__(self, level, info, x, y):
        self.level, self.info = level, info
        self.x, self.y = x, y  # o meio, em baixo
        self.size = info["size"]
        self.sprite = Sprite({"idle": info["anim"], "off": info.get("off", {})})
        self.height = level.view.size(info["anim"]["frames"][0])[1] * self.size
        self.gone = False

    def update(self, delta):
        pass

    def draw(self, view):
        # Fica no sítio que o primeiro quadro pede, mesmo que os outros tenham outra altura.
        self.sprite.draw(view, self.x, self.y - self.height / 2, self.size, center=True)


class Prop(Thing):
    """Um objeto do cenário. Se se mexer, leva quem estiver em cima."""

    def __init__(self, level, info, x, y, travel=(0.0, 0.0)):
        super().__init__(level, info, x, y)
        self.layer = 4 if info["front"] else 0 if info["solid"] else -1
        self.home, self.travel = (x, y), travel
        self.vx = self.vy = self.dx = self.dy = 0.0
        self._time, self._flip = 0.0, False

    @property
    def solid(self):
        """0 não é sólido, 1 é, e 2 só segura quem vem de cima. A parte sólida começa no cimo da imagem."""
        if not self.info["solid"]:
            return None
        w, h, top = self.info["body"]["w"], self.info["body"]["h"], self.y - self.height
        return Solid(self.x - w / 2, top, self.x + w / 2, top + h, self.info["solid"] == 2, self)

    def update(self, delta):
        if self.travel == (0.0, 0.0):
            return
        self._time += delta
        x, y = back_and_forth(self.travel, self.info["speed"] * TILE, self.info["pause"], self._time)
        self.dx, self.dy = self.home[0] + x - self.x, self.home[1] + y - self.y
        self.vx, self.vy = self.dx / delta, self.dy / delta
        self.x, self.y = self.x + self.dx, self.y + self.dy
        if self.info["turns"] and abs(self.dx) > 0.01:
            self._flip = self.dx < 0.0
        for actor in (self.level.player, *self.level.enemies):
            if actor.floor is self and not actor.dead:
                actor.y += self.dy
                actor.move_x(self.dx)

    def draw(self, view):
        self.sprite.draw(view, self.x, self.y - self.height / 2, self.size, center=True, flip=self._flip)


class Trap(Thing):
    """Uma armadilha. O que faz está em impact: dano, atordoar, prender ou tornar lento."""

    def __init__(self, level, info, x, y, travel=(0.0, 0.0), delay=0.0):
        super().__init__(level, info, x, y)
        self.home, self.travel = (x, y), travel
        self._time, self._closed = delay, 0.0

    @property
    def rect(self):
        w, h = self.info["body"]["w"], self.info["body"]["h"]
        return Rect.around(self.x, self.y - (self.height if self.info["moves"] else h) / 2, w, h)

    def update(self, delta):
        info = self.info
        self._time += delta
        x, y = back_and_forth(self.travel, info["speed"] * TILE, 0.0, self._time)
        self.x, self.y = self.home[0] + x, self.home[1] + y
        self._closed = max(self._closed - delta, 0.0)
        on = self._closed <= 0.0 and (info["time_on"] <= 0.0 or self._time % (info["time_on"] + info["time_off"]) < info["time_on"])
        self.sprite.show(*(("idle",) if on else ("off", "idle")))
        if on:
            for actor in (self.level.player, *(self.level.enemies if info["hits_enemies"] else ())):
                if not actor.dead and self.rect.touches(actor.rect):
                    self._catch(actor)

    def _catch(self, actor):
        # Só faz barulho quando apanha, e não enquanto a pessoa lá está.
        fresh = self.info["impact"]["damage"] > 0 or not (actor.slowed or actor.stunned or actor.rooted)
        if not actor.receive(self.info["impact"], self.x):
            return
        if fresh:
            if self.info["sound"]:
                self.level.sound.play_file(self.info["sound"])
            else:
                self.level.sound.play("trap")
            self.level.particles.burst("trap", actor.x, actor.y - actor.height / 2, actor.facing)
        if self.info["closes"]:
            self._closed = self.info["reopens"]


class Coin(Thing):
    number = 0  # qual é, na lista de objetos do nível
    _taken = None  # segundos desde que foi apanhada

    def update(self, delta):
        player = self.level.player
        if self._taken is not None:
            self._taken += delta
            self.gone = self._taken >= 0.25
        elif not player.dead and Rect.around(self.x, self.y - 8, 10, 11).touches(player.rect):
            self._taken = 0.0
            self.level.game.coins += 1
            self.level.game.taken.append(self.number)
            self.level.sound.play("coin")
            self.level.particles.burst("coin", self.x, self.y - 8)

    def draw(self, view):
        part = (self._taken or 0.0) / 0.25
        self.sprite.draw(view, self.x, self.y - self.height / 2 - 14.0 * part, self.size, center=True, alpha=max(0.0, 1.0 - part))


class Checkpoint(Thing):
    """Um ponto de controlo. Depois de lhe tocar, é daqui que se volta a tentar."""
    number, on = 0, False

    def light(self):
        """Acende-se este e apagam-se os outros."""
        for thing in self.level.things:
            if isinstance(thing, Checkpoint):
                thing.on = thing is self

    def update(self, delta):
        player = self.level.player
        if not self.on and not player.dead and Rect.around(self.x, self.y - 14, 12, 28).touches(player.rect):
            self.light()
            self.level.sound.play("checkpoint")
            self.level.particles.burst("checkpoint", self.x, self.y - 14)
            self.level.game.reach_checkpoint(self.number)
        self.sprite.show(*(("idle",) if self.on else ("off", "idle")))


class Exit(Thing):
    """Acaba o nível. Com um boss vivo, fica fechada. to é -1 para o nível seguinte, 0 para o fim do jogo, ou o número de um nível."""

    def __init__(self, level, info, x, y, to=-1):
        super().__init__(level, info, x, y)
        self.to = to

    def update(self, delta):
        player = self.level.player
        if self.closed:
            return
        if not player.finished and not player.dead and Rect.around(self.x, self.y - 15, 8, 30).touches(player.rect):
            player.win()
            self.level.sound.play("exit")
            self.level.particles.burst("exit", self.x, self.y - 14)
            self.level.after(1.2, lambda: self.level.game.leave_level(self.to))

    @property
    def closed(self):
        return any(enemy.info["boss"] and not enemy.dead for enemy in self.level.enemies)

    def draw(self, view):
        self.sprite.draw(view, self.x, self.y - self.height / 2, self.size, center=True, alpha=0.35 if self.closed else 1.0)


class Projectile(Thing):
    """Uma coisa disparada por um movimento."""
    layer = 3

    def __init__(self, level, info, x, y, facing, targets):
        super().__init__(level, info, x, y)
        self.facing, self.targets = facing, targets
        turn, speed = math.radians(info["angle"]), info["speed"] * TILE
        self.vx, self.vy = math.cos(turn) * facing * speed, -math.sin(turn) * speed
        self.bounces, self.time = info["bounces"], info["lifetime"]
        self._turn = 0.0
        self._inside = set()  # em quem já está a tocar

    def update(self, delta):
        self.vy += 700.0 * self.info["gravity"] * delta
        self._turn += 360.0 * self.info["spin"] * self.facing * delta
        if self.bounces > 0:
            speed = math.hypot(self.vx, self.vy) or 1.0
            found = ray(self.level, self.x, self.y, self.x + self.vx * delta + self.vx / speed * 4.0, self.y + self.vy * delta + self.vy / speed * 4.0)
            if found:
                self.bounces -= 1
                if found[1][0]:
                    self.vx = -self.vx
                else:
                    self.vy = -self.vy
                return
        self.x, self.y = self.x + self.vx * delta, self.y + self.vy * delta
        self.time -= delta
        self.gone = self.time <= 0.0 or self._touch()

    def _touch(self):
        me = Rect.around(self.x, self.y, self.info["body"]["w"], self.info["body"]["h"])
        for actor in self.level.actors(self.targets):
            if actor.dead or not me.touches(actor.rect):
                self._inside.discard(actor)
            elif actor not in self._inside:
                self._inside.add(actor)
                if actor.receive(self.info["impact"], self.x - self.vx):
                    self.level.sound.play("hit")
                    self.level.particles.burst("hit", self.x, self.y, self.facing)
                    if not self.info["pierces"]:
                        return True
        return self.bounces <= 0 and any(me.touches(solid) for solid in self.level.solids(me))

    def draw(self, view):
        self.sprite.draw(view, self.x, self.y, self.size, center=True, flip=self.facing < 0.0, turn=round(self._turn / 5) * 5 % 360)
