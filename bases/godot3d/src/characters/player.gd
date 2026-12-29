class_name Player
extends CharacterBody3D
## O boneco. Anda para onde se carrega, visto da câmara.

@export var max_health := 3
@export var speed := 6.0 ## Quadrados por segundo.
@export var jump_height := 2.3 ## Quadrados.
@export var jump_time := 0.38 ## Segundos até ao ponto mais alto.
@export var extra_jumps := 1
@export var safe_time := 1.3 ## Segundos sem levar dano, depois de o levar.
@export var attack_action := "" ## O botão do rodopio. Vazio, não há.
@export var dash_action := ""

const COYOTE := 0.1 ## Ainda se salta um bocadinho depois de sair da borda.
const BUFFER := 0.13 ## E um bocadinho antes de aterrar.

var health := 0
var dead := false
var won := false

var _jumps := 0
var _air := 0.0
var _wanted := 9.0
var _safe := 0.0
var _attack := 0.0
var _dash := 0.0
var _rest := 0.0
var _dash_way := Vector3.ZERO
var _was_on_floor := true
var _solid := Vector3.ZERO ## O último sítio firme onde esteve.
var _held := false
var _stunned := 0.0 ## Depois de cair, um instante para quem joga largar o botão.

@onready var camera: FollowCamera = $Camera
@onready var _figure: Figure = $Figure


func _ready() -> void:
	health = max_health
	Game.set_health(health, max_health)
	_solid = global_position
	add_child(Blob.new(0.8))
	_figure.rotation.y = PI


func start_at(place: Vector3) -> void:
	global_position = place + Vector3.UP * 0.05
	_solid = global_position
	camera.snap()


func _gravity() -> float:
	return 2.0 * jump_height / (jump_time * jump_time)


func _speed_for(height: float) -> float:
	return sqrt(2.0 * _gravity() * height)


func _physics_process(delta: float) -> void:
	_safe -= delta
	_rest -= delta
	_wanted += delta
	var wish := Vector3.ZERO
	_stunned = _stunned - delta if Input.get_vector("move_left", "move_right", "move_up", "move_down") else 0.0
	if not dead and not won and _stunned <= 0.0:
		var stick := Input.get_vector("move_left", "move_right", "move_up", "move_down")
		wish = Vector3(stick.x, 0, stick.y).rotated(Vector3.UP, camera.yaw)
		if Input.is_action_just_pressed("jump"):
			_wanted = 0.0
		_moves(wish)
	var on_floor := is_on_floor()
	_air = 0.0 if on_floor else _air + delta
	if on_floor:
		_jumps = 0
		if not _was_on_floor:
			Sound.play("land")
			Burst.at(self, global_position, Color(1, 1, 1, 0.8), 5, 1.8)
	_was_on_floor = on_floor
	velocity.y -= _gravity() * delta
	velocity.y = maxf(velocity.y, -22.0)
	if _held and velocity.y > 0.0 and not Input.is_action_pressed("jump"): # largar o botão faz um salto mais baixo
		velocity.y *= 0.5
		_held = false
	if _wanted < BUFFER and not dead:
		_try_jump()
	var flat := Vector3(velocity.x, 0, velocity.z)
	if _dash > 0.0:
		_dash -= delta
		flat = _dash_way * 15.0
		velocity.y = maxf(velocity.y, 0.0)
	elif _safe < safe_time - 0.25:
		flat = flat.move_toward(wish * speed, delta * (55.0 if on_floor else 32.0))
	velocity.x = flat.x
	velocity.z = flat.z
	move_and_slide()
	if is_on_floor() and get_last_slide_collision() and get_last_slide_collision().get_collider() is Ground and _air == 0.0 and flat.length() < speed * 1.1 and _ground_ahead(flat):
		_solid = global_position
	_look(delta, wish)
	_hit_things()


