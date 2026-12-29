class_name Level
extends Node3D
## Prepara um nível: céu, corações, pausa, música e ponto de controlo. Serve para todos.

@export var title := ""
@export var scenery: Scenery
@export var music: AudioStream
@export_range(0.0, 2.0) var music_volume := 1.0

@onready var _player: Player = get_tree().get_first_node_in_group("player")


func _ready() -> void:
	# Assim também dá para abrir um nível sozinho no editor, com F6.
	Game.level = maxi(scene_file_path.get_file().to_int(), 1)
	Game.level_name = title
	var sky := SkyView.new()
	sky.scenery = scenery
	add_child(sky)
	var hud: Node = load("res://src/ui/hud.tscn").instantiate()
	add_child(hud)
	Wide.follow(hud, true)
	add_child(load("res://src/ui/pause.tscn").instantiate())
	add_child(Touch.new())
	Sound.play_music(music, music_volume)
	if DisplayServer.is_touchscreen_available(): # num telemóvel, desenha-se com menos pontos e corre melhor
		get_viewport().scaling_3d_scale = 0.75
	_go_to_checkpoint()
	if Game.arrived and title:
		Announce.show(self, title)
	Game.arrived = false


## Quem volta a tentar começa no último ponto de controlo, sem as moedas que já tinha apanhado.
func _go_to_checkpoint() -> void:
	for coin in Game.taken:
		if $Coins.has_node(NodePath(coin)):
			$Coins.get_node(NodePath(coin)).queue_free()
	if $Checkpoints.has_node(NodePath(Game.checkpoint)):
		var point: Checkpoint = $Checkpoints.get_node(NodePath(Game.checkpoint))
		point.light()
		_player.start_at(point.global_position + Vector3.BACK * 0.6)


func _physics_process(_delta: float) -> void:
	var at := _player.global_position
	var high := Scenery.DEPTHS[scenery.around]
	var wet := ($Ground as Ground).is_water(at) or scenery.around == Scenery.Around.SEA
	if at.y < high - 2.0 or (at.y < 0.45 and wet):
		if wet:
			Burst.at(self, at + Vector3.UP * 0.4, scenery.water, 18, 5.0)
		_player.fall()
