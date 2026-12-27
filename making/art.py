"""Desenha todas as imagens do platformer. Uso: python making/art.py (precisa do Pillow)

Cada letra é uma cor da paleta e cada ponto é transparente, por isso dá para mudar os bonecos aqui mesmo.
"""
import math
import os
import random

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = 16


def rgb(text):
    return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def paint(rows, palette):
    image = Image.new("RGBA", (T, len(rows)))
    for y, row in enumerate(rows):
        assert len(row) == T, (len(row), row)
        for x, key in enumerate(row):
            if key != ".":
                image.putpixel((x, y), rgb(palette[key]))
    return image


def sheet(frames):
    out = Image.new("RGBA", (sum(f.width for f in frames), frames[0].height))
    x = 0
    for frame in frames:
        out.paste(frame, (x, 0))
        x += frame.width
    return out


def save(image, *path):
    path = os.path.join(ROOT, *path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path)


# ---------- o boneco: 10 quadros de 16x16 (parado 2, correr 4, saltar, cair, magoado, vencer) ----------
HEADS = {
    "sprout": [".......lll......", "..lll.lkkl......", "..lkklkl........", ".....okoooo....."],
    "cat": ["................", "....o....o......", "...obo..obo.....", "...obbooobbo...."],
    "robot": ["........l.......", "........k.......", "........k.......", "....oooooooo...."],
}
FACE = {
    "sprout": ["...obbbbbbbbo...", "...obbbebbebo...", "...obbbebbebo...", "...obcbbbbbbo...", "...odbbbbbbdo...", "....oddddddo...."],
    "cat": ["...obbbbbbbbo...", "...obbbebbebo...", "...obbbebbebo...", "...obbbbwcwbo...", "...odbbbwwbdo...", "....oddddddo...."],
    "robot": ["...obbbbbbbbo...", "...obkkkkkkko...", "...obkkekkeko...", "...obkkkkkkko...", "...odbbbbbbdo...", "....oddddddo...."],
}
BODY = ["....osssssso....", "....osssssso....", "....odssssdo...."]
LEGS = {
    "stand": ["....off..ffo....", "....ooo..ooo...."],
    "run1": ["...off....ffo...", "...oo......oo..."],
    "run2": [".....offffo.....", ".....oooooo....."],
    "run3": ["..offo...offo...", "..oo......ooo..."],
    "air": ["...offo.offo....", "....oo...oo....."],
    "fall": ["...ffo....off...", "..oo........oo.."],
}
PALETTES = {
    "sprout": {"o": "#2b2238", "b": "#f3d9a4", "d": "#d6a868", "c": "#ee9d86", "e": "#2b2238", "l": "#7cc65a", "k": "#3f8b4a", "s": "#d95f4b", "f": "#6b4a3a", "w": "#ffffff"},
    "cat": {"o": "#2a2433", "b": "#f0a04b", "d": "#c9722f", "c": "#e8788a", "e": "#2a2433", "l": "#ffffff", "k": "#ffffff", "s": "#4f7bd0", "f": "#fbe9d0", "w": "#fff4e2"},
    "robot": {"o": "#1f2937", "b": "#c4d0dc", "d": "#8a9bb0", "c": "#c4d0dc", "e": "#6ff0d2", "l": "#ff6b5e", "k": "#27364a", "s": "#6d7fd6", "f": "#4a5a70", "w": "#ffffff"},
}


# O nome e o número de quadros de cada animação, pela ordem em que estão em player.png.
HERO_FRAMES = [("idle", 2), ("run", 4), ("jump", 1), ("fall", 1), ("hurt", 1), ("win", 1), ("wall", 1), ("dash", 1), ("attack", 3), ("shoot", 2)]


