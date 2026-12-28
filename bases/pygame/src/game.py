"""Guarda os corações, as moedas e o nível em que se está, e muda de ecrã."""
import json

import pygame

from . import data
from .settings import Input, Settings
from .sound import Sound
from .ui.levels import Levels
from .ui.screen import Screen
from .view import View
from .world.level import Level

STEP = 1 / 60  # o jogo anda sempre a este passo, seja qual for o computador
SIZE = (1280, 720)
PROGRESS = "progress.json"
REACHED = "reached.json"  # o nível mais longe a que já se chegou. Não se apaga no fim do jogo


class Game:
    def __init__(self, name):
        self.name = name
        pygame.init()
        pygame.display.set_caption(name)
        info = data.load("game.json")
        self.style = info["style"]
        self.settings = Settings(info)
        self.input = Input(self.settings)
        self.view = None
        self._smooth = info["smooth"]
        self._window()
        self.sound = Sound(info["sounds"], self.settings)
        self.health = self.max_health = self.coins = 0
        self.level_number = 1
        self._coins_before_level = 0
        self.checkpoint = None  # o último ponto de controlo deste nível
        self.taken = []  # as moedas que já se apanharam neste nível
        self._at_checkpoint = None  # o que se tinha ao tocar no ponto de controlo
        self.level = None
        self.hud = Screen(self, "hud", music=False)
        self.screen = None  # o ecrã inteiro que se vê quando não se está num nível
        self.overlays = []  # os que abrem por cima: pausa, opções e controlos
        self.running = True
        self._open("main")

    # ---------- janela ----------
    def _window(self):
        if (data.ROOT / "assets" / "icon.png").is_file():
            pygame.display.set_icon(pygame.image.load(str(data.ROOT / "assets" / "icon.png")))
        full = self.settings.fullscreen
        window = pygame.display.set_mode((0, 0) if full else SIZE, pygame.FULLSCREEN if full else pygame.RESIZABLE)
        if self.view:
            self.view.resize(window)
        else:
            self.view = View(window, self._smooth)

    def set_fullscreen(self, on):
        self.settings.fullscreen = on
        self.settings.save()
        self._window()

    # ---------- níveis e ecrãs ----------
    def has_level(self, number):
        return data.exists(f"levels/level_{number}.json")

    def count_levels(self):
        count = 0
        while self.has_level(count + 1):
            count += 1
        return count

    def reached(self):
        try:
            number = int(json.loads((data.SAVES / REACHED).read_text(encoding="utf-8")))
        except (OSError, ValueError, TypeError):
            number = 1
        return min(max(number, 1), max(self.count_levels(), 1))

    def go_to_level(self, number):
        if not self.has_level(number):
            return
        self.level_number = number
        self._coins_before_level = self.coins
        self.checkpoint, self.taken, self._at_checkpoint = None, [], None
        if number > 1:
            self._save()
        if number > self.reached():
            try:
                (data.SAVES / REACHED).write_text(json.dumps(number), encoding="utf-8")
            except OSError:
                pass
        self._start_level()
        self.level.announce()

    def _start_level(self):
        self.screen, self.overlays = None, []
        self.level = Level(self, self.level_number)

    def reach_checkpoint(self, point):
        self.checkpoint = point
        self._at_checkpoint = {"point": point, "coins": self.coins, "taken": list(self.taken)}
        self._save()

    def _retry(self):
        """Volta ao último ponto de controlo ou, se não houver, ao princípio do nível."""
        if not self._at_checkpoint:
            self.coins = self._coins_before_level
            self.go_to_level(self.level_number)
            self.level.announced = 0.0
            return
        self.checkpoint, self.coins, self.taken = self._at_checkpoint["point"], self._at_checkpoint["coins"], list(self._at_checkpoint["taken"])
        self._start_level()

    def leave_level(self, destination):
        """destination é um nível, 0 para o fim do jogo, ou -1 para o nível seguinte."""
        after = self.level_number + 1 if destination < 0 else destination
        if after > 0 and self.has_level(after):
            self.go_to_level(after)
        else:
            try:
                (data.SAVES / PROGRESS).unlink()
            except OSError:
                pass
            self._open("won")

    # ---------- guardar o progresso: sozinho, ao chegar a um nível novo e a cada ponto de controlo ----------
    def _save(self):
        progress = {"level": self.level_number, "coins": self._coins_before_level, "checkpoint": self._at_checkpoint}
        try:
            (data.SAVES / PROGRESS).write_text(json.dumps(progress), encoding="utf-8")
        except OSError:
            pass  # numa pasta em que não se pode escrever, joga-se na mesma

    def progress(self):
        """O que está guardado, ou None."""
        try:
            saved = json.loads((data.SAVES / PROGRESS).read_text(encoding="utf-8"))
            return saved if self.has_level(saved["level"]) else None
        except (OSError, ValueError, KeyError, TypeError):
            return None

    def _continue(self):
        saved = self.progress()
        if saved:
            self.level_number, self._coins_before_level, self._at_checkpoint = saved["level"], saved["coins"], saved["checkpoint"]
            self._retry()

    def game_over(self):
        self._open("lost")

    def _open(self, name):
        self.overlays = []
        self.screen, self.level = Screen(self, name), None

    @property
    def paused(self):
        return any(s.name == "pause" for s in self.overlays)

    def set_paused(self, paused):
        self.overlays = [Screen(self, "pause")] if paused else []
        self.input.step_done()  # o botão com que se saiu da pausa não conta como um salto
        self.sound.play("pause")

    def do(self, action):
        """O que os botões dos ecrãs podem fazer."""
        if action == "play" and self.reached() > 1:
            self.overlays.append(Levels(self))
        elif action == "play":
            self.coins = 0
            self.go_to_level(1)
        elif action.startswith("level "):
            self.coins = 0
            self.go_to_level(int(action[6:]))
        elif action == "continue":
            self._continue()
        elif action == "retry":
            self._retry()
        elif action == "restart":
            self.coins = self._coins_before_level
            self.go_to_level(self.level_number)
        elif action == "menu":
            self._open("main")
        elif action in ("options", "controls"):
            self.overlays.append(Screen(self, action))
        elif action == "resume":
            self.set_paused(False)
        elif action == "quit":
            self.running = False

    def set_health(self, now, most):
        self.health, self.max_health = now, most

    def fill(self, text):
        """Troca {game}, {coins}, {level}, {level_name} e {health} pelo que valem."""
        for key, value in (("game", self.name), ("coins", self.coins), ("level", self.level_number), ("level_name", self.level.title if self.level else ""), ("health", self.health)):
            text = text.replace("{" + key + "}", str(value))
        return text

    # ---------- andar ----------
    def read(self, event):
        if event.type == pygame.QUIT:
            self.running = False
        elif event.type == pygame.VIDEORESIZE and not self.settings.fullscreen:
            self.view.resize(pygame.display.get_surface())
        code = self.input.read(event)
        top = self.overlays[-1] if self.overlays else self.screen
        waiting = top and any(getattr(w, "waiting", False) for w in top.widgets)
        if code and not waiting and code in self.input.codes("pause"):
            if top and top.name in ("options", "controls", "levels"):
                top.close()
            elif self.level:
                self.set_paused(not self.paused)
        elif top:
            top.read(event, code)

    def step(self):
        """Um passo do jogo, sempre do mesmo tamanho."""
        if self.level and not self.overlays:
            self.level.update(STEP)
        self.input.step_done()

    def draw(self):
        self.view.begin()
        if self.level:
            self.level.draw(self.view)
            self.hud.draw(self.view)
        elif self.screen:
            self.screen.draw(self.view)
        for screen in self.overlays:
            screen.draw(self.view)

    def run(self):
        clock, late = pygame.time.Clock(), 0.0
        while self.running:
            late = min(late + clock.tick(60) / 1000, 5 * STEP)  # se o computador se atrasar muito, o jogo abranda em vez de saltar
            for event in pygame.event.get():
                self.read(event)
            while late >= STEP * 0.75:  # o relógio não acerta sempre em cheio
                self.step()
                late -= STEP
            self.draw()
            pygame.display.flip()
        pygame.quit()
