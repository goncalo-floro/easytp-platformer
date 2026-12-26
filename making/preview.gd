extends Node
## Só na versão que corre dentro da interface. É o primeiro a arrancar: troca o jogo de exemplo pelo da pessoa.


func _init() -> void:
	if FileAccess.file_exists("/game.zip"):
		ProjectSettings.load_resource_pack("/game.zip")


func _ready() -> void:
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--level="):
			await get_tree().process_frame
			Game.go_to_level(argument.get_slice("=", 1).to_int())
