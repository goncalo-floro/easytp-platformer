extends Area2D
## Magoa o boneco enquanto lhe estiver a tocar.


func _physics_process(_delta: float) -> void:
	for body in get_overlapping_bodies():
		if body.is_in_group("player"):
			body.hurt(global_position)
