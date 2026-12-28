class_name Touch
extends CanvasLayer
## Os botões para jogar com os dedos. Aparecem sozinhos num telemóvel, ou quando alguém toca no ecrã.

const RADIUS := 14.0
const FILL := Color(1.0, 0.96, 0.85, 0.45)
const PRESSED := Color(1.0, 0.85, 0.35, 0.7)
const LINE := Color(0.17, 0.13, 0.22, 0.6)
const PAUSE := &"pause"

## Onde fica cada um, no ecrã de 320 por 180. As ações sem movimento não aparecem.
var places := {
	&"move_left": Vector2(22, 156), &"move_right": Vector2(62, 156), &"jump": Vector2(298, 154),
	&"action_1": Vector2(264, 160), &"action_2": Vector2(270, 126), &"action_3": Vector2(301, 119),
	&"action_4": Vector2(231, 150), &"action_5": Vector2(238, 116), &"action_6": Vector2(270, 92), PAUSE: Vector2(160, 14),
}

var _labels := {}
var _icons := {} ## ação: "shot", "hit" ou "dash". Os que não têm levam o nome escrito.
var _first := {}
var _fingers := {} # dedo: ação
var _board := Node2D.new()


func _ready() -> void:
	layer = 5
	for item: Dictionary in Settings.controls.actions:
		_labels[StringName(item.action)] = item.label
	_choose_icons()
	_spread()
	get_viewport().size_changed.connect(_spread)
	_board.draw.connect(_draw_buttons)
	add_child(_board)
	visible = OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")


## Num ecrã mais largo, os da direita continuam encostados à direita.
func _spread() -> void:
	var more := Wide.extra(self)
	for action: StringName in places:
		if not _first.has(action):
			_first[action] = places[action]
		var place: Vector2 = _first[action]
		places[action] = place + Vector2(more if place.x > 200.0 else more / 2.0 if action == PAUSE else 0.0, 0.0)
	_board.queue_redraw()


## Um desenho por cada tipo de movimento. Se houver dois do mesmo tipo, só o primeiro o leva.
func _choose_icons() -> void:
	var player: Player = get_tree().get_first_node_in_group("player")
	for move in player.moves if player else []:
		var icon := ""
		for effect in move.effects:
			if effect.projectile:
				icon = "shot"
				break
			icon = "hit" if effect.hits else "dash" if effect.moves and icon == "" else icon
		if icon and icon not in _icons.values():
			_icons[move.action] = icon


func _notification(what: int) -> void:
	if what == NOTIFICATION_PAUSED or what == NOTIFICATION_EXIT_TREE:
		for finger: int in _fingers.keys():
			_hold(finger, &"")


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		visible = true
		_hold(event.index, _under(event.position) if event.pressed else &"")
	elif event is InputEventScreenDrag and _fingers.has(event.index):
		_hold(event.index, _under(event.position))


## O botão mais perto do dedo, com alguma folga à volta.
func _under(point: Vector2) -> StringName:
	var best := &""
	var distance := RADIUS * 1.5
	for action: StringName in places:
		if _labels.has(action) and point.distance_to(places[action]) < distance:
			distance = point.distance_to(places[action])
			best = action
	return best


func _hold(finger: int, action: StringName) -> void:
	var before: StringName = _fingers.get(finger, &"")
	if action:
		_fingers[finger] = action
	else:
		_fingers.erase(finger)
	if action == before:
		return
	if before and before not in _fingers.values():
		Input.action_release(before)
	if action == PAUSE:
		get_tree().call_group.call_deferred("pause", "set_paused", true)
	elif action:
		Input.action_press(action)
	_board.queue_redraw()


func _draw_buttons() -> void:
	var font := ThemeDB.fallback_font
	for action: StringName in places:
		if not _labels.has(action):
			continue
		var center: Vector2 = places[action]
		var radius := 9.0 if action == PAUSE else RADIUS
		_board.draw_circle(center, radius, PRESSED if action in _fingers.values() else FILL)
		_board.draw_arc(center, radius, 0.0, TAU, 32, LINE, 1.0)
		match action:
			&"move_left", &"move_right", &"jump":
				var turn := Vector2.LEFT if action == &"move_left" else Vector2.RIGHT if action == &"move_right" else Vector2.UP
				_board.draw_colored_polygon([center + turn * 7.0, center - turn * 4.0 + turn.orthogonal() * 6.0, center - turn * 4.0 - turn.orthogonal() * 6.0], LINE)
			PAUSE:
				_board.draw_rect(Rect2(center - Vector2(3.5, 4), Vector2(2.5, 8)), LINE)
				_board.draw_rect(Rect2(center + Vector2(1, -4), Vector2(2.5, 8)), LINE)
			_ when _icons.has(action):
				_draw_icon(_icons[action], center)
			_:
				var size := 8
				while size > 4 and font.get_string_size(_labels[action], HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > RADIUS * 1.8:
					size -= 1
				_board.draw_string(font, center + Vector2(-RADIUS, size * 0.35), _labels[action], HORIZONTAL_ALIGNMENT_CENTER, RADIUS * 2.0, size, Color(LINE, 1.0))


func _draw_icon(icon: String, center: Vector2) -> void:
	var ink := Color(LINE, 0.85)
	match icon:
		"shot":
			_board.draw_circle(center + Vector2(4, 0), 3.5, ink)
			for line: Vector2 in [Vector2(-8, -3), Vector2(-9, 0), Vector2(-8, 3)]:
				_board.draw_line(center + line, center + Vector2(-2, line.y), ink, 1.5)
		"hit":
			for step in 3:
				_board.draw_arc(center + Vector2(-9, 5), 7.0 + step * 4.0, -1.25, 0.25, 12, ink, 2.0)
		"dash":
			for step in 3:
				var tip := center + Vector2(-3 + step * 5, 0)
				_board.draw_polyline([tip + Vector2(-4, -5), tip, tip + Vector2(-4, 5)], ink, 2.0)
