"""Confirma o jogo sem abrir uma janela: ficheiros, nomes e um bocado de cada nível. Uso: python check.py"""
import os
import sys

os.environ["SDL_VIDEODRIVER"] = os.environ["SDL_AUDIODRIVER"] = "dummy"

import pygame  # noqa: E402

from src import data  # noqa: E402
from src.game import Game  # noqa: E402

problems = []


def files(value, where):
    """Os caminhos assets/... que estão escritos num ficheiro de data/ têm de existir."""
    if isinstance(value, str) and value.startswith("assets/") and not (data.ROOT / value).is_file():
        problems.append(f"{where}: não encontro {value}")
    elif isinstance(value, (list, dict)):
        for item in value.values() if isinstance(value, dict) else value:
            files(item, where)


def main():
    folder = data.ROOT / "data"
    for path in sorted(folder.rglob("*.json")):
        name = path.relative_to(data.ROOT).as_posix()
        try:
            files(data.load(path.relative_to(folder).as_posix()), name)
        except ValueError as e:
            problems.append(f"{name}: {e}")
    if problems:
        return
    known = {kind: {p.stem for p in (folder / group).glob("*.json")} for kind, group in (("enemy", "enemies"), ("prop", "props"), ("trap", "traps"))}
    shots = {p.stem for p in (folder / "projectiles").glob("*.json")}
    for name in ("player", *(f"enemies/{e}" for e in sorted(known["enemy"]))):
        for move in data.load(f"{name}.json")["moves"]:
            for effect in move["effects"]:
                if effect.get("projectile", next(iter(shots), None)) not in shots and "projectile" in effect:
                    problems.append(f"data/{name}.json: não há o projétil {effect['projectile']}")
    count = 0
    while data.exists(f"levels/level_{count + 1}.json"):
        count += 1
        level, where = data.load(f"levels/level_{count}.json"), f"data/levels/level_{count}.json"
        if len({len(row) for row in level["tiles"]}) != 1:
            problems.append(f"{where}: as linhas de tiles têm de ter todas o mesmo tamanho")
        if not data.exists(f"worlds/{level['world']}.json"):
            problems.append(f"{where}: não há o mundo {level['world']}")
        kinds = [thing["type"] for thing in level["objects"]]
        if kinds.count("player") != 1:
            problems.append(f"{where}: tem de haver um player, e só um")
        if "exit" not in kinds:
            problems.append(f"{where}: falta uma saída (exit)")
        for thing in level["objects"]:
            if thing["type"] in known and thing.get("ref") not in known[thing["type"]]:
                problems.append(f"{where}: não há {thing['type']} {thing.get('ref')}")
    extra = [p.name for p in (folder / "levels").glob("*.json") if p.stem not in {f"level_{i + 1}" for i in range(count)}]
    if extra or not count:
        problems.append(f"data/levels: os níveis chamam-se level_1, level_2... sem saltar números. A mais: {', '.join(extra) or 'nenhum'}")
    if problems:
        return
    game = Game("check")
    for name in sorted(p.stem for p in (folder / "screens").glob("*.json")):
        if name in ("options", "controls", "pause"):
            game.do(name) if name != "pause" else game.set_paused(True)
            game.draw()
            game.overlays = []
        elif name != "hud":
            game._open(name)
            game.draw()
    for number in range(1, count + 1):
        game.go_to_level(number)
        level = game.level
        for step in range(300):  # 5 segundos a andar para a direita, a saltar e a atacar
            game.input.set(("key", game.settings.keys["move_right"]), True)
            for action in game.settings.keys:
                if action != "pause" and not action.startswith("move_"):
                    game.input.set(("key", game.settings.keys[action]), step % 40 < 8)
            game.step()
            if step % 30 == 0:
                game.draw()
            if game.level is not level:
                break
        game.input.clear()
    print(f"OK: {count} níveis")


main()
pygame.quit()
if problems:
    print("\n".join(problems))
    sys.exit(1)
