"""Choques entre retângulos: andar, cair, bater nas paredes e ficar em cima das coisas."""
import math

GAP = 0.01


class Rect:
    __slots__ = ("left", "top", "right", "bottom")

    def __init__(self, left, top, right, bottom):
        self.left, self.top, self.right, self.bottom = left, top, right, bottom

    @classmethod
    def around(cls, x, y, w, h):
        """Pelo centro."""
        return cls(x - w / 2, y - h / 2, x + w / 2, y + h / 2)

    def touches(self, other):
        return self.left < other.right and self.right > other.left and self.top < other.bottom and self.bottom > other.top


class Solid(Rect):
    """Uma coisa que não se atravessa. Com one_way, só segura quem vem de cima. prop é o objeto do cenário, se for um."""
    __slots__ = ("one_way", "prop")

    def __init__(self, left, top, right, bottom, one_way=False, prop=None):
        super().__init__(left, top, right, bottom)
        self.one_way, self.prop = one_way, prop


class Body:
    """Alguém com pés: (x, y) é o ponto do chão entre eles."""

    def __init__(self, level, x, y, width, height):
        self.level = level
        self.x, self.y, self.width, self.height = x, y, width, height
        self.vx = self.vy = 0.0
        self.on_floor = False
        self.wall = 0  # para que lado aponta a parede em que se bateu: 1, -1 ou 0
        self.floor = None  # o objeto do cenário em que se está

    @property
    def rect(self):
        return Rect(self.x - self.width / 2, self.y - self.height, self.x + self.width / 2, self.y)

    def move(self, delta):
        """Anda à velocidade que tem, e para no que encontrar."""
        was_on_floor, platform = self.on_floor, self.floor
        self.wall, self.on_floor, self.floor = 0, False, None
        self._get_out()
        self.move_x(self.vx * delta)
        if self.wall:
            self.vx = 0.0
        self._move_y(self.vy * delta, was_on_floor and self.vy >= 0.0)
        if platform and not self.on_floor:  # quem sai de um objeto a andar leva a velocidade dele
            self.vx += platform.vx
            self.vy += platform.vy

    def _get_out(self):
        """Um objeto que se mexe pode ter entrado para dentro de quem estava parado."""
        me = self.rect
        for solid in self.level.solids(me):
            if solid.prop and not solid.one_way and me.touches(solid):
                ways = [(solid.top - me.bottom, 1), (solid.bottom - me.top, 1), (solid.left - me.right, 0), (solid.right - me.left, 0)]
                push, vertical = min(ways, key=lambda way: abs(way[0]))
                if vertical:
                    self.y += push
                else:
                    self.x += push
                me = self.rect

    def move_x(self, distance):
        if not distance:
            return
        me = self.rect
        path = Rect(me.left + min(distance, 0.0), me.top + GAP, me.right + max(distance, 0.0), me.bottom - GAP)
        for solid in self.level.solids(path):
            if solid.one_way or not path.touches(solid):
                continue
            if distance > 0.0 and me.right <= solid.left + GAP:
                distance, self.wall = max(0.0, min(distance, solid.left - me.right)), -1
            elif distance < 0.0 and me.left >= solid.right - GAP:
                distance, self.wall = min(0.0, max(distance, solid.right - me.left)), 1
        self.x += distance

    def _move_y(self, distance, snap):
        me = self.rect
        down = max(distance, 1.0) if snap else distance  # 1 ponto para não descolar do chão
        path = Rect(me.left + GAP, me.top + min(distance, 0.0), me.right - GAP, me.bottom + max(down, 0.0) + GAP)
        landed = None
        for solid in self.level.solids(path):
            if self.vy >= 0.0:
                rose = max(0.0, -solid.prop.dy) if solid.prop else 0.0
                if path.left < solid.right and path.right > solid.left and me.bottom <= solid.top + 0.1 + rose and me.bottom + down >= solid.top:
                    if landed is None or solid.top < landed.top:
                        landed = solid
            elif not solid.one_way and path.touches(solid) and me.top >= solid.bottom - GAP:
                distance, self.vy = min(0.0, max(distance, solid.bottom - me.top)), 0.0
        if landed:
            self.y, self.vy = landed.top, 0.0
            self.on_floor, self.floor = True, landed.prop
        else:
            self.y += distance


def ray(level, x, y, to_x, to_y):
    """O primeiro sólido entre dois pontos: (distância de 0 a 1, para onde está virada a face), ou None."""
    dx, dy, best = to_x - x, to_y - y, None
    for solid in level.solids(Rect(min(x, to_x), min(y, to_y), max(x, to_x), max(y, to_y))):
        enter, leave, face = -math.inf, math.inf, (0, 0)
        for start, step, low, high, normal in ((x, dx, solid.left, solid.right, (-1, 0)), (y, dy, solid.top, solid.bottom, (0, -1))):
            if not step:
                if not low <= start <= high:
                    enter = math.inf
                continue
            first, last = (low - start) / step, (high - start) / step
            if step < 0:
                first, last, normal = last, first, (-normal[0], -normal[1])
            if first > enter:
                enter, face = first, normal
            leave = min(leave, last)
        if 0.0 <= enter <= min(leave, 1.0) and (best is None or enter < best[0]):
            best = (enter, face)
    return best


def move_toward(value, target, step):
    return target if abs(target - value) <= step else value + math.copysign(step, target - value)


def back_and_forth(travel, speed, pause, time):
    """Onde está ao fim de time segundos quem vai até travel e volta."""
    if travel == (0.0, 0.0) or speed <= 0.0:
        return 0.0, 0.0
    one_way = math.hypot(*travel) / speed
    moment = time % (2.0 * (one_way + pause))
    part = moment / one_way if moment <= one_way + pause else 1.0 - (moment - one_way - pause) / one_way
    part = min(1.0, max(0.0, part))
    return travel[0] * part, travel[1] * part
