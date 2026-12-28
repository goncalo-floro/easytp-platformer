class_name Player
extends Actor
## O boneco. As distâncias estão em quadrados do mapa, para ser fácil imaginar o que mudam.

@export var jump_height := 3.0 ## Quadrados que sobe num salto.
@export var jump_time := 0.36 ## Segundos até ao ponto mais alto.
@export var extra_jumps := 0 ## Saltos que ainda pode dar no ar: 1 é salto duplo.
@export var wall_jump := false ## Se pode saltar encostado a uma parede.
@export var wall_slide_speed := 2.5 ## Quadrados por segundo a escorregar na parede.
@export var safe_time := 1.3 ## Segundos sem levar dano depois de levar um.

## Ajudas que não se veem, mas fazem o salto parecer justo.
const COYOTE_TIME := 0.09 # ainda salta um instante depois de sair da borda
const JUMP_BUFFER := 0.12 # saltar um instante antes de tocar no chão também conta
const WALL_LOCK := 0.16 # depois de saltar da parede, um instante sem poder voltar para ela

var finished := false

var _coyote := 0.0
var _buffer := 0.0
var _hurt_time := 0.0
var _safe := 0.0
var _wall_lock := 0.0
var _jumps_left := 0
var _on_wall := false
var _was_on_floor := true
var _grounded_time := 0.0
var _clock := 0.0
var _fall_time := 0.0 # maior do que zero a cair e um instante depois de aterrar
var _fall_from := 0.0

@onready var _safe_place := global_position


func _ready() -> void:
	super()
	Game.set_health(health, max_health)


func _physics_process(delta: float) -> void:
	_clock += delta
	pass_time(delta)
	_hurt_time = maxf(_hurt_time - delta, 0.0)
	_safe = maxf(_safe - delta, 0.0)
	_wall_lock = maxf(_wall_lock - delta, 0.0)
	var world := settings()
	# Um pouco mais do que os quadrados pedidos, para chegar mesmo lá acima.
	var height := (jump_height * world.jump + 0.3) * TILE
	var gravity := 2.0 * (jump_height + 0.3) * TILE / (jump_time * jump_time) * world.gravity
	var jump_speed := sqrt(2.0 * gravity * height)
	var free := not finished and not dead and stunned <= 0.0 and _hurt_time <= 0.0

	if free:
		for move in moves:
			if move.action and Input.is_action_just_pressed(move.action) and can_start(move):
				start(move)
				break
	var moved := run_move() if current else false
	if not moved:
		velocity.y = minf(velocity.y + (gravity + world.wind.y) * delta, 420.0 * world.max_fall)
		_walk(delta, free and (current == null or current.can_move), world)
	if free and rooted <= 0.0 and not moved:
		_jump(delta, jump_speed)
	_remember_fall(delta)
	var platform := velocity
	move_and_slide()
	if is_on_floor() and not _was_on_floor and platform.y > 60.0:
		Sound.play("land")
		Particles.burst("land", global_position, facing)
	_was_on_floor = is_on_floor()
	_remember_safe_place(delta)
	_animate()


func _walk(delta: float, can_walk: bool, world: LevelSettings) -> void:
	var direction := signf(Input.get_axis("move_left", "move_right")) if can_walk and _wall_lock <= 0.0 else 0.0
	if direction != 0.0:
		face(direction)
	if _hurt_time > 0.0 or _wall_lock > 0.0 or (dead and not is_on_floor()):
		return
	var rate := speed * TILE * 10.0 * (world.acceleration if direction else world.friction) * (1.0 if is_on_floor() else world.air_control)
	velocity.x = move_toward(velocity.x, direction * walk_speed() + world.wind.x, rate * delta)


