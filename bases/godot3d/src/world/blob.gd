class_name Blob
extends MeshInstance3D
## A sombra redonda por baixo de quem salta: diz onde se vai cair.

const FAR := 14.0


func _init(size := 0.8) -> void:
	var disc := CylinderMesh.new()
	disc.top_radius = size / 2.0
	disc.bottom_radius = size / 2.0
	disc.height = 0.01
	disc.rings = 1
	disc.radial_segments = 16
	mesh = disc
	var paint := StandardMaterial3D.new()
	paint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	paint.albedo_color = Color(0.08, 0.05, 0.14, 0.4)
	material_override = paint
	cast_shadow = SHADOW_CASTING_SETTING_OFF
	top_level = true


func _physics_process(_delta: float) -> void:
	var from: Vector3 = (get_parent() as Node3D).global_position + Vector3.UP * 0.3
	var hit := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + Vector3.DOWN * FAR, 1))
	visible = not hit.is_empty()
	if visible:
		global_position = hit.position + Vector3.UP * 0.03
		scale = Vector3.ONE * (1.0 - 0.5 * from.distance_to(hit.position) / FAR)
