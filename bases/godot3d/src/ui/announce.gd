class_name Announce
extends RefCounted
## Um texto que aparece e desaparece, como o nome do nível ao chegar.


static func show(level: Node, title: String, size := 18, top := 40.0, time := 1.7) -> void:
	var layer := CanvasLayer.new()
	var label := Label.new()
	label.theme = load("res://src/ui/theme.tres")
	label.text = title
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_constant_override("outline_size", 6)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.add_theme_color_override("font_outline_color", Color("#2b2238"))
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.position = Vector2(20, top)
	label.size = Vector2(280, 24)
	label.modulate.a = 0.0
	layer.add_child(label)
	level.add_child(layer)
	Wide.fit(layer)
	var tween := level.create_tween()
	tween.tween_property(label, "modulate:a", 1.0, 0.3)
	tween.tween_interval(time)
	tween.tween_property(label, "modulate:a", 0.0, 0.5)
	tween.tween_callback(layer.queue_free)
