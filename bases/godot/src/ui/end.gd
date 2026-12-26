extends CanvasLayer
## O ecrã do fim, para quando se ganha e para quando se perde.


func _ready() -> void:
	$Box/Title.text = Texts.say("won" if Game.won else "lost")
	$Box/Coins.text = Texts.say("one_coin") if Game.coins == 1 else Texts.say("coins") % Game.coins
	$Box/Again.text = Texts.say("again" if Game.won else "retry")
	$Box/Again.pressed.connect(Game.start if Game.won else Game.retry)
	$Box/Menu.pressed.connect(Game.open_menu)
	$Box/Again.grab_focus()
