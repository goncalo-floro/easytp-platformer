extends ScrollContainer
## A lista de controlos. Carrega-se num, e a tecla seguinte passa a ser a dele.

@export var waiting_text := "..."

var _waiting: Button
var _list := VBoxContainer.new()


func _ready() -> void:
	follow_focus = true
	horizontal_scroll_mode = SCROLL_MODE_DISABLED
	_list.size_flags_horizontal = SIZE_EXPAND_FILL
	add_child(_list)
	for item: Dictionary in Settings.controls.actions:
		var row := HBoxContainer.new()
		var label := Label.new()
		label.text = item.label
		label.size_flags_horizontal = SIZE_EXPAND_FILL
		var button := Button.new()
		button.set_meta("action", item.action)
		button.custom_minimum_size.x = 70.0
		button.pressed.connect(_wait.bind(button))
		row.add_child(label)
		row.add_child(button)
		_list.add_child(row)
	Settings.controls_changed.connect(_update)
	_update()


func _wait(button: Button) -> void:
	_update()
	_waiting = button
	button.text = waiting_text


func _input(event: InputEvent) -> void:
	if _waiting and event is InputEventKey and event.pressed:
		get_viewport().set_input_as_handled()
		var action: String = _waiting.get_meta("action")
		_waiting = null
		Settings.set_key(action, event.physical_keycode)


func _update() -> void:
	for row in _list.get_children():
		var button: Button = row.get_child(1)
		button.text = OS.get_keycode_string(Settings.key_of(button.get_meta("action")))
