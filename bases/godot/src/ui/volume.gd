extends HSlider
## Muda um dos volumes: Master, Music, SFX ou UI.

@export var bus := "Master"


func _ready() -> void:
	min_value = 0.0
	max_value = 1.0
	step = 0.05
	set_value_no_signal(Settings.volumes[bus])
	value_changed.connect(func(now: float) -> void:
		Settings.set_volume(bus, now)
		Sound.sample(bus))
	mouse_entered.connect(grab_focus)
