extends Label
## Um texto que se atualiza sozinho. Pode ter {game}, {coins}, {level}, {level_name}, {health}.

@onready var _template := text


func _ready() -> void:
	Game.changed.connect(_update)
	_update()


func _update() -> void:
	text = _template.format({"game": ProjectSettings.get_setting("application/config/name"), "coins": Game.coins,
		"level": Game.level, "level_name": Game.level_name, "health": Game.health})
