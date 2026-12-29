class_name Enemy
extends CharacterBody3D
## Um inimigo. O que faz está em behaviour. Um boss é um inimigo com boss ligado: tem barra de vida, e fecha a saída até cair.

enum Behaviour { WALK, FLY, STILL, CHASE }

const ROAM := 2.5 ## Até onde passeia, em quadrados. Assim não vai ter com quem ainda está parado no começo.

@export var title := ""
@export var max_health := 1
@export var speed := 2.0 ## Quadrados por segundo.
@export var behaviour := Behaviour.WALK
@export var sight := 7.0 ## A que distância vê o boneco, em quadrados.
@export var travel := Vector3.ZERO ## Até onde vai e volta. Sem nada, anda por onde houver chão.
@export var can_be_stomped := true
@export var damage := 1
@export var shoots := false
@export var every := 2.2 ## Segundos entre disparos.
@export var boss := false
@export var phases := 1
@export var rage := 1.3 ## Quantas vezes mais depressa em cada fase.
@export var radius := 0.42
@export var tall := 0.75

var health := 0
var dead := false

var _home: Vector3
var _mover: Mover
var _way := Vector3.BACK
var _turn := 0.0
var _shot := 1.0
var _safe := 0.0
var _phase := 1

@onready var _figure: Figure = $Figure


func _ready() -> void:
	health = max_health
	_home = global_position
	_mover = Mover.new(global_position, travel, speed)
	_way = Vector3.BACK.rotated(Vector3.UP, TAU * fposmod(_home.x * 0.37 + _home.z * 0.61, 1.0))
	add_child(Blob.new(radius * 2.0))
	if boss:
		add_to_group("bosses")


func _physics_process(delta: float) -> void:
	if dead:
		return
	_safe -= delta
	var player: Player = get_tree().get_first_node_in_group("player")
	var to_player := player.global_position - global_position
	var sees := to_player.length() < sight and not player.dead and not player.won
	var fast := speed * pow(rage, _phase - 1)
	if boss and sees:
		Game.meet_boss(self)
	var before := global_position
	match behaviour:
		Behaviour.FLY:
			if travel != Vector3.ZERO:
				var next := _mover.next(delta)
				_way = next - global_position
				global_position = next
			else:
				var goal: Vector3 = player.global_position + Vector3.UP * 0.4 if sees else _home + Vector3.UP * (0.9 + sin(_figure.time * 2.0) * 0.25)
				_way = goal - global_position
				global_position = global_position.move_toward(goal, fast * delta * (0.8 if sees else 1.0))
		Behaviour.STILL:
			_way = to_player if sees else _way
			_fall_down(Vector3.ZERO, delta)
		Behaviour.CHASE:
			if sees:
				_way = to_player
			_fall_down(_way if sees else Vector3.ZERO, delta, fast)
		Behaviour.WALK:
			if travel != Vector3.ZERO:
				var next := _mover.next(delta)
				var step := Vector3(next.x - global_position.x, 0, next.z - global_position.z)
				_way = step if step.length() > 0.001 else _way
				_fall_down(step, delta, step.length() / delta)
			else:
				_wander(delta, fast)
	if shoots and sees:
		_shot -= delta * pow(rage, _phase - 1)
		if _shot <= 0.0:
			_shot = every
			_shoot(player)
	_way.y = 0.0
	if _way.length() > 0.01:
		_figure.rotation.y = lerp_angle(_figure.rotation.y, atan2(_way.x, _way.z), minf(delta * 8.0, 1.0))
	_figure.animate(delta, clampf((global_position - before).length() / delta / maxf(speed, 0.1), 0.0, 1.0))
	if global_position.y < -8.0:
		queue_free()
	_touch_player(player)


func _fall_down(way: Vector3, delta: float, fast := 0.0) -> void:
	way.y = 0.0
	var step := way.normalized() * fast
	if step and not _has_ground(step.normalized()):
		step = Vector3.ZERO
	velocity = Vector3(step.x, velocity.y - 30.0 * delta, step.z)
	move_and_slide()


## Passeia perto de onde começou, e vira-se quando chega a uma borda ou a uma parede.
func _wander(delta: float, fast: float) -> void:
	_turn -= delta
	var home := _home - global_position
	home.y = 0.0
	if home.length() > ROAM and home.dot(_way) < 0.0: # já foi longe demais: volta
		_way = home.normalized()
		_turn = 1.6
	if _turn <= 0.0 or is_on_wall() or not _has_ground(_way.normalized()):
		_turn = 1.6
		for i in 8:
			_way = _way.rotated(Vector3.UP, 2.4)
			if _has_ground(_way.normalized()) and not test_move(global_transform, _way.normalized() * 0.4):
				break
	_fall_down(_way, delta, fast)


func _has_ground(way: Vector3) -> bool:
	var from := global_position + way * (radius + 0.25) + Vector3.UP * 0.3
	return not get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + Vector3.DOWN * 1.2, 1)).is_empty()


func _touch_player(player: Player) -> void:
	var gap := player.global_position - global_position
	if player.dead or Vector2(gap.x, gap.z).length() > radius + 0.38 or gap.y > tall + 0.15 or gap.y < -1.15:
		return
	if can_be_stomped and player.velocity.y < 0.0 and gap.y > tall * 0.45:
		player.bounce()
		Sound.play("stomp")
		hit()
	elif damage > 0 and _safe <= 0.0:
		player.hurt(damage, global_position)


func _shoot(player: Player) -> void:
	var shot: Seed = (load("res://src/world/seed.tscn") as PackedScene).instantiate()
	get_tree().current_scene.add_child(shot)
	var gap := player.global_position - global_position
	var flat := Vector3(gap.x, 0, gap.z)
	shot.global_position = global_position + Vector3.UP * tall * 0.9 + flat.normalized() * (radius + 0.35)
	var time := clampf(flat.length() / 7.0, 0.35, 1.6)
	shot.velocity = flat / time + Vector3.UP * (gap.y / time + 4.5 * time)
	shot.damage = damage


## Leva um golpe.
func hit() -> void:
	if dead or _safe > 0.0:
		return
	health -= 1
	_safe = 0.5
	_figure.flash()
	Burst.at(self, global_position + Vector3.UP * tall * 0.6, Color("#ffe1b0"), 10)
	if boss:
		Game.changed.emit()
		var now := phases - ceili(float(health) * phases / max_health) + 1
		if health > 0 and now > _phase:
			_phase = now
			Sound.play("boss_phase")
	if health > 0:
		Sound.play("enemy_hurt")
		return
	dead = true
	collision_layer = 0
	Sound.play("enemy_die")
	var tween := create_tween()
	tween.tween_property(_figure, "scale", Vector3(1.5, 0.08, 1.5) * _figure.scale, 0.12)
	tween.tween_interval(0.25)
	tween.tween_property(_figure, "scale", Vector3.ONE * 0.01, 0.15)
	tween.tween_callback(func() -> void: visible = false)
	tween.tween_interval(1.0) # a barra de vida ainda desce até ao fim
	tween.tween_callback(queue_free)
