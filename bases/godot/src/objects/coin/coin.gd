extends Area2D

var _clock := 0.0


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_clock += delta
	$Sprite.frame = int(_clock * 7.0) % $Sprite.hframes


func _on_body_entered(body: Node2D) -> void:
	if not body.is_in_group("player"):
		return
	Game.add_coin()
	Sound.play("coin")
	$Shape.set_deferred("disabled", true)
	var tween := create_tween().set_parallel()
	tween.tween_property($Sprite, "position:y", -14.0, 0.25)
	tween.tween_property($Sprite, "modulate:a", 0.0, 0.25)
	tween.chain().tween_callback(queue_free)
