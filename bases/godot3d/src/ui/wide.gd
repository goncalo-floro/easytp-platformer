class_name Wide
extends RefCounted
## Os ecrãs desenham-se para 320 por 180. Num telemóvel comprido há mais largura, e isto reparte-a.


## Quantos pontos há a mais.
static func extra(node: Node) -> float:
	return maxf(node.get_viewport().get_visible_rect().size.x - 320.0, 0.0)


## O que enche o ecrã cresce. O resto fica ao meio ou, com sides, cada coisa encostada ao seu lado.
static func fit(layer: Node, sides := false) -> void:
	var more := extra(layer)
	for node: Node in layer.get_children():
		var item := node as Control
		if not item:
			continue
		if not item.has_meta("place"):
			item.set_meta("place", Rect2(item.offset_left, 0.0, item.offset_right - item.offset_left, 0.0))
		var place: Rect2 = item.get_meta("place")
		if place.size.x >= 320.0:
			item.offset_right = item.offset_left + place.size.x + more
			continue
		var middle := place.get_center().x
		var move := more / 2.0
		if sides and middle < 120.0:
			move = 0.0
		elif sides and middle > 200.0:
			move = more
		item.offset_left = place.position.x + move
		item.offset_right = place.end.x + move


## Acerta já, e outra vez sempre que a janela mudar.
static func follow(layer: Node, sides := false) -> void:
	fit(layer, sides)
	layer.get_viewport().size_changed.connect(func() -> void:
		if is_instance_valid(layer) and layer.is_inside_tree():
			fit(layer, sides))
