extends "res://film.gd"
## Joga cada nível inteiro, do princípio à saída. Uso: ver tests/film.py


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	await get_tree().process_frame
	var plan := _plan()
	var bad := 0
	for number in range(1, Game.count_levels() + 1):
		await _open(number, plan[number - 1])
		for boss: Node in get_tree().get_nodes_in_group("bosses"):
			boss.free()
		placed = 0
		var began := _clock
		await _run(0, 120.0)
		var won := is_instance_valid(player) and player.won or get_tree().current_scene != _level
		print("%s nível %d: %.1f s, %d moedas, %d vezes reposto" % ["ok" if won else "FALHOU", number, _clock - began, Game.coins, placed])
		bad += 0 if won and placed == 0 else 1
	if OS.get_environment("WHOLE"):
		await super()
	print("OK" if bad == 0 else "FALHOU")
	get_tree().quit(mini(bad, 1))
