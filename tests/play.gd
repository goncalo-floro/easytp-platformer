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
	for action in ["move_left", "move_right", "jump"]:
		Input.action_release(action)


func shot(shot_name: String) -> void:
	if shots:
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(shots + "/" + shot_name + ".png")


func scene() -> Node:
	return get_tree().current_scene


func open(path: String) -> void:
	release()
	get_tree().paused = false
	get_tree().change_scene_to_file(path)
	await frames(6)


func player() -> CharacterBody2D:
	return get_tree().get_first_node_in_group("player")


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	Engine.time_scale = float(OS.get_environment("FAST")) if OS.get_environment("FAST") else 1.0
	await frames(5)
	await rules()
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

	press("jump")
	var top := hero.global_position.y
	for i in 60:
		await frames(1)
		top = minf(top, hero.global_position.y)
	press("jump", false)
	var tiles := (start.y - top) / 16.0
	check(tiles >= hero.jump_height and tiles < hero.jump_height + 0.6, "salta %.2f quadrados, para %.0f pedidos" % [tiles, hero.jump_height])

	press("jump")
	await frames(4)
	press("jump", false)
	top = hero.global_position.y
	for i in 60:
		await frames(1)
		top = minf(top, hero.global_position.y)
	check((start.y - top) / 16.0 < hero.jump_height * 0.75, "largar cedo dá um salto pequeno")

	press("jump")
	await frames(26)
	press("jump", false)
	await frames(2)
	press("jump")
	top = hero.global_position.y
	for i in 60:
		await frames(1)
		top = minf(top, hero.global_position.y)
	press("jump", false)
	var twice: bool = (start.y - top) / 16.0 > hero.jump_height + 1.0
	check(twice == hero.double_jump, "salto duplo " + ("ligado" if hero.double_jump else "desligado"))

	press("move_right")
	await frames(30)
	var before := hero.global_position.x
	await frames(30)
	check(absf((hero.global_position.x - before) / 16.0 * 2.0 - hero.speed) < 0.7, "anda à velocidade pedida")
	release()

	var coin: Node2D = scene().get_node("Coins").get_child(0)
	var had: int = Game.coins
	hero.global_position = coin.global_position + Vector2(0, 6)
	await frames(4)
	check(Game.coins == had + 1, "apanha uma moeda")

	var walker: Node2D = scene().get_node("Enemies/Walker")
	hero.velocity = Vector2.ZERO
	hero.global_position = walker.global_position + Vector2(0, -30)
	for i in 40:
		await frames(1)
		if walker.dead:
			break
	check(walker.dead and Game.lives == Game.START_LIVES, "saltar em cima mata o inimigo")
	check(hero.velocity.y < 0.0, "e o boneco ressalta")

	await open("res://src/levels/level_1.tscn")
	hero = player()
	walker = scene().get_node("Enemies/Walker")
	hero.global_position = walker.global_position + Vector2(-4, 0)
	await frames(8)
	check(Game.lives == Game.START_LIVES - 1, "tocar de lado tira uma vida")
	await frames(20)
	check(Game.lives == Game.START_LIVES - 1, "e não tira outra logo a seguir")

	await open("res://src/levels/level_1.tscn")
	hero = player()
	await frames(20)
	var safe: Vector2 = hero.global_position
	hero.global_position = Vector2(29 * 16, 230)
	await frames(8)
	check(hero.global_position.distance_to(safe) < 8.0, "cair devolve ao último sítio seguro")
	if Game.START_LIVES > 2:
		check(Game.lives == Game.START_LIVES - 2, "e tira uma vida")

	while Game.lives > 0:
		hero._safe = 0.0
		hero.hurt(hero.global_position + Vector2(10, 0))
	await get_tree().create_timer(1.6).timeout
	check(scene().name == "End" and not Game.won, "sem vidas, acaba o jogo")
	await shot("lost")
	scene().get_node("Box/Again").pressed.emit()
	await frames(8)
	check(scene().name == "Level1" and Game.lives == Game.START_LIVES, "tentar outra vez volta ao nível com as vidas todas")


## Um jogador simples: anda para a direita e salta quando há um buraco, uma parede ou perigo à frente.
## Depois de perder uma vida, experimenta saltos mais pequenos.
func levels() -> void:
	Game.start()
	await frames(8)
	var number := 1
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
			for thing in scene().get_node("Enemies").get_children() + scene().get_node("Objects").get_children():
				var away: Vector2 = thing.global_position - hero.global_position
				if (thing is CharacterBody2D or "Spikes" in thing.name) and away.x > 0.0 and away.x < 34.0 and absf(away.y) < 24.0:
					danger = true
			press("move_right")
			if hero.is_on_floor() and (gap or wall or danger):
				held = held + 1 if Input.is_action_pressed("jump") else 0
				press("jump", held < 6) # se já estava carregado, tem de largar primeiro
			elif hero.velocity.y > 0.0 or hero.is_on_floor() or (Game.lives < Game.START_LIVES and Game.lives % 2 == 0 and hero.velocity.y > -260.0):
				press("jump", false)
			if time in [150, 420]:
				await shot("level_%d_%d" % [number, time])
			if OS.has_environment("TRACE") and hero._safe > 1.27:
				print("magoado em ", ground.local_to_map(hero.global_position + Vector2(0, -4)))
			if hero.finished:
				won = Game.lives > 0
				break
			await frames(1)
		release()
		check(won, "o nível %d passa-se do princípio ao fim (%d s, %d vidas)" % [number, time / 60, Game.lives])
		if not won:
			return
		await get_tree().create_timer(1.6).timeout
		number += 1
	check(number > 1, "há níveis")
	check(scene().name == "End" and Game.won, "depois do último nível aparece o fim")
	await shot("won")


func menus() -> void:
	Game.open_menu()
	await frames(8)
	check(scene().get_node("Box/Title").text == ProjectSettings.get_setting("application/config/name"), "o menu tem o nome do projeto")
	await shot("menu")
	scene().get_node("Box/Play").pressed.emit()
	await frames(10)
	check(scene().name == "Level1" and Game.coins == 0, "jogar abre o primeiro nível")
	var event := InputEventAction.new()
	event.action = "pause"
	event.pressed = true
	Input.parse_input_event(event)
	await frames(6)
	check(get_tree().paused, "a pausa para o jogo")
	await shot("pause")
	Input.parse_input_event(event)
	await frames(6)
	check(not get_tree().paused, "e volta a andar")
