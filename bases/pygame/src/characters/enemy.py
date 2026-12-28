"""Um inimigo. O que faz está em data/enemies/, e o percurso define-se em cada nível, em dx e dy."""
import math

from ..data import TILE
from ..world.physics import back_and_forth, move_toward
from .actor import Actor

PATROL = 0  # anda no chão: sem percurso, vai até às paredes e às bordas
FLY = 1  # voa pelo percurso, às ondas
STILL = 2  # fica parado
CHASE = 3  # anda atrás do boneco quando o vê


class Enemy(Actor):
    targets = "player"

    def __init__(self, level, info, x, y, travel=(0.0, 0.0)):
        super().__init__(level, info, x, y)
        self.home, self.travel = (x, y), travel
        self.phase = 1  # dos bosses: a vida divide-se por phases
        self._clock = self._path_time = self._flash = 0.0
        self.face(travel[0] or -1.0)

    def update(self, delta):
        self._clock += delta
        self._flash = max(self._flash - delta, 0.0)
        self.pass_time(delta)
        if self.dead:
            self.vy += 700.0 * delta
            self.x, self.y = self.x + self.vx * delta, self.y + self.vy * delta
            return
        player, behaviour = self.level.player, self.info["behaviour"]
        away = (math.inf, math.inf) if player.dead else (player.x - self.x, player.y - self.y)
        if self.info["boss"] and abs(away[0]) < self.info["sight"] * TILE:
            self.level.boss = self
        if self.stunned <= 0.0 and not self.current:
            self._try_attack(away)
        moved = self.run_move() if self.current else False
        flying = behaviour == FLY
        if not moved and not flying:
            self.vy = min(self.vy + 700.0 * self.settings["gravity"] * delta, 420.0 * self.settings["max_fall"])
        if self.current or self.stunned > 0.0 or self._flash > 0.0:
            if not moved:
                self.vx = move_toward(self.vx, 0.0, 400.0 * delta)
                if flying:
                    self.vy = move_toward(self.vy, 0.0, 400.0 * delta)
            self.move(delta)
        elif flying:
            self._fly(delta)
        else:
            self._walk(delta, away)
            self.move(delta)
        self._touch(player)
        if not self.current and not self.dead:
            if self._flash > 0.0 or self.stunned > 0.0:
                self.sprite.show("hurt", "idle")
            else:
                self.sprite.show(*(("run", "idle") if abs(self.vx) > 3.0 or flying else ("idle",)))

    def _try_attack(self, away):
        for move in self.info["moves"]:
            reach = move["range"] * TILE
            if self.can_start(move) and abs(away[0]) <= reach and abs(away[1]) <= max(reach * 0.6, 24.0):
                self.face(away[0])
                self.start(move)
                return

    def _walk(self, delta, away):
        behaviour, sight = self.info["behaviour"], self.info["sight"] * TILE
        if behaviour == STILL:
            self.vx = move_toward(self.vx, self.settings["wind_x"], 400.0 * delta)
            if abs(away[0]) < sight:
                self.face(away[0])
            return
        blocked = self.wall == -self.facing
        edge = self.on_floor and not self.level.ground_at(self.x + (self.width / 2 + 1) * self.facing, self.y, 6.0)
        if behaviour == CHASE and abs(away[0]) < sight and abs(away[1]) < 48.0:
            if abs(away[0]) > 4.0:
                self.face(away[0])
            self.vx = 0.0 if edge or blocked or abs(away[0]) <= 4.0 else self.walk_speed() * self.facing
            return
        if self.on_floor:
            if blocked or edge:
                self.face(-self.facing)
            elif self.travel[0]:
                start, end = sorted((self.home[0], self.home[0] + self.travel[0]))
                if self.x <= start:
                    self.face(1.0)
                elif self.x >= end:
                    self.face(-1.0)
        self.vx = self.walk_speed() * self.facing

    def _fly(self, delta):
        self._path_time += delta * (self.walk_speed() / (self.speed * TILE) if self.speed else 0.0)
        before = self.x
        x, y = back_and_forth(self.travel, self.speed * TILE, 0.2, self._path_time)
        self.x, self.y = self.home[0] + x, self.home[1] + y + math.sin(self._clock * 3.0) * self.info["wave"]
        self.vx = self.vy = 0.0
        if abs(self.x - before) > 0.01:
            self.face(self.x - before)

    # ---------- bosses: têm fases, não são empurrados nem atordoados, e a saída só abre quando morrem ----------
    @property
    def anger(self):
        """Quantas vezes mais rápido está, por causa da fase."""
        return self.info["rage"] ** (self.phase - 1)

    def walk_speed(self):
        return super().walk_speed() * self.anger

    def cooldown_of(self, move):
        return super().cooldown_of(move) / self.anger

    def can_start(self, move):
        return move["phase"] <= self.phase and super().can_start(move)

    def receive(self, impact, from_x):
        if self.info["boss"]:
            impact = {**impact, "knockback": [0, 0], "stun": 0.0, "root": 0.0}
        return super().receive(impact, from_x)

    def _next_phase(self):
        phases, most = self.info["phases"], self.info["health"]
        now = min(phases, 1 + (most - self.health) * phases // most)
        if now > self.phase:
            self.phase = now
            self.stop_move()
            self._cooldowns.clear()
            self._flash = 0.7
            self.level.sound.play("boss_phase")
            self.level.particles.burst("boss_phase", self.x, self.y - self.height / 2, self.facing)

    def _touch(self, player):
        if self.dead or player.dead or not self.rect.touches(player.rect):
            return
        if self.info["stompable"] and player.is_stomping(self.y) and (self.height < 20 or player.y < self.y - self.height / 2):
            player.bounce()
            self.level.sound.play("stomp")
            self.level.particles.burst("stomp", player.x, player.y, player.facing)
            self.receive({"knockback": [0, 0]}, player.x)
        elif self.info["contact"]:
            player.receive(self.info["contact"], self.x)

    def hurt(self):
        self._flash = 0.2
        if self.health > 0:
            self._next_phase()
            self._sound("hurt_sound", "enemy_hurt")
            self.level.particles.burst("enemy_hurt", self.x, self.y - self.height / 2, self.facing)

    def die(self):
        self._sound("die_sound", "enemy_die")
        self.level.particles.burst("enemy_die", self.x, self.y - self.height / 2, self.facing)
        self.sprite.show("die", "hurt", "idle")
        self.vx, self.vy = 0.0, -120.0
        self.level.after(1.0, self._leave)

    def _leave(self):
        self.gone = True

    def _sound(self, own, usual):
        if self.info[own]:
            self.level.sound.play_file(self.info[own])
        else:
            self.level.sound.play(usual)

    def draw(self, view):
        fallen = self.dead and not self.sprite.has("die")
        super().draw(view, tint=(3.0, 3.0, 3.0) if self._flash % 0.2 > 0.12 else None, upside_down=fallen)
