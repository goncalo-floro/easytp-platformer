"""Os sons, pelo nome que têm em data/game.json: sound.play("coin")

Há três faixas, music, sfx e ui, e todas passam pela principal, master.
"""
import pygame

from .data import ROOT


class Sound:
    def __init__(self, sounds, settings):
        self.sounds, self.settings = sounds, settings
        self._loaded = {}
        self._music = None
        self._music_volume = 1.0
        try:
            pygame.mixer.init()
            pygame.mixer.set_num_channels(32)
            self.on = True
        except pygame.error:  # um computador sem som
            self.on = False

    def play(self, event):
        sound = self.sounds.get(event)
        if sound:
            self.play_file(sound, sound["track"])

    def play_file(self, sound, track="sfx"):
        """sound é {"file": caminho, "volume": número}, ou None."""
        if not sound or not self.on:
            return
        if sound["file"] not in self._loaded:
            self._loaded[sound["file"]] = pygame.mixer.Sound(str(ROOT / sound["file"]))
        channel = pygame.mixer.find_channel(True)
        channel.play(self._loaded[sound["file"]])
        channel.set_volume(min(1.0, sound["volume"] * self.settings.volumes[track] * self.settings.volumes["master"]))

    def play_music(self, sound):
        """Continua a mesma música se já estiver a tocar. Sem música, para a que estiver."""
        self._music_volume = sound["volume"] if sound else 1.0
        self.update_volumes()
        if (sound and sound["file"]) == self._music or not self.on:
            return
        self._music = sound and sound["file"]
        pygame.mixer.music.stop()
        if sound:
            pygame.mixer.music.load(str(ROOT / sound["file"]))
            pygame.mixer.music.play(-1)

    def update_volumes(self):
        if self.on:
            pygame.mixer.music.set_volume(min(1.0, self._music_volume * self.settings.volumes["music"] * self.settings.volumes["master"]))

    def sample(self, track):
        """Um exemplo de uma faixa, para se ouvir o volume ao mudá-lo."""
        for event, sound in self.sounds.items():
            if track in ("master", sound["track"]):
                return self.play(event)
