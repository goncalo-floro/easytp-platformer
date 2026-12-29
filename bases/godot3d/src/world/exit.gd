class_name Exit
extends Area3D
## A saída. Fica fechada enquanto houver um boss vivo.

@export var destination := -1 ## O nível para onde leva: -1 é o seguinte, e 0 acaba o jogo.

var _used := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	($Figure as Figure).animate(delta)
	visible = not _closed()


func _closed() -> bool:
	return get_tree().get_nodes_in_group("bosses").any(func(boss: Enemy) -> bool: return not boss.dead)


func _physics_process(_delta: float) -> void: # para o caso de já se estar aqui quando o boss cai
	for body in get_overlapping_bodies():
		_on_body_entered(body)


func _on_body_entered(body: Node3D) -> void:
	if _used or _closed() or not body is Player or body.dead:
		return
	_used = true
	Sound.play("exit")
	Burst.at(self, global_position + Vector3.UP * 1.5, Color("#ffd95a"), 24, 6.0)
	body.win()
	await get_tree().create_timer(1.1).timeout
	Game.leave_level(destination)
