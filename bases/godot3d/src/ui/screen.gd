extends CanvasLayer
## Um ecrã: menu, opções, controlos, vitória ou derrota. Os que abrem por cima de outro estão no grupo overlay.

@export var music: AudioStream
@export var music_volume := 1.0
@export var sound := "" ## O som de sounds.tres que toca ao abrir.

var _before: Control


func _ready() -> void:
	_before = get_viewport().gui_get_focus_owner()
	if music:
		Sound.play_music(music, music_volume)
	Sound.play(sound)
	focus_first()
	Wide.follow(self)


func focus_first() -> void:
	for node in find_children("*", "Control", true, false):
		if node.focus_mode == Control.FOCUS_ALL and node.is_visible_in_tree():
			if node.has_method("focus_quietly"):
				node.focus_quietly()
			else:
				node.grab_focus()
			return


func close() -> void:
	if _before and is_instance_valid(_before):
		_before.grab_focus()
	queue_free()


func _input(event: InputEvent) -> void:
	if is_in_group("overlay") and event.is_action_pressed("pause"):
		get_viewport().set_input_as_handled()
		close()
