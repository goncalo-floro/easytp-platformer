class_name Mover
extends RefCounted
## Vai e volta entre dois sítios.

var _from: Vector3
var _travel: Vector3
var _speed: float
var _pause: float
var _way := 0.0
var _ahead := true
var _wait := 0.0


func _init(from: Vector3, travel: Vector3, speed: float, pause := 0.0) -> void:
	_from = from
	_travel = travel
	_speed = speed
	_pause = pause


func next(delta: float) -> Vector3:
	var length := _travel.length()
	if length == 0.0:
		return _from
	if _wait > 0.0:
		_wait -= delta
	else:
		_way = move_toward(_way, length if _ahead else 0.0, _speed * delta)
		if _way == (length if _ahead else 0.0):
			_ahead = not _ahead
			_wait = _pause
	return _from + _travel * _way / length
