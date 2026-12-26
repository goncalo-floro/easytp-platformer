extends Control


func _ready() -> void:
	$Box/Title.text = ProjectSettings.get_setting("application/config/name")
	$Help.text = Texts.say("help")
	$Box/Play.pressed.connect(Game.start)
	$Box/Quit.pressed.connect(get_tree().quit)
	$Box/Quit.visible = not OS.has_feature("web")
	$Box/Play.grab_focus()
	Sound.play_music("theme")
