class_name FollowCamera
extends Node3D
## A câmara atrás do boneco, que quem joga controla: com o rato (um clique no jogo prende-o, e Esc solta-o), com as teclas, com o analógico direito ou com o dedo.
## Se ninguém lhe mexer, vai-se virando devagar para onde se anda.

@export var distance := 7.5
@export var height := 1.2
@export var follows := 0.7 ## Quão depressa se vira sozinha. Com 0 só a vira quem joga.
@export var mouse := 0.0035 ## Quanto roda com o rato.
@export var hint := "" ## O que se diz a quem joga num browser, onde o rato só se prende com um clique.

var yaw := 0.0
var pitch := -0.5

var _camera := Camera3D.new()
var _resting := 0.0 ## Quanto falta para se voltar a virar sozinha.
var _held := false ## Se o rato está preso ao jogo.
var _focus := Vector3.ZERO

@onready var _player: Player = get_parent()


func _ready() -> void:
	top_level = true
	_camera.fov = 55.0
	_camera.far = 400.0
	add_child(_camera)
	_camera.make_current()
	snap()
	if DisplayServer.is_touchscreen_available():
		return
	if not OS.has_feature("web"):
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	elif Game.level == 1 and hint:
		Announce.show.call_deferred(get_tree().current_scene, hint, 9, 158.0, 5.0)


func snap() -> void:
	_focus = _player.global_position + Vector3.UP * height
	_place(1.0)


func turn(by: Vector2) -> void:
	yaw -= by.x
	pitch = clampf(pitch - by.y, -1.4, 0.35)
	_resting = 6.0


func _unhandled_input(event: InputEvent) -> void:
	if event.device == InputEvent.DEVICE_ID_EMULATION: # um dedo a fazer de rato: disso trata o touch.gd
		return
	if event is InputEventMouseButton and event.pressed:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	elif event is InputEventMouseMotion and (_held or event.button_mask):
		turn(event.screen_relative * mouse)


## Nos menus o rato tem de estar solto.
func _notification(what: int) -> void:
	if what == NOTIFICATION_PAUSED or what == NOTIFICATION_EXIT_TREE:
		_held = false
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


## Num browser, o Esc solta o rato e não chega ao jogo: conta como pausa.
func _watch_mouse() -> void:
	var held := Input.mouse_mode == Input.MOUSE_MODE_CAPTURED
	if _held and not held and OS.has_feature("web"):
		get_tree().call_group.call_deferred("pause", "set_paused", true)
	_held = held


func _process(delta: float) -> void:
	_watch_mouse()
	var stick := Input.get_vector("turn_left", "turn_right", "look_up", "look_down")
	if stick:
		turn(stick * Vector2(2.6, 1.6) * delta)
	_resting -= delta
	var moving := Vector2(_player.velocity.x, _player.velocity.z)
	if follows > 0.0 and _resting <= 0.0 and moving.length() > 1.0:
		var side := sin(atan2(moving.x, moving.y) - yaw) # andar de lado vira a câmara, vir na direção dela não
		yaw += side * follows * delta
	var goal := _player.global_position + Vector3.UP * height
	_focus.x = lerpf(_focus.x, goal.x, minf(delta * 12.0, 1.0))
	_focus.z = lerpf(_focus.z, goal.z, minf(delta * 12.0, 1.0))
	_focus.y = lerpf(_focus.y, goal.y, minf(delta * (9.0 if goal.y < _focus.y else 4.5), 1.0))
	_place(minf(delta * 10.0, 1.0))


var _far := 7.5


func _place(smooth: float) -> void:
	var back := Vector3.BACK.rotated(Vector3.RIGHT, pitch).rotated(Vector3.UP, yaw)
	var wanted := distance
	var hit := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(_focus, _focus + back * distance, 16)) # só o chão tapa a câmara
	if hit:
		wanted = maxf(_focus.distance_to(hit.position) - 0.3, 1.5)
	_far = minf(wanted, lerpf(_far, wanted, smooth * 0.4)) if smooth < 1.0 else wanted
	global_position = _focus + back * _far
	_camera.look_at(_focus)
