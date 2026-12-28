class_name Actor
extends CharacterBody2D
## O que o boneco e os inimigos têm em comum: corações, golpes, projéteis e estados.
## Precisa dos nós Sprite (AnimatedSprite2D) e Shape.

const TILE := 16.0

@export var max_health := 3
@export var speed := 7.0 ## Quadrados por segundo.
@export_range(0.1, 10.0) var size := 1.0 ## Tamanho do desenho e das zonas dos golpes.
@export var faces_left := false ## Se as imagens foram desenhadas a olhar para a esquerda.
@export var moves: Array[Move] = []
@export var targets := "enemies" ## O grupo em que os golpes acertam.
@export_flags_2d_physics var target_layer := 4

var health := 0
var facing := 1.0
var dead := false
var zones: Array[LevelSettings] = []
var level_settings := LevelSettings.new()

var stunned := 0.0
var rooted := 0.0
var slowed := 0.0
var slow_speed := 1.0

var current: Move
var _effects: Array[FrameEffect] = []
var _already_hit: Array[Node] = []
var _cooldowns := {}

@onready var sprite: AnimatedSprite2D = $Sprite


func _ready() -> void:
	health = max_health
	sprite.scale = Vector2.ONE * size
	sprite.frame_changed.connect(_on_frame_changed)
	sprite.animation_changed.connect(_fit_frame)
	sprite.animation_finished.connect(_on_animation_finished)
	_fit_frame()


## O ambiente onde está agora: o da última zona em que entrou, ou o do nível.
func settings() -> LevelSettings:
	return zones.back() if zones else level_settings


func pass_time(delta: float) -> void:
	stunned = maxf(stunned - delta, 0.0)
	rooted = maxf(rooted - delta, 0.0)
	slowed = maxf(slowed - delta, 0.0)
	for move: Move in _cooldowns:
		_cooldowns[move] -= delta


func walk_speed() -> float:
	return 0.0 if rooted > 0.0 else speed * TILE * settings().speed * (slow_speed if slowed > 0.0 else 1.0)


# ---------- movimentos ----------
func can_start(move: Move) -> bool:
	return not dead and current == null and stunned <= 0.0 and _cooldowns.get(move, 0.0) <= 0.0 \
		and (move.where == Move.Where.ANYWHERE or (move.where == Move.Where.GROUND) == is_on_floor())


func start(move: Move) -> void:
	_cooldowns[move] = cooldown_of(move)
	sprite.stop()
	sprite.play(move.animation)
	current = move # só agora, porque voltar ao primeiro quadro também avisa que o quadro mudou
	_enter_frame()


func cooldown_of(move: Move) -> float:
	return move.cooldown


func stop_move() -> void:
	current = null
	_effects.clear()


## Aplica o quadro em que se está. Devolve true se for ele a mandar na velocidade.
func run_move() -> bool:
	var moved := false
	for effect in _effects:
		if effect.hits:
			_hit(effect)
		if effect.moves and rooted <= 0.0:
			velocity = Vector2(effect.velocity.x * facing, effect.velocity.y)
			moved = true
	return moved


func _on_frame_changed() -> void:
	_fit_frame()
	if current:
		_enter_frame()


func _enter_frame() -> void:
	_effects.assign(current.effects.filter(func(e: FrameEffect) -> bool: return e.frame == sprite.frame))
	_already_hit.clear()
	for effect in _effects:
		Sound.play_stream(effect.sound, effect.volume)
		if effect.particles and is_instance_valid(Particles.here):
			var spot := effect.hitbox.get_center() if effect.hits else effect.projectile_position if effect.projectile else Vector2.ZERO
			Particles.here.spawn(effect.particles, global_position + Vector2(spot.x * facing, spot.y) * size, facing)
		if effect.projectile:
			var shot: Projectile = effect.projectile.instantiate()
			shot.position = position + Vector2(effect.projectile_position.x * facing, effect.projectile_position.y) * size
			shot.launch(facing, targets, target_layer)
			get_parent().add_child(shot)


func _on_animation_finished() -> void:
	if current and sprite.animation == current.animation:
		stop_move()


func _hit(effect: FrameEffect) -> void:
	var box := RectangleShape2D.new()
	box.size = effect.hitbox.size * size
	var center := effect.hitbox.get_center() * size
	var query := PhysicsShapeQueryParameters2D.new()
	query.shape = box
	query.transform = Transform2D(0.0, global_position + Vector2(center.x * facing, center.y))
	query.collision_mask = target_layer
	for found in get_world_2d().direct_space_state.intersect_shape(query):
		var body: Node = found.collider
		if body is Actor and body.is_in_group(targets) and body not in _already_hit:
			_already_hit.append(body)
			if body.receive(effect, global_position):
				Sound.play("hit")
				Particles.burst("hit", Particles.middle(body), facing)


# ---------- ser atingido ----------
## Devolve false se não lhe fez nada.
func receive(impact: Impact, from: Vector2) -> bool:
	if dead:
		return false
	stunned = maxf(stunned, impact.stun)
	rooted = maxf(rooted, impact.root)
	if impact.slow > 0.0:
		slowed = impact.slow
		slow_speed = impact.slow_speed
	if impact.stun > 0.0:
		stop_move()
	if impact.knockback != Vector2.ZERO and impact.root <= 0.0:
		stop_move()
		var away := signf(global_position.x - from.x)
		velocity = Vector2(impact.knockback.x * (away if away else -facing), impact.knockback.y)
	if impact.damage > 0:
		health = maxi(health - impact.damage, 0)
		_hurt()
		if health == 0:
			dead = true
			stop_move()
			_die()
	return true


func _hurt() -> void:
	pass


func _die() -> void:
	pass


# ---------- desenho ----------
## Toca a primeira animação que existir.
func show_animation(names: Array) -> void:
	for animation: StringName in names:
		if sprite.sprite_frames.has_animation(animation) and sprite.sprite_frames.get_frame_count(animation) > 0:
			if sprite.animation != animation or not sprite.is_playing():
				sprite.play(animation)
			return


func face(direction: float) -> void:
	if direction != 0.0:
		facing = signf(direction)
	sprite.flip_h = (facing < 0.0) != faces_left


## Encosta os pés do desenho ao chão, seja qual for o tamanho da imagem.
func _fit_frame() -> void:
	var image := sprite.sprite_frames.get_frame_texture(sprite.animation, sprite.frame)
	if image:
		sprite.offset = Vector2(0.0, -image.get_height() / 2.0)


## Cor de quem está preso, lento ou atordoado.
func status_color() -> Color:
	if stunned > 0.0:
		return Color(1.4, 1.35, 0.6)
	if rooted > 0.0:
		return Color(0.75, 0.75, 0.85)
	return Color(0.65, 0.85, 1.3) if slowed > 0.0 else Color.WHITE
