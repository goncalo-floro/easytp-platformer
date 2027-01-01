extends Node
## Joga sozinho para se filmar: uns segundos de cada nível, o boss, a saída e o ecrã do fim. Só na versão do browser, com #film no endereço.
## O caminho vem de ui/film.js e segue-se com os comandos de uma pessoa. Tem corações de sobra.

const TILE := 16.0
const EACH := 5.5 ## Segundos em cada nível.
const LEVELS := 3 ## Quantos níveis, no máximo.

var _at := 0
var _steps: Array = []
var _jumped := false
var _again := false
var _since := 0.0
var _tries := 0
var _tap := {}


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	await get_tree().process_frame
	var plan: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://film.json")) if FileAccess.file_exists("res://film.json") else null
	var levels: Array = plan.levels if plan is Dictionary else []
	var count := Game.count_levels()
	var last := 1
	for number in range(1, count + 1):
		if number <= LEVELS - 1 or number == count:
			last = number
			await _play(number, levels[number - 1] if number <= levels.size() else null, EACH)
	await _finish(last, levels[last - 1] if last <= levels.size() else null)
	_let_go()
	print("film: done")
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.filmed = true")


func _hero() -> Player:
	var hero: Player = get_tree().get_first_node_in_group("player")
	return hero if is_instance_valid(hero) else null


func _let_go() -> void:
	for action: String in ["move_left", "move_right", "jump", "action_1", "action_2", "action_3"]:
		if InputMap.has_action(action):
			Input.action_release(action)


func _open(number: int, route: Variant, named := true) -> void:
	_let_go()
	var old := get_tree().current_scene.get_instance_id() if get_tree().current_scene else 0
	Game.go_to_level(number)
	Game.arrived = named # se se mostra o nome do nível
	while not get_tree().current_scene or get_tree().current_scene.get_instance_id() == old: # num computador lento, mudar de cena demora
		await get_tree().process_frame
	for i in 5:
		await get_tree().physics_frame
	_steps = route.steps if route is Dictionary else []
	_start_from(1)


func _start_from(step: int) -> void:
	_at = clampi(step, 0, _steps.size())
	_jumped = false
	_again = false
	_since = 0.0
	_tries = 0


func _play(number: int, route: Variant, seconds: float) -> void:
	await _open(number, route)
	var bosses := get_tree().get_nodes_in_group("bosses")
	if bosses: # com um boss, começa-se logo perto dele
		var boss: Enemy = bosses[0]
		for i in range(_steps.size() - 1, -1, -1):
			if absf(_steps[i].x - boss.global_position.x) > 5.0 * TILE and _steps[i].x < boss.global_position.x:
				_place(i)
				if i + 1 < _steps.size() and _steps[i + 1].go == "walk" and _steps[i + 1].y == _steps[i].y and _steps[i + 1].x > boss.global_position.x - 6.0 * TILE:
					_hero().start_at(Vector2(maxf(_steps[i].x, boss.global_position.x - 6.0 * TILE), _steps[i].y))
				break
			if i == 0:
				_hero().start_at(Vector2(boss.global_position.x - 6.0 * TILE, boss.global_position.y))
		seconds += 2.5
	await _run(seconds)


func _place(step: int) -> void:
	_hero().start_at(Vector2(_steps[step].x, _steps[step].y))
	_hero().get_node("Camera").reset_smoothing()
	_start_from(step + 1)


## Os últimos passos até à saída, e o ecrã de quem ganha.
func _finish(number: int, route: Variant) -> void:
	await _open(number, route, false)
	for boss: Node in get_tree().get_nodes_in_group("bosses"):
		boss.free()
	var exits := get_tree().current_scene.get_node("Exits")
	if not route is Dictionary or not route.ends:
		if exits.get_child_count():
			_hero().start_at((exits.get_child(0) as Node2D).global_position - Vector2(3.0 * TILE, 0))
			_steps = [{"x": exits.get_child(0).global_position.x, "y": exits.get_child(0).global_position.y, "go": "walk"}]
			_start_from(0)
	else:
		var left := 0.0
		for i in range(_steps.size() - 2, -1, -1):
			left += absf(_steps[i + 1].x - _steps[i].x)
			if left > 9.0 * TILE or i == 0:
				_place(i)
				break
	var level := get_tree().current_scene
	for i in 60 * 9:
		if not is_instance_valid(level) or get_tree().current_scene != level:
			break
		_think()
		await get_tree().physics_frame
	_let_go()
	if is_instance_valid(level) and get_tree().current_scene == level:
		Game.leave_level(0)
	await get_tree().create_timer(3.0).timeout


