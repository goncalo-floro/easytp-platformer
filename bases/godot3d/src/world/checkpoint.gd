class_name Checkpoint
extends Area3D
## Quem perder a seguir volta para aqui.

@onready var _figure: Figure = $Figure


func _ready() -> void:
	_figure.lit = false
	body_entered.connect(_on_body_entered)


func light() -> void:
	_figure.lit = true


func _on_body_entered(_body: Node3D) -> void:
	if Game.checkpoint == name:
		return
	for other: Checkpoint in get_parent().get_children():
		other._figure.lit = other == self
	Game.reach_checkpoint(name)
	Sound.play("checkpoint")
	Burst.at(self, global_position + Vector3.UP * 1.3, Color("#ffd95a"), 16)
