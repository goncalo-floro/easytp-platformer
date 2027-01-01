extends Node
## Joga sozinho em 3D para se filmar: uns segundos de cada nível, o boss, a saída e o ecrã do fim. Só na versão do browser, com #film no endereço.
## O caminho vem de ui/film.js e segue-se com os comandos de uma pessoa. Tem corações de sobra.

const EACH := 6.0 ## Segundos em cada nível.
const LEVELS := 3 ## Quantos níveis, no máximo.

var player: Player
var placed := 0 ## Quantas vezes não chegou a um sítio e foi lá posto.
var _steps: Array = []
var _until := 0.0
var _clock := 0.0
var _level: Node
var _light := false ## Num computador sem placa gráfica desenha-se menos, para o filme não ficar aos soluços.


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	await get_tree().process_frame
	var levels := _plan()
	var count := Game.count_levels()
	var last := 1
	for number in range(1, count + 1):
		if number <= LEVELS - 1 or number == count:
			last = number
			await _open(number, levels[number - 1] if number <= levels.size() else null)
			var from := 0
			var bosses := get_tree().get_nodes_in_group("bosses")
			if bosses:
				from = _before(bosses[0].global_position, 5.0)
			await _run(from, EACH + (2.0 if bosses else 0.0))
	await _finish(last, levels[last - 1] if last <= levels.size() else null)
	_let_go()
	print("film: done")
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.filmed = true")


func _plan() -> Array:
	var plan: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://film.json")) if FileAccess.file_exists("res://film.json") else null
	return plan.levels if plan is Dictionary else []


func _let_go() -> void:
	for action: String in ["move_left", "move_right", "move_up", "move_down", "jump", "action_1", "action_2"]:
		if InputMap.has_action(action):
			Input.action_release(action)


func _open(number: int, route: Variant, named := true) -> void:
	_let_go()
	Game.coins = 0
	var old := get_tree().current_scene.get_instance_id() if get_tree().current_scene else 0
	Game.go_to_level(number)
	Game.arrived = named # se se mostra o nome do nível
	while not get_tree().current_scene or get_tree().current_scene.get_instance_id() == old: # num computador lento, mudar de cena demora
		await get_tree().process_frame
	for i in 5:
		await get_tree().physics_frame
	player = get_tree().get_first_node_in_group("player")
	_level = get_tree().current_scene
	_steps = route.steps if route is Dictionary else []
	for layer: Node in _level.get_children(): # a ajuda sobre o rato não interessa a quem vê o filme
		if layer is CanvasLayer and layer.get_child_count() == 1 and layer.get_child(0) is Label and layer.get_child(0).get_theme_font_size("font_size") < 12:
			layer.queue_free()
	_draw_less()


func _draw_less() -> void:
	if _light:
		get_viewport().scaling_3d_scale = 0.5
		get_viewport().msaa_3d = Viewport.MSAA_DISABLED
		for sun: DirectionalLight3D in _level.find_children("*", "DirectionalLight3D", true, false):
			sun.shadow_enabled = false
			sun.light_energy = 0.68 # como num telemóvel, onde também não há sombras (ver sky.gd)
		for holder: WorldEnvironment in _level.find_children("*", "WorldEnvironment", true, false):
			holder.environment.ambient_light_energy = 0.4


## O último passo a esta distância de um sítio, a contar do princípio.
func _before(place: Vector3, far: float) -> int:
	for i in _steps.size():
		if _spot(_steps[i]).distance_to(place) < far:
			return maxi(i - 1, 0)
	return 0


func _place(step: int) -> void:
	player.velocity = Vector3.ZERO
	player.start_at(_spot(_steps[step]) + Vector3.UP * 0.05)
	player.camera.snap()


func _run(from: int, seconds: float) -> void:
	_until = _clock + seconds
	if _steps.is_empty():
		while _tick():
			await get_tree().physics_frame
		return
	if from > 0:
		_place(from)
	for i in range(from + 1, _steps.size()):
		if not await _go(_steps[i - 1], _steps[i]):
			if _clock >= _until or not is_instance_valid(player) or get_tree().current_scene != _level:
				return
			placed += 1
			print("  não chegou ao passo %d: de %s para %s, ficou em %s" % [i, _spot(_steps[i - 1]), _spot(_steps[i]), player.global_position])
			_place(i)
			await get_tree().physics_frame
	while _tick():
		_steer(Vector2.ZERO)
		await get_tree().physics_frame


## Conta o tempo e enche os corações. Devolve false quando já chega.
func _tick() -> bool:
	_clock += 1.0 / 60.0
	if _clock >= _until or not is_instance_valid(player) or get_tree().current_scene != _level or player.won or player.dead:
		return false
	player.health = maxi(player.health, 2)
	if not _light and _clock > 1.0 and Engine.get_frames_per_second() < 24.0:
		_light = true
		_draw_less()
	if player.attack_action:
		var near := false
		for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
			near = near or not enemy.dead and enemy.global_position.distance_to(player.global_position) < 1.7 + enemy.radius
		if near and int(_clock * 60.0) % 12 == 0:
			Input.action_press(player.attack_action)
		elif int(_clock * 60.0) % 12 == 6:
			Input.action_release(player.attack_action)
	return true