def hero(name):
    """17 quadros de 32x24, com os pés a meio em baixo. Sobra espaço à volta para os golpes."""
    palette = PALETTES[name]
    ink, light, glow = rgb(palette["o"]), rgb("#ffffff"), rgb("#ffe08a")

    def frame(legs, drop=0, face=None, lean=0):
        rows = HEADS[name] + (face or FACE[name]) + BODY[:3 - drop] + LEGS[legs]
        rows = (["." * T] * T + rows)[-T:]
        image = Image.new("RGBA", (32, 24))
        body = paint(rows, palette)
        if lean:  # inclina para a frente: as linhas de cima andam mais
            for y in range(T):
                image.paste(body.crop((0, y, T, y + 1)), (8 + lean * (T - y) // T, 8 + y))
        else:
            image.paste(body, (8, 8))
        return image, ImageDraw.Draw(image)

    def arm(draw, x, y):
        draw.rectangle((19, y, x, y + 2), fill=rgb(palette["b"]), outline=ink)
    closed = [row.replace("e", "o") if i == 2 else row.replace("e", "k" if name == "robot" else "b") for i, row in enumerate(FACE[name])]
    frames = [frame(*a)[0] for a in (("stand",), ("stand", 1), ("run1",), ("run2", 1), ("run3",), ("run2", 1), ("air",), ("fall",), ("fall", 1, closed), ("air", 0, closed))]

    wall, draw = frame("fall")
    draw.rectangle((20, 11, 23, 13), fill=rgb(palette["b"]), outline=ink)
    dash, draw = frame("run3", 1, None, 5)
    for y, x in ((12, 0), (16, 2), (20, 0)):
        draw.line((x, y, x + 6, y), fill=light)
    ready, draw = frame("stand", 1, None, -3)
    draw.line((6, 6, 9, 10), fill=light)
    swing, draw = frame("run1", 0, None, 3)
    arm(draw, 23, 16)
    for r, color in ((11, light), (10, glow), (9, glow)):
        draw.arc((18 - r, 13 - r, 18 + r, 13 + r), -70, 70, fill=color)
    after, draw = frame("run1", 0, None, 2)
    arm(draw, 22, 18)
    draw.arc((7, 2, 29, 24), 10, 65, fill=glow)
    aim, draw = frame("stand")
    arm(draw, 24, 16)
    fire, draw = frame("stand", 0, None, -2)
    arm(draw, 23, 16)
    draw.line((26, 17, 30, 17), fill=glow)
    draw.line((28, 15, 28, 19), fill=light)
    return sheet(frames + [wall, dash, ready, swing, after, aim, fire])


# ---------- inimigos e objetos ----------
WALKER = [[
    "................",
    "................",
    "................",
    "................",
    "......oooo......",
    "....oossssoo....",
    "...osssdsssso...",
    "..ossdsssdssso..",
    "..osssssssssso..",
    ".oosdsssdsssdoo.",
    ".obosssssssssbo.",
    ".obbooooooooebo.",
    ".obbbbbbbbbbbbo.",
    "..ooooooooooooo.",
    "...ofo..ofo.....",
    "...oo...oo......",
], [
    "................",
    "................",
    "................",
    "................",
    "................",
    "......oooo......",
    "....oossssoo....",
    "...osssdsssso...",
    "..ossdsssdssso..",
    "..osssssssssso..",
    ".oosdsssdsssdoo.",
    ".obbooooooooebo.",
    ".obbbbbbbbbbbbo.",
    "..oooooooooooo..",
    "....ofo...ofo...",
    "....oo....oo....",
]]
FLYER = [[
    "................",
    "................",
    ".oo..........oo.",
    "oaao...oo...oaao",
    "oaaao.obbo.oaaao",
    "oaaaaobbbboaaaao",
    ".oaaaobebeoaaao.",
    "..oaaobbbboaao..",
    "...oaobbbboao...",
    "....oobddboo....",
    "......oddo......",
    ".......oo.......",
    "................",
    "................",
    "................",
    "................",
], [
    "................",
    "................",
    "................",
    ".......oo.......",
    "......obbo......",
    ".....obbbbo.....",
    "..ooobebeooo....",
    ".oaaobbbboaao...",
    "oaaaobbbboaaao..",
    "oaaoobddboaaao..",
    "oao...oddo.oao..",
    ".o.....oo...o...",
    "................",
    "................",
    "................",
    "................",
]]
WALKER_COLORS = {"o": "#2b2238", "s": "#8a4fa3", "d": "#c78be0", "b": "#e9c39a", "e": "#2b2238", "f": "#6b4a3a"}
FLYER_COLORS = {"o": "#2b2238", "a": "#e07a5f", "b": "#f4e3c1", "d": "#c9a77a", "e": "#2b2238"}
SPIKES = [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "...o.......o....",
    "..owo.....owo...",
    "..owo..o..owo...",
    ".owwdoowoowwdo..",
    ".owwdoowoowwdo..",
    "owwwddowwdwwddo.",
    "owwwddwwwdwwwddo",
    "oooooooooooooooo",
]
SPIKE_COLORS = {"o": "#2b2238", "w": "#e6edf2", "d": "#9aa9b8"}
FLAG = {"o": "#2b2238", "p": "#d9c7a3", "r": "#f2b134", "s": "#d98324"}


PLANT = [[
    "................", "......oooo......", ".....oppppo.....", "....opppdppo....", "...opppppppoo...", "...opeppppoppo..", "...opppppoppppo.", "...odpppooppppo.",
    "....oddpooddpo..", ".....oooo.ooo...", "......oso.......", "...ooosso.......", "..osssosooooo...", "...oooossossso..", "......ossooo....", ".....oooooo....."], [
    "................", "................", "......oooo......", ".....oppppo.....", "....opppdppoo...", "...opppppppopo..", "...opeppppopppo.", "...oppppppopppo.",
    "...oddppppoodpo.", "....ooddpo.oo...", "......oso.......", "...ooosso.......", "..osssosooooo...", "...oooossossso..", "......ossooo....", ".....oooooo....."]]
PLANT_COLORS = {"o": "#2b2238", "p": "#d95f8a", "d": "#a13d6b", "e": "#fff4e2", "s": "#4f9b57"}
BEAR = [[*["................"] * 9, ".o..o..o..o..o..", "owoowoowoowoowo.", "owwowwowwowwowo.", ".oooooooooooooo.", "oggggggddggggggo", "oddddddooddddddo", ".oooooooooooooo."],
        [*["................"] * 4, "......oooo......", ".....owwwwo.....", "....owwoowwo....", "...oggwoowggo...", "...oggowwoggo...", "...ogwwoowwgo...", "...oggowwoggo...", "...oggwoowggo...",
         ".oooggooooggooo.", "oggggggddggggggo", "oddddddooddddddo", ".oooooooooooooo."]]
BEAR_COLORS = {"o": "#2b2238", "w": "#e6edf2", "g": "#9aa9b8", "d": "#6b7a8c"}


def saw(turn):
    image = Image.new("RGBA", (24, 24))
    draw = ImageDraw.Draw(image)
    points = []
    for i in range(20):
        angle, r = math.tau * (i + turn / 2) / 20 * 1, 11.5 if i % 2 == 0 else 8
        points.append((11.5 + math.cos(angle) * r, 11.5 + math.sin(angle) * r))
    draw.polygon(points, fill=rgb("#c3ced9"), outline=rgb("#2b2238"))
    draw.ellipse((5, 5, 18, 18), fill=rgb("#9aa9b8"))
    draw.ellipse((9, 9, 14, 14), fill=rgb("#d95f4b"), outline=rgb("#2b2238"))
    return image


def mud(step):
    image = Image.new("RGBA", (32, 16))
    draw = ImageDraw.Draw(image)
    draw.ellipse((0, 8, 31, 19), fill=rgb("#6b4a5e"), outline=rgb("#2b2238"))
    draw.line((5, 11, 14, 10), fill=rgb("#94708a"))
    for x, y, r in (((9, 11, 2), (21, 12, 1)), ((9, 10, 1), (21, 10, 2)))[step]:
        draw.ellipse((x - r, y - r, x + r, y + r), fill=rgb("#94708a"), outline=rgb("#2b2238"))
    return image


def electric(step):
    image = Image.new("RGBA", (T, 32))
    draw = ImageDraw.Draw(image)
    for y in (0, 27):
        draw.rectangle((3, y, 12, y + 4), fill=rgb("#4f5d86"), outline=rgb("#2b2238"))
    if step:
        rand = random.Random(step)
        points = [(rand.randrange(4, 12), y) for y in range(5, 28, 4)]
        draw.line(points, fill=rgb("#fff3a0"), width=3)
        draw.line(points, fill=rgb("#ffffff"), width=1)
    return image


def crate():
    image = Image.new("RGBA", (T, T), rgb("#c98f52"))
    draw = ImageDraw.Draw(image)
    draw.line((2, 2, 13, 13), fill=rgb("#9c6236"), width=3)
    draw.rectangle((0, 0, 15, 15), outline=rgb("#2b2238"))
    draw.rectangle((1, 1, 14, 14), outline=rgb("#e2b377"))
    return image


def lift(step):
    image = Image.new("RGBA", (48, 12))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, 47, 7), 2, fill=rgb("#8fa7c9"), outline=rgb("#2b2238"))
    draw.line((2, 1, 45, 1), fill=rgb("#d7e3f4"))
    for x in (12, 35):
        draw.polygon([(x - 3, 8), (x + 3, 8), (x, 11 if step else 9)], fill=rgb("#f6c945"), outline=rgb("#e07a3f"))
    return image