func _moves(wish: Vector3) -> void:
	if _rest > 0.0:
		return
	if attack_action and Input.is_action_just_pressed(attack_action):
		_attack = 0.35
		_rest = 0.45
		if camera.inside(): # o corpo não se vê: vê-se o golpe
			Burst.at(self, global_position + Vector3.UP * 0.8 + Vector3.FORWARD.rotated(Vector3.UP, camera.yaw) * 1.1, Color(1, 1, 1), 14, 4.0)
		Sound.play("hit")
	elif dash_action and Input.is_action_just_pressed(dash_action):
		_dash_way = wish.normalized() if wish.length() > 0.2 else Vector3.BACK.rotated(Vector3.UP, _figure.rotation.y)
		_dash = 0.16
		_rest = 0.7
		Sound.play("jump")


func _try_jump() -> void:
	if _air < COYOTE and _jumps == 0:
		velocity.y = _speed_for(jump_height)
		Sound.play("jump")
	elif _jumps < extra_jumps or (_jumps == 0 and extra_jumps > 0):
		_jumps += 1
		velocity.y = _speed_for(jump_height * 0.8)
		Sound.play("double_jump")
		Burst.at(self, global_position, Color.WHITE, 6, 2.0)
	else:
		return
	_wanted = 9.0
	_air = COYOTE
	_held = true


## Salta sozinho: ao pisar um inimigo ou num trampolim.
func bounce(height := 1.6) -> void:
	velocity.y = _speed_for(height)
	_jumps = 0
	_air = COYOTE
	_held = false


func _look(delta: float, wish: Vector3) -> void:
	if camera.inside(): # em primeira pessoa olha-se para onde a câmara aponta
		_figure.rotation.y = camera.yaw + PI
	elif wish.length() > 0.1:
		_figure.rotation.y = lerp_angle(_figure.rotation.y, atan2(wish.x, wish.z), minf(delta * 14.0, 1.0))
	if _attack > 0.0:
		_attack -= delta
		_figure.rotation.y += delta * 32.0
	_figure.animate(delta, clampf(Vector2(velocity.x, velocity.z).length() / speed, 0.0, 1.0), is_on_floor(), velocity.y > 0.0)
	_figure.visible = not camera.inside() and (dead or _safe <= 0.0 or fmod(_safe, 0.16) < 0.1)


## O rodopio e a investida batem no que estiver perto.
func _hit_things() -> void:
	if _attack <= 0.0 and _dash <= 0.0:
		return
	for body in ($Reach as Area3D).get_overlapping_bodies():
		if body.has_method("hit"):
			body.hit()


## Devolve se levou mesmo dano.
func hurt(damage: int, from: Vector3) -> bool:
	if _safe > 0.0 or dead or won or _dash > 0.0:
		return false
	_lose(damage)
	var away := global_position - from
	away.y = 0.0
	velocity = away.normalized() * 6.0 + Vector3.UP * 6.0
	return true


func _lose(damage: int) -> void:
	health = maxi(health - damage, 0)
	Game.set_health(health, max_health)
	_safe = safe_time
	Sound.play("hurt" if health > 0 else "die")
	Burst.at(self, global_position + Vector3.UP * 0.6, Color("#e4485a"), 10)
	if health == 0:
		_die()


func _die() -> void:
	dead = true
	collision_layer = 0
	var tween := create_tween()
	tween.tween_property(_figure, "rotation:x", -PI / 2.0, 0.35)
	await get_tree().create_timer(1.1).timeout
	Game.game_over()


## Se à frente ainda há chão. À beira não é um bom sítio para voltar: caía-se logo outra vez.
func _ground_ahead(flat: Vector3) -> bool:
	var at := global_position + flat.normalized() * 0.9 + Vector3.UP * 0.5
	return not get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(at, at + Vector3.DOWN * 1.7, 1, [get_rid()])).is_empty()


## Caiu do nível: perde um coração e volta ao último sítio firme.
func fall() -> void:
	if dead or won:
		return
	_lose(1)
	velocity = Vector3.ZERO
	if not dead:
		global_position = _solid + Vector3.UP * 0.3
		_stunned = 0.9
		camera.snap()


func win() -> void:
	won = true
	velocity = Vector3.ZERO
	velocity.y = _speed_for(1.2)
