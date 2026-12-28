extends Button
## Um botão de menu. O que faz está em action: play, continue, retry, restart, menu, options, controls, resume, back, quit, ou "level 3" para ir para um nível.

@export var action := ""

var _quiet := false


func _ready() -> void:
	mouse_entered.connect(func() -> void: if not disabled: grab_focus())
	focus_entered.connect(_on_focus)
	focus_exited.connect(remove_theme_stylebox_override.bind("normal"))
	pressed.connect(_on_pressed)
	if action == "quit" and OS.has_feature("web"):
		hide()
	if action == "continue" and not Game.has_progress():
		disabled = true
		focus_mode = Control.FOCUS_NONE


## Fica escolhido sem fazer barulho.
func focus_quietly() -> void:
	_quiet = true
	grab_focus()
	_quiet = false


func _on_focus() -> void:
	add_theme_stylebox_override("normal", get_theme_stylebox("hover"))
	if not _quiet:
		Sound.play("button_focus")


func _on_pressed() -> void:
	Sound.play("button_press")
	if action == "back":
		owner.close()
	else:
		Game.do(action)