func _run(seconds: float) -> void:
	var level := get_tree().current_scene
	for i in int(seconds * 60.0):
		if not is_instance_valid(level) or get_tree().current_scene != level:
			return
		_think()
		await get_tree().physics_frame


func _press(action: String, down := true) -> void:
	if down != Input.is_action_pressed(action):
		if down:
			Input.action_press(action)
		else:
			Input.action_release(action)


func _steer(way: float) -> void:
	_press("move_left", way < 0.0)
	_press("move_right", way > 0.0)


## Um toque no botão, largado uns instantes depois.
func _touch(action: String) -> void:
	if InputMap.has_action(action) and not Input.is_action_pressed(action):
		_press(action)
		_tap[action] = 8


func _gravity(hero: Player, world: LevelSettings) -> float:
	return 2.0 * (hero.jump_height + 0.3) * TILE / (hero.jump_time * hero.jump_time) * world.gravity


## Quanto falta para os pés chegarem a uma altura.
func _falls(hero: Player, world: LevelSettings, height: float) -> float:
	var gravity := _gravity(hero, world)
	return (hero.velocity.y + sqrt(maxf(0.0, hero.velocity.y ** 2 + 2.0 * gravity * maxf(0.0, height - hero.global_position.y)))) / gravity


## Trava a tempo de não passar o sítio.
func _towards(hero: Player, x: float, world: LevelSettings) -> float:
	var far := x - hero.global_position.x
	var rate := hero.speed * TILE * 10.0 * world.friction * (1.0 if hero.is_on_floor() else world.air_control)
	if absf(far) < 2.0 or hero.velocity.x * far > 0.0 and hero.velocity.x * hero.velocity.x / (2.0 * maxf(rate, 1.0)) >= absf(far):
		return 0.0
	return signf(far)


func _think() -> void:
	var hero := _hero()
	if not hero or hero.finished or hero.dead:
		return _let_go()
	hero.health = maxi(hero.health, 2)
	for action: String in _tap.keys():
		_tap[action] -= 1
		if _tap[action] <= 0:
			_press(action, false)
			_tap.erase(action)
	_since += 1.0 / 60.0
	if _fight(hero):
		return
	if _at >= _steps.size():
		return _steer(0.0)
	var world := hero.settings()
	var to: Dictionary = _steps[_at]
	var from: Dictionary = _steps[maxi(_at - 1, 0)]
	var goal := Vector2(to.x, to.y)
	var start := Vector2(from.x, from.y)
	var on := _lift(from)
	var lift := _lift(to)
	var here := hero.global_position
	var floor_ := hero.is_on_floor()
	if to.go == "ride": # o elevador leva-o
		_steer(_towards(hero, on.global_position.x, world) if on else 0.0)
		if on and on.global_position.distance_to(_spot(on, goal)) < 5.0:
			_next()
		return
	if on and floor_ and not _jumped and to.go == "jump" and on.global_position.distance_to(_spot(on, start)) > 6.0: # ainda não está no sítio de onde se salta
		return _steer(_towards(hero, on.global_position.x, world))
	if lift and floor_ and not _jumped and _later(lift, 2.0 * hero.jump_time).distance_to(_spot(lift, goal)) > 8.0: # salta a tempo de o apanhar lá
		return _steer(_towards(hero, start.x, world))
	if lift: # no ar, aponta para onde ele vai estar quando lá chegar
		goal.x = _later(lift, 0.0 if floor_ else _falls(hero, world, goal.y)).x
	if floor_ and absf(here.x - goal.x) < (7.0 if to.go == "walk" else 9.0) and absf(here.y - goal.y) < 7.0 and (to.go != "hop" or _jumped and _since > 0.3):
		return _next()
	if to.go == "walk":
		_press("jump", false)
		_steer(_towards(hero, goal.x, world))
		if floor_ and _since > 1.2 and absf(hero.velocity.x) < 4.0: # alguma coisa no caminho
			_touch("jump")
			_since = 0.6
	elif not _jumped:
		_steer(0.0 if to.go == "hop" else signf(goal.x - here.x) if absf(here.x - start.x) < 4.0 or (here.x - start.x) * (goal.x - start.x) > 0.0 else _towards(hero, start.x, world))
		if floor_ and (absf(here.x - start.x) < 4.0 or (here.x - start.x) * (goal.x - start.x) > 0.0):
			_press("jump")
			_jumped = true
			_since = 0.0
	else:
		_steer(_towards(hero, goal.x, world))
		if Input.is_action_pressed("jump") and hero.velocity.y >= 0.0 and _since > 0.06:
			_press("jump", false)
			var falls := _falls(hero, world, goal.y)
			_again = hero._jumps_left > 0 and not floor_ and (here.y > goal.y + 1.0 or absf(goal.x - here.x) > hero.walk_speed() * falls + 4.0)
		elif _again:
			_again = false
			_press("jump")
		if floor_ and _since > 0.25: # não chegou lá: tenta de onde está, e à terceira segue em frente
			_tries += 1
			_jumped = false
			_press("jump", false)
			if _tries > 2 or absf(here.y - start.y) > 7.0 or absf(here.x - start.x) > 12.0:
				_near(hero)


