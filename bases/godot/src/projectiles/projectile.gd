class_name Projectile
extends Area2D
## Uma coisa disparada por um movimento.

@export var speed := 12.0 ## Quadrados por segundo.
@export var angle := 0.0 ## Graus para cima.
@export var gravity_scale := 0.0 ## 0 vai a direito, 1 cai como o boneco.
@export var lifetime := 1.5 ## Segundos até desaparecer.
@export var pierces := false ## Se atravessa quem atinge.
@export var bounces := 0 ## Vezes que ressalta no chão e nas paredes.
@export var spin := 0.0 ## Voltas por segundo.
@export var size := 1.0
@export var impact: Impact
@export var trail: PackedScene ## As partículas que deixa para trás.

var velocity := Vector2.ZERO
var _targets := ""
var _facing := 1.0


func launch(facing: float, targets: String, layer: int) -> void:
	_facing = facing
	_targets = targets
	collision_mask = layer | 1
	velocity = Vector2(cos(deg_to_rad(angle)) * facing, -sin(deg_to_rad(angle))) * speed * 16.0


func _ready() -> void:
	$Sprite.scale = Vector2.ONE * size
	$Sprite.flip_h = _facing < 0.0
	$Sprite.play(&"idle")
	body_entered.connect(_on_body_entered)
	Particles.trail(trail, self)


func _physics_process(delta: float) -> void:
	velocity.y += 700.0 * gravity_scale * delta
	$Sprite.rotation += TAU * spin * _facing * delta
	if bounces > 0:
		var query := PhysicsRayQueryParameters2D.create(global_position, global_position + velocity * delta + velocity.normalized() * 4.0, 1)
		var wall := get_world_2d().direct_space_state.intersect_ray(query)
		if wall:
			bounces -= 1
			velocity = velocity.bounce(wall.normal)
			return
	position += velocity * delta
	lifetime -= delta
	if lifetime <= 0.0:
		queue_free()


func _on_body_entered(body: Node2D) -> void:
	if body is Actor:
		if not body.is_in_group(_targets) or not body.receive(impact, global_position - velocity):
			return
		Sound.play("hit")
		Particles.burst("hit", global_position, _facing)
		if pierces:
			return
	elif bounces > 0:
		return
	queue_free()
