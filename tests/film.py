"""O jogador automático que se filma joga os jogos inteiros no Godot a sério, em 2D e em 3D, só com os comandos. Uso: GODOT=caminho python tests/film.py"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GODOT = os.environ.get("GODOT", "godot")
PLAN = "const R='%s/';for(const f of ['ui/model','ui/figures','ui/model3d','ui/film'])await import(R+f+'.js');const {read}=await import(R+'cli/recipe.mjs'),{readFileSync}=await import('node:fs');const x=read(JSON.parse(readFileSync(process.argv[1],'utf8')),'.',(p,e)=>p);console.log(JSON.stringify(Film.plan(x.model??x)));" % ROOT.replace("\\", "/")
LIFTS = [
    {"title": "Elevadores", "legend": {"g": {"use": "lift", "dx": 8, "dy": 0}, "u": {"use": "lift", "dx": 0, "dy": -5}}, "map": ["................................", "........................F.......", ".......................####.....", "................................", ".....................u..........", "...P.....g..............w..p....", "########...........########.....", "########...........########.....", "########...........########....."]},
    {"title": "Buracos", "map": [".....................o..............", ".P....w....o.....s.......e......b..F", "########....####..####....##########"]},
]
CASES = {
    "exemplo": {},
    "gelo": {"hero": "cat", "world": "snow", "player": {"extra_jumps": 1}, "levels": [{"physics": {"friction": 0.15}, "map": ["...............o.o..........", "..............=====.....f...", ".P...o.o..w.........^^....F.", "##################..########"]}, {"map": ["..............................F.", "...........................#####", "......................===.......", "..........o.....===.............", ".........===....................", "....===.........................", ".P...........^^^^....w...o......", "#################...############"]}]},
    "sem golpes": {"hero": "robot", "world": "desert", "player": {"moves": {"attack": None, "shoot": None, "dash": None}}, "levels": LIFTS},
    "lua": {"player": {"wall_jump": True, "jump": 4, "speed": 9}, "levels": [{"physics": {"gravity": 0.4, "wind": [-3, 0]}, "map": ["........................o........", "......o.............=====.....F..", "..P........w...^^.............###", "########......#######....#######."]}, {"map": [".P....C.........o.o.....B........F.", "###################################"]}]},
    "3d": {"kind": "3d"},
}


def main():
    bad = []
    for name, recipe in CASES.items():
        three = "3d" if recipe.get("kind") == "3d" else ""
        with tempfile.TemporaryDirectory() as temp:
            at = os.path.join(temp, "recipe.json")
            with open(at, "w", encoding="utf-8") as file:
                json.dump({"name": "Filme", "language": "pt", **recipe}, file)
            subprocess.run(["node", os.path.join(ROOT, "game.mjs"), "new", at, temp, "--base", "godot"], capture_output=True, check=False)
            project = os.path.join(temp, "Filme")
            shutil.copy(os.path.join(ROOT, "making", f"film{three}.gd"), os.path.join(project, "film.gd"))
            shutil.copy(os.path.join(ROOT, "tests", f"film{three}.gd"), os.path.join(project, "test.gd"))
            with open(os.path.join(project, "film.json"), "w", encoding="utf-8") as file:
                file.write(subprocess.run(["node", "--input-type=module", "-e", PLAN, at], capture_output=True, text=True, encoding="utf-8", check=True).stdout)
            path = os.path.join(project, "project.godot")
            with open(path, encoding="utf-8") as file:
                text = file.read()
            with open(path, "w", encoding="utf-8") as file:
                file.write(text.replace("[autoload]\n", '[autoload]\n\nFilmTest="*res://test.gd"', 1))
            subprocess.run([GODOT, "--headless", "--path", project, "--import"], capture_output=True, check=False)
            out = subprocess.run([GODOT, "--headless", "--fixed-fps", "60", "--path", project], capture_output=True, text=True, encoding="utf-8", timeout=600, env={**os.environ, "WHOLE": "1"})
            lines = [line for line in (out.stdout + out.stderr).splitlines() if line.startswith(("ok ", "FALHOU", "  ", "film:")) and "at:" not in line or "SCRIPT ERROR" in line]
            good = out.returncode == 0 and "film: done" in out.stdout and "SCRIPT ERROR" not in out.stderr + out.stdout
            print(f"{'OK' if good else 'FALHOU'} {name}", *([] if good else lines), sep="\n")
            if not good:
                bad.append(name)
    sys.exit(len(bad) > 0)


if __name__ == "__main__":
    main()
