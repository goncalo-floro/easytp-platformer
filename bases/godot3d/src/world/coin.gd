class_name Coin
extends Area3D

@onready var _figure: Figure = $Figure
@onready var _height := _figure.position.y


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_figure.rotation.y += delta * 3.0
	_figure.time += delta
	_figure.position.y = _height + sin(_figure.time * 3.0) * 0.06


func _on_body_entered(_body: Node3D) -> void:
	Game.add_coin(name)
	Sound.play("coin")
	Burst.at(self, global_position + Vector3.UP * 0.5, Color("#ffe27a"), 8)
	queue_free()
