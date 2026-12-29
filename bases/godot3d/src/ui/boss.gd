extends Control
## A barra de vida do boss. Aparece quando ele vê o boneco.

@export var color := Color("#e4485a")
@export var back := Color("#2b2238")

var _shown := 0.0 ## A vida desenhada, que vai atrás da verdadeira.


func _process(delta: float) -> void:
	var boss := Game.boss
	visible = is_instance_valid(boss) and (not boss.dead or _shown > 0.01)
	if visible:
		_shown = move_toward(_shown, float(boss.health) / boss.max_health, delta * 1.5)
		queue_redraw()


func _draw() -> void:
	var boss := Game.boss
	if not is_instance_valid(boss):
		return
	var font := get_theme_default_font()
	var text := int(size.y * 0.5)
	var bar := Rect2(0.0, size.y - size.y * 0.4, size.x, size.y * 0.4)
	draw_string_outline(font, Vector2(0.0, text * 0.95), boss.title, HORIZONTAL_ALIGNMENT_CENTER, size.x, text, 4, back)
	draw_string(font, Vector2(0.0, text * 0.95), boss.title, HORIZONTAL_ALIGNMENT_CENTER, size.x, text)
	draw_rect(bar, back)
	draw_rect(Rect2(bar.position + Vector2.ONE, Vector2((bar.size.x - 2.0) * _shown, bar.size.y - 2.0)), color)
	for i in range(1, boss.phases):
		draw_rect(Rect2(bar.position + Vector2(bar.size.x * i / boss.phases - 0.5, 0.0), Vector2(1.0, bar.size.y)), back)