def torch(step):
    image = Image.new("RGBA", (T, 24))
    draw = ImageDraw.Draw(image)
    draw.rectangle((6, 11, 9, 23), fill=rgb("#8a5a3a"), outline=rgb("#2b2238"))
    draw.polygon([(3, 11), (12, 11), (7 + (step - 1) * 2, 1 + step)], fill=rgb("#e8683f"), outline=rgb("#2b2238"))
    draw.polygon([(5, 10), (10, 10), (7, 5 + step)], fill=rgb("#f9d65c"))
    return image


def bird(step):
    image = Image.new("RGBA", (T, T))
    draw = ImageDraw.Draw(image)
    draw.ellipse((4, 6, 11, 11), fill=rgb("#5fa8d8"), outline=rgb("#2b2238"))
    draw.polygon([(11, 8), (14, 9), (11, 10)], fill=rgb("#f6c945"), outline=rgb("#2b2238"))
    draw.polygon([(5, 8), (9, 8), (5, 2 if step else 14)], fill=rgb("#d7ecf8"), outline=rgb("#2b2238"))
    return image


def shot(color, core, step):
    image = Image.new("RGBA", (12, 12))
    draw = ImageDraw.Draw(image)
    draw.ellipse((2, 2, 9, 9), fill=rgb(color), outline=rgb("#2b2238"))
    draw.ellipse((4 + step, 4, 6 + step, 6), fill=rgb(core))
    return image


