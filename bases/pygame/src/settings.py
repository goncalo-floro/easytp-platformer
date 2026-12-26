"""Botões, volumes e ecrã inteiro. Guarda em settings.json o que a pessoa escolheu."""
import json

import pygame

from . import data

try:  # comandos: há versões do pygame sem isto
    from pygame._sdl2 import controller
except ImportError:
    controller = None

# As teclas de cada ação estão em data/game.json. Estas funcionam sempre também.
ALSO = {"move_left": [pygame.K_a], "move_right": [pygame.K_d], "jump": [pygame.K_w, pygame.K_UP], "pause": [pygame.K_p]}
BUTTONS = {"move_left": 13, "move_right": 14, "jump": 0, "action_1": 2, "action_2": 3, "action_3": 1, "action_4": 9, "action_5": 10, "action_6": 4, "pause": 6}
AXES = {"move_left": (0, -1), "move_right": (0, 1)}
KEYS = {"Shift": pygame.K_LSHIFT, "Ctrl": pygame.K_LCTRL, "Enter": pygame.K_RETURN, "Comma": pygame.K_COMMA, "Period": pygame.K_PERIOD}
SAME = {pygame.K_RSHIFT: pygame.K_LSHIFT, pygame.K_RCTRL: pygame.K_LCTRL, pygame.K_KP_ENTER: pygame.K_RETURN}
DEADZONE = 0.3


def key_label(key):
    name = {pygame.K_LSHIFT: "Shift", pygame.K_LCTRL: "Ctrl", pygame.K_RETURN: "Enter"}.get(key) or pygame.key.name(key)
    return name.upper() if len(name) == 1 else name.title()


class Settings:
    def __init__(self, info):
        saved = self._read()
        self.actions = info["controls"]
        self.volumes = {**info["volumes"], **saved.get("volumes", {})}
        self.fullscreen = bool(saved.get("fullscreen"))
        self.keys = {a["action"]: saved.get("keys", {}).get(a["action"]) or KEYS.get(a["key"]) or pygame.key.key_code(a["key"].lower()) for a in self.actions}

    @staticmethod
    def _read():
        try:
            return json.loads((data.SAVES / "settings.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {}

    def save(self):
        try:
            (data.SAVES / "settings.json").write_text(json.dumps({"volumes": self.volumes, "fullscreen": self.fullscreen, "keys": self.keys}, indent=2), encoding="utf-8")
        except OSError:
            pass  # numa pasta em que não se pode escrever, joga-se na mesma

    def set_key(self, action, key):
        """Muda a tecla de um botão. Se outro já a usava, trocam."""
        for other, used in self.keys.items():
            if other != action and used == key:
                self.keys[other] = self.keys[action]
        self.keys[action] = key
        self.save()


class Input:
    """O que está carregado, venha do teclado ou do comando."""

    def __init__(self, settings):
        self.settings = settings
        self.down = set()  # ("key", tecla), ("button", botão) ou ("axis", eixo, lado)
        self.started = set()  # ações que começaram desde o último passo do jogo
        self.ended = set()
        self.pads = []
        if controller:
            controller.init()

    def codes(self, action):
        used = set(self.settings.keys.values())
        codes = {("key", self.settings.keys.get(action))} | {("key", k) for k in ALSO.get(action, []) if k not in used}
        if action in BUTTONS:
            codes.add(("button", BUTTONS[action]))
        if action in AXES:
            codes.add(("axis", *AXES[action]))
        return codes

    def held(self, action):
        return bool(self.codes(action) & self.down)

    def set(self, code, on):
        if on == (code in self.down):
            return
        actions = [a for a in self.settings.keys if code in self.codes(a)]
        before = [self.held(a) for a in actions]
        (self.down.add if on else self.down.discard)(code)
        for action, was in zip(actions, before):
            if self.held(action) != was:
                (self.ended if was else self.started).add(action)

    def step_done(self):
        self.started.clear()
        self.ended.clear()

    def clear(self):
        for code in list(self.down):
            self.set(code, False)

    def direction(self):
        return self.held("move_right") - self.held("move_left")

    def read(self, event):
        """Guarda um acontecimento do pygame. Devolve o código do que se carregou agora, ou None."""
        code, on = None, False
        if event.type in (pygame.KEYDOWN, pygame.KEYUP):
            code, on = ("key", SAME.get(event.key, event.key)), event.type == pygame.KEYDOWN
        elif event.type in (pygame.CONTROLLERBUTTONDOWN, pygame.CONTROLLERBUTTONUP):
            code, on = ("button", event.button), event.type == pygame.CONTROLLERBUTTONDOWN
        elif event.type == pygame.CONTROLLERAXISMOTION:
            for side in (-1, 1):
                self.set(("axis", event.axis, side), event.value / 32767 * side > DEADZONE)
        elif event.type == pygame.CONTROLLERDEVICEADDED and controller:
            self.pads.append(controller.Controller(event.device_index))
        elif event.type == pygame.WINDOWFOCUSLOST:
            self.clear()
        if code:
            self.set(code, on)
        return code if on else None
