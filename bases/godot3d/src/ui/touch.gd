class_name Touch
extends CanvasLayer
## Jogar com os dedos: à esquerda anda-se, à direita estão os botões, e arrastar no resto do ecrã roda a câmara.

const RADIUS := 14.0
const STICK := 24.0
const FILL := Color(1.0, 0.96, 0.85, 0.45)
const PRESSED := Color(1.0, 0.85, 0.35, 0.7)
const LINE := Color(0.17, 0.13, 0.22, 0.6)
const SMALL: Array[StringName] = [&"pause", &"view"] ## Os de cima, mais pequenos.
const MOVES: Array[StringName] = [&"move_left", &"move_right", &"move_up", &"move_down"]

## Onde fica cada botão, no ecrã de 320 por 180.
var places := {&"jump": Vector2(296, 152), &"action_1": Vector2(262, 160), &"action_2": Vector2(300, 118), &"pause": Vector2(160, 14), &"view": Vector2(186, 14)}

var _center := Vector2(40, 142)
var _stick := Vector2.ZERO
var _fingers := {} ## dedo: "stick", "camera" ou o nome de um botão
var _board := Node2D.new()


func _ready() -> void:
	layer = 5
	var known := Settings.controls.actions.map(func(item: Dictionary) -> StringName: return StringName(item.action))
	for action: StringName in places.keys():
		if action not in known:
			places.erase(action)
	var more := Wide.extra(self)
	for action: StringName in places:
		places[action].x += more / 2.0 if action in SMALL else more
	_board.draw.connect(_draw_buttons)
	add_child(_board)
	visible = OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")


func _notification(what: int) -> void:
	if what == NOTIFICATION_PAUSED or what == NOTIFICATION_EXIT_TREE:
		for finger: int in _fingers.keys():
			_lift(finger)


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		visible = true
		if event.pressed:
			_press(event.index, event.position)
		else:
			_lift(event.index)
	elif event is InputEventScreenDrag:
		match _fingers.get(event.index, ""):
			"stick":
				_move(event.position)
			"camera":
				var player: Player = get_tree().get_first_node_in_group("player")
				if player:
					player.camera.turn(event.relative * 0.018)


func _press(finger: int, at: Vector2) -> void:
	for action: StringName in places:
		if at.distance_to(places[action]) < (12.0 if action in SMALL else RADIUS * 1.5):
			_fingers[finger] = action
			if action == &"pause":
				get_tree().call_group.call_deferred("pause", "set_paused", true)
			elif action == &"view":
				var player: Player = get_tree().get_first_node_in_group("player")
				if player:
					player.camera.switch_view()
			else:
				Input.action_press(action)
			_board.queue_redraw()
			return
	if at.x < 120.0 and at.y > 60.0:
		_fingers[finger] = "stick"
		_center = Vector2(clampf(at.x, 30.0, 120.0), clampf(at.y, 60.0, 150.0))
		_move(at)
	else:
		_fingers[finger] = "camera"


func _lift(finger: int) -> void:
	var held: Variant = _fingers.get(finger, "")
	_fingers.erase(finger)
	if held is StringName and held not in SMALL:
		Input.action_release(held)
	elif held is String and held == "stick":
		_stick = Vector2.ZERO
		for action in MOVES:
			Input.action_release(action)
	_board.queue_redraw()


func _move(at: Vector2) -> void:
	_stick = ((at - _center) / STICK).limit_length(1.0)
	var strength := [-_stick.x, _stick.x, -_stick.y, _stick.y]
	for i in 4:
		if strength[i] > 0.0:
			Input.action_press(MOVES[i], strength[i])
		else:
			Input.action_release(MOVES[i])
	_board.queue_redraw()


func _draw_buttons() -> void:
	_board.draw_circle(_center, STICK, Color(FILL, 0.28))
	_board.draw_arc(_center, STICK, 0.0, TAU, 40, LINE, 1.0)
	_board.draw_circle(_center + _stick * STICK * 0.7, 11.0, PRESSED if _stick else FILL)
	for action: StringName in places:
		var center: Vector2 = places[action]
		var radius := 9.0 if action in SMALL else RADIUS
		_board.draw_circle(center, radius, PRESSED if action in _fingers.values() else FILL)
		_board.draw_arc(center, radius, 0.0, TAU, 32, LINE, 1.0)
		match action:
			&"jump":
				_board.draw_colored_polygon([center + Vector2(0, -7), center + Vector2(6, 4), center + Vector2(-6, 4)], LINE)
			&"pause":
				_board.draw_rect(Rect2(center - Vector2(3.5, 4), Vector2(2.5, 8)), LINE)
				_board.draw_rect(Rect2(center + Vector2(1, -4), Vector2(2.5, 8)), LINE)
			&"view": # um olho
				_board.draw_arc(center + Vector2(0, 4), 7.0, -2.5, -0.64, 12, LINE, 1.5)
				_board.draw_arc(center - Vector2(0, 4), 7.0, 0.64, 2.5, 12, LINE, 1.5)
				_board.draw_circle(center, 2.2, LINE)
			_:
				_draw_icon(action, center)


func _draw_icon(action: StringName, center: Vector2) -> void:
	var player: Player = get_tree().get_first_node_in_group("player")
	if player and player.dash_action == action:
		for step in 3:
			var tip := center + Vector2(-3 + step * 5, 0)
			_board.draw_polyline([tip + Vector2(-4, -5), tip, tip + Vector2(-4, 5)], Color(LINE, 0.85), 2.0)
	else:
		for step in 2:
			_board.draw_arc(center, 5.0 + step * 4.0, step * PI, step * PI + 4.4, 16, Color(LINE, 0.85), 2.0)
