class_name Particles
extends Node2D
## As partículas de um nível. Quais aparecem em cada momento está em src/core/particles.tres, e como são em src/effects.
## Para as lançar de um script: Particles.burst("land", posição)

const SLIPPERY := 0.5 ## Abaixo deste atrito, o chão conta como gelo.
const BREEZE := 8.0 ## Um vento mais fraco do que isto não se sente, e não conta.
const VIEW := 320.0 * 180.0

static var here: Particles ## As do nível em que se está.

var level: Level
var player: Player

var _bank: ParticleBank = load("res://src/core/particles.tres")
var _while := {} ## O que sai enquanto uma coisa acontece: {"run": [emissores]}
var _covers: Array[CPUParticles2D] = [] ## As que enchem o que se vê do nível.
var _trails: Array[Array] = [] ## [emissor, quem segue]


func _ready() -> void:
	here = self
	z_index = 3
	for event: String in ["run", "ice", "wall_slide"]:
		_while[event] = _bank.events.get(event, []).map(func(scene: PackedScene) -> CPUParticles2D: return _stream(scene))
	_cover(level.particles, level.settings, Rect2())
	if level.has_node("Zones"):
		for zone: Zone in level.get_node("Zones").get_children():
			var size: Vector2 = zone.get_node("Shape").shape.size
			_cover(zone.particles, zone.settings, Rect2(zone.position - size / 2.0, size))


## Uma vez, num sítio. facing vira-as para o lado de quem as faz.
static func burst(event: String, place: Vector2, facing := 1.0) -> void:
	if is_instance_valid(here):
		for scene: PackedScene in here._bank.events.get(event, []):
			here.spawn(scene, place, facing)


## O meio de um corpo, para as que não saem dos pés.
static func middle(body: Node2D) -> Vector2:
	return body.global_position - Vector2(0.0, body.get_node("Shape").shape.size.y / 2.0)


func spawn(scene: PackedScene, place: Vector2, facing := 1.0) -> void:
	var puff: CPUParticles2D = scene.instantiate()
	puff.direction.x *= facing
	puff.position = place
	puff.one_shot = true
	puff.explosiveness = 1.0
	puff.emitting = true
	add_child(puff)
	get_tree().create_timer(puff.lifetime + 0.2, false).timeout.connect(puff.queue_free)


## Um rasto atrás de alguém, até esse alguém desaparecer.
static func trail(scene: PackedScene, who: Node2D) -> void:
	if scene and is_instance_valid(here):
		var stream := here._stream(scene)
		stream.position = who.position
		stream.emitting = true
		here._trails.append([stream, who])


# ---------- as que não param ----------
## Aqui a quantidade é por segundo.
func _stream(scene: PackedScene, times := 1.0) -> CPUParticles2D:
	var stream: CPUParticles2D = scene.instantiate()
	stream.amount = clampi(roundi(stream.amount * stream.lifetime * times), 1, 400)
	stream.one_shot = false
	stream.explosiveness = 0.0
	stream.emitting = false
	add_child(stream)
	return stream


## Enche uma zona, ou o que se vê do nível se area estiver vazia. Fica atrás do chão.
func _cover(own: PackedScene, settings: LevelSettings, area: Rect2) -> void:
	var scenes: Array = [[own, Vector2.ZERO]] if own else []
	if settings.wind.length() > BREEZE:
		for scene: PackedScene in _bank.events.get("wind", []):
			scenes.append([scene, settings.wind.normalized()])
	for pair: Array in scenes:
		var size := area.size if area.has_area() else Vector2(360.0 + Wide.extra(self), 220.0)
		var stream := _stream(pair[0], size.x * size.y / VIEW)
		if pair[1] != Vector2.ZERO:
			stream.direction = pair[1]
		stream.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		stream.emission_rect_extents = size / 2.0
		stream.preprocess = stream.lifetime
		stream.z_as_relative = false
		stream.z_index = -1
		if area.has_area():
			stream.position = area.get_center()
			stream.emitting = true
		else:
			_covers.append(stream)


func _process(_delta: float) -> void:
	var view := get_viewport().get_canvas_transform().affine_inverse() * get_viewport().get_visible_rect()
	for stream in _covers:
		stream.position = view.get_center()
		stream.emitting = true
	var walking := player.is_on_floor() and absf(player.velocity.x - player.settings().wind.x) > 20.0 and not player.dead
	_keep("run", walking, player.global_position - Vector2(player.facing * 5.0, 0.0))
	_keep("ice", walking and player.settings().friction < SLIPPERY, player.global_position)
	_keep("wall_slide", player.is_sliding(), Particles.middle(player) + Vector2(player.facing * 5.0, 0.0))
	for pair: Array in _trails.duplicate():
		if is_instance_valid(pair[1]) and not pair[1].is_queued_for_deletion():
			pair[0].position = pair[1].global_position
		else:
			pair[0].emitting = false
			_trails.erase(pair)
			get_tree().create_timer(pair[0].lifetime + 0.2, false).timeout.connect(pair[0].queue_free)


func _keep(event: String, on: bool, place: Vector2) -> void:
	for stream: CPUParticles2D in _while[event]:
		stream.position = place
		stream.direction.x = absf(stream.direction.x) * -player.facing # ficam para trás
		if stream.emitting != on:
			stream.emitting = on
