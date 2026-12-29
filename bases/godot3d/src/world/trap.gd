class_name Trap
extends Area3D
## Uma armadilha: magoa quem lhe toca, ou atira-o ao ar.

@export var damage := 1
@export var launch := 0.0 ## Um trampolim: a que altura atira, em quadrados.
@export var travel := Vector3.ZERO
@export var speed := 4.0
@export var time_on := 0.0 ## Liga e desliga: segundos ligada. Com 0 está sempre ligada.
@export var time_off := 1.5
@export var delay := 0.0

var _mover: Mover
var _clock := 0.0
var _squash := 0.0

@onready var _figure: Figure = $Figure


func _ready() -> void:
	_mover = Mover.new(position, travel, speed)
	_clock = -delay


func is_on() -> bool:
	return time_on <= 0.0 or fposmod(_clock, time_on + time_off) < time_on


func _physics_process(delta: float) -> void:
	_clock += delta
	position = _mover.next(delta)
	_figure.animate(delta)
	for item: Array in _figure._parts.get("roll", []):
		item[0].position = Vector3(0, 0.6, item[1].z) + (item[1] - Vector3(0, 0.6, item[1].z)).rotated(Vector3.BACK, _clock * 9.0)
		if item[0].mesh is BoxMesh:
			item[0].rotation.z = item[2].z + _clock * 9.0
	_squash = move_toward(_squash, 0.0, delta * 3.0)
	_figure.scale.y = (1.0 - _squash * 0.6) * move_toward(_figure.scale.y / (1.0 - _squash * 0.6), 1.0 if is_on() else 0.12, delta * 8.0)
	if not is_on():
		return
	for body in get_overlapping_bodies():
		if not body is Player:
			continue
		if launch > 0.0:
			if body.velocity.y <= 0.1:
				_squash = 1.0
				body.bounce(launch)
				Sound.play("trap")
		elif damage > 0 and body.hurt(damage, global_position):
			Sound.play("trap")
