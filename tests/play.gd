extends Node
## Joga sozinho. Entra num projeto criado pela ferramenta (ver tests/run.py) e escreve OK ou FALHOU.

var failed := false
var shots := OS.get_environment("SHOTS")


func check(ok: bool, what: String) -> void:
	print(("ok      " if ok else "FALHOU  ") + what)
	failed = failed or not ok


func frames(count: int) -> void:
	for i in count:
		await get_tree().physics_frame


func press(action: String, down := true) -> void:
	if down == Input.is_action_pressed(action):
		return # repetir a mesma ordem confunde o Input
	if down:
		Input.action_press(action)
	else:
		Input.action_release(action)


func release() -> void:
	for action in ["move_left", "move_right", "jump", "action_1", "action_2", "action_3"]:
		Input.action_release(action)


func shot(shot_name: String) -> void:
	if shots:
		RenderingServer.render_loop_enabled = true # só se desenha o que se fotografa
		for i in 3:
			await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(shots + "/" + shot_name + ".png")
		RenderingServer.render_loop_enabled = false


func scene() -> Node:
	return get_tree().current_scene


func open(path: String) -> void:
	release()
	get_tree().paused = false
	get_tree().change_scene_to_file(path)
	await frames(6)


func player() -> Player:
	return get_tree().get_first_node_in_group("player")


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = shots.is_empty()
	Engine.time_scale = float(OS.get_environment("FAST")) if OS.get_environment("FAST") else 1.0
	await frames(5)
	if ResourceLoader.exists("res://src/world/traps/bear_trap.tscn") and not OS.has_environment("SIMPLE"):
		await rules()
		await progress()
	await levels()
	await menus()
	print("FALHOU" if failed else "OK")
	get_tree().quit(1 if failed else 0)


