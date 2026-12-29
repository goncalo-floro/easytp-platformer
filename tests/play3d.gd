extends Node
## Joga sozinho cada caminho que a ferramenta diz que existe, com as teclas de verdade, e depois experimenta o resto. Só para os testes.

var _bad := 0
var player: Player


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	await get_tree().create_timer(0.2).timeout
	var paths: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://caminhos.json"))
	if paths.limits:
		await _limits(paths.limits)
		await _arenas(paths.arenas)
	for level: Dictionary in paths.levels:
		for target: Variant in level.targets:
			await _try(level.level, target)
	if paths.limits: # só no jogo de exemplo
		await _rules()
	print("OK" if _bad == 0 else "FALHOU: %d" % _bad)
	get_tree().quit(mini(_bad, 1))


func _say(good: bool, what: String) -> void:
	print(("ok " if good else "FALHOU ") + what)
	if not good:
		_bad += 1


func _open(level: int, calm := true) -> void:
	_let_go()
	Game.coins = 0
	Game.go_to_level(level)
	for i in 4:
		await get_tree().physics_frame
	player = get_tree().get_first_node_in_group("player")
	player.camera.follows = 0.0
	if calm:
		for enemy in get_tree().get_nodes_in_group("enemies"):
			enemy.queue_free()
		for trap: Trap in get_tree().current_scene.get_node("Traps").get_children():
			if trap.launch == 0.0:
				trap.queue_free()
	await get_tree().physics_frame


func _let_go() -> void:
	for action: String in ["move_left", "move_right", "move_up", "move_down", "jump", "action_1", "action_2"]:
		Input.action_release(action)


func _steer(way: Vector2) -> void:
	for item: Array in [["move_left", -way.x], ["move_right", way.x], ["move_up", -way.y], ["move_down", way.y]]:
		if item[1] > 0.05:
			Input.action_press(item[0], minf(item[1], 1.0))
		else:
			Input.action_release(item[0])


func _spot(step: Dictionary) -> Vector3:
	return Vector3(step.x, step.y, step.z)


## O elevador deste passo, se for um.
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


func _try(level: int, target: Variant) -> void:
	if target == null:
		return _say(false, "nível %d: há uma coisa a que não se chega" % level)
	await _open(level)
	if target.type != "exit": # senão, o caminho podia passar pela saída e mudar de nível
		get_tree().current_scene.get_node("Exits").get_child(0).free()
	var name := "nível %d: %s em %s,%s" % [level, target.type, target.x, target.z]
	var steps: Array = target.steps
	for i in range(1, steps.size()):
		if not await _go(steps[i - 1], steps[i]):
			var at := player.global_position
			return _say(false, "%s: parou no passo %d, de %s para %s, em %s" % [name, i, _spot(steps[i - 1]), _spot(steps[i]), at])
	var goal := Vector3(target.x, target.y, target.z)
	if not is_instance_valid(player):
		return _say(target.type == "exit", name)
	if target.type == "coin":
		var before := Game.coins
		for i in 150:
			var flat := Vector2(goal.x - player.global_position.x, goal.z - player.global_position.z)
			_steer(flat * 3.0)
			if goal.y > player.global_position.y + 0.9 and i % 20 == 5:
				await _tap()
			await get_tree().physics_frame
			if Game.coins > before:
				break
		return _say(Game.coins > 0, name)
	for i in 60:
		if not is_instance_valid(player):
			break
		_steer(Vector2(goal.x - player.global_position.x, goal.z - player.global_position.z) * 3.0)
		await get_tree().physics_frame
	_say(not is_instance_valid(player) or player.won or Game.level != level or Game.checkpoint != "", name)


## Os saltos mais compridos que a ferramenta aceita: se diz que dá, tem de dar mesmo.
func _limits(limits: Array) -> void:
	await _open(1)
	var level := get_tree().current_scene
	for group: String in ["Props", "Traps", "Coins", "Checkpoints", "Exits"]:
		level.get_node(group).free()
	for coin in ["Coins"]:
		var empty := Node3D.new()
		empty.name = coin
		level.add_child(empty)
	var failed := 0
	for limit: Dictionary in limits:
		_let_go()
		for key: String in limit.player:
			player.set(key, limit.player[key])
		(level.get_node("Ground") as Ground).rows = PackedStringArray(limit.rows)
		player.velocity = Vector3.ZERO
		player.health = player.max_health
		player.global_position = _spot(limit.from) + Vector3.UP * 0.05
		for i in 5:
			await get_tree().physics_frame
		if not await _go(limit.from, limit.to):
			failed += 1
			print("  não chegou: ", limit.to, " ", limit.player)
	_say(failed == 0, "%d saltos no limite" % limits.size())


