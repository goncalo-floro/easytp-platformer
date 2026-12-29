class_name Prop
extends AnimatableBody3D
## Uma coisa do cenário: plataforma, elevador, caixote ou enfeite. As que se mexem levam o boneco.

@export var travel := Vector3.ZERO ## Até onde vai, em quadrados. Sem nada, fica parada.
@export var speed := 2.5
@export var pause := 0.6
@export var breaks := false ## Parte-se com um golpe.

var _mover: Mover


func _ready() -> void:
	set_physics_process(travel != Vector3.ZERO)
	_mover = Mover.new(position, travel, speed, pause)


func _process(delta: float) -> void:
	($Figure as Figure).animate(delta)


func _physics_process(delta: float) -> void:
	position = _mover.next(delta)


func hit() -> void:
	if not breaks:
		return
	Sound.play("enemy_die")
	Burst.at(self, global_position + Vector3.UP * 0.5, Color("#c98b4e"), 16, 5.0)
	queue_free()
