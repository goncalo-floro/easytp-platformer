extends Node2D
## Prepara um nível: fundo, corações, pausa e os limites da câmara. Serve para todos.

const BACKGROUND := preload("res://src/levels/background.tscn")
const HUD := preload("res://src/ui/hud.tscn")
const PAUSE := preload("res://src/ui/pause.tscn")
const VIEW_HEIGHT := 180

var _bottom := 0.0
var _right := 0.0

@onready var _player: CharacterBody2D = get_tree().get_first_node_in_group("player")


func _ready() -> void:
	# Assim também dá para abrir um nível sozinho no editor, com F6.
	Game.level = maxi(scene_file_path.get_file().to_int(), 1)
	add_child(BACKGROUND.instantiate())
	add_child(HUD.instantiate())
	add_child(PAUSE.instantiate())
	Sound.play_music("theme")

	var ground: TileMapLayer = $Ground
	var tile := ground.tile_set.tile_size
	var used := ground.get_used_rect()
	_bottom = float(used.end.y * tile.y)
	_right = float(used.end.x * tile.x)
	var camera: Camera2D = _player.get_node("Camera")
	camera.limit_left = 0
	camera.limit_right = maxi(int(_right), 320)
	camera.limit_bottom = int(_bottom)
	camera.limit_top = mini(mini(used.position.y * tile.y, 0), int(_bottom) - VIEW_HEIGHT)
	camera.reset_smoothing()


func _physics_process(_delta: float) -> void:
	_player.position.x = clampf(_player.position.x, 6.0, _right - 6.0)
	if _player.position.y > _bottom + 24.0:
		_player.fall()
