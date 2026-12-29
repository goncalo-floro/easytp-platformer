class_name SkyView
extends Node3D
## O céu, os montes ao longe, as nuvens e o sol de um mundo. Anda atrás da câmara.

var scenery: Scenery


func _ready() -> void:
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = scenery.sky_low
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = scenery.sky_low.lerp(Color.WHITE, 0.5)
	# Num telemóvel não há sombras, para o jogo ser leve. Com elas, este motor soma a luz do sol de outra maneira, e fica mais clara.
	var shadows := not DisplayServer.is_touchscreen_available()
	environment.ambient_light_energy = 0.36 if shadows else 0.4
	var holder := WorldEnvironment.new()
	holder.environment = environment
	add_child(holder)
	var sun := DirectionalLight3D.new()
	sun.light_color = scenery.sun
	sun.light_energy = 0.19 if shadows else 0.68
	sun.rotation_degrees = Vector3(-55, -35, 0)
	sun.shadow_enabled = shadows
	sun.shadow_blur = 1.5
	sun.directional_shadow_max_distance = 45.0
	add_child(sun)
	_dome()
	_far()


func _process(_delta: float) -> void:
	var camera := get_viewport().get_camera_3d()
	if camera:
		global_position = Vector3(camera.global_position.x, 0.0, camera.global_position.z)


func _flat(color := Color.WHITE) -> StandardMaterial3D:
	var paint := StandardMaterial3D.new()
	paint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.albedo_color = color
	paint.cull_mode = BaseMaterial3D.CULL_DISABLED
	return paint


func _add(mesh: Mesh, paint: Material, at: Vector3, size: Vector3) -> void:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = paint
	node.position = at
	node.scale = size
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)


## Uma cúpula que vai de uma cor à outra.
func _dome() -> void:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings: Array[Array] = [[-60.0, scenery.sky_low], [6.0, scenery.sky_low], [45.0, scenery.sky_low.lerp(scenery.sky_top, 0.55)], [90.0, scenery.sky_top]]
	for ring in rings.size() - 1:
		for i in 24:
			var points: Array = []
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(1, 1), Vector2i(0, 0), Vector2i(1, 1), Vector2i(0, 1)]:
				var up := deg_to_rad(rings[ring + corner.y][0])
				var around := TAU * (i + corner.x) / 24.0
				tool.set_color(rings[ring + corner.y][1])
				tool.add_vertex(Vector3(cos(around) * cos(up), sin(up), sin(around) * cos(up)) * 180.0)
	var paint := _flat()
	paint.vertex_color_use_as_albedo = true
	paint.vertex_color_is_srgb = true
	_add(tool.commit(), paint, Vector3.ZERO, Vector3.ONE)


func _far() -> void:
	var ball := SphereMesh.new()
	ball.radial_segments = 32
	ball.rings = 16
	var random := RandomNumberGenerator.new()
	random.seed = 7
	var near := _flat(scenery.hills.lerp(scenery.sky_low, 0.3))
	var distant := _flat(scenery.hills.lerp(scenery.sky_low, 0.6))
	for i in 26:
		var around := TAU * i / 26.0
		var back := i % 2 == 0
		var far := 150.0 if back else 125.0
		_add(ball, distant if back else near, Vector3(cos(around) * far, -14.0, sin(around) * far), Vector3(74, random.randf_range(44, 64) if back else random.randf_range(34, 46), 74))
	var cloud := _flat(Color(1, 1, 1).lerp(scenery.sky_low, 0.2))
	for i in 11:
		var around := random.randf() * TAU
		var at := Vector3(cos(around) * 105.0, random.randf_range(30, 62), sin(around) * 105.0)
		for j in 3:
			_add(ball, cloud, at + Vector3(-sin(around), 0, cos(around)) * (j - 1) * 6.0, Vector3(11, 5.0 if j == 1 else 3.4, 11))
