extends Node
## Guarda as vidas, as moedas e o nível em que se está. Chama-se em qualquer sítio com Game.

signal changed

const START_LIVES := int({{lives}})
const LEVEL := "res://src/levels/level_%d.tscn"
const MENU := "res://src/ui/menu.tscn"
const END := "res://src/ui/end.tscn"

var lives := START_LIVES
var coins := 0
var level := 1
var won := false

var _coins_before_level := 0


func start() -> void:
	coins = 0
	go_to_level(1)


## Recomeça o nível onde se perdeu.
func retry() -> void:
	coins = _coins_before_level
	go_to_level(level)


## Cada nível começa com as vidas todas.
func go_to_level(number: int) -> void:
	level = number
	lives = START_LIVES
	_coins_before_level = coins
	_open(LEVEL % number)


func has_level(number: int) -> bool:
	return ResourceLoader.exists(LEVEL % number)


func finish_level() -> void:
	if has_level(level + 1):
		go_to_level(level + 1)
	else:
		_finish(true)


func add_coin() -> void:
	coins += 1
	changed.emit()


## Tira uma vida. Devolve false se já não houver mais.
func lose_life() -> bool:
	lives -= 1
	changed.emit()
	return lives > 0


func game_over() -> void:
	_finish(false)


func open_menu() -> void:
	_open(MENU)


func _finish(victory: bool) -> void:
	won = victory
	_open(END)


func _open(scene: String) -> void:
	get_tree().paused = false
	get_tree().change_scene_to_file.call_deferred(scene)
