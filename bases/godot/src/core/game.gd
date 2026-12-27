extends Node
## Guarda os corações, as moedas e o nível em que se está, e muda de ecrã. Chama-se em qualquer sítio com Game.

signal changed

const LEVEL := "res://src/levels/level_%d.tscn"
const SCREEN := "res://src/ui/%s.tscn"
const SAVE := "user://progress.cfg"

var health := 0
var max_health := 0
var coins := 0
var level := 1
var level_name := ""

var checkpoint := "" ## O nome do último ponto de controlo deste nível.
var taken: Array[String] = [] ## As moedas que já se apanharam neste nível.
var boss: Enemy ## O boss que está à vista.

var _coins_before_level := 0
var _at_checkpoint := {} ## O que se tinha ao tocar no ponto de controlo.


func has_level(number: int) -> bool:
	return ResourceLoader.exists(LEVEL % number)


func go_to_level(number: int) -> void:
	level = number
	_coins_before_level = coins
	checkpoint = ""
	taken.clear()
	_at_checkpoint = {}
	if number > 1:
		_save()
	_open(LEVEL % number)


func reach_checkpoint(point: String) -> void:
	checkpoint = point
	_at_checkpoint = {"point": point, "coins": coins, "taken": taken.duplicate()}
	_save()


## Volta ao último ponto de controlo ou, se não houver, ao princípio do nível.
func _retry() -> void:
	if not _at_checkpoint:
		coins = _coins_before_level
		return go_to_level(level)
	checkpoint = _at_checkpoint.point
	coins = _at_checkpoint.coins
	taken.assign(_at_checkpoint.taken)
	_open(LEVEL % level)


## Para onde leva uma saída: um nível, 0 para o fim do jogo, ou -1 para o nível seguinte.
func leave_level(destination: int) -> void:
	var next := level + 1 if destination < 0 else destination
	if next > 0 and has_level(next):
		go_to_level(next)
	else:
		DirAccess.remove_absolute(SAVE)
		_open(SCREEN % "won")


func add_coin(coin: String) -> void:
	coins += 1
	taken.append(coin)
	changed.emit()


func set_health(now: int, most: int) -> void:
	health = now
	max_health = most
	changed.emit()


func meet_boss(enemy: Enemy) -> void:
	if boss != enemy:
		boss = enemy
		changed.emit()


# ---------- guardar o progresso ----------
## Guarda-se sozinho ao chegar a um nível novo e a cada ponto de controlo.
func _save() -> void:
	var saved := ConfigFile.new()
	saved.set_value("progress", "game", ProjectSettings.get_setting("application/config/name"))
	saved.set_value("progress", "level", level)
	saved.set_value("progress", "coins", _coins_before_level)
	saved.set_value("progress", "checkpoint", _at_checkpoint)
	saved.save(SAVE)


func has_progress() -> bool:
	var saved := ConfigFile.new()
	# Na web, dois jogos do mesmo sítio partilham os ficheiros: só conta o que for deste.
	return saved.load(SAVE) == OK and saved.get_value("progress", "game", "") == ProjectSettings.get_setting("application/config/name") and has_level(saved.get_value("progress", "level", 0))


func _continue() -> void:
	if not has_progress():
		return
	var saved := ConfigFile.new()
	saved.load(SAVE)
	level = saved.get_value("progress", "level")
	_coins_before_level = saved.get_value("progress", "coins", 0)
	_at_checkpoint = saved.get_value("progress", "checkpoint", {})
	checkpoint = ""
	taken.clear()
	_retry()


func game_over() -> void:
	_open(SCREEN % "lost")


## O que os botões dos ecrãs podem fazer.
func do(action: String) -> void:
	match action:
		"play":
			coins = 0
			go_to_level(1)
		"continue":
			_continue()
		"retry":
			_retry()
		"restart":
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
	boss = null
	get_tree().paused = false
	get_tree().call_group("overlay", "queue_free")
	get_tree().change_scene_to_file.call_deferred(scene)
