class_name FollowCamera
extends Node3D
## A câmara, atrás do boneco ou nos olhos dele. Quem joga vira-a com o botão direito do rato carregado, com as teclas, com o analógico direito ou com o dedo, e troca de vista com V.
## Se ninguém lhe mexer, vai-se virando devagar para onde se anda.

@export var distance := 7.5
@export var height := 1.2
@export var follows := 0.7 ## Quão depressa se vira sozinha. Com 0 só a vira quem joga.
@export var mouse := 0.0035 ## Quanto roda com o rato.
@export var first_person := false ## Se se começa em primeira pessoa.
@export var switches := true ## Se quem joga pode trocar de vista.
@export var hint := "" ## O que se diz ao começar o primeiro nível. {key} é a tecla de trocar de vista.

const EYES := 0.95 ## A altura dos olhos.
const AHEAD := -0.15 ## Em primeira pessoa começa-se a olhar quase em frente.

static var _chosen := -1 ## A vista que quem joga escolheu, para o nível seguinte: 0 é a terceira pessoa, 1 a primeira.

var yaw := 0.0
var pitch := -0.5

var _camera := Camera3D.new()
var _resting := 0.0 ## Quanto falta para se voltar a virar sozinha.
var _from := Vector2.ZERO ## Onde estava o rato quando se carregou no botão direito.
var _focus := Vector3.ZERO
var _lowest := -99.0 ## Nunca se vai para baixo do mar, nem das nuvens.

@onready var _player: Player = get_parent()


func _ready() -> void:
	top_level = true
	if _chosen < 0:
		_chosen = int(first_person)
	_camera.fov = 78.0 if inside() else 55.0
	_camera.near = 0.04
	if inside():
		pitch = AHEAD
	_camera.far = 400.0
	add_child(_camera)
	_camera.make_current()
	snap()
	var level := get_tree().current_scene as Level
	if level and level.scenery:
		_lowest = Scenery.DEPTHS[level.scenery.around] + 0.6
	_tell.call_deferred()


## Só no primeiro nível, e depois de o nível dizer qual é.
func _tell() -> void:
	if Game.level == 1 and hint and not _on_phone():
		Announce.show(get_tree().current_scene, hint.format({"key": OS.get_keycode_string(Settings.key_of("view"))}), 9, 146.0, 6.0)


## Um portátil com ecrã tátil também tem rato: só um telemóvel ou tablet é que não.
func _on_phone() -> bool:
	return OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")


## Se se está a ver pelos olhos do boneco. Ao perder ou ganhar, vê-se sempre de fora.
func inside() -> bool:
	return _chosen == 1 and not _player.dead and not _player.won


func switch_view() -> void:
	_chosen = 1 - _chosen
	pitch = AHEAD if _chosen else -0.5
	turn(Vector2.ZERO)
	snap()


func snap() -> void:
	_focus = _player.global_position + Vector3.UP * height
	_place(1.0)


func turn(by: Vector2) -> void:
	yaw -= by.x
	pitch = clampf(pitch - by.y, -1.45, 1.45 if inside() else 0.35)
	_resting = 6.0


func _unhandled_input(event: InputEvent) -> void:
	if event.device == InputEvent.DEVICE_ID_EMULATION: # um dedo a fazer de rato: disso trata o touch.gd
		return
	if event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_RIGHT:
		turn(event.screen_relative * mouse)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_RIGHT:
		_hold_mouse(event.pressed)
	if switches and event.is_action_pressed("view"):
		switch_view()


## Enquanto se vira a câmara, o rato fica preso para não chegar à borda do ecrã, e no fim volta ao sítio. Num browser não é preciso.
func _hold_mouse(hold: bool) -> void:
	if OS.has_feature("web") or hold == (Input.mouse_mode == Input.MOUSE_MODE_CAPTURED):
		return
	if hold:
		_from = get_viewport().get_mouse_position()
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	else:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		get_viewport().warp_mouse(_from)


## Nos menus o rato tem de estar solto.
func _notification(what: int) -> void:
	if (what == NOTIFICATION_PAUSED or what == NOTIFICATION_EXIT_TREE) and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _process(delta: float) -> void:
	var stick := Input.get_vector("turn_left", "turn_right", "look_up", "look_down")
	if stick:
		turn(stick * Vector2(2.6, 1.6) * delta)
	_resting -= delta
	var moving := Vector2(_player.velocity.x, _player.velocity.z)
	if follows > 0.0 and not inside() and _resting <= 0.0 and moving.length() > 1.0:
		var side := sin(atan2(moving.x, moving.y) - yaw) # andar de lado vira a câmara, vir na direção dela não
		yaw += side * follows * delta
	var goal := _player.global_position + Vector3.UP * height
	goal.y = maxf(goal.y, _lowest)
	_focus.x = lerpf(_focus.x, goal.x, minf(delta * 12.0, 1.0))
	_focus.z = lerpf(_focus.z, goal.z, minf(delta * 12.0, 1.0))
	_focus.y = lerpf(_focus.y, goal.y, minf(delta * (9.0 if goal.y < _focus.y else 4.5), 1.0))
	_place(minf(delta * 10.0, 1.0))


var _far := 7.5


func _place(smooth: float) -> void:
	var back := Vector3.BACK.rotated(Vector3.RIGHT, pitch).rotated(Vector3.UP, yaw)
	_camera.fov = lerpf(_camera.fov, 78.0 if inside() else 55.0, smooth)
	if inside():
		global_position = _player.global_position + Vector3.UP * EYES
		_camera.look_at(global_position - back)
		return
	var wanted := distance
	var hit := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(_focus, _focus + back * distance, 16)) # só o chão tapa a câmara
	if hit:
		wanted = maxf(_focus.distance_to(hit.position) - 0.3, 1.5)
	_far = minf(wanted, lerpf(_far, wanted, smooth * 0.4)) if smooth < 1.0 else wanted
	global_position = _focus + back * _far
	global_position.y = maxf(global_position.y, _lowest)
	_camera.look_at(_focus)
