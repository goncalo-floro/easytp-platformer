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


def hero(name):
    palette = PALETTES[name]

    def frame(legs, drop=0, face=None):
        rows = HEADS[name] + (face or FACE[name]) + BODY[:3 - drop] + LEGS[legs]
        rows = ["." * T] * drop + rows
        rows = ["." * T] * (T + 1 - len(rows)) + rows if len(rows) < T else rows[-T:]
        return paint(rows[-T:], palette)
    closed = [row.replace("e", "o") if i == 2 else row.replace("e", "k" if name == "robot" else "b") for i, row in enumerate(FACE[name])]
    return sheet([frame("stand"), frame("stand", 1), frame("run1"), frame("run2", 1), frame("run3"), frame("run2", 1), frame("air"), frame("fall"), frame("fall", 1, closed), frame("air", 0, closed)])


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
        icon = hero(name).crop((0, 0, T, T)).resize((96, 96), Image.NEAREST)
        back = Image.new("RGBA", (128, 128))
        ImageDraw.Draw(back).rounded_rectangle((0, 0, 127, 127), 24, fill=rgb("#a9e0d4"))
        back.alpha_composite(icon, (16, 18))
        save(back, "extras", "hero", name, "assets", "icon.png")
    for name, c in THEMES.items():
        folder = ("extras", "theme", name, "assets", "sprites")
        save(tiles(c), *folder, "tiles.png")
        save(sky(c, name), *folder, "sky.png")
        save(hills(c["far"], 120, 16, 4), *folder, "hills_far.png")
        save(hills(c["near"], 148, 12, 9), *folder, "hills_near.png")
    common = ("common", "assets", "sprites")
    save(sheet([paint(f, WALKER_COLORS) for f in WALKER]), *common, "walker.png")
    save(sheet([paint(f, FLYER_COLORS) for f in FLYER]), *common, "flyer.png")
    save(sheet([coin(w) for w in (10, 7, 3, 7)]), *common, "coin.png")
    save(sheet([flag(i) for i in range(2)]), *common, "flag.png")
    save(paint(SPIKES, SPIKE_COLORS), *common, "spikes.png")
    save(paint(HEART, {"o": "#2b2238", "r": "#e4485a", "d": "#ab2c4a", "w": "#ffd3d3"}), *common, "heart.png")


if __name__ == "__main__":
    main()