## Saltos em níveis com andares por cima uns dos outros.
func _arenas(arenas: Array) -> void:
	await _open(1)
	var level := get_tree().current_scene
	for group: String in ["Props", "Traps", "Coins", "Checkpoints", "Exits"]:
		level.get_node(group).free()
	var empty := Node3D.new()
	empty.name = "Coins"
	level.add_child(empty)
	var ground: Ground = level.get_node("Ground")
	var count := 0
	var failed := 0
	for arena: Dictionary in arenas:
		for old in level.get_children():
			if old is Ground and old != ground:
				old.free()
		ground.rows = PackedStringArray(arena.rows)
		for floor: Dictionary in arena.floors:
			var above := Ground.new()
			above.collision_layer = 17
			above.thick = floor.thick
			above.scenery = ground.scenery
			above.rows = PackedStringArray(floor.tiles)
			level.add_child(above)
		for jump: Array in arena.jumps:
			_let_go()
			player.velocity = Vector3.ZERO
			player.health = player.max_health
			player._safe = 0.0
			player.global_position = _spot(jump[0]) + Vector3.UP * 0.05
			for i in 5:
				await get_tree().physics_frame
			count += 1
			if not await _go(jump[0], jump[1]):
				failed += 1
				print("  não chegou: arena ", arenas.find(arena), " de ", _spot(jump[0]), " para ", _spot(jump[1]), ", ficou em ", player.global_position)
	_say(failed == 0, "%d saltos com andares por cima" % count)


func _tap() -> void:
	Input.action_release("jump")
	await get_tree().physics_frame
	Input.action_press("jump")
	for i in 3: # até já ter saltado mesmo
		await get_tree().physics_frame


## Vai de um passo ao seguinte. Salta se for preciso, e outra vez no ar se um salto não chegar.
func _go(from: Dictionary, to: Dictionary) -> bool:
	var goal := _spot(to)
	var start := _spot(from)
	var lift := _lift(to)
	var on := _lift(from)
	var flat := Vector2(goal.x - start.x, goal.z - start.z)
	var walk: bool = from.launch == 0 and flat.length() < 1.5 and absf(goal.y - start.y) < 0.1 or on != null and on == lift or goal.y < start.y - 0.1 and flat.length() < 1.6 # descer um degrau não precisa de salto
	var gravity := player._gravity()
	for i in 900:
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
		if not is_instance_valid(player) or player.won: # a saída estava a caminho
			return true
		if player.health < player.max_health:
			return false
	return false


