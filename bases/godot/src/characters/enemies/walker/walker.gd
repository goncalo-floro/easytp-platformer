extends "res://src/characters/enemies/enemy.gd"
## Anda no chão e dá meia volta nas paredes e nas bordas.


func move(delta: float) -> void:
	velocity.y += 700.0 * delta
	if is_on_floor() and (is_on_wall() or not $Edge.is_colliding()):
		direction = -direction
		$Edge.position.x = 7.0 * direction
	velocity.x = speed * direction
	move_and_slide()
