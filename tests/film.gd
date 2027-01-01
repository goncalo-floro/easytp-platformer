extends "res://film.gd"
## Joga cada nível inteiro, do princípio à saída, e diz quanto demorou. Uso: ver tests/film.py


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	await get_tree().process_frame
	var plan: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://film.json"))
	var bad := 0
	for number in range(1, Game.count_levels() + 1):
		await _open(number, plan.levels[number - 1])
		var level := get_tree().current_scene
		var coins: int = Game.coins
		var frames := 0
		var placed := 0
		while frames < 60 * 90 and is_instance_valid(level) and get_tree().current_scene == level:
			var before := _hero().global_position if _hero() else Vector2.ZERO
			_think()
			await get_tree().physics_frame
			if _hero() and is_instance_valid(level) and get_tree().current_scene == level and _hero().global_position.distance_to(before) > 30.0:
				placed += 1
				print("  saltou de %s para %s, passo %d" % [before / 16.0, _hero().global_position / 16.0, _at])
			frames += 1
		var won := not is_instance_valid(level) or get_tree().current_scene != level
		print("%s nível %d: %.1f s, %d moedas, %d vezes reposto%s" % ["ok" if won else "FALHOU", number, frames / 60.0, Game.coins - coins, placed, "" if won else ", parou em %s, passo %d de %d" % [_hero().global_position / 16.0, _at, _steps.size()]])
		bad += 0 if won and placed == 0 else 1
	if OS.get_environment("WHOLE"):
		await super()
	print("OK" if bad == 0 else "FALHOU")
	get_tree().quit(mini(bad, 1))