func _jump(delta: float, jump_speed: float) -> void:
	_coyote = COYOTE_TIME if is_on_floor() else _coyote - delta
	_buffer = JUMP_BUFFER if Input.is_action_just_pressed("jump") else _buffer - delta
	if is_on_floor():
		_jumps_left = extra_jumps
	var into_wall := is_on_wall_only() and signf(Input.get_axis("move_left", "move_right")) == -signf(get_wall_normal().x)
	_on_wall = wall_jump and into_wall and velocity.y > 0.0
	if _on_wall:
		velocity.y = minf(velocity.y, wall_slide_speed * TILE)
	if _buffer > 0.0:
		if _coyote > 0.0:
			_leap(jump_speed, "jump")
		elif wall_jump and is_on_wall_only():
			velocity.x = get_wall_normal().x * maxf(speed * TILE, 90.0)
			face(velocity.x)
			_wall_lock = WALL_LOCK
			_leap(jump_speed * 0.95, "wall_jump")
		elif _jumps_left > 0:
			_jumps_left -= 1
			_leap(jump_speed * 0.9, "double_jump")
	if Input.is_action_just_released("jump") and velocity.y < 0.0:
		velocity.y *= 0.45 # largar cedo dá um salto pequeno


func _leap(strength: float, sound: String) -> void:
	velocity.y = -strength
	_coyote = 0.0
	_buffer = 0.0
	Sound.play(sound)
	Particles.burst(sound, global_position, facing)


# ---------- saltar em cima de inimigos ----------
func _remember_fall(delta: float) -> void:
	if velocity.y > 0.0 and not is_on_floor():
		if _fall_time <= 0.0:
			_fall_from = global_position.y
		_fall_time = 0.07
	else:
		_fall_time -= delta


## Se está a cair em cima de alguma coisa que está à altura height.
func is_stomping(height: float) -> bool:
	return _fall_time > 0.0 and _fall_from < height - 6.0


## Se está a escorregar por uma parede.
func is_sliding() -> bool:
	return _on_wall and not is_on_floor() and not dead


func bounce() -> void:
	velocity.y = -2.0 * jump_height * TILE / jump_time * 0.75
	_jumps_left = extra_jumps


# ---------- levar dano ----------
func receive(impact: Impact, from: Vector2) -> bool:
	if finished or (_safe > 0.0 and impact.damage > 0):
		return false
	return super(impact, from)


func _hurt() -> void:
	_safe = safe_time
	_hurt_time = 0.35
	Sound.play("hurt")
	Particles.burst("hurt", Particles.middle(self), facing)
	Game.set_health(health, max_health)


func _die() -> void:
	Sound.play("die")
	Particles.burst("die", Particles.middle(self), facing)
	$Shape.set_deferred("disabled", true) # cai para fora do ecrã
	velocity = Vector2(0.0, -220.0)
	await get_tree().create_timer(1.3).timeout
	Game.game_over()


## Caiu num buraco: perde um coração e volta ao último sítio seguro.
func fall() -> void:
	if finished or dead:
		return
	stop_move()
	velocity = Vector2.ZERO
	health -= 1
	_hurt()
	if health <= 0:
		dead = true
		_die()
		return
	global_position = _safe_place
	$Camera.reset_smoothing()


func start_at(place: Vector2) -> void:
	global_position = place
	_safe_place = place


func win() -> void:
	finished = true
	stop_move()
	velocity.x = 0.0


func _remember_safe_place(delta: float) -> void:
	var steady: bool = is_on_floor() and _safe <= 0.0 and $GroundLeft.is_colliding() and $GroundRight.is_colliding() \
		and not (get_last_slide_collision() and get_last_slide_collision().get_collider() is AnimatableBody2D)
	_grounded_time = _grounded_time + delta if steady else 0.0
	if _grounded_time > 0.15:
		_safe_place = global_position


func _animate() -> void:
	if not current:
		if dead or _hurt_time > 0.0 or stunned > 0.0:
			show_animation([&"hurt", &"idle"])
		elif finished and is_on_floor():
			show_animation([&"win", &"idle"])
		elif _on_wall and not is_on_floor():
			show_animation([&"wall", &"fall", &"idle"])
		elif not is_on_floor():
			show_animation([&"jump", &"idle"] if velocity.y < 0.0 else [&"fall", &"jump", &"idle"])
		elif absf(velocity.x - settings().wind.x) > 5.0:
			show_animation([&"run", &"idle"])
		else:
			show_animation([&"idle"])
	sprite.modulate = status_color()
	sprite.modulate.a = 0.35 if _safe > 0.0 and fmod(_clock, 0.16) < 0.08 else 1.0
