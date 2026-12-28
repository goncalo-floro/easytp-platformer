class_name Checkpoint
extends Area2D
## Um ponto de controlo. Depois de lhe tocar, é daqui que se volta a tentar.


func _ready() -> void:
	$Sprite.play(&"off")
	body_entered.connect(_on_body_entered)


## Acende-se este e apagam-se os outros.
func light() -> void:
	for other in get_parent().get_children():
		other.get_node("Sprite").play(&"idle" if other == self else &"off")


func _on_body_entered(body: Node2D) -> void:
	if body is Player and not body.dead and $Sprite.animation != &"idle":
		light()
		Sound.play("checkpoint")
		Particles.burst("checkpoint", global_position - Vector2(0, 14.0))
		Game.reach_checkpoint(name)
