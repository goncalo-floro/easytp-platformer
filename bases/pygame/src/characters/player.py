"""O boneco. As distâncias em data/player.json estão em quadrados do mapa."""
import math

from ..data import TILE
from ..world.physics import move_toward
from .actor import Actor

# Ajudas que não se veem, mas fazem o salto parecer justo.
COYOTE_TIME = 0.09  # ainda salta um instante depois de sair da borda
JUMP_BUFFER = 0.12  # saltar um instante antes de tocar no chão também conta
WALL_LOCK = 0.16  # depois de saltar da parede, um instante sem poder voltar para ela


class Player(Actor):
    def __init__(self, level, info, x, y):
        super().__init__(level, info, x, y)
        self.input = level.game.input
        self.finished = False
        self.safe = 0.0
        self._coyote = self._buffer = self._hurt_time = self._wall_lock = 0.0
        self._jumps_left = 0
        self._on_wall = False
        self._was_on_floor = True
        self._grounded_time = self._clock = 0.0
        self._fall_time = 0.0  # maior do que zero a cair e um instante depois de aterrar
        self._fall_from = 0.0
        self._safe_place = (x, y)
        level.game.set_health(self.health, info["health"])

    def update(self, delta):
        self._clock += delta
        self.pass_time(delta)
        self._hurt_time = max(self._hurt_time - delta, 0.0)
        self.safe = max(self.safe - delta, 0.0)
        self._wall_lock = max(self._wall_lock - delta, 0.0)
        info, world = self.info, self.settings
        # Um pouco mais do que os quadrados pedidos, para chegar mesmo lá acima.
        height = (info["jump"] * world["jump"] + 0.3) * TILE
        gravity = 2.0 * (info["jump"] + 0.3) * TILE / info["jump_time"] ** 2 * world["gravity"]
        jump_speed = math.sqrt(2.0 * gravity * height)
        free = not self.finished and not self.dead and self.stunned <= 0.0 and self._hurt_time <= 0.0

        if free:
            for number, move in enumerate(info["moves"], 1):
                if f"action_{number}" in self.input.started and self.can_start(move):
                    self.start(move)
                    break
        moved = self.run_move() if self.current else False
        if not moved:
            self.vy = min(self.vy + (gravity + world["wind_y"]) * delta, 420.0 * world["max_fall"])
            self._walk(delta, free and (self.current is None or self.current["can_move"]), world)
        if free and self.rooted <= 0.0 and not moved:
            self._jump(delta, jump_speed)
        self._remember_fall(delta)
        falling = self.vy
        if self.dead:  # cai para fora do ecrã
            self.x, self.y, self.on_floor = self.x + self.vx * delta, self.y + self.vy * delta, False
        else:
            self.move(delta)
        if self.on_floor and not self._was_on_floor and falling > 60.0:
            self.level.sound.play("land")
            self.level.particles.burst("land", self.x, self.y, self.facing)
        self._was_on_floor = self.on_floor
        self._remember_safe_place(delta)
        self._animate()

    def _walk(self, delta, can_walk, world):
        direction = self.input.direction() if can_walk and self._wall_lock <= 0.0 else 0
        self.face(direction)
        if self._hurt_time > 0.0 or self._wall_lock > 0.0 or (self.dead and not self.on_floor):
            return
        rate = self.speed * TILE * 10.0 * (world["acceleration"] if direction else world["friction"]) * (1.0 if self.on_floor else world["air_control"])
        self.vx = move_toward(self.vx, direction * self.walk_speed() + world["wind_x"], rate * delta)

    def _jump(self, delta, jump_speed):
        self._coyote = COYOTE_TIME if self.on_floor else self._coyote - delta
        self._buffer = JUMP_BUFFER if "jump" in self.input.started else self._buffer - delta
        if self.on_floor:
            self._jumps_left = self.info["extra_jumps"]
        wall = 0 if self.on_floor else self.wall
        self._on_wall = self.info["wall_jump"] and wall != 0 and self.input.direction() == -wall and self.vy > 0.0
        if self._on_wall:
            self.vy = min(self.vy, self.info["wall_slide"] * TILE)
        if self._buffer > 0.0:
            if self._coyote > 0.0:
                self._leap(jump_speed, "jump")
            elif self.info["wall_jump"] and wall:
                self.vx = wall * max(self.speed * TILE, 90.0)
                self.face(self.vx)
                self._wall_lock = WALL_LOCK
                self._leap(jump_speed * 0.95, "wall_jump")
            elif self._jumps_left > 0:
                self._jumps_left -= 1
                self._leap(jump_speed * 0.9, "double_jump")
        if "jump" in self.input.ended and self.vy < 0.0:
            self.vy *= 0.45  # largar cedo dá um salto pequeno

    def _leap(self, strength, sound):
        self.vy = -strength
        self._coyote = self._buffer = 0.0
        self.level.sound.play(sound)
        self.level.particles.burst(sound, self.x, self.y, self.facing)

    # ---------- saltar em cima de inimigos ----------
    def _remember_fall(self, delta):
        if self.vy > 0.0 and not self.on_floor:
            if self._fall_time <= 0.0:
                self._fall_from = self.y
            self._fall_time = 0.07
        else:
            self._fall_time -= delta

    def is_stomping(self, height):
        """Se está a cair em cima de alguma coisa que está à altura height."""
        return self._fall_time > 0.0 and self._fall_from < height - 6.0

    @property
    def sliding(self):
        """Se está a escorregar por uma parede."""
        return self._on_wall and not self.on_floor and not self.dead

    def bounce(self):
        self.vy = -2.0 * self.info["jump"] * TILE / self.info["jump_time"] * 0.75
        self._jumps_left = self.info["extra_jumps"]

    # ---------- levar dano ----------
    def receive(self, impact, from_x):
        if self.finished or (self.safe > 0.0 and impact.get("damage", 1) > 0):
            return False
        return super().receive(impact, from_x)

    def hurt(self):
        self.safe = self.info["safe_time"]
        self._hurt_time = 0.35
        self.level.sound.play("hurt")
        self.level.particles.burst("hurt", self.x, self.y - self.height / 2, self.facing)
        self.level.game.set_health(self.health, self.info["health"])

    def die(self):
        self.level.sound.play("die")
        self.level.particles.burst("die", self.x, self.y - self.height / 2, self.facing)
        self.vx, self.vy = 0.0, -220.0
        self.level.after(1.3, self.level.game.game_over)

    def fall(self):
        """Caiu num buraco: perde um coração e volta ao último sítio seguro."""
        if self.finished or self.dead:
            return
        self.stop_move()
        self.vx = self.vy = 0.0
        self.health -= 1
        self.hurt()
        if self.health <= 0:
            self.dead = True
            self.die()
            return
        self.x, self.y = self._safe_place
        self.level.camera_jump()

    def start_at(self, x, y):
        self.x, self.y = x, y
        self._safe_place = x, y

    def win(self):
        self.finished = True
        self.stop_move()
        self.vx = 0.0

    def _remember_safe_place(self, delta):
        side = self.width / 2 + 2.5
        steady = (self.on_floor and self.safe <= 0.0 and self.floor is None
                  and self.level.ground_at(self.x - side, self.y) and self.level.ground_at(self.x + side, self.y))
        self._grounded_time = self._grounded_time + delta if steady else 0.0
        if self._grounded_time > 0.15:
            self._safe_place = (self.x, self.y)

    def _animate(self):
        if self.current:
            return
        show = self.sprite.show
        if self.dead or self._hurt_time > 0.0 or self.stunned > 0.0:
            show("hurt", "idle")
        elif self.finished and self.on_floor:
            show("win", "idle")
        elif self._on_wall and not self.on_floor:
            show("wall", "fall", "idle")
        elif not self.on_floor:
            show(*(("jump", "idle") if self.vy < 0.0 else ("fall", "jump", "idle")))
        elif abs(self.vx - self.settings["wind_x"]) > 5.0:
            show("run", "idle")
        else:
            show("idle")

    def draw(self, view):
        super().draw(view, alpha=0.35 if self.safe > 0.0 and self._clock % 0.16 < 0.08 else 1.0)
