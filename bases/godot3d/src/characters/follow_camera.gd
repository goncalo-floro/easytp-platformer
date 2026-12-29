class_name FollowCamera
extends Node3D
## A câmara atrás do boneco. Roda com Q e E, com o rato, com o dedo ou com o analógico direito, e vai-se virando sozinha para onde se anda.

@export var distance := 7.5
@export var height := 1.2
@export var follows := 0.7 ## Quão depressa se vira sozinha. Com 0 não se vira.

var yaw := 0.0
var pitch := -0.5

var _camera := Camera3D.new()
var _resting := 0.0 ## Quanto falta para se voltar a virar sozinha.
var _focus := Vector3.ZERO

@onready var _player: Player = get_parent()


func _ready() -> void:
	top_level = true
	_camera.fov = 55.0
	_camera.far = 400.0
	add_child(_camera)
	_camera.make_current()
	snap()


func snap() -> void:
	_focus = _player.global_position + Vector3.UP * height
	_place(1.0)


func turn(by: Vector2) -> void:
	yaw -= by.x
	pitch = clampf(pitch - by.y, -1.35, 0.1)
	_resting = 1.5


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and event.button_mask and event.device != InputEvent.DEVICE_ID_EMULATION:
		turn(event.screen_relative * 0.006)


func _process(delta: float) -> void:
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
