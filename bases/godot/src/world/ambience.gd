class_name Ambience
extends Node2D
## Mostra o que não se via: o chão que escorrega e o vento. Desenha tudo por código, sem imagens.

const ICE := Color(0.72, 0.93, 1.0, 0.8)
const SHINE := Color(1.0, 1.0, 1.0, 0.85)
const WIND := Color(1.0, 1.0, 1.0, 0.45)
const SLIPPERY := 0.5 ## Abaixo deste atrito, o chão pinta-se de gelo.
const BREEZE := 8.0 ## Um vento mais fraco do que isto não se sente, e não se desenha.

var level: Level

var _ice := Node2D.new()
var _gusts: Array[Dictionary] = [] ## {"area": Rect2, "wind": Vector2}. Sem área, é no nível todo.
var _time := 0.0


func _ready() -> void:
	z_index = 3
	_ice.z_index = -3
	_ice.draw.connect(_draw_ice)
	add_child(_ice)
	if level.settings.wind.length() > BREEZE:
		_gusts.append({"area": Rect2(), "wind": level.settings.wind})
	for zone in _zones():
		if zone.settings.wind.length() > BREEZE:
			_gusts.append({"area": _area(zone), "wind": zone.settings.wind})
	set_process(not _gusts.is_empty())


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _zones() -> Array:
	return level.get_node("Zones").get_children() if level.has_node("Zones") else []


func _area(zone: Zone) -> Rect2:
	var size: Vector2 = zone.get_node("Shape").shape.size
	return Rect2(zone.position - size / 2.0, size)


# ---------- gelo ----------
func _slippery(point: Vector2) -> bool:
	var here := level.settings
	for zone in _zones():
		if _area(zone).has_point(point):
			here = zone.settings
	return here.friction < SLIPPERY


func _draw_ice() -> void:
	var ground: TileMapLayer = level.get_node("Ground")
	for cell in ground.get_used_cells():
		if ground.get_cell_source_id(cell + Vector2i.UP) != -1 or not _slippery(Vector2(cell) * 16.0 + Vector2(8, -4)):
			continue
		var corner := Vector2(cell) * 16.0
		_ice.draw_rect(Rect2(corner, Vector2(16, 5)), ICE)
		_ice.draw_rect(Rect2(corner, Vector2(16, 1)), SHINE)
		if cell.x % 2 == 0:
			_ice.draw_line(corner + Vector2(5, 4.5), corner + Vector2(8, 1.5), SHINE, 1.0)
			_ice.draw_line(corner + Vector2(8, 4.5), corner + Vector2(11, 1.5), SHINE, 1.0)


# ---------- vento ----------
func _draw() -> void:
	var ground: TileMapLayer = level.get_node("Ground")
	var view := get_viewport().get_canvas_transform().affine_inverse() * get_viewport().get_visible_rect()
	for gust in _gusts:
		var area: Rect2 = gust.area if gust.area.has_area() else view.grow(24.0)
		if not area.intersects(view):
			continue
		var wind: Vector2 = gust.wind
		var along := wind.normalized()
		var speed := clampf(wind.length() * 2.5, 70.0, 260.0)
		var side := along.orthogonal()
		for i in clampi(int(area.get_area() / 1800.0), 4, 60):
			var start := Vector2(fposmod(i * 83.7, area.size.x), fposmod(i * 47.3, area.size.y)) + along * speed * (0.8 + 0.1 * (i % 5)) * _time
			var point := area.position + Vector2(fposmod(start.x - area.position.x, area.size.x), fposmod(start.y - area.position.y, area.size.y))
			var points := PackedVector2Array()
			for step in 5:
				var spot := point - along * step * (3.0 + i % 3) + side * sin(_time * 4.0 + i + step * 0.9) * 1.2
				if not area.has_point(spot) or ground.get_cell_source_id(ground.local_to_map(spot)) != -1:
					break # não atravessa o chão
				points.append(spot)
			if points.size() > 1:
				draw_polyline(points, WIND, 1.0)
