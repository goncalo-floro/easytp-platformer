extends Node
## Volume, controlos e ecrã inteiro. Guarda o que a pessoa escolheu.

signal controls_changed

const FILE := "user://settings.cfg"

var controls: Controls = load("res://src/core/controls.tres")
var volumes := {}


func _ready() -> void:
	if controls.smooth:
		var root := get_tree().root
		root.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		root.snap_2d_transforms_to_pixel = false
	var bank: SoundBank = load("res://src/core/sounds.tres")
	var saved := ConfigFile.new()
	saved.load(FILE)
	for bus: String in ["Master", "Music", "SFX", "UI"]:
		_apply_volume(bus, saved.get_value("volume", bus, bank.get(bus.to_lower())))
	for item: Dictionary in controls.actions:
		_apply_key(item.action, saved.get_value("keys", item.action, OS.find_keycode_from_string(item.key)))
	if saved.get_value("screen", "full", false):
		set_fullscreen(true)


func set_volume(bus: String, volume: float) -> void:
	_apply_volume(bus, volume)
	_save("volume", bus, volume)


func key_of(action: String) -> Key:
	for event in InputMap.action_get_events(action):
		if event is InputEventKey:
			return event.physical_keycode
	return KEY_NONE


## Muda a tecla de um botão. Se outra coisa já a usava, trocam.
func set_key(action: String, key: Key) -> void:
	for item: Dictionary in controls.actions:
		if item.action != action and key_of(item.action) == key:
			_apply_key(item.action, key_of(action))
			_save("keys", item.action, key_of(action))
	_apply_key(action, key)
	_save("keys", action, key)
	controls_changed.emit()


func is_fullscreen() -> bool:
	return DisplayServer.window_get_mode() == DisplayServer.WINDOW_MODE_FULLSCREEN


func set_fullscreen(on: bool) -> void:
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if on else DisplayServer.WINDOW_MODE_WINDOWED)
	_save("screen", "full", on)


func _apply_volume(bus: String, volume: float) -> void:
	volumes[bus] = volume
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(bus), linear_to_db(maxf(volume, 0.0001)))


## Troca só a primeira tecla. As outras e o comando continuam.
func _apply_key(action: String, key: Key) -> void:
	var others := InputMap.action_get_events(action)
	InputMap.action_erase_events(action)
	var event := InputEventKey.new()
	event.physical_keycode = key
	InputMap.action_add_event(action, event)
	var replaced := false
	for other in others:
		if other is InputEventKey and not replaced:
			replaced = true
		elif not other.is_match(event):
			InputMap.action_add_event(action, other)


func _save(section: String, key: String, value: Variant) -> void:
	var saved := ConfigFile.new()
	saved.load(FILE)
	saved.set_value(section, key, value)
	saved.save(FILE)
