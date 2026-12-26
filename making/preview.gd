extends Node
## Só na versão que corre dentro da interface e na que se exporta para a web. É o primeiro a arrancar: troca o jogo de exemplo pelo da pessoa.


func _init() -> void:
	var folder := OS.get_executable_path().get_base_dir().path_join("game") # no Windows, o jogo está numa pasta ao lado do .exe
	for file: String in ["/game.zip", folder.path_join("game.zip")]:
		if FileAccess.file_exists(file):
			ProjectSettings.load_resource_pack(file)
			break
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--name="):
			_rename(argument.trim_prefix("--name="))
	if FileAccess.file_exists(folder.path_join("name.txt")):
		_rename(FileAccess.get_file_as_string(folder.path_join("name.txt")).strip_edges())


func _rename(called: String) -> void:
	ProjectSettings.set_setting("application/config/name", called)
	DirAccess.make_dir_recursive_absolute(OS.get_user_data_dir()) # a pasta das definições tem o nome do jogo


func _ready() -> void:
	get_window().title = ProjectSettings.get_setting("application/config/name")
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--level="):
			await get_tree().process_frame
			Game.go_to_level(argument.get_slice("=", 1).to_int())
