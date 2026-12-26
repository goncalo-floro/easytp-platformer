extends HSlider
## Muda um dos volumes: Master, Music ou Effects.

@export var bus := "Master"


func _ready() -> void:
	min_value = 0.0
	max_value = 1.0
	step = 0.05
	set_value_no_signal(Settings.volumes[bus])
	value_changed.connect(func(now: float) -> void:
		Settings.set_volume(bus, now)
		if bus != "Music":
			Sound.play("coin"))
	mouse_entered.connect(grab_focus)
