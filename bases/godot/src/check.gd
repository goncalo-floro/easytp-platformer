extends Node
## Corre um bocado de cada nível sozinho, para se ver se há erros:
## godot --headless --path . res://src/check.tscn


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	get_tree().current_scene = null # para sobreviver às mudanças de cena
	reparent.call_deferred(get_tree().root)
	await get_tree().process_frame
	await get_tree().process_frame
	var problems := 0
	var number := 0
	while ResourceLoader.exists("res://src/levels/level_%d.tscn" % (number + 1)):
		number += 1
		Game.go_to_level(number)
		for i in 5:
			await get_tree().physics_frame
		var level := get_tree().current_scene
		if get_tree().get_nodes_in_group("player").size() != 1:
			print("level_%d: tem de haver um boneco, e só um" % number)
			problems += 1
			continue
		if level.get_node("Exits").get_child_count() == 0:
			print("level_%d: falta uma saída" % number)
			problems += 1
		Input.action_press("move_right")
		for i in 300: # 5 segundos a andar para a direita, a saltar e a atacar
			for action: String in ["jump", "action_1", "action_2", "action_3"]:
				if InputMap.has_action(action):
					if i % 40 < 8:
						Input.action_press(action)
					else:
						Input.action_release(action)
			await get_tree().physics_frame
			if get_tree().current_scene != level:
				break
		Input.action_release("move_right")
	if number == 0:
		print("Não há nenhum src/levels/level_1.tscn")
		problems += 1
	print("OK: %d níveis" % number if problems == 0 else "Há %d problemas" % problems)
	if get_tree().current_scene:
		get_tree().current_scene.queue_free()
	for i in 240: # para os sons e as esperas acabarem, senão o Godot queixa-se ao fechar
		OS.delay_msec(5)
		await get_tree().process_frame
	get_tree().quit(mini(problems, 1))