## Os últimos passos até à saída, e o ecrã de quem ganha.
func _finish(number: int, route: Variant) -> void:
	await _open(number, route, false)
	for boss: Node in get_tree().get_nodes_in_group("bosses"):
		boss.free()
	if route is Dictionary and route.ends and _steps.size() > 1:
		var from := _steps.size() - 2
		var left := 0.0
		while from > 0 and left < 9.0:
			left += _spot(_steps[from]).distance_to(_spot(_steps[from + 1]))
			from -= 1
		await _run(maxi(from, 0), 9.0)
		for i in 120: # o bocado entre tocar na saída e mudar de ecrã
			if not is_instance_valid(_level) or get_tree().current_scene != _level:
				break
			_let_go()
			await get_tree().physics_frame
	if is_instance_valid(_level) and get_tree().current_scene == _level:
		Game.leave_level(0)
	await get_tree().create_timer(3.0).timeout


# ---------- andar e saltar ----------
func _spot(step: Dictionary) -> Vector3:
	return Vector3(step.x, step.y, step.z)


## Anda para um lado do mundo, seja para onde for que a câmara olhe.
func _steer(way: Vector2) -> void:
	var turned := way.rotated(player.camera.yaw)
	for item: Array in [["move_left", -turned.x], ["move_right", turned.x], ["move_up", -turned.y], ["move_down", turned.y]]:
		if item[1] > 0.05:
			Input.action_press(item[0], minf(item[1], 1.0))
		else:
			Input.action_release(item[0])


func _tap() -> void:
	Input.action_release("jump")
	await get_tree().physics_frame
	Input.action_press("jump")
	for i in 3: # até já ter saltado mesmo
		await get_tree().physics_frame


func _lift(step: Dictionary) -> Prop:
	if not step.ride:
		return null
	var best: Prop
	for prop: Prop in get_tree().current_scene.get_node("Props").get_children():
		if prop.travel != Vector3.ZERO and (not best or _far(prop, step) < _far(best, step)):
			best = prop
	return best


func _far(prop: Prop, step: Dictionary) -> float:
	return minf(prop._mover._from.distance_to(_spot(step)), (prop._mover._from + prop.travel).distance_to(_spot(step)))


## Vai de um passo ao seguinte. Salta se for preciso, e outra vez no ar se um salto não chegar.
func _go(from: Dictionary, to: Dictionary) -> bool:
	var goal := _spot(to)
	var start := _spot(from)
	var lift := _lift(to)
	var on := _lift(from)
	var flat := Vector2(goal.x - start.x, goal.z - start.z)
	var walk: bool = from.launch == 0 and flat.length() < 1.5 and absf(goal.y - start.y) < 0.1 or on != null and on == lift or goal.y < start.y - 0.1 and flat.length() < 1.6 # descer um degrau não precisa de salto
	var gravity := player._gravity()
	for i in 600:
		if not _tick():
			return is_instance_valid(player) and player.won
		var at := player.global_position
		var left := Vector2(goal.x - at.x, goal.z - at.z)
		if player.is_on_floor() and left.length() < 0.45 and absf(at.y - goal.y) < 0.35:
			Input.action_release("jump")
			return true
		if on and on != lift: # espera que o elevador chegue
			if absf(on.position.y - start.y) > 0.25 and player.is_on_floor():
				_steer(Vector2(on.position.x - at.x, on.position.z - at.z) * 2.0)
				await get_tree().physics_frame
				continue
		if lift and on != lift and absf(lift.position.y - goal.y) > 0.3 and player.is_on_floor():
			_steer(Vector2(start.x - at.x, start.z - at.z) * 2.0)
			await get_tree().physics_frame
			continue
		if on and on == lift:
			_steer(Vector2(on.position.x - at.x, on.position.z - at.z) * 2.0)
			if absf(at.y - goal.y) < 0.3:
				return true
		elif from.launch > 0 and player.is_on_floor():
			_steer(Vector2(start.x - at.x, start.z - at.z) * 3.0)
		else:
			var aim := left
			if at.y < goal.y - 0.02 and to.get("hold", 99.0) < 90.0: # sobe primeiro, e só depois entra por cima do andar
				aim = Vector2(start.x - at.x, start.z - at.z) + flat.normalized() * to.hold
			_steer(aim.normalized() * minf(sqrt(40.0 * maxf(aim.length() - 0.08, 0.0)) / player.speed, 1.0)) # trava a tempo de não passar o sítio
			if player.is_on_floor() and left.length() < 0.95 and absf(at.y - goal.y) < 0.35: # já lá está, falta chegar ao meio
				pass
			elif player.is_on_floor() and not walk:
				var gone := Vector2(at.x - start.x, at.z - start.z).dot(flat.normalized())
				if gone > minf(0.25, to.get("hold", 99.0) - 0.1) or i > 90:
					await _tap()
			elif not player.is_on_floor() and player.velocity.y < 1.0 and player._jumps < player.extra_jumps:
				var falls := (player.velocity.y + sqrt(maxf(player.velocity.y ** 2 + 2.0 * gravity * (at.y - goal.y), 0.0))) / gravity
				if at.y < goal.y + 0.1 and (at.y < goal.y - 0.3 or left.length() > 0.9) or left.length() > 0.9 and falls * player.speed < left.length() - 0.3:
					await _tap()
		await get_tree().physics_frame
	return false