func rules() -> void:
	await open("res://src/levels/level_1.tscn")
	var hero := player()
	await frames(20)
	check(hero.is_on_floor(), "o boneco fica de pé no chão")
	var start := hero.global_position
	var high := await jump(60)
	check(high >= hero.jump_height and high < hero.jump_height + 0.6, "salta %.2f quadrados, para %.1f pedidos" % [high, hero.jump_height])
	check(await jump(4) < hero.jump_height * 0.75, "largar cedo dá um salto pequeno")

	press("jump")
	await frames(26)
	press("jump", false)
	await frames(2)
	var twice := await jump(60, start.y) > hero.jump_height + 1.0
	check(twice == (hero.extra_jumps > 0), "salto duplo " + ("ligado" if hero.extra_jumps else "desligado"))

	press("move_right")
	await frames(30)
	var before := hero.global_position.x
	await frames(30)
	check(absf((hero.global_position.x - before) / 16.0 * 2.0 - hero.speed) < 0.7, "anda à velocidade pedida")
	release()

	var coin: Node2D = scene().get_node("Coins").get_child(0)
	var had: int = Game.coins
	hero.global_position = coin.global_position + Vector2(0, -2)
	await frames(4)
	check(Game.coins == had + 1, "apanha uma moeda")

	# Inimigos
	var walker: Enemy = await near_walker(Vector2(0, -34))
	hero = player()
	for i in 40:
		await frames(1)
		if walker.dead:
			break
	check(walker.dead and hero.health == hero.max_health, "saltar em cima mata o inimigo")
	check(hero.velocity.y < 0.0, "e o boneco ressalta")
	walker = await near_walker(Vector2(-4, 0))
	hero = player()
	await frames(8)
	check(hero.health == hero.max_health - 1, "tocar de lado tira um coração")
	await frames(20)
	check(hero.health == hero.max_health - 1, "e não tira outro logo a seguir")

	# Golpes, um por botão
	walker = await near_walker(Vector2(-22, 0))
	hero = player()
	walker.speed = 0.0
	hero.face(1.0)
	await tap("action_1")
	check(hero.sprite.animation == &"attack", "o primeiro botão ataca")
	await frames(20)
	check(walker.dead and hero.health == hero.max_health, "o golpe mata a curta distância")
	walker = await near_walker(Vector2(-70, 0))
	hero = player()
	walker.speed = 0.0
	hero.face(1.0)
	await tap("action_2")
	await frames(50)
	check(walker.dead, "o disparo mata ao longe")
	await open("res://src/levels/level_1.tscn")
	hero = player()
	await frames(20)
	hero.moves[1].effects[0].frame = 0
	press("move_right")
	while hero.sprite.animation != &"run" or hero.sprite.frame == 0:
		await get_tree().process_frame
	hero.start(hero.moves[1])
	await frames(2)
	hero.moves[1].effects[0].frame = 1
	check(scene().get_children().filter(func(node: Node) -> bool: return node is Projectile).size() == 1, "um disparo no primeiro quadro, a correr, é só um")
	await open("res://src/levels/level_1.tscn")
	hero = player()
	await frames(20)
	hero.face(1.0)
	before = hero.global_position.x
	await tap("action_3")
	await frames(12)
	check(hero.global_position.x - before > 30.0, "a investida anda depressa")
	await frames(30)

	# Estados
	var impact := Impact.new()
	impact.damage = 0
	impact.knockback = Vector2.ZERO
	impact.stun = 0.5
	hero.receive(impact, hero.global_position)
	check(await walks(hero, 12) < 1.0, "atordoado não anda")
	await frames(40)
	impact.stun = 0.0
	impact.root = 0.5
	hero.receive(impact, hero.global_position)
	check(await walks(hero, 12) < 1.0, "preso não anda")
	await frames(40)
	var normal := await walks(hero, 20)
	impact.root = 0.0
	impact.slow = 2.0
	impact.slow_speed = 0.4
	hero.receive(impact, hero.global_position)
	await frames(10)
	check(await walks(hero, 20) < normal * 0.6, "lento anda mais devagar")

	# Armadilhas, objetos e zonas
	await open("res://src/levels/level_2.tscn")
	hero = player()
	hero.global_position = scene().get_node("Traps/BearTrap").global_position + Vector2(0, -3)
	await frames(6)
	check(hero.rooted > 0.0 and hero.health == hero.max_health - 1, "a armadilha prende e magoa")
	check(scene().get_node("Traps/BearTrap/Sprite").animation == &"off", "e fecha-se")
	await open("res://src/levels/level_2.tscn")
	hero = player()
	hero.global_position = scene().get_node("Traps/Mud").global_position + Vector2(0, -3)
	await frames(6)
	check(hero.slowed > 0.0 and hero.health == hero.max_health, "a lama só torna lento")
	hero.global_position = scene().get_node("Zones").get_child(0).global_position
	await frames(4)
	check(hero.settings().gravity == 0.5, "a zona muda a gravidade")
	var wind := scene().find_children("*", "CPUParticles2D", true, false).filter(func(p: CPUParticles2D) -> bool: return p.emission_shape == CPUParticles2D.EMISSION_SHAPE_RECTANGLE)
	check(wind.size() == 1 and wind[0].emitting and wind[0].direction == Vector2.RIGHT, "e o vento vê-se, só na zona dele")
	await frames(20)
	await shot("wind")
	hero.global_position = Vector2(40, 150)
	await frames(4)
	check(hero.settings().gravity == 1.0, "e sair dela volta ao normal")
	await frames(60)
	var count := func() -> int: return scene().find_children("*", "CPUParticles2D", true, false).filter(func(p: CPUParticles2D) -> bool: return p.one_shot).size()
	check(count.call() == 0, "as partículas de um momento desaparecem sozinhas")
	Particles.burst("coin", hero.global_position + Vector2(20, -20))
	Particles.burst("hit", hero.global_position + Vector2(50, -20))
	Particles.burst("land", hero.global_position)
	check(count.call() == 3, "cada momento lança as suas")
	await frames(8)
	await shot("particles")
	await open("res://src/levels/level_1.tscn")
	hero = player()
	var lift: Prop = scene().get_node("Props/Lift")
	hero.global_position = lift.global_position + Vector2(0, -14)
	await frames(30)
	var gap := hero.global_position.y - lift.global_position.y
	var lift_y := lift.global_position.y
	await frames(50)
	check(absf(lift.global_position.y - lift_y) > 8.0 and absf(hero.global_position.y - lift.global_position.y - gap) < 3.0, "o elevador leva o boneco")

	# Com os dedos: dois ao mesmo tempo, e deslizar de um botão para o outro
	await open("res://src/levels/level_1.tscn")
	hero = player()
	await frames(20)
	before = hero.global_position.x
	touch(0, Vector2(60, 158), true)
	await frames(20)
	check(hero.global_position.x - before > 10.0, "anda com um dedo no botão")
	touch(1, Vector2(300, 150), true)
	await frames(4)
	check(hero.velocity.y < 0.0 and hero.velocity.x > 0.0, "e salta com outro ao mesmo tempo")
	touch(1, Vector2.ZERO, false)
	var drag := InputEventScreenDrag.new()
	drag.index = 0
	drag.position = Vector2(20, 156)
	get_viewport().push_input(drag, true)
	await frames(20)
	check(hero.velocity.x < 0.0, "deslizar para o outro lado muda de direção")
	touch(2, Vector2(160, 12), true)
	await frames(4)
	check(get_tree().paused and not Input.is_action_pressed("move_left"), "o botão de pausa para o jogo e larga o resto")
	await shot("touch")
	scene().get_node("Pause").set_paused(false)

	# Saltar na parede: encostado ao degrau
	await open("res://src/levels/level_1.tscn")
	hero = player()
	hero.wall_jump = true
	hero.wall_slide_speed = 1.0
	hero.global_position = Vector2(24 * 16 - 5, 9 * 16 + 1)
	press("move_right")
	await frames(5)
	var wall := hero.is_on_wall_only()
	press("jump")
	await frames(4)
	check(wall and hero.velocity.y < 0.0 and hero.velocity.x < 0.0, "salta para longe da parede")
	release()

	# Cair e perder
	await open("res://src/levels/level_1.tscn")
	hero = player()
	await frames(20)
	var safe: Vector2 = hero.global_position
	hero.global_position = Vector2(31 * 16, 230)
	await frames(8)
	check(hero.global_position.distance_to(safe) < 8.0 and hero.health == hero.max_health - 1, "cair tira um coração e devolve ao último sítio seguro")
	impact.damage = 1
	while hero.health > 0:
		hero._safe = 0.0
		hero.receive(impact, hero.global_position + Vector2(10, 0))
	await get_tree().create_timer(1.8).timeout
	check(scene().name == "Lost", "sem corações, acaba o jogo")
	await shot("lost")
	scene().get_node("Retry").pressed.emit()
	await frames(8)
	check(scene().name == "Level1" and Game.health == Game.max_health, "tentar outra vez volta ao nível com os corações todos")


