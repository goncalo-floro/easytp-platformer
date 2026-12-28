class_name Zone
extends Area2D
## Uma zona do nível com o seu próprio ambiente: água, gelo, vento, pouca gravidade...

@export var settings: LevelSettings
@export var particles: PackedScene ## As que enchem a zona.


func _ready() -> void:
	body_entered.connect(func(body: Node2D) -> void:
		if body is Actor:
			body.zones.append(settings))
	body_exited.connect(func(body: Node2D) -> void:
		if body is Actor:
			body.zones.erase(settings))
