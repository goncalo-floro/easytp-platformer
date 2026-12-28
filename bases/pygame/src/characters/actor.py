"""O que o boneco e os inimigos têm em comum: corações, golpes, projéteis e estados."""
import math

from ..animation import Sprite
from ..data import TILE
from ..view import WHITE
from ..world.physics import Body, Rect

ANYWHERE, GROUND, AIR = range(3)

# O que acontece a quem é atingido. Serve para golpes, projéteis, armadilhas e tocar num inimigo.
IMPACT = {
    "damage": 1,  # corações que tira
    "knockback": [90, -150],  # empurrão: x para longe de quem bateu, y negativo para cima
    "stun": 0.0,  # segundos sem conseguir fazer nada
    "root": 0.0,  # segundos preso ao sítio, mas ainda pode atacar
    "slow": 0.0,  # segundos mais lento
    "slow_speed": 0.5,  # velocidade enquanto está lento: 0.5 é metade
}


class Actor(Body):
    targets = "enemies"  # em quem os golpes acertam

    def __init__(self, level, info, x, y):
        super().__init__(level, x, y, info["body"]["w"], info["body"]["h"])
        self.info = info
        self.sprite = Sprite({**info["anims"], **{move["id"]: move["anim"] for move in info["moves"]}})
        self.sprite.on_frame = self._enter_frame
        self.sprite.on_end = self._animation_ended
        self.health = info["health"]
        self.speed, self.size = info["speed"], info["size"]
        self.facing = 1.0
        self.dead = self.gone = False
        self.zones = []
        self.stunned = self.rooted = self.slowed = 0.0
        self.slow_speed = 1.0
        self.current = None  # o movimento que está a fazer
        self._effects = []
        self._already_hit = []
        self._cooldowns = {}

    @property
    def settings(self):
        """O ambiente onde está agora: o da última zona em que entrou, ou o do nível."""
        return self.zones[-1]["env"] if self.zones else self.level.env

    def pass_time(self, delta):
        self.stunned = max(self.stunned - delta, 0.0)
        self.rooted = max(self.rooted - delta, 0.0)
        self.slowed = max(self.slowed - delta, 0.0)
        for move in self._cooldowns:
            self._cooldowns[move] -= delta

    def walk_speed(self):
        if self.rooted > 0.0:
            return 0.0
        return self.speed * TILE * self.settings["speed"] * (self.slow_speed if self.slowed > 0.0 else 1.0)

    def face(self, direction):
        if direction:
            self.facing = math.copysign(1.0, direction)

    # ---------- movimentos ----------
    def can_start(self, move):
        return (not self.dead and self.current is None and self.stunned <= 0.0 and self._cooldowns.get(move["id"], 0.0) <= 0.0
                and (move["where"] == ANYWHERE or (move["where"] == GROUND) == self.on_floor))

    def start(self, move):
        self.current = move
        self._cooldowns[move["id"]] = self.cooldown_of(move)
        self.sprite.play(move["id"])
        self._enter_frame()

    def cooldown_of(self, move):
        return move["cooldown"]

    def stop_move(self):
        self.current = None
        self._effects = []

    def run_move(self):
        """Aplica o quadro em que se está. Devolve True se for ele a mandar na velocidade."""
        moved = False
        for effect in list(self._effects):
            if effect.get("hitbox"):
                self._hit(effect)
            if effect.get("velocity") and self.rooted <= 0.0:
                self.vx, self.vy = effect["velocity"][0] * self.facing, effect["velocity"][1]
                moved = True
        return moved

    def _enter_frame(self):
        if not self.current:
            return
        self._effects = [e for e in self.current["effects"] if e["frame"] == self.sprite.index]
        self._already_hit = []
        for effect in self._effects:
            self.level.sound.play_file(effect.get("sound"))
            if effect.get("particles"):
                box = effect.get("hitbox")
                x, y = (box[0] + box[2] / 2, box[1] + box[3] / 2) if box else effect.get("projectile_position", (0, 0))
                self.level.particles.spawn(effect["particles"], self.x + x * self.facing * self.size, self.y + y * self.size, self.facing)
            if effect.get("projectile"):
                x, y = effect["projectile_position"]
                self.level.shoot(effect["projectile"], self.x + x * self.facing * self.size, self.y + y * self.size, self.facing, self.targets)

    def _animation_ended(self):
        if self.current and self.sprite.name == self.current["id"]:
            self.stop_move()

    def _hit(self, effect):
        x, y, w, h = effect["hitbox"]
        box = Rect.around(self.x + (x + w / 2) * self.size * self.facing, self.y + (y + h / 2) * self.size, w * self.size, h * self.size)
        for other in self.level.actors(self.targets):
            if other not in self._already_hit and not other.dead and box.touches(other.rect):
                self._already_hit.append(other)
                if other.receive(effect, self.x):
                    self.level.sound.play("hit")
                    self.level.particles.burst("hit", other.x, other.y - other.height / 2, self.facing)

    # ---------- ser atingido ----------
    def receive(self, impact, from_x):
        """Devolve False se não lhe fez nada."""
        if self.dead:
            return False
        impact = {**IMPACT, **impact}
        self.stunned = max(self.stunned, impact["stun"])
        self.rooted = max(self.rooted, impact["root"])
        if impact["slow"] > 0.0:
            self.slowed, self.slow_speed = impact["slow"], impact["slow_speed"]
        if impact["stun"] > 0.0:
            self.stop_move()
        push_x, push_y = impact["knockback"]
        if (push_x or push_y) and impact["root"] <= 0.0:
            self.stop_move()
            away = math.copysign(1.0, self.x - from_x) if self.x != from_x else -self.facing
            self.vx, self.vy = push_x * away, push_y
        if impact["damage"] > 0:
            self.health = max(self.health - impact["damage"], 0)
            self.hurt()
            if self.health == 0:
                self.dead = True
                self.stop_move()
                self.die()
        return True

    def hurt(self):
        pass

    def die(self):
        pass

    # ---------- desenho ----------
    def status_color(self):
        """Cor de quem está atordoado, preso ou lento."""
        if self.stunned > 0.0:
            return 1.4, 1.35, 0.6
        if self.rooted > 0.0:
            return 0.75, 0.75, 0.85
        return (0.65, 0.85, 1.3) if self.slowed > 0.0 else WHITE

    def draw(self, view, tint=None, alpha=1.0, **how):
        flip = (self.facing < 0.0) != self.info["faces_left"]
        self.sprite.draw(view, self.x, self.y, self.size, tint=tint or self.status_color(), alpha=alpha, flip=flip, **how)