func tell_boss_bar() -> Control:
	return scene().find_child("Boss", true, false)


## Pontos de controlo, continuar e bosses.
func progress() -> void:
	DirAccess.remove_absolute(Game.SAVE)
	Game.do("menu")
	await frames(6)
	check(scene().get_node("Continue").disabled and scene().get_node("Play").has_focus(), "sem nada guardado não se pode continuar")
	Game.do("play")
	await frames(8)
	check(not FileAccess.file_exists(Game.SAVE), "começar de novo não guarda nada")
	var hero := player()
	hero.global_position = scene().get_node("Coins").get_child(0).global_position + Vector2(0, -2)
	await frames(30)
	var point: Checkpoint = scene().get_node("Checkpoints").get_child(0)
	var place := point.global_position
	hero.global_position = place + Vector2(0, -2)
	await frames(6)
	check(point.get_node("Sprite").animation == &"idle" and FileAccess.file_exists(Game.SAVE) and Game.coins == 1, "o ponto de controlo acende-se e guarda")
	await shot("checkpoint")
	var left := scene().get_node("Coins").get_child_count()
	hero.global_position = scene().get_node("Coins").get_child(0).global_position + Vector2(0, -2)
	await frames(4)
	check(Game.coins == 2, "apanha outra moeda depois")
	Game.do("retry")
	await frames(8)
	check(absf(player().global_position.x - place.x) < 4.0 and Game.coins == 1 and scene().get_node("Coins").get_child_count() == left, "tentar outra vez começa lá, só com as moedas de então")
	Game.coins = 0
	Game.checkpoint = ""
	Game.taken.clear()
	Game._at_checkpoint = {} # como se se tivesse fechado e aberto o jogo
	Game.do("menu")
	await frames(6)
	check(scene().get_node("Continue").has_focus(), "e o menu começa em continuar")
	scene().get_node("Continue").pressed.emit()
	await frames(8)
	check(scene().name == "Level1" and absf(player().global_position.x - place.x) < 4.0 and Game.coins == 1, "continuar volta ao mesmo sítio")
	Game.do("restart")
	await frames(8)
	check(player().global_position.x < 100.0 and Game.coins == 0 and scene().get_node("Checkpoints").get_child(0).get_node("Sprite").animation == &"off", "repetir o nível começa do princípio")

	await open("res://src/levels/level_3.tscn")
	hero = player()
	var boss: Enemy = scene().get_node("Enemies").get_child(0)
	var way: Node2D = scene().get_node("Exits").get_child(0)
	hero.global_position = way.global_position
	await frames(6)
	check(not hero.finished, "com o boss vivo, a saída está fechada")
	hero.global_position.x = boss.global_position.x - 100.0
	await frames(4)
	check(Game.boss == boss and tell_boss_bar().visible, "o boss vê o boneco e aparece a barra")
	var slow := boss.walk_speed()
	boss.velocity = Vector2.ZERO
	var impact := Impact.new()
	impact.damage = 3
	impact.stun = 2.0
	impact.knockback = Vector2(300, -300)
	boss.receive(impact, hero.global_position)
	check(boss.phase == 2 and boss.stunned == 0.0 and boss.velocity.y >= 0.0 and boss.walk_speed() > slow, "muda de fase, fica mais rápido, e não é empurrado nem atordoado")
	await frames(40)
	await shot("boss")
	impact.damage = 9
	boss.receive(impact, hero.global_position)
	hero.global_position = way.global_position
	await frames(6)
	check(boss.dead and hero.finished, "morto o boss, a saída abre")
	await get_tree().create_timer(1.6).timeout


