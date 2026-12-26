#!/bin/sh
# Volta a escrever o project.godot e o tiles.tres. Uso: GODOT=caminho/do/godot making/setup.sh
set -e
cd "$(dirname "$0")/.."
work=$(mktemp -d)
mkdir -p "$work/assets/sprites"
cp extras/theme/forest/assets/sprites/tiles.png "$work/assets/sprites/"
cp making/setup.gd "$work/"
printf 'config_version=5\n' > "$work/project.godot"
"${GODOT:-godot}" --headless --path "$work" --import > /dev/null 2>&1
"${GODOT:-godot}" --headless --path "$work" -s res://setup.gd > /dev/null 2>&1
sed -e 's/"NAME"/"{{nome}}"/' -e 's/"ABOUT"/"{{descricao}}"/' -e 's/"4\.[0-9]*", "GL/"4.3", "GL/' "$work/out.godot" > bases/godot/project.godot
sed -E -e 's/ uid="uid:[^"]*"//g' "$work/out.tres" > bases/godot/src/levels/tiles.tres
rm -rf "$work"
