extends CharacterBody2D
## O que todos os inimigos têm em comum. Um inimigo novo começa por:
##     extends "res://src/characters/enemies/enemy.gd"
## e escreve em move() como se mexe. Precisa dos nós Sprite, Shape e Hitbox, como no walker.tscn.

@export var speed := 28.0 ## Pontos por segundo.
@export var can_be_stomped := true ## Se morre quando lhe saltam em cima.
@export var animation_speed := 6.0

var direction := -1.0
var dead := false

var _clock := 0.0

@onready var sprite: Sprite2D = $Sprite


func _physics_process(delta: float) -> void:
	_clock += delta
	if dead:
		velocity.y += 700.0 * delta
		position += velocity * delta
		return
	move(delta)
	sprite.flip_h = direction > 0.0
	sprite.frame = int(_clock * animation_speed) % sprite.hframes
	for body in $Hitbox.get_overlapping_bodies():
		if body.is_in_group("player"):
			_touch(body)


## Para cada inimigo escrever à sua maneira.
func move(_delta: float) -> void:
	pass


func _touch(player: Node2D) -> void:
	if can_be_stomped and player.is_stomping(global_position.y):
		player.bounce()
		die()
	else:
		player.hurt(global_position)


func die() -> void:
	dead = true
	Sound.play("stomp")
	sprite.flip_v = true
	velocity = Vector2(0.0, -120.0)
	await get_tree().create_timer(1.0).timeout
	queue_free()