## Contra um boss: dispara de longe, foge quando ele chega perto e salta por cima.
func fight(hero: Player, boss: Enemy, time: int) -> void:
	var away := boss.global_position.x - hero.global_position.x
	var far := 110.0 if Input.is_action_pressed("move_left") or Input.is_action_pressed("move_right") else 70.0 # quem já vai a fugir, foge mais um bocado
	var corner: bool = hero.global_position.x < 40.0 if away > 0.0 else hero.global_position.x > scene().size.x * 16.0 - 40.0
	var side: int = 0 if absf(away) > far else 1 if (away < 0.0) != corner else -1
	if side == 0:
		hero.face(away)
	press("move_left", side < 0)
	press("move_right", side > 0)
	var shots := scene().get_children().filter(func(node: Node) -> bool: return node is Projectile and node._targets == "player" and absf(node.global_position.x - hero.global_position.x) < 40.0)
	press("jump", absf(away) < 55.0 or not shots.is_empty())
	press("action_2", side == 0 and time % 20 < 3)


## Salta com o botão carregado durante tantos quadros, e devolve quantos quadrados subiu.
func jump(held: int, from := INF) -> float:
	var hero := player()
	var start := minf(from, hero.global_position.y) if from != INF else hero.global_position.y
	if from != INF:
		start = from
	var top := hero.global_position.y
	press("jump")
	for i in 70:
		if i == held:
			press("jump", false)
		await frames(1)
		top = minf(top, hero.global_position.y)
	press("jump", false)
	return (start - top) / 16.0


func tap(action: String) -> void:
	press(action)
	await frames(3)
	press(action, false)


func touch(finger: int, place: Vector2, down: bool) -> void:
	var event := InputEventScreenTouch.new()
	event.index = finger
	event.position = place
	event.pressed = down
	get_viewport().push_input(event, true)


func walks(hero: Player, count: int) -> float:
	var before := hero.global_position.x
	press("move_right")
	await frames(count)
	press("move_right", false)
	return absf(hero.global_position.x - before)


## Abre o nível 1 e põe o boneco ao pé do inimigo que anda.
func near_walker(offset: Vector2) -> Enemy:
	await open("res://src/levels/level_1.tscn")
	await frames(10)
	var walker: Enemy = scene().get_node("Enemies/Walker")
	player().velocity = Vector2.ZERO
	player().global_position = walker.global_position + offset
	return walker


