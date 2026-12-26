extends Node
## Guarda os corações, as moedas e o nível em que se está, e muda de ecrã. Chama-se em qualquer sítio com Game.

signal changed

const LEVEL := "res://src/levels/level_%d.tscn"
const SCREEN := "res://src/ui/%s.tscn"

var health := 0
var max_health := 0
var coins := 0
var level := 1
var level_name := ""

var _coins_before_level := 0


func has_level(number: int) -> bool:
	return ResourceLoader.exists(LEVEL % number)


func go_to_level(number: int) -> void:
	level = number
	_coins_before_level = coins
	_open(LEVEL % number)


## Para onde leva uma saída: um nível, 0 para o fim do jogo, ou -1 para o nível seguinte.
func leave_level(destination: int) -> void:
	var next := level + 1 if destination < 0 else destination
	if next > 0 and has_level(next):
		go_to_level(next)
	else:
		_open(SCREEN % "won")


func add_coin() -> void:
	coins += 1
	changed.emit()


func set_health(now: int, most: int) -> void:
	health = now
	max_health = most
	changed.emit()


func game_over() -> void:
	_open(SCREEN % "lost")


## O que os botões dos ecrãs podem fazer.
func do(action: String) -> void:
	match action:
		"play":
			coins = 0
			go_to_level(1)
		"retry":
			coins = _coins_before_level
			go_to_level(level)
		"menu":
			_open(SCREEN % "main")
		"options", "controls":
			get_tree().root.add_child(load(SCREEN % action).instantiate())
		"resume":
			get_tree().call_group("pause", "set_paused", false)
		"quit":
			get_tree().quit()


func _open(scene: String) -> void:
	get_tree().paused = false
	get_tree().call_group("overlay", "queue_free")
	get_tree().change_scene_to_file.call_deferred(scene)
