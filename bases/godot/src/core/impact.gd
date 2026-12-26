class_name Impact
extends Resource
## O que acontece a quem é atingido. Serve para golpes, projéteis, armadilhas e tocar num inimigo.

@export var damage := 1 ## Corações que tira.
@export var knockback := Vector2(90, -150) ## Empurrão. O x é para longe de quem bateu e o y negativo é para cima.
@export var stun := 0.0 ## Segundos sem conseguir fazer nada.
@export var root := 0.0 ## Segundos preso ao sítio. Ainda pode atacar.
@export var slow := 0.0 ## Segundos mais lento.
@export_range(0.0, 1.0) var slow_speed := 0.5 ## Velocidade enquanto está lento: 0.5 é metade.
