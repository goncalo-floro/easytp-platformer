class_name Level
extends Node2D
## Prepara um nível: corações, pausa, música, ambiente e os limites da câmara. Serve para todos.

@export var title := ""
@export var size := Vector2i(80, 12) ## Tamanho em quadrados.
@export var settings: LevelSettings
@export var music: AudioStream
@export_range(0.0, 2.0) var music_volume := 1.0

@onready var _player: Player = get_tree().get_first_node_in_group("player")


func _ready() -> void:
	# Assim também dá para abrir um nível sozinho no editor, com F6.
	Game.level = maxi(scene_file_path.get_file().to_int(), 1)
	Game.level_name = title
	add_child(load("res://src/ui/hud.tscn").instantiate())
	add_child(load("res://src/ui/pause.tscn").instantiate())
	add_child(Touch.new())
	Sound.play_music(music, music_volume)
	for actor in find_children("*", "Actor", true, false):
		actor.level_settings = settings
	var camera: Camera2D = _player.get_node("Camera")
	camera.limit_left = 0
	camera.limit_right = maxi(size.x * 16, 320)
	camera.limit_bottom = size.y * 16
	camera.limit_top = mini(0, size.y * 16 - 180)
	camera.reset_smoothing()


func _physics_process(_delta: float) -> void:
	_player.position.x = clampf(_player.position.x, 6.0, size.x * 16.0 - 6.0)
	if _player.position.y > size.y * 16.0 + 24.0:
		_player.fall()
