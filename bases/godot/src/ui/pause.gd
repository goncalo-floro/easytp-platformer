extends CanvasLayer


func _ready() -> void:
	hide()
	$Box/Title.text = Texts.say("paused")
	$Box/Resume.pressed.connect(_set_paused.bind(false))
	$Box/Menu.pressed.connect(Game.open_menu)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause"):
		_set_paused(not get_tree().paused)
		get_viewport().set_input_as_handled()


func _set_paused(paused: bool) -> void:
	get_tree().paused = paused
	visible = paused
	if paused:
		$Box/Resume.grab_focus()
