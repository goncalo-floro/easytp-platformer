extends CheckButton


func _ready() -> void:
	set_pressed_no_signal(Settings.is_fullscreen())
	toggled.connect(Settings.set_fullscreen)
