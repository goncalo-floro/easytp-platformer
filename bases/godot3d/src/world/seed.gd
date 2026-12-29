class_name Seed
extends Area3D
## O que as plantas e o boss disparam.

var velocity := Vector3.ZERO
var damage := 1
var _life := 4.0


func _physics_process(delta: float) -> void:
	velocity.y -= 9.0 * delta
	position += velocity * delta
	_life -= delta
	for body in get_overlapping_bodies():
		if body is Player:
			body.hurt(damage, global_position)
		_life = 0.0
	if _life <= 0.0:
		Burst.at(self, global_position, Color("#d95f8a"), 6)
		queue_free()
