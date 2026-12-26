extends "res://src/characters/enemies/enemy.gd"
## Voa de um lado para o outro, às ondas, à volta do sítio onde foi posto.

@export var distance := 40.0 ## Até onde vai para cada lado.
@export var wave := 10.0 ## Quanto sobe e desce.

@onready var _home := position


func move(delta: float) -> void:
	position.x += speed * direction * delta
	if absf(position.x - _home.x) > distance:
		position.x = _home.x + distance * signf(position.x - _home.x)
		direction = -signf(position.x - _home.x)
	position.y = _home.y + sin(_clock * 3.0) * wave
