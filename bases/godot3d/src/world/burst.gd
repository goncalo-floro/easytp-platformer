class_name Burst
extends CPUParticles3D
## Bocadinhos que saltam: ao apanhar uma moeda, bater ou cair.


static func at(node: Node, place: Vector3, color: Color, count := 10, force := 3.5) -> void:
	var burst := Burst.new()
	burst.one_shot = true
	burst.explosiveness = 1.0
	burst.amount = count
	burst.lifetime = 0.55
	burst.direction = Vector3.UP
	burst.spread = 100.0
	burst.initial_velocity_min = force * 0.5
	burst.initial_velocity_max = force
	burst.gravity = Vector3(0, -9, 0)
	var shape := BoxMesh.new()
	shape.size = Vector3.ONE * 0.13
	var paint := StandardMaterial3D.new()
	paint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.albedo_color = color
	shape.material = paint
	burst.mesh = shape
	var curve := Curve.new()
	curve.add_point(Vector2(0, 1))
	curve.add_point(Vector2(1, 0))
	burst.scale_amount_curve = curve
	burst.finished.connect(burst.queue_free)
	node.get_tree().current_scene.add_child(burst)
	burst.global_position = place
	burst.emitting = true
