extends Area2D
## Uma saída. Acaba o nível e passa ao que estiver em destination. Com um boss vivo, fica fechada.

@export var destination := -1 ## -1 é o nível seguinte, 0 é o fim do jogo, e os outros são o número do nível.


func _ready() -> void:
	$Sprite.play(&"idle")


func _physics_process(_delta: float) -> void:
	var closed := get_tree().get_node_count_in_group("bosses") > 0
	$Sprite.modulate.a = 0.35 if closed else 1.0
	if closed:
		return
	for body in get_overlapping_bodies():
		if body is Player and not body.finished and not body.dead:
			set_physics_process(false)
			body.win()
			Sound.play("exit")
			Particles.burst("exit", global_position - Vector2(0, 14.0))
			await get_tree().create_timer(1.2).timeout
			Game.leave_level(destination)
			return