def coin(width):
    image = Image.new("RGBA", (T, T))
    draw = ImageDraw.Draw(image)
    left = 8 - width // 2
    draw.ellipse((left, 3, left + width - 1, 12), fill=rgb("#f6c945"), outline=rgb("#8a5a16"))
    if width > 5:
        draw.line((left + 2, 6, left + 2, 9), fill=rgb("#fff3b8"))
        draw.line((left + width - 3, 6, left + width - 3, 9), fill=rgb("#d1922a"))
    return image


def flag(wave):
    image = Image.new("RGBA", (T, T * 2))
    draw = ImageDraw.Draw(image)
    draw.rectangle((3, 2, 5, 31), fill=rgb(FLAG["o"]))
    draw.line((4, 3, 4, 30), fill=rgb(FLAG["p"]))
    for x in range(6, 15):
        shift = [0, 0, 1, 1, 1, 0, 0, -1, -1][(x - 6 + wave * 4) % 9]
        height = 8 - (x - 6) // 3
        draw.line((x, 4 + shift, x, 4 + shift + height), fill=rgb(FLAG["r"]))
        image.putpixel((x, 4 + shift + height), rgb(FLAG["s"]))
        image.putpixel((x, 3 + shift), rgb(FLAG["o"]))
        image.putpixel((x, 5 + shift + height), rgb(FLAG["o"]))
    draw.line((15, 4, 15, 10), fill=rgb(FLAG["o"]))
    return image


