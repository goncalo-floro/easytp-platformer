class_name Controls
extends Resource
## Os botões do jogo, pela ordem em que aparecem no ecrã de controlos.
## Cada um é {"action": nome, "label": texto, "key": tecla}. O nome existe em Projeto > Mapa de entradas.

@export var actions: Array = []
@export var smooth := false ## Imagens suaves, para desenhos que não são pixel art.
