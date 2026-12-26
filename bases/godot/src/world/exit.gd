extends Area2D
## Uma saída. Acaba o nível e passa ao que estiver em destination.

@export var destination := -1 ## -1 é o nível seguinte, 0 é o fim do jogo, e os outros são o número do nível.


func _ready() -> void:
	$Sprite.play(&"idle")
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if not body is Player or body.finished or body.dead:
		return
	body.win()
	Sound.play("exit")
	await get_tree().create_timer(1.2).timeout
	Game.leave_level(destination)
