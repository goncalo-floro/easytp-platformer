"""Faz jogos em 3D a partir de descrições curtas, e joga-os. Uso: GODOT=caminho python tests/recipe3d.py"""
import json
import os
import re
import shutil
import subprocess
import tempfile

import run
from recipe import game, save
from ui3d import glb


def play(project):
    """Joga todos os caminhos que a ferramenta diz que existem neste jogo."""
    with open(os.path.join(project, "caminhos.json"), "w", encoding="utf-8") as file:
        file.write(subprocess.run(["node", os.path.join(run.ROOT, "tests", "path3d.mjs"), os.path.join(project, "platformer.json")], check=True, capture_output=True, text=True).stdout)
    out = run.godot(project, "--headless", "--import") + run.godot(project, "--headless", "res://src/check.tscn")
    assert "\nOK" in out, out
    shutil.copy(os.path.join(run.ROOT, "tests", "play3d.gd"), project)
    path = os.path.join(project, "project.godot")
    with open(path, encoding="utf-8") as file:
        text = file.read()
    with open(path, "w", encoding="utf-8") as file:
        file.write(text.replace("[autoload]\n", '[autoload]\n\nPlay="*res://play3d.gd"', 1))
    out += run.godot(project, "--headless", "--fixed-fps", "60")
    with open(path, "w", encoding="utf-8") as file:
        file.write(text)
    problems = [line for line in out.splitlines() if re.search(r"SCRIPT ERROR|Parse Error|^ERROR|FALHOU|Não consegui", line) and not re.search(r'Parameter "[mt]" is null', line)]  # estes são do Godot sem janela
    assert not problems and out.rstrip().count("\nOK") >= 2, (problems, out[-4000:])


