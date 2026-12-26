extends CharacterBody2D
## O boneco. Os números estão em quadrados do mapa, para ser fácil imaginar o que mudam.

const TILE := 16.0
## Quadros de player.png que cada movimento usa.
const FRAMES := {"idle": [0, 1], "run": [2, 3, 4, 5], "jump": [6], "fall": [7], "hurt": [8], "win": [9]}

@export var speed := float({{speed}}) ## Quadrados por segundo.
@export var jump_height := float({{jump}}) ## Quadrados que sobe num salto.
@export var jump_time := 0.36 ## Segundos até ao ponto mais alto.
@export var double_jump := {{double-jump}}

## Ajudas que não se veem, mas fazem o salto parecer justo.
const COYOTE_TIME := 0.09 # ainda salta um instante depois de sair da borda
const JUMP_BUFFER := 0.12 # saltar um instante antes de tocar no chão também conta
const HURT_TIME := 0.35
const SAFE_TIME := 1.3

var finished := false

var _coyote := 0.0
var _buffer := 0.0
var _hurt := 0.0
var _safe := 0.0
var _can_double_jump := false
var _grounded_time := 0.0
var _clock := 0.0
var _fall_time := 0.0 # maior do que zero a cair e um instante depois de aterrar
var _fall_from := 0.0

@onready var _safe_place := global_position
@onready var _sprite: Sprite2D = $Sprite


func _physics_process(delta: float) -> void:
	_clock += delta
	_hurt = maxf(_hurt - delta, 0.0)
	_safe = maxf(_safe - delta, 0.0)
	# Um pouco mais do que os quadrados pedidos, para chegar mesmo lá acima.
	var height := (jump_height + 0.3) * TILE
	var gravity := 2.0 * height / (jump_time * jump_time)
	var jump_speed := 2.0 * height / jump_time

	velocity.y = minf(velocity.y + gravity * delta, jump_speed * 1.1)
	var direction := 0.0 if finished or _hurt > 0.0 else signf(Input.get_axis("move_left", "move_right"))
	if _hurt <= 0.0:
		velocity.x = move_toward(velocity.x, direction * speed * TILE, speed * TILE * delta * 10.0)
	if direction != 0.0:
		_sprite.flip_h = direction < 0.0

	_coyote = COYOTE_TIME if is_on_floor() else _coyote - delta
	_buffer = JUMP_BUFFER if Input.is_action_just_pressed("jump") and not finished else _buffer - delta
	if is_on_floor():
		_can_double_jump = double_jump
	if _buffer > 0.0 and _hurt <= 0.0:
		if _coyote > 0.0:
			_jump(jump_speed, "jump")
		elif _can_double_jump:
			_can_double_jump = false
			_jump(jump_speed * 0.9, "double_jump")
	if Input.is_action_just_released("jump") and velocity.y < 0.0:
		velocity.y *= 0.45 # largar cedo dá um salto pequeno

	if velocity.y > 0.0 and not is_on_floor():
		if _fall_time <= 0.0:
			_fall_from = global_position.y
		_fall_time = 0.07
	else:
		_fall_time -= delta

	move_and_slide()
	_remember_safe_place(delta)
	_animate()


func _jump(strength: float, sound: String) -> void:
	velocity.y = -strength
	_coyote = 0.0
	_buffer = 0.0
	Sound.play(sound)


## Se está a cair em cima de alguma coisa que está à altura height.
func is_stomping(height: float) -> bool:
	return _fall_time > 0.0 and _fall_from < height - 6.0


## Chamado por um inimigo quando o boneco lhe salta em cima.
func bounce() -> void:
	velocity.y = -2.0 * jump_height * TILE / jump_time * 0.75
	_can_double_jump = double_jump


## Magoa o boneco e empurra-o para longe de from.
func hurt(from: Vector2) -> void:
	if _safe > 0.0 or finished:
		return
	_safe = SAFE_TIME
	_hurt = HURT_TIME
	velocity = Vector2(signf(global_position.x - from.x + 0.01) * 90.0, -150.0)
	_lose_life()


## Caiu num buraco: perde uma vida e volta ao último sítio seguro.
func fall() -> void:
	if finished:
		return
	_safe = SAFE_TIME
	velocity = Vector2.ZERO
	global_position = _safe_place
	$Camera.reset_smoothing()
	_lose_life()


func win() -> void:
	finished = true


func _lose_life() -> void:
	Sound.play("hurt")
	if not Game.lose_life():
		finished = true
		$Shape.set_deferred("disabled", true) # cai para fora do ecrã
		_hurt = 10.0
		_safe = 0.0
		velocity = Vector2(0.0, -220.0)
		await get_tree().create_timer(1.1).timeout
		Game.game_over()


func _remember_safe_place(delta: float) -> void:
	var steady: bool = is_on_floor() and _safe <= 0.0 and $GroundLeft.is_colliding() and $GroundRight.is_colliding()
	_grounded_time = _grounded_time + delta if steady else 0.0
	if _grounded_time > 0.15:
		_safe_place = global_position


func _animate() -> void:
	var movement := "idle"
	if _hurt > 0.0:
		movement = "hurt"
	elif finished and is_on_floor():
		movement = "win"
	elif not is_on_floor():
		movement = "jump" if velocity.y < 0.0 else "fall"
	elif absf(velocity.x) > 5.0:
		movement = "run"
	var frames: Array = FRAMES[movement]
	_sprite.frame = frames[int(_clock * (10.0 if movement == "run" else 2.5)) % frames.size()]
	_sprite.modulate.a = 0.35 if _safe > 0.0 and fmod(_clock, 0.16) < 0.08 else 1.0
