extends Button
## Um botão de menu. O texto vem de texts.gd, e muda de cor quando está escolhido com as teclas.

@export var text_key := ""


func _ready() -> void:
	if text_key:
		text = Texts.say(text_key)
	mouse_entered.connect(grab_focus)
	focus_entered.connect(_paint.bind("hover"))
	focus_exited.connect(_paint.bind(""))


func _paint(style: String) -> void:
	if style:
		add_theme_stylebox_override("normal", get_theme_stylebox(style))
	else:
		remove_theme_stylebox_override("normal")