def crystal(state):
    """O ponto de controlo: uma pedra com um cristal apagado (0) ou aceso (1 e 2)."""
    image = Image.new("RGBA", (T, 24))
    draw = ImageDraw.Draw(image)
    dark, light, shine = ("#5c5270", "#7d7391", "#9b92ac") if not state else ("#1f9c8d", "#4fd6bf", "#d8fff4")
    if state:
        for r, alpha in ((8, 38 + 14 * state), (6, 60 + 20 * state)):
            glow = Image.new("RGBA", image.size)
            ImageDraw.Draw(glow).ellipse((8 - r, 8 - r, 7 + r, 7 + r), fill=(*rgb("#7ff0dc")[:3], alpha))
            image.alpha_composite(glow)
    draw.polygon([(7, 1), (8, 1), (12, 7), (12, 9), (8, 15), (7, 15), (3, 9), (3, 7)], fill=rgb("#2b2238"))
    draw.polygon([(7, 3), (8, 3), (11, 7), (11, 8), (8, 13), (7, 13), (4, 8), (4, 7)], fill=rgb(dark))
    draw.polygon([(7, 3), (7, 13), (4, 8), (4, 7)], fill=rgb(light))
    draw.line((6, 5 + state % 2, 5, 7 + state % 2), fill=rgb(shine))
    draw.rectangle((3, 17, 12, 23), fill=rgb("#2b2238"))
    draw.rectangle((4, 18, 11, 22), fill=rgb("#8a7f99"))
    draw.rectangle((4, 18, 11, 18), fill=rgb("#b6adc2"))
    draw.rectangle((9, 19, 11, 22), fill=rgb("#6d6280"))
    return image


def king(step):
    """O rei dos escaravelhos, a olhar para a esquerda."""
    image = Image.new("RGBA", (44, 38))
    draw = ImageDraw.Draw(image)
    line, shell, light, dark = rgb("#2b2238"), rgb("#8a4fa3"), rgb("#c78be0"), rgb("#6a3a82")
    for i, x in enumerate((9, 18, 27, 34)):  # patas
        up = (i + step) % 2
        draw.rectangle((x, 30, x + 4, 37 - up * 2), fill=line)
        draw.rectangle((x + 1, 30, x + 3, 36 - up * 2), fill=rgb("#6b4a3a"))
    draw.ellipse((5, 9 + step, 42, 40 + step), fill=line)
    draw.ellipse((6, 10 + step, 41, 39 + step), fill=shell)
    draw.ellipse((9, 11 + step, 32, 27 + step), fill=light)
    draw.ellipse((10, 13 + step, 36, 34 + step), fill=shell)
    for x, y, r in ((17, 19, 3), (28, 17, 3), (34, 24, 2), (23, 25, 2)):
        draw.ellipse((x - r, y - r + step, x + r, y + r + step), fill=dark)
    draw.rectangle((5, 31 + step, 42, 40), fill=(0, 0, 0, 0))
    draw.rectangle((7, 31 + step, 40, 32 + step), fill=line)
    draw.ellipse((0, 17 + step, 15, 32 + step), fill=line)  # cabeça
    draw.ellipse((1, 18 + step, 14, 31 + step), fill=rgb("#e9c39a"))
    draw.rectangle((4, 22 + step, 6, 25 + step), fill=rgb("#ffffff"))
    draw.rectangle((4, 23 + step, 5, 25 + step), fill=rgb("#c4313f"))
    draw.line((3, 20 + step, 8, 22 + step), fill=line)
    draw.line((2, 28 + step, 7, 28 + step), fill=line)
    draw.point((3, 29 + step), fill=rgb("#ffffff"))
    crown = [(2, 17), (2, 9), (5, 13), (8, 7), (11, 13), (14, 9), (14, 17)]
    draw.polygon([(x, y + step) for x, y in crown], fill=rgb("#f6c945"), outline=line)
    draw.line((3, 16 + step, 13, 16 + step), fill=rgb("#d99a2b"))
    draw.point((8, 12 + step), fill=rgb("#e4485a"))
    for i, x in enumerate((9, 18, 27, 34)):
        up = (i + step) % 2
        draw.rectangle((x, 33, x + 4, 37 - up * 2), fill=line)
        draw.rectangle((x + 1, 33, x + 3, 36 - up * 2), fill=rgb("#6b4a3a"))
    return image


