extends Node3D
## O cenário vivo por trás de um menu: uma ilha com o boneco, e a câmara a andar à volta.

@export var scenery: Scenery

var _camera := Camera3D.new()
var _time := 0.0


func _ready() -> void:
	var sky := SkyView.new()
	sky.scenery = scenery
	add_child(sky)
	($Ground as Ground).scenery = scenery
	_camera.fov = 42.0
	_camera.h_offset = 2.3 # a ilha fica ao lado dos botões
	_camera.far = 400.0
	add_child(_camera)
	_camera.make_current()


func _process(delta: float) -> void:
	_time += delta
	($Figure as Figure).animate(delta)
	var around := sin(_time * 0.25) * 0.6
	_camera.position = Vector3(3 + sin(around) * 8.5, 4.4, 3 + cos(around) * 8.5)
	_camera.look_at(Vector3(3, 1.6, 3))
