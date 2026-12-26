#!/bin/sh
# Volta a escrever o project.godot e o ui/tileset.js. Uso: GODOT=caminho/do/godot making/setup.sh
set -e
cd "$(dirname "$0")/.."
work=$(mktemp -d)
mkdir -p "$work/assets/sprites"
cp common/assets/worlds/forest/tiles.png "$work/assets/sprites/"
cp making/setup.gd "$work/"
printf 'config_version=5\n' > "$work/project.godot"
"${GODOT:-godot}" --headless --path "$work" --import > /dev/null 2>&1
"${GODOT:-godot}" --headless --path "$work" -s res://setup.gd > /dev/null 2>&1
sed -e 's/"NAME"/"{{nome}}"/' -e 's/"ABOUT"/"{{descricao}}"/' -e 's/"4\.[0-9]*", "GL/"4.3", "GL/' "$work/out.godot" > bases/godot/project.godot
sed -E -e 's/ uid="uid:[^"]*"//g' "$work/out.tres" > "$work/tiles.tres"
python3 - "$work/tiles.tres" <<'END'
import json, sys
text = open(sys.argv[1], encoding="utf-8").read().replace("res://assets/sprites/tiles.png", "TILES")
with open("ui/tileset.js", "w", encoding="utf-8") as file:
    file.write('"use strict";\n// Escrito por making/setup.sh: as formas e os cantos dos azulejos de tiles.png.\nglobalThis.TILESET = ' + json.dumps(text) + ";\n")
END
rm -rf "$work"
