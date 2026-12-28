class_name FrameEffect
extends Impact
## O que um quadro de uma animação faz: mover, bater, disparar, lançar partículas ou tocar um som.

@export var frame := 0 ## Em que quadro acontece, a contar do 0.
@export var hits := false ## Se bate em quem estiver dentro de hitbox.
@export var hitbox := Rect2(6, -18, 18, 18) ## Zona do golpe, a olhar para a direita e a partir dos pés.
@export var projectile: PackedScene ## O que dispara, se disparar.
@export var projectile_position := Vector2(12, -8)
@export var moves := false ## Se o corpo anda à velocidade de velocity durante este quadro.
@export var velocity := Vector2.ZERO
@export var particles: PackedScene
@export var sound: AudioStream
@export_range(0.0, 2.0) var volume := 1.0
