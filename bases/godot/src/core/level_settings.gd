class_name LevelSettings
extends Resource
## O ambiente de um nível ou de uma zona. 1 é o normal, 2 é o dobro.

@export var gravity := 1.0
@export var acceleration := 1.0 ## Quanto demora a ganhar velocidade.
@export var friction := 1.0 ## Quanto demora a parar. Perto de 0 é gelo.
@export var air_control := 1.0 ## Quanto se consegue virar no ar.
@export var max_fall := 1.0 ## Velocidade máxima a cair.
@export var speed := 1.0 ## Velocidade a andar.
@export var jump := 1.0 ## Altura do salto.
@export var wind := Vector2.ZERO ## Empurra sempre, em pontos por segundo.
