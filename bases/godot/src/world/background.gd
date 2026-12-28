extends CanvasLayer
## O fundo: um céu parado e duas imagens que andam mais devagar do que o nível.

@export var sky: Texture2D
@export var far: Texture2D
@export var near: Texture2D


func _ready() -> void:
	Wide.follow(self)
	$Sky.texture = sky
	for part: Array in [[$Far, far], [$Near, near]]:
		if part[1]:
			part[0].get_node("Image").texture = part[1]
			part[0].repeat_size.x = part[1].get_width()
			part[0].get_node("Image").position.y = 180.0 - part[1].get_height()
