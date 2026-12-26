class_name Move
extends Resource
## Um movimento especial: ataque, disparo, corrida rápida ou o que se quiser.

enum Where { ANYWHERE, GROUND, AIR }

@export var animation := &"attack"
@export var action := &"" ## No boneco: o botão que o faz.
@export var where := Where.ANYWHERE
@export var cooldown := 0.3 ## Segundos até o poder repetir.
@export var can_move := false ## Se ainda se anda com as setas durante o movimento.
@export var attack_range := 3.0 ## Nos inimigos: a quantos quadrados do boneco começam.
@export var effects: Array[FrameEffect] = []
