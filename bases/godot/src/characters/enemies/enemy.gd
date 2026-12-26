class_name Enemy
extends Actor
## Um inimigo. O que faz escolhe-se no painel da direita. O percurso define-se em cada nível, em travel.

enum Behaviour {
	PATROL, ## Anda no chão. Sem percurso, vai até às paredes e às bordas.
	FLY, ## Voa pelo percurso, às ondas.
	STILL, ## Fica parado.
	CHASE, ## Anda atrás do boneco quando o vê. Se não, anda como em PATROL.
}

@export var behaviour := Behaviour.PATROL
@export var travel := Vector2.ZERO ## Até onde vai, a partir de onde está. Zero é sem percurso.
@export var sight := 8.0 ## A quantos quadrados vê o boneco.
@export var wave := 6.0 ## Quanto sobe e desce a voar.
@export var can_be_stomped := true ## Se leva dano quando lhe saltam em cima.
@export var contact: Impact ## O que faz a quem lhe toca. Vazio não faz nada.
@export var hurt_sound: AudioStream
@export var die_sound: AudioStream

var _clock := 0.0
var _path_time := 0.0
var _flash := 0.0

@onready var _home := position


func _ready() -> void:
	super()
	face(travel.x if travel.x else -1.0)


func _physics_process(delta: float) -> void:
	_clock += delta
	_flash = maxf(_flash - delta, 0.0)
	pass_time(delta)
	if dead:
		velocity.y += 700.0 * delta
		position += velocity * delta
		return
	var player: Player = get_tree().get_first_node_in_group("player")
	var away := player.global_position - global_position if player and not player.dead else Vector2(INF, INF)
	if stunned <= 0.0 and not current:
		_try_attack(away)
	var moved := run_move() if current else false
	var flying := behaviour == Behaviour.FLY
	if not moved and not flying:
		velocity.y = minf(velocity.y + 700.0 * settings().gravity * delta, 420.0 * settings().max_fall)
	if current or stunned > 0.0 or _flash > 0.0:
		if not moved:
			velocity.x = move_toward(velocity.x, 0.0, 400.0 * delta)
			if flying:
				velocity.y = move_toward(velocity.y, 0.0, 400.0 * delta)
		move_and_slide()
	elif flying:
		_fly(delta)
	else:
		_walk(delta, away)
		move_and_slide()
	_touch_player(player)
	if not current:
		show_animation([&"hurt", &"idle"] if _flash > 0.0 or stunned > 0.0 else [&"run", &"idle"] if absf(velocity.x) > 3.0 or flying else [&"idle"])
	sprite.modulate = Color(3, 3, 3) if _flash > 0.12 else status_color()


func _try_attack(away: Vector2) -> void:
	for move in moves:
		if can_start(move) and absf(away.x) <= move.attack_range * TILE and absf(away.y) <= maxf(move.attack_range * TILE * 0.6, 24.0):
			face(away.x)
			start(move)
			return


func _walk(delta: float, away: Vector2) -> void:
	if behaviour == Behaviour.STILL:
		velocity.x = move_toward(velocity.x, settings().wind.x, 400.0 * delta)
		if absf(away.x) < sight * TILE:
			face(away.x)
		return
	var chasing := behaviour == Behaviour.CHASE and absf(away.x) < sight * TILE and absf(away.y) < 48.0
	var blocked: bool = is_on_wall() and signf(get_wall_normal().x) == -facing
	$Edge.position.x = absf($Edge.position.x) * facing
	$Edge.force_raycast_update()
	var edge: bool = is_on_floor() and not $Edge.is_colliding()
	if chasing:
		if absf(away.x) > 4.0:
			face(away.x)
		velocity.x = 0.0 if edge or blocked or absf(away.x) <= 4.0 else walk_speed() * facing
		return
	if is_on_floor():
		if blocked or edge:
			face(-facing)
		elif travel.x:
			var ends := [minf(_home.x, _home.x + travel.x), maxf(_home.x, _home.x + travel.x)]
			if position.x <= ends[0]:
				face(1.0)
			elif position.x >= ends[1]:
				face(-1.0)
	velocity.x = walk_speed() * facing


func _fly(delta: float) -> void:
	_path_time += delta * (walk_speed() / (speed * TILE) if speed else 0.0)
	var before := position
	position = _home + Path.back_and_forth(travel, speed * TILE, 0.2, _path_time) + Vector2(0.0, sin(_clock * 3.0) * wave)
	velocity = Vector2.ZERO
	if absf(position.x - before.x) > 0.01:
		face(position.x - before.x)


func _touch_player(player: Player) -> void:
	if not player or player not in $Hitbox.get_overlapping_bodies():
		return
	if can_be_stomped and player.is_stomping(global_position.y):
		player.bounce()
		Sound.play("stomp")
		var stomp := Impact.new()
		stomp.knockback = Vector2.ZERO
		receive(stomp, player.global_position)
	elif contact:
		player.receive(contact, global_position)


func _hurt() -> void:
	_flash = 0.2
	if health > 0:
		if hurt_sound:
			Sound.play_stream(hurt_sound)
		else:
			Sound.play("enemy_hurt")


func _die() -> void:
	if die_sound:
		Sound.play_stream(die_sound)
	else:
		Sound.play("enemy_die")
	collision_layer = 0
	show_animation([&"die", &"hurt", &"idle"])
	if not sprite.sprite_frames.has_animation(&"die"):
		sprite.flip_v = true
		sprite.offset.y *= 0.2
	velocity = Vector2(0.0, -120.0)
	await get_tree().create_timer(1.0).timeout
	queue_free()
