class_name Zone
extends Area2D
## Uma zona do nível com o seu próprio ambiente: água, gelo, vento, pouca gravidade...

@export var settings: LevelSettings


func _ready() -> void:
	body_entered.connect(func(body: Node2D) -> void:
		if body is Actor:
			body.zones.append(settings))
	body_exited.connect(func(body: Node2D) -> void:
		if body is Actor:
			body.zones.erase(settings))
