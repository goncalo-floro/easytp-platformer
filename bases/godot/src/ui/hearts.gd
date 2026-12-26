extends HBoxContainer
## Os corações do boneco.

@export var full: Texture2D
@export var empty: Texture2D


func _ready() -> void:
	Game.changed.connect(_update)
	_update()


func _update() -> void:
	while get_child_count() < Game.max_health:
		add_child(TextureRect.new())
	for i in get_child_count():
		var heart: TextureRect = get_child(i)
		heart.visible = i < Game.max_health
		heart.texture = full if i < Game.health else empty
