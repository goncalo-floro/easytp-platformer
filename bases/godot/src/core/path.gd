class_name Path
extends RefCounted
## Vai e volta entre o sítio de partida e outro.


## Onde está ao fim de time segundos, a partir do ponto de partida.
static func back_and_forth(travel: Vector2, speed: float, pause: float, time: float) -> Vector2:
	if travel == Vector2.ZERO or speed <= 0.0:
		return Vector2.ZERO
	var one_way := travel.length() / speed
	var moment := fposmod(time, 2.0 * (one_way + pause))
	if moment > one_way + pause:
		return travel * (1.0 - clampf((moment - one_way - pause) / one_way, 0.0, 1.0))
	return travel * clampf(moment / one_way, 0.0, 1.0)
