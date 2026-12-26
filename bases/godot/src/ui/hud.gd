extends CanvasLayer
## Os corações e as moedas, em cima do ecrã.

const HEART := preload("res://assets/sprites/heart.png")


func _ready() -> void:
	Game.changed.connect(_update)
	_update()


func _update() -> void:
	$Coins.text = str(Game.coins)
	var hearts := $Hearts.get_children()
	for i in maxi(Game.lives, hearts.size()):
		if i >= hearts.size():
			var heart := TextureRect.new()
			heart.texture = HEART
			$Hearts.add_child(heart)
		else:
			hearts[i].visible = i < Game.lives
