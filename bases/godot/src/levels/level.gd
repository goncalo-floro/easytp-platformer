class_name Level
extends Node2D
## Prepara um nível: corações, pausa, música, ambiente e os limites da câmara. Serve para todos.

@export var title := ""
@export var size := Vector2i(80, 12) ## Tamanho em quadrados.
@export var settings: LevelSettings
@export var particles: PackedScene ## As que enchem o nível todo, como neve ou folhas.
@export var music: AudioStream
@export_range(0.0, 2.0) var music_volume := 1.0

@onready var _player: Player = get_tree().get_first_node_in_group("player")


func _ready() -> void:
	# Assim também dá para abrir um nível sozinho no editor, com F6.
	Game.level = maxi(scene_file_path.get_file().to_int(), 1)
	Game.level_name = title
	var hud: Node = load("res://src/ui/hud.tscn").instantiate()
	add_child(hud)
	Wide.follow(hud, true)
	var effects := Particles.new()
	effects.level = self
	effects.player = _player
	add_child(effects)
	add_child(load("res://src/ui/pause.tscn").instantiate())
	add_child(Touch.new())
	Sound.play_music(music, music_volume)
	for actor in find_children("*", "Actor", true, false):
		actor.level_settings = settings
	var camera: Camera2D = _player.get_node("Camera")
	camera.limit_left = 0
	_fit_camera()
	get_viewport().size_changed.connect(_fit_camera)
	camera.limit_bottom = size.y * 16
	camera.limit_top = mini(0, size.y * 16 - 180)
	_go_to_checkpoint()
	camera.reset_smoothing()
	if Game.arrived and title:
		_announce()
	Game.arrived = false


## Num nível mais curto do que o ecrã, a câmara fica parada.
func _fit_camera() -> void:
	(_player.get_node("Camera") as Camera2D).limit_right = maxi(size.x * 16, ceili(320.0 + Wide.extra(self)))


## O nome do nível, ao chegar.
func _announce() -> void:
	var layer := CanvasLayer.new()
	var label := Label.new()
	label.theme = load("res://src/ui/theme.tres")
	label.text = title
	label.add_theme_font_size_override("font_size", 18)
	label.add_theme_constant_override("outline_size", 6)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.add_theme_color_override("font_outline_color", Color("#2b2238"))
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.position = Vector2(20, 46)
	label.size = Vector2(280, 24)
	label.modulate.a = 0.0
	layer.add_child(label)
	add_child(layer)
	Wide.fit(layer)
	var tween := create_tween()
	tween.tween_property(label, "modulate:a", 1.0, 0.3)
	tween.tween_interval(1.7)
	tween.tween_property(label, "modulate:a", 0.0, 0.5)
	tween.tween_callback(layer.queue_free)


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