HEART = [
    "................",
    "................",
    "................",
    "...ooo..ooo.....",
    "..orrrorrro.....",
    "..orwrrrrrdo....",
    "..orrrrrrrdo....",
    "..orrrrrrrdo....",
    "...orrrrrdo.....",
    "....orrrdo......",
    ".....ordo.......",
    "......oo........",
    "................",
    "................",
    "................",
    "................",
]


# ---------- mundos ----------
THEMES = {
    "forest": {"grass": "#6fbf5b", "light": "#a4dd76", "grassd": "#3f8b4a", "dirt": "#9a6242", "dirtd": "#7a4a36", "dirtl": "#b57d54", "line": "#3b2734", "wood": "#c98f52",
               "sky": ["#8fd3d6", "#a9e0d4", "#c6ebcf", "#e2f4cf"], "far": "#8cc9ae", "near": "#5ba487", "deco": "#e8628a"},
    "desert": {"grass": "#f0c66b", "light": "#fbe39a", "grassd": "#cf9340", "dirt": "#cc7f4a", "dirtd": "#a65c3b", "dirtl": "#e29a5f", "line": "#4a2436", "wood": "#a8643c",
               "sky": ["#f28f6b", "#f7ab76", "#fbc787", "#fde2a6"], "far": "#e2936c", "near": "#bd6a57", "deco": "#5f9b57"},
    "snow": {"grass": "#eaf4fb", "light": "#ffffff", "grassd": "#a9c6e3", "dirt": "#5f709c", "dirtd": "#47557f", "dirtl": "#7b8db8", "line": "#1d2140", "wood": "#8d7aa8",
             "sky": ["#1f2450", "#2d3568", "#434f86", "#6472a6"], "far": "#3f4b80", "near": "#2f3a69", "deco": "#5fc1d8"},
}


def ground(mask, c, rand):
    """mask: 1 há terra em cima, 2 à direita, 4 em baixo, 8 à esquerda."""
    up, right, down, left = mask & 1, mask & 2, mask & 4, mask & 8
    image = Image.new("RGBA", (T, T), rgb(c["dirt"]))
    draw = ImageDraw.Draw(image)
    for _ in range(5):
        x, y = rand.randrange(1, 13), rand.randrange(6, 14)
        draw.line((x, y, x + rand.randrange(1, 3), y), fill=rgb(c[rand.choice(["dirtd", "dirtd", "dirtl"])]))
    if not down:
        draw.line((0, 14, 15, 14), fill=rgb(c["dirtd"]))
        draw.line((0, 15, 15, 15), fill=rgb(c["line"]))
    if not left:
        draw.line((1, 0, 1, 15), fill=rgb(c["dirtl"]))
        draw.line((0, 0, 0, 15), fill=rgb(c["line"]))
    if not right:
        draw.line((14, 0, 14, 15), fill=rgb(c["dirtd"]))
        draw.line((15, 0, 15, 15), fill=rgb(c["line"]))
    if not up:
        depths = [5, 4, 4, 5, 6, 6, 5, 4, 5, 6, 5, 4, 4, 5, 6, 5]
        for x in range(T):
            draw.line((x, 1, x, depths[x]), fill=rgb(c["grass"]))
            image.putpixel((x, depths[x]), rgb(c["grassd"]))
        draw.line((0, 1, 15, 1), fill=rgb(c["light"]))
        draw.line((0, 0, 15, 0), fill=rgb(c["line"]))
        for x, missing in ((0, not left), (15, not right)):
            if missing:
                draw.line((x, 0, x, 6), fill=rgb(c["line"]))
    for x, y, a, b in ((0, 0, up, left), (15, 0, up, right), (0, 15, down, left), (15, 15, down, right)):
        if not a and not b:
            image.putpixel((x, y), (0, 0, 0, 0))
            image.putpixel((abs(x - 1), abs(y - 1)), rgb(c["line"]))
    return image


