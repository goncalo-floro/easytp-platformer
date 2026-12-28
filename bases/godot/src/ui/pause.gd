extends CanvasLayer
## O ecrã de pausa. Está sempre no nível, escondido.


func _ready() -> void:
	hide()
	Wide.follow(self)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause"):
		set_paused(not get_tree().paused)
		get_viewport().set_input_as_handled()


func set_paused(paused: bool) -> void:
	get_tree().paused = paused
	visible = paused
	Sound.play("pause")
	if paused:
		for node in find_children("*", "Button", true, false):
			node.focus_quietly()
			return
