class_name Levels
extends CanvasLayer
## Escolher por que nível se começa, entre aqueles a que já se chegou. Aparece ao carregar em Jogar.

const ROW := 7
const SIDE := 32.0

var _before: Control
var _title := Label.new()


func _ready() -> void:
	layer = 20
	process_mode = PROCESS_MODE_ALWAYS
	add_to_group("overlay")
	_before = get_viewport().gui_get_focus_owner()
	var theme: Theme = load("res://src/ui/theme.tres")
	var shade := ColorRect.new()
	shade.color = Color(0.1, 0.075, 0.14, 0.94)
	shade.size = Vector2(320, 180)
	add_child(shade)
	_title.theme = theme
	_title.add_theme_font_size_override("font_size", 14)
	_title.add_theme_color_override("font_outline_color", Color("#2b2238"))
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_title.clip_text = true
	_title.position = Vector2(20, 14)
	_title.size = Vector2(280, 20)
	add_child(_title)
	var scroll := ScrollContainer.new()
	scroll.follow_focus = true
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.theme = theme
	add_child(scroll)
	var grid := GridContainer.new()
	var count := Game.count_levels()
	grid.columns = mini(count, ROW)
	scroll.add_child(grid)
	var wide := grid.columns * (SIDE + 4.0) - 4.0
	scroll.position = Vector2(160.0 - wide / 2.0, 46)
	scroll.size = Vector2(wide + (8.0 if count > ROW * 3 else 0.0), 100)
	for number in range(1, count + 1):
		var button := _button(str(number), "level %d" % number)
		button.custom_minimum_size = Vector2(SIDE, 24)
		button.disabled = number > Game.reached()
		button.focus_mode = Control.FOCUS_NONE if button.disabled else Control.FOCUS_ALL
		button.focus_entered.connect(func() -> void: _title.text = "%d. %s" % [number, Game.title_of(number)])
		grid.add_child(button)
	var back := _button("<", "")
	back.theme = theme
	back.position = Vector2(12, 146)
	back.size = Vector2(28, 22)
	back.pressed.connect(close)
	add_child(back)
	Wide.follow(self)
	(grid.get_child(Game.reached() - 1) as Button).grab_focus.call_deferred()


func _button(text: String, action: String) -> Button:
	var button: Button = load("res://src/ui/choice.gd").new()
	button.text = text
	button.action = action
	return button


func close() -> void:
	if _before and is_instance_valid(_before):
		_before.grab_focus()
	queue_free()


func _input(event: InputEvent) -> void:
	if event.is_action_pressed("pause"):
		get_viewport().set_input_as_handled()
		close()
