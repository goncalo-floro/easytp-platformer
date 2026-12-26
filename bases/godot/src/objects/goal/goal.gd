extends Area2D
## A meta. Acaba o nível e passa ao seguinte.

var _clock := 0.0


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_clock += delta
	$Sprite.frame = int(_clock * 4.0) % $Sprite.hframes


func _on_body_entered(body: Node2D) -> void:
	if not body.is_in_group("player") or body.finished:
		return
	body.win()
	Sound.play("goal")
	await get_tree().create_timer(1.2).timeout
	Game.finish_level()
