extends Area2D


func _ready() -> void:
	$Sprite.play(&"idle")
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if not body is Player:
		return
	Game.add_coin(name)
	Sound.play("coin")
	Particles.burst("coin", global_position - Vector2(0, 8.0))
	$Shape.set_deferred("disabled", true)
	var tween := create_tween().set_parallel()
	tween.tween_property($Sprite, "position:y", $Sprite.position.y - 14.0, 0.25)
	tween.tween_property($Sprite, "modulate:a", 0.0, 0.25)
	tween.chain().tween_callback(queue_free)