def plank(left, right, c):
    image = Image.new("RGBA", (T, T))
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 15, 5), fill=rgb(c["wood"]))
    draw.line((0, 0, 15, 0), fill=rgb(c["line"]))
    draw.line((0, 5, 15, 5), fill=rgb(c["line"]))
    draw.line((0, 1, 15, 1), fill=rgb(c["dirtl"]))
    draw.line((7, 1, 7, 4), fill=rgb(c["dirtd"]))
    if not left:
        draw.line((0, 0, 0, 5), fill=rgb(c["line"]))
        draw.rectangle((2, 6, 3, 8), fill=rgb(c["line"]))
    if not right:
        draw.line((15, 0, 15, 5), fill=rgb(c["line"]))
        draw.rectangle((12, 6, 13, 8), fill=rgb(c["line"]))
    return image


def decoration(kind, c):
    image = Image.new("RGBA", (T, T))
    draw = ImageDraw.Draw(image)
    if kind == 0:  # erva
        for x, h, side in ((4, 4, -1), (6, 6, 0), (8, 5, 1), (10, 3, 1)):
            draw.line((x, 15, x + side, 15 - h), fill=rgb(c["grassd" if x % 4 else "grass"]))
    elif kind == 1:  # flor
        draw.line((8, 15, 8, 10), fill=rgb(c["grassd"]))
        for x, y in ((7, 8), (9, 8), (8, 7), (8, 9)):
            image.putpixel((x, y), rgb(c["deco"]))
        image.putpixel((8, 8), rgb("#fff3b8"))
        draw.line((9, 13, 10, 12), fill=rgb(c["grass"]))
    elif kind == 2:  # pedra
        draw.ellipse((3, 10, 12, 19), fill=rgb(c["dirtl"]), outline=rgb(c["line"]))
        draw.line((6, 12, 8, 12), fill=rgb(c["light"]))
    else:  # arbusto
        for box in ((1, 9, 8, 18), (6, 6, 14, 18)):
            draw.ellipse(box, fill=rgb(c["grass"]), outline=rgb(c["grassd"]))
        draw.rectangle((4, 13, 11, 15), fill=rgb(c["grass"]))
        draw.line((8, 8, 10, 8), fill=rgb(c["light"]))
    return image