## Um jogador simples: anda para a direita e salta quando há um buraco, uma parede ou perigo à frente.
## Depois de perder uma vida, experimenta saltos mais pequenos.
func levels() -> void:
	Game.do("play")
	await frames(8)
	var number := 1
	var tries := 0
	var fought := false
	while Game.has_level(number):
		var won := false
		var hero := player()
		var ground: TileMapLayer = scene().get_node("Ground")
		var time := 0
		var held := 0
		while time < 60 * 100 and is_instance_valid(hero) and hero.is_inside_tree():
			time += 1
			var cell := ground.local_to_map(hero.global_position + Vector2(0, -4))
			var gap := hero.is_on_floor()
			for down in range(1, 5):
				gap = gap and ground.get_cell_source_id(cell + Vector2i(1, down)) < 0
			var wall := ground.get_cell_source_id(cell + Vector2i(1, 0)) >= 0
			var danger := false
			for thing in scene().get_node("Enemies").get_children() + scene().get_node("Traps").get_children():
				var away: Vector2 = thing.global_position - hero.global_position
				if (thing is Enemy and not thing.dead or thing is Trap and thing.impact.damage > 0) and away.x > 0.0 and away.x < 34.0 and absf(away.y) < 24.0:
					danger = true
			var bosses := get_tree().get_nodes_in_group("bosses")
			if bosses and absf(bosses[0].global_position.x - hero.global_position.x) < 170.0:
				fought = true
				fight(hero, bosses[0], time)
				await frames(1)
				continue
			press("move_left", false)
			press("move_right")
			if hero.is_on_floor() and (gap or wall or danger):
				held = held + 1 if Input.is_action_pressed("jump") else 0
				press("jump", held < 6) # se já estava carregado, tem de largar primeiro
			elif hero.velocity.y > 0.0 or hero.is_on_floor() or (Game.health < Game.max_health and Game.health % 2 == 0 and hero.velocity.y > -260.0):
				press("jump", false)
			if time in [150, 420]:
				await shot("level_%d_%d" % [number, time])
			if OS.has_environment("TRACE") and hero._safe > 1.27:
				print("magoado em ", ground.local_to_map(hero.global_position + Vector2(0, -4)))
			if hero.finished:
				won = Game.health > 0
				break
			await frames(1)
		release()
		if not won and fought and tries < 3: # como uma pessoa, tenta outra vez a partir do ponto de controlo
			tries += 1
			fought = false
			await get_tree().create_timer(1.8).timeout
			Game.do("retry")
			await frames(8)
			continue
		check(won, "o nível %d passa-se do princípio ao fim (%d s, %d vidas, %d derrotas)" % [number, time / 60, Game.health, tries])
		if not won:
			return
		await get_tree().create_timer(1.6).timeout
		number += 1
	check(number > 1, "há níveis")
	check(scene().name == "Won", "depois do último nível aparece o fim")
	Game.do("play")
	await frames(6)
	var picker: Levels = get_tree().get_nodes_in_group("overlay").filter(func(node: Node) -> bool: return node is Levels).front() if number > 2 else null
	if number > 2: # number já vai um à frente
		var buttons: Array = picker.find_children("*", "GridContainer", true, false)[0].get_children()
		check(buttons.size() == Game.count_levels() and not buttons.back().disabled and buttons.back().has_focus(), "depois de os passar, jogar deixa escolher o nível")
		await shot("levels")
		buttons[1].pressed.emit()
		await frames(8)
		check(scene().name == "Level2" and Game.coins == 0 and not get_tree().get_nodes_in_group("overlay").any(func(node: Node) -> bool: return node is Levels), "e abre o que se escolheu")
	DirAccess.remove_absolute(Game.REACHED)
	await shot("won")


func menus() -> void:
	Game.do("menu")
	await frames(8)
	check(OS.has_environment("SIMPLE") or scene().get_node("Text").text == ProjectSettings.get_setting("application/config/name"), "o menu tem o nome do projeto")
	await shot("menu")
	scene().get_node("Options").pressed.emit()
	await frames(4)
	var options := get_tree().root.get_node_or_null("Options")
	check(options != null, "abre as opções")
	await shot("options")
	options.get_node("Music").value = 0.25
	check(is_equal_approx(db_to_linear(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("Music"))), 0.25), "muda o volume da música")
	options.get_node("Controls").pressed.emit()
	await frames(4)
	var controls := get_tree().root.get_node_or_null("Controls")
	check(controls != null and controls.get_node("Keys").get_child(0).get_child_count() == Settings.controls.actions.size(), "mostra os controlos todos")
	controls.get_node("Keys").get_child(0).get_child(2).get_child(1).pressed.emit()
	await shot("controls")
	var key := InputEventKey.new()
	key.physical_keycode = KEY_Z
	key.pressed = true
	Input.parse_input_event(key)
	await frames(3)
	check(Settings.key_of("jump") == KEY_Z, "muda a tecla de saltar")
	controls.get_node("Back").pressed.emit()
	options.get_node("Back").pressed.emit()
	await frames(4)
	check(get_tree().root.get_node_or_null("Options") == null and scene().name == "Main", "e volta ao menu")

	scene().get_node("Play").pressed.emit()
	await frames(10)
	check(scene().name == "Level1" and Game.coins == 0, "jogar abre o primeiro nível")
	var event := InputEventAction.new()
	event.action = "pause"
	event.pressed = true
	Input.parse_input_event(event)
	await frames(6)
	check(get_tree().paused, "a pausa para o jogo")
	await shot("pause")
	scene().get_node("Pause/Resume").pressed.emit()
	await frames(6)
	check(not get_tree().paused, "e volta a andar")
