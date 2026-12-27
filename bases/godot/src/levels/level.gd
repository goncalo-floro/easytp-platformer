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
	_go_to_checkpoint()
	camera.reset_smoothing()


## Quem volta a tentar começa no último ponto de controlo, sem as moedas que já tinha apanhado.
func _go_to_checkpoint() -> void:
	for coin in Game.taken:
		if $Coins.has_node(NodePath(coin)):
			$Coins.get_node(NodePath(coin)).queue_free()
	if has_node("Checkpoints") and $Checkpoints.has_node(NodePath(Game.checkpoint)):
		var point: Checkpoint = $Checkpoints.get_node(NodePath(Game.checkpoint))
		point.light()
		_player.start_at(point.global_position)


func _physics_process(_delta: float) -> void:
	_player.position.x = clampf(_player.position.x, 6.0, size.x * 16.0 - 6.0)
	for boss: Enemy in get_tree().get_nodes_in_group("bosses"): # uma investida não o pode tirar do nível
		var half: float = boss.get_node("Shape").shape.size.x / 2.0
		boss.position.x = clampf(boss.position.x, half, size.x * 16.0 - half)
	if _player.position.y > size.y * 16.0 + 24.0:
		_player.fall()
