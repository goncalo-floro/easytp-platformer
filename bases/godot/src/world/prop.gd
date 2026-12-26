class_name Prop
extends AnimatableBody2D
## Um objeto do cenário. Se se mexer, leva quem estiver em cima. O percurso define-se em cada nível.

@export var travel := Vector2.ZERO ## Até onde vai, a partir de onde está.
@export var speed := 3.0 ## Quadrados por segundo.
@export var pause := 0.4 ## Segundos parado em cada ponta.
@export var turns := false ## Se vira o desenho para o lado para onde anda.

var _time := 0.0

@onready var _home := position


func _ready() -> void:
	$Sprite.play(&"idle")


func _physics_process(delta: float) -> void:
	if travel == Vector2.ZERO:
		return
	_time += delta
	var before := position.x
	position = _home + Path.back_and_forth(travel, speed * 16.0, pause, _time)
	if turns and absf(position.x - before) > 0.01:
		$Sprite.flip_h = position.x < before