def tiles(c):
    rand = random.Random(7)
    image = Image.new("RGBA", (T * 4, T * 6))
    for mask in range(16):
        image.paste(ground(mask, c, rand), (mask % 4 * T, mask // 4 * T))
    for i, (left, right) in enumerate(((0, 0), (0, 1), (1, 1), (1, 0))):
        image.paste(plank(left, right, c), (i * T, 4 * T))
    for i in range(4):
        image.paste(decoration(i, c), (i * T, 5 * T))
    return image


def sky(c, name):
    image = Image.new("RGBA", (320, 180))
    draw = ImageDraw.Draw(image)
    colors, edges = c["sky"], [0, 60, 105, 140, 180]
    for i, color in enumerate(colors):
        draw.rectangle((0, edges[i], 319, edges[i + 1]), fill=rgb(color))
        if i:  # passa de uma cor à outra com pontos alternados
            for x in range(320):
                for y in range(4):
                    if (x + y) % 2 == 0 if y < 2 else (x % 4 == 0 and y == 3):
                        image.putpixel((x, edges[i] - 1 - y), rgb(color))
    rand = random.Random(3)
    if name == "snow":
        for _ in range(70):
            image.putpixel((rand.randrange(320), rand.randrange(120)), rgb(rand.choice(["#ffffff", "#aebbe8"])))
        draw.ellipse((236, 22, 262, 48), fill=rgb("#f4f1d8"))
        draw.ellipse((229, 18, 254, 43), fill=rgb(colors[0]))
    else:
        light = rgb("#fff6d6")
        draw.ellipse((238, 24, 264, 50), fill=light)
        for x, y in ((40, 40), (130, 24), (200, 66)):
            for dx, w in ((0, 26), (8, 18)):
                draw.rounded_rectangle((x + dx, y - dx // 2, x + dx + w, y + 7 - dx // 2), 4, fill=light)
    return image


def hills(color, base, rise, seed):
    """Montes que se repetem sem se notar a costura."""
    rand = random.Random(seed)
    waves = [(n, rand.random() * 6.28, rise / n) for n in (1, 2, 3, 5)]
    image = Image.new("RGBA", (320, 180))
    draw = ImageDraw.Draw(image)
    for x in range(320):
        y = base - sum(math.sin(n * x / 320 * 2 * math.pi + p) * a for n, p, a in waves)
        draw.line((x, round(y), x, 179), fill=rgb(color))
    return image


def main():
    for name in PALETTES:
        save(hero(name), "extras", "hero", name, "assets", "sprites", "player.png")
        icon = hero(name).crop((8, 8, 24, 24)).resize((96, 96), Image.NEAREST)
        back = Image.new("RGBA", (128, 128))
        ImageDraw.Draw(back).rounded_rectangle((0, 0, 127, 127), 24, fill=rgb("#a9e0d4"))
        back.alpha_composite(icon, (16, 18))
        save(back, "extras", "hero", name, "assets", "icon.png")
    for name, c in THEMES.items():
        folder = ("common", "assets", "worlds", name)
        save(tiles(c), *folder, "tiles.png")
        save(sky(c, name), *folder, "sky.png")
        save(hills(c["far"], 120, 16, 4), *folder, "far.png")
        save(hills(c["near"], 148, 12, 9), *folder, "near.png")
    images = {
        "walker": sheet([paint(f, WALKER_COLORS) for f in WALKER]), "flyer": sheet([paint(f, FLYER_COLORS) for f in FLYER]), "plant": sheet([paint(f, PLANT_COLORS) for f in PLANT]),
        "coin": sheet([coin(w) for w in (10, 7, 3, 7)]), "exit": sheet([flag(i) for i in range(2)]), "heart": paint(HEART, {"o": "#2b2238", "r": "#e4485a", "d": "#ab2c4a", "w": "#ffd3d3"}).crop((0, 1, 14, 14)),
        "heart_empty": paint(HEART, {"o": "#2b2238", "r": "#5c5270", "d": "#474059", "w": "#5c5270"}).crop((0, 1, 14, 14)),
        "spikes": paint(SPIKES, SPIKE_COLORS).crop((0, 8, 16, 16)), "saw": sheet([saw(i) for i in range(2)]), "mud": sheet([mud(i) for i in range(2)]),
        "bear_trap": sheet([paint(f, BEAR_COLORS) for f in BEAR]), "electric": sheet([electric(i) for i in range(4)]),
        "checkpoint": sheet([crystal(i) for i in range(3)]), "king": sheet([king(i) for i in range(2)]),
        "crate": crate(), "lift": sheet([lift(i) for i in range(2)]), "torch": sheet([torch(i) for i in range(3)]), "bird": sheet([bird(i) for i in range(2)]),
        "spark": sheet([shot("#ffd65c", "#ffffff", i) for i in range(2)]), "seed": sheet([shot("#d95f8a", "#ffc4da", i) for i in range(2)]),
    }
    for name, image in images.items():
        save(image, "common", "assets", "sprites", f"{name}.png")


if __name__ == "__main__":
    main()