func _next() -> void:
	_press("jump", false)
	_start_from(_at + 1)


## Saiu do caminho: continua do passo mais perto, ou é lá posto.
func _near(hero: Player) -> void:
	var best := _at
	var least := INF
	for i in range(maxi(_at - 2, 0), _steps.size()):
		var far := Vector2(_steps[i].x, _steps[i].y).distance_to(hero.global_position) + absf(i - _at) * 6.0
		if absf(_steps[i].y - hero.global_position.y) < 7.0 and far < least:
			least = far
			best = i
	if least < 4.0 * TILE:
		_start_from(best)
	elif _at < _steps.size():
		_place(_at)


## O elevador de um passo, se for um.
func _lift(step: Dictionary) -> Prop:
	if not step.has("lift"):
		return null
	var best: Prop
	for prop: Node2D in get_tree().current_scene.get_node("Props").get_children():
		if prop is Prop and prop.travel != Vector2.ZERO and prop.collision_layer != 0 and (not best or absf(prop.global_position.x - step.x) < absf(best.global_position.x - step.x)):
			best = prop
	return best


## Onde vai estar o elevador daqui a uns segundos.
func _later(lift: Prop, seconds: float) -> Vector2:
	return lift.global_position - lift.position + lift._home + Path.back_and_forth(lift.travel, lift.speed * TILE, lift.pause, lift._time + seconds)


## Onde está a base do elevador quando os pés ficam em goal.
func _spot(lift: Node2D, goal: Vector2) -> Vector2:
	return Vector2(goal.x, goal.y + lift.get_node("Shape").shape.size.y)


## Ataca quem estiver à frente. Devolve true se for isso que manda nos comandos.
func _fight(hero: Player) -> bool:
	var near: Enemy
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var away := enemy.global_position - hero.global_position
		if not enemy.dead and absf(away.y) < 26.0 and absf(away.x) < 7.0 * TILE and (not near or absf(away.x) < absf(near.global_position.x - hero.global_position.x)):
			near = enemy
	if not near or not hero.is_on_floor() or _jumped:
		return false
	var away := near.global_position.x - hero.global_position.x
	if away * hero.facing < 0.0:
		if absf(away) > 3.0 * TILE and not near.boss:
			return false
		_steer(signf(away))
		return true
	for move in hero.moves:
		if not move.action or not hero.can_start(move):
			continue
		for effect in move.effects:
			var hit := effect.hits and absf(away) < (effect.hitbox.end.x + 6.0) * hero.size
			if hit or effect.projectile and absf(away) > 2.0 * TILE and absf(away) < 6.5 * TILE:
				_touch(move.action)
				return true
	if near.boss: # à volta dele, sem ficar colado
		_steer(signf(away) if absf(away) > 2.4 * TILE else -signf(away) if absf(away) < 1.4 * TILE else 0.0)
		if fmod(_since, 1.4) < 0.02:
			_touch("jump")
		return true
	if absf(away) < 1.9 * TILE and hero.moves.is_empty(): # sem golpes, salta-lhe em cima
		_steer(signf(away))
		_touch("jump")
		return true
	return false