## O que o jogo tem de fazer, além de se poder acabar.
func _rules() -> void:
	await _open(1)
	var yaw := player.camera.yaw
	var pitch := player.camera.pitch
	Input.action_press("turn_right")
	Input.action_press("look_down")
	await _wait(0.4)
	_say(absf(player.camera.yaw - yaw) > 0.5 and player.camera.pitch < pitch - 0.2, "as teclas da câmara viram-na")
	Input.action_release("turn_right")
	Input.action_release("look_down")
	player.camera.switch_view()
	await _wait(0.2)
	var eyes := player.camera.global_position.distance_to(player.global_position + Vector3.UP * 0.95)
	var ahead := -(player.camera._camera.global_basis.z)
	var from := player.global_position
	Input.action_press("move_up")
	await _wait(0.3)
	Input.action_release("move_up")
	var went := (player.global_position - from).normalized()
	_say(player.camera.inside() and eyes < 0.05 and not player._figure.visible, "em primeira pessoa vê-se pelos olhos do boneco")
	_say(went.dot(Vector3(ahead.x, 0, ahead.z).normalized()) > 0.95, "e anda-se para onde se olha")
	await _open(2)
	_say(player.camera.inside(), "a vista escolhida passa para o nível seguinte")
	Input.parse_input_event(_key(KEY_V))
	await _wait(0.2)
	_say(not player.camera.inside() and player._figure.visible, "V volta à terceira pessoa")
	await _open(1)
	player.camera.turn(Vector2.ZERO)
	player.camera.follows = 0.7
	yaw = player.camera.yaw
	Input.action_press("move_left")
	await _wait(0.5)
	Input.action_release("move_left")
	_say(is_equal_approx(player.camera.yaw, yaw), "depois de alguém lhe mexer, a câmara não se vira sozinha")
	await _open(1, false)
	var walker: Enemy = get_tree().get_nodes_in_group("enemies")[0]
	player.global_position = walker.global_position + Vector3(0, 0, 0.6)
	await _wait(0.2)
	_say(player.health == player.max_health - 1, "tocar num inimigo tira um coração")
	await _wait(1.6)
	walker = get_tree().get_nodes_in_group("enemies")[0]
	player.global_position = walker.global_position + Vector3.UP * 2.0
	player.velocity = Vector3.ZERO
	await _wait(0.5)
	_say(walker.dead and player.velocity.y > -4.0 and player.health == player.max_health - 1, "saltar em cima de um inimigo acaba com ele, sem perder nada")
	await _open(1, false)
	walker = get_tree().get_nodes_in_group("enemies")[0]
	player.global_position = walker.global_position + Vector3(0, 0, 1.1)
	Input.action_press("action_1")
	await _wait(0.25)
	_say(walker.dead, "o rodopio acaba com um inimigo")
	await _open(1)
	var safe := player.global_position
	await _wait(0.4)
	player.global_position = Vector3(-6, 1, -6)
	await _wait(1.6)
	_say(player.health == player.max_health - 1 and player.global_position.distance_to(safe) < 1.0, "cair tira um coração e volta ao sítio de onde se caiu")
	player.global_position = Vector3(8.5, 1.5, 10.5)
	await _wait(1.8)
	_say(player.health == player.max_health - 2, "a água conta como cair")
	await _open(1, false)
	var spikes: Trap = get_tree().current_scene.get_node("Traps/Spikes")
	player.global_position = spikes.global_position + Vector3.UP * 0.2
	await _wait(0.2)
	_say(player.health == player.max_health - 1, "os espinhos magoam")
	await _open(3, false)
	var king: Enemy = get_tree().get_nodes_in_group("bosses")[0]
	var exit: Exit = get_tree().current_scene.get_node("Exits").get_child(0)
	await _wait(0.2)
	_say(not exit.visible, "com o boss vivo, a saída está fechada")
	var crate: Prop = get_tree().current_scene.get_node("Props/Crate")
	player.global_position = crate.global_position + Vector3(0, 0, 1.0)
	Input.action_press("action_1")
	await _wait(0.2)
	_say(not is_instance_valid(crate), "o rodopio parte caixotes")
	Input.action_release("action_1")
	var seeds := 0
	player._safe = 99.0
	player.global_position = king.global_position + Vector3(0, 0, 5)
	for i in 300:
		await get_tree().physics_frame
		seeds = maxi(seeds, get_tree().current_scene.find_children("*", "Seed", true, false).size())
		player._safe = 99.0
	_say(seeds > 0 and Game.boss == king, "o boss vê o boneco e dispara")
	for i in king.max_health:
		await _wait(0.6)
		king.hit()
	_say(king.dead and king._phase == king.phases, "o boss passa por todas as fases e cai")
	await _wait(0.3)
	_say(exit.visible, "depois do boss, a saída abre")
	await _open(1)
	player._lose(99)
	await _wait(1.6)
	_say(get_tree().current_scene.name == "Lost", "sem corações, acaba o jogo")
	await _open(3)
	player.global_position = (get_tree().current_scene.get_node("Exits").get_child(0) as Node3D).global_position
	await _wait(1.6)
	_say(get_tree().current_scene.name == "Won", "a saída do último nível ganha o jogo")


func _key(code: Key) -> InputEventKey:
	var event := InputEventKey.new()
	event.physical_keycode = code
	event.pressed = true
	return event


func _wait(seconds: float) -> void:
	for i in roundi(seconds * 60.0):
		await get_tree().physics_frame
