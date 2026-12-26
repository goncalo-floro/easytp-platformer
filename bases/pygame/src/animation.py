"""Uma animação a andar. As animações estão em data/, cada uma com fps, loop e frames."""
from .view import WHITE


class Sprite:
    def __init__(self, animations, name="idle"):
        self.animations = animations
        self.name, self.index, self.playing = name, 0, True
        self._part = 0.0  # quanto do quadro já passou
        self.on_frame = self.on_end = None  # o que chamar ao mudar de quadro e ao acabar

    def has(self, name):
        return bool(self.animations.get(name, {}).get("frames"))

    @property
    def frame(self):
        frames = self.animations.get(self.name, {}).get("frames")
        return frames[self.index] if frames else None

    def play(self, name):
        """Do princípio."""
        self.name, self.index, self.playing, self._part = name, 0, True, 0.0

    def show(self, *names):
        """Toca a primeira que existir. Se já estiver a tocar, continua."""
        for name in names:
            if self.has(name):
                if self.name != name or not self.playing:
                    self.play(name)
                return

    def update(self, delta):
        if not self.playing or not self.has(self.name):
            return
        self._part += self.animations[self.name]["fps"] * delta
        while self._part >= 1.0 and self.playing:
            self._part -= 1.0
            now = self.animations[self.name]
            if self.index + 1 < len(now["frames"]):
                self.index += 1
            elif now["loop"]:
                self.index = 0
            else:
                self.playing, self._part = False, 0.0
                if self.on_end:
                    self.on_end()
                return
            if self.on_frame and len(now["frames"]) > 1:
                self.on_frame()

    def draw(self, view, x, y, size=1.0, center=False, tint=WHITE, alpha=1.0, **how):
        """Com os pés em (x, y), seja qual for o tamanho da imagem. Com center, é o meio que fica lá."""
        if self.frame:
            up = 0.0 if center else view.size(self.frame)[1] * size / 2
            view.sprite(self.frame, x, y - up, size, alpha, tint=tint, **how)