with tempfile.TemporaryDirectory() as temp:
    with open(os.path.join(run.ROOT, "RECIPE3D.md"), encoding="utf-8") as file:
        guide = file.read()
    example = json.loads(re.search(r"```json\n(.*?)```", guide, re.S)[1])
    glb(os.path.join(temp, "heroi.glb"))
    full = {"kind": "3d", "name": "Tudo", "language": "pt", "world": "noite", "worlds": {"noite": {"from": "snow", "name": "Noite", "sky_top": "#101030", "ground": "#334466", "around": "land"}}, "figures": {"palmeira": {"colors": {"folha": "#3fae5a"}, "parts": [["tube", "#a9794a", 0, 1.2, 0, 0.28, 2.4, 0.28], ["ball", "folha", 0.6, 2.4, 0, 1.4, 0.12, 0.45, "head", -20, 90]]}},
            "player": {"model": "heroi.glb", "health": 5, "speed": 7, "extra_jumps": 0, "dash": False, "jump": 3, "first_person": True, "view_switch": False}, "coin": {"colors": {"gold": "#ff00ff"}, "size": 1.4},
            "enemies": {"rato": {"from": "walker", "behaviour": "chase", "figure": "cat", "health": 3, "size": 0.7}, "chefe": {"from": "king", "phases": 2, "health": 4}, "player": {"from": "flyer"}},
            "props": {"palmeira": {"from": "tree", "figure": "palmeira", "colors": {"folha": "#ff0000"}}, "torre": {"from": "crate", "h": 2, "breaks": False, "figure": "rock", "size": 1.2}, "nave": {"from": "lift", "speed": 4}}, "traps": {"lava": {"from": "spikes", "time_on": 1, "time_off": 2, "figure": "torch"}, "mola": {"from": "spring", "launch": 7}},
            "levels": [{"title": "Um", "heights": ["22222222", "22222222", "........", "........", "11111111", "1111~~11", "11111111", "11111111"], "map": ["......F.", "..C.....", "", "", ".r....t.", ".o.....v", "...h...m", "P......."],
                        "floors": [{"heights": ["", "", "", "", "555", "555"], "thick": 0.5, "map": ["", "", "", "", "o"]}, {"heights": ["", "", "", "", "777"], "map": ["", "", "", "", "..o"]}],
                        "legend": {"r": "rato", "v": {"use": "lava", "delay": 0.5}, "m": "mola", "h": "torre", "F": {"use": "exit", "to": 2}},
                        "things": [{"use": "nave", "x": 3, "z": 3, "y": 1, "dy": 1.5, "w": 2, "d": 1}, {"use": "coin", "x": 7, "z": 6, "y": 7}, {"use": "player" if False else "flyer", "x": 5, "z": 6, "y": 3, "dx": 2}]},
                       {"title": "Dois", "world": "desert", "heights": ["111111", "111111", "111111", "111111", "111111"], "map": ["..F...", "", "..c...", "", "..P..."], "legend": {"c": "chefe"}}]}
    blocks = {"kind": "3d", "name": "Retangulos", "figures": {"palm": {"colors": {"trunk": "#a9794a", "leaf": "#3fae5a"}, "parts": [["tube", "trunk", 0, 1.2, 0, 0.28, 2.4, 0.28], {"ring": 6, "parts": [["ball", "leaf", 0.6, 2.4, 0, 1.4, 0.12, 0.45, "", -20]]}]}, "crab": {"parts": [["ball", "#d94b2d", 0, 0.4, 0, 1.1, 0.5, 0.8], {"mirror": [["ball", "#ffffff", 0.2, 0.8, 0.3, 0.2, 0.2, 0.2], ["tube", "#d94b2d", 0.7, 0.2, 0.2, 0.1, 0.6, 0.1, "left", 50]]}]}}, "props": {"palm": {"from": "tree", "figure": "palm"}}, "enemies": {"crab": {"from": "walker", "figure": "crab"}}, "levels": [{"title": "A", "ground": [[0, 2, 10, 8, 1], [3, 0, 4, 3, 3], [2, 5, 2, 1, "~"], [7, 5, 2, 2, 0]], "floors": [{"ground": [[0, 4, 10, 2, 5]]}], "put": {"player": [[5, 9]], "exit": [[4, 0]], "coin": [[1, 8], [8, 8, 2]], "palm": [[1, 9], [9, 9], [9, 3]], "crab": [[4, 4]], "platform": [[7, 2, 2, 2, 1]]}}], "language": "pt"}  # retângulos, e partes que se repetem sozinhas
    for recipe in (example, full, blocks, {"kind": "3d"}):
        source = save(os.path.join(temp, "recipe.json"), recipe)
        out = game("check", source)
        assert "OK" in out and "não se chega" not in out and out.count("aviso") == (2 if recipe is full else 0), out  # o rato e o chefe estão de propósito perto do começo
        project = game("new", source, temp, "--base", "godot", "--name", f"{recipe.get('name', 'Vazio')}").splitlines()[0]
        levels = os.path.join(project, "src", "levels")
        assert len([n for n in os.listdir(levels) if n.startswith("level_")]) == len(recipe.get("levels", "123")), os.listdir(levels)
        play(project)
        if recipe is full:
            assert os.path.isfile(os.path.join(project, "assets", "models", "heroi.glb"))
        if recipe is example:  # muda-se a cópia que ficou no projeto
            save(os.path.join(project, "recipe.json"), {**recipe, "levels": recipe["levels"] * 2, "player": {"jump": 3}})
            game("update", "recipe.json", cwd=project)
            assert len(os.listdir(levels)) >= 3
            play(project)
        print(f"OK {recipe.get('name', 'exemplo')}", flush=True)

    ready = game("new", save(os.path.join(temp, "recipe.json"), example), temp, "--base", "ready", "--name", "Pronto").splitlines()[0]
    with open(os.path.join(ready, "browser", "web-tests", "tests.json"), encoding="utf-8") as file:
        assert json.load(file)["tests"]
    assert "ready, godot3d" in game("new", os.path.join(temp, "recipe.json"), temp, "--base", "pygame", "--name", "x", ok=False)
    assert "seen from above" in game("help", "3d") and "seen from above" not in game("help", "guide")

    # Cada erro diz onde está
    level = example["levels"][0]
    for broken, words in (({"jumps": 1}, "recipe.jumps"), ({"player": {"jump": "alto"}}, "player.jump"), ({"player": {"colors": {"fur": "azul"}}}, "colors.fur"), ({"enemies": {"x": {"from": "nada"}}}, "enemies.x.from"), ({"player": {"model": "nada.glb"}}, "nada.glb"), ({"figures": {"cat": {"parts": [["box", "#ffffff", 0, 0, 0, 1, 1, 1]]}}}, "figures.cat"), ({"figures": {"casa": {"parts": [["bola", "#ffffff", 0, 0, 0, 1, 1, 1]]}}}, "figures.casa.parts[0]"), ({"worlds": {"x": {"around": "lava"}}}, "worlds.x.around"),
                          ({"levels": [{**level, "map": ["P"]}]}, "levels[0]"), ({"levels": [{**level, "heights": ["1x1"]}]}, "levels[0].heights"), ({"levels": [{**level, "legend": {"g": "nada"}}]}, "legend.g"),
                          ({"levels": [{**level, "ground": [[0, 0, 3, 3]]}]}, "levels[0].ground"), ({"levels": [{**level, "put": {"dragao": [[1, 1]]}}]}, "put.dragao"), ({"levels": [{**level, "put": {"coin": [3, 4]}}]}, "put.coin"),
                          ({"levels": [{"heights": ["1.1"], "map": ["PwF"]}]}, "walker"), ({"levels": [{"heights": ["11"], "map": ["PF"], "things": [{"use": "platform"}]}]}, "things[0]"), ({"levels": [{"heights": ["11"], "map": ["P1"]}]}, "levels[0].map"), ({"levels": [{**level, "floors": [{"heights": ["~~"]}]}]}, "floors[0].heights"), ({"levels": [{**level, "floors": [{"heights": ["1" * 99]}]}]}, "floors[0]")):
        out = game("check", save(os.path.join(temp, "recipe.json"), {**example, **broken}), ok=False)
        assert words in out, (broken, out)
    out = game("check", save(os.path.join(temp, "recipe.json"), {"kind": "3d", "levels": [{"heights": ["1.........1"], "map": ["P.........F"]}]}))
    assert "OK" in out and ("can't be reached" in out or "não se chega" in out), out
    print("OK erros e avisos")
