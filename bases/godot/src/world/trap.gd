class_name Trap
extends Area2D
## Uma armadilha. O que faz está em impact: dano, atordoar, prender ou tornar lento.

@export var impact: Impact
@export var hits_enemies := false
@export var travel := Vector2.ZERO ## Até onde vai, a partir de onde está.
@export var speed := 3.0 ## Quadrados por segundo.
@export var time_on := 0.0 ## Segundos ligada. Com 0 está sempre ligada.
@export var time_off := 1.0 ## Segundos desligada.
@export var delay := 0.0 ## Segundos de atraso, para várias não ligarem ao mesmo tempo.
@export var closes := false ## Se fecha quando apanha alguém.
@export var reopens := 3.0 ## Segundos até abrir outra vez.
@export var sound: AudioStream

var _time := 0.0
var _closed := 0.0

@onready var _home := position


func _ready() -> void:
	_time = delay
	_show(true)


func _physics_process(delta: float) -> void:
	_time += delta
	position = _home + Path.back_and_forth(travel, speed * 16.0, 0.0, _time)
	_closed = maxf(_closed - delta, 0.0)
	var on := _closed <= 0.0 and (time_on <= 0.0 or fposmod(_time, time_on + time_off) < time_on)
	_show(on)
	if not on:
		return
	for body in get_overlapping_bodies():
		if body is Actor and (body is Player or hits_enemies):
			_catch(body)


func _catch(body: Actor) -> void:
	# Só faz barulho quando apanha, e não enquanto a pessoa lá está.
	var fresh: bool = impact.damage > 0 or body.slowed <= 0.0 and body.stunned <= 0.0 and body.rooted <= 0.0
	if not body.receive(impact, global_position):
		return
	if fresh:
		if sound:
			Sound.play_stream(sound)
		else:
			Sound.play("trap")
		Particles.burst("trap", Particles.middle(body), body.facing)
	if closes:
		_closed = reopens


func _show(on: bool) -> void:
	var sprite: AnimatedSprite2D = $Sprite
	var wanted := &"idle" if on or not sprite.sprite_frames.has_animation(&"off") else &"off"
	if sprite.animation != wanted or not sprite.is_playing():
		sprite.play(wanted)
