class_name SkyView
extends Node3D
## O céu, o sol e o que se vê até ao horizonte: mar, nuvens ou terra. Anda atrás da câmara, por isso nunca se chega ao fim.

const EDGE := 178.0 ## Até onde vai o que está à volta. Lá já tem a cor do céu.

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
	_surround()
	_ridge(168.0, 0.72, 5)
	_ridge(140.0, 0.45, 11)
	_clouds()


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


## O chão do mundo, à volta dos níveis: um disco que ao longe fica da cor do céu.
func _surround() -> void:
	var disc := PlaneMesh.new()
	disc.size = Vector2(EDGE, EDGE) * 2.0
	var high := Scenery.DEPTHS[scenery.around]
	_add(disc, water_paint(scenery), Vector3(0, high, 0), Vector3.ONE)
	if scenery.around == Scenery.Around.SEA:
		return
	# Nuvens fofas, ou montes de terra: ficam no sítio, para se ver que se anda
	var random := RandomNumberGenerator.new()
	random.seed = 3
	var clouds := scenery.around == Scenery.Around.CLOUDS
	var bumps := MultiMesh.new()
	bumps.transform_format = MultiMesh.TRANSFORM_3D
	var ball := SphereMesh.new()
	ball.radial_segments = 20
	ball.rings = 10
	bumps.mesh = ball
	bumps.instance_count = 190
	for i in bumps.instance_count:
		var far := sqrt(random.randf()) * 130.0
		var around := random.randf() * TAU
		var wide := random.randf_range(6.0, 15.0) * (1.0 + far / 130.0)
		var tall := wide * (random.randf_range(0.24, 0.42) if clouds else random.randf_range(0.05, 0.13))
		var at := Vector3(8.0 + cos(around) * far, high - tall * (0.05 if clouds else 0.2), 8.0 + sin(around) * far)
		bumps.set_instance_transform(i, Transform3D(Basis().scaled(Vector3(wide, tall, wide * random.randf_range(0.7, 1.0))), at))
	var node := MultiMeshInstance3D.new()
	node.multimesh = bumps
	var tint := surround_color(scenery)
	node.material_override = _distant(Color.WHITE if clouds else tint.lightened(0.12), scenery.sky_low.lerp(scenery.hills, 0.3) if clouds else tint)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.top_level = true
	add_child(node)


func _distant(tint: Color, shade := Color.WHITE, ridge := 0.0) -> ShaderMaterial:
	var paint := ShaderMaterial.new()
	paint.shader = load("res://src/world/far.gdshader")
	paint.set_shader_parameter("tint", tint)
	paint.set_shader_parameter("shade", shade)
	paint.set_shader_parameter("haze", scenery.sky_low)
	paint.set_shader_parameter("ridge", ridge)
	return paint


static func surround_color(from: Scenery) -> Color:
	match from.around:
		Scenery.Around.CLOUDS:
			return from.sky_low.lerp(from.hills, 0.12)
		Scenery.Around.LAND:
			return from.ground2.lerp(from.side, 0.45)
	return from.water


## A tinta do mar. A água dos níveis usa a mesma, para não se ver onde um acaba e o outro começa.
static func water_paint(from: Scenery, pool := false) -> ShaderMaterial:
	var paint := ShaderMaterial.new()
	paint.shader = load("res://src/world/water.gdshader")
	paint.set_shader_parameter("water", from.water if pool else surround_color(from))
	paint.set_shader_parameter("haze", from.sky_low)
	paint.set_shader_parameter("waves", 1.0 if pool or from.around == Scenery.Around.SEA else 0.0)
	return paint


## Uma linha aos altos e baixos, sempre igual, que ao dar a volta se une ao começo. Vai mais ou menos de -0.6 a 0.6.
func _bumps(around: float, own: int) -> float:
	var high := 0.0
	for wave: Array in [[5, 0.26], [9, 0.2], [17, 0.12], [31, 0.07], [53, 0.04]]:
		high += sin(around * wave[0] + own * wave[0] * 1.7) * wave[1]
	return high


## Uma linha de montes ao longe, que em baixo se desfaz na cor do céu. No mar há menos, e parecem ilhas.
func _ridge(far: float, pale: float, own: int) -> void:
	var gap := 0.08 if scenery.around == Scenery.Around.SEA else -0.45
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var tops := PackedFloat32Array()
	var steps := 160
	for i in steps:
		var around := TAU * i / steps
		tops.append(maxf(0.0, _bumps(around, own) - gap) * far * 0.24)
	for i in steps:
		var ends: Array[Vector3] = []
		var highs: Array[float] = [tops[i], tops[(i + 1) % steps]]
		if highs[0] + highs[1] <= 0.0:
			continue
		for j in 2:
			var around := TAU * (i + j) / steps
			ends.append(Vector3(cos(around) * far, 0, sin(around) * far))
		var base := minf(Scenery.DEPTHS[scenery.around], 0.0) - 6.0
		for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(1, 1), Vector2i(0, 0), Vector2i(1, 1), Vector2i(0, 1)]:
			var top := highs[corner.x] * corner.y
			tool.add_vertex(ends[corner.x] + Vector3.UP * (top if corner.y else base))
	_add(tool.commit(), _distant(scenery.hills.lerp(scenery.sky_low, pale), Color.WHITE, 16.0), Vector3.ZERO, Vector3.ONE)


func _clouds() -> void:
	var ball := SphereMesh.new()
	ball.radial_segments = 24
	ball.rings = 12
	var random := RandomNumberGenerator.new()
	random.seed = 7
	var cloud := _flat(Color.WHITE.lerp(scenery.sky_low, 0.2))
	for i in 12:
		var around := TAU * (i + random.randf() * 0.7) / 12.0
		var at := Vector3(cos(around) * 125.0, random.randf_range(26, 66), sin(around) * 125.0)
		var size := random.randf_range(0.7, 1.3)
		for part: Array in [[-1.1, 0.0, 9.0, 4.0], [0.0, 1.2, 12.0, 7.0], [1.0, 0.2, 10.0, 5.0], [0.1, -0.6, 22.0, 3.4]]:
			_add(ball, cloud, at + (Vector3(-sin(around), 0, cos(around)) * part[0] * 6.0 + Vector3.UP * part[1]) * size, Vector3(part[2], part[3], part[2]) * size)
