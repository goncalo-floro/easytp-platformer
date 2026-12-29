@tool
class_name Figure
extends Node3D
## Um boneco ou uma coisa, feito das formas de figures.tres ou de um modelo .glb. A frente é +z.

@export var kind := "": ## O nome em src/core/figures.tres.
	set(value):
		kind = value
		_dirty()
@export_file("*.glb") var model := "": ## Um modelo teu, em vez das formas.
	set(value):
		model = value
		_dirty()
@export var tall := 0.0 ## A altura com que o modelo fica, em quadrados. Com 0, fica como a pessoa o fez.
@export var stretch := Vector3.ONE ## Só para plataformas: a largura e o fundo, em quadrados.

const LIGHT := Color(1.6, 1.6, 1.6)

static var _bank: Dictionary = {}
static var _paints := {}
static var _shapes := {}

var time := randf() * 9.0
var lit := true: ## A luz de um ponto de controlo.
	set(value):
		lit = value
		_paint_light()
var _parts := {} ## nome: [[nó, posição, rotação]]
var _player: AnimationPlayer
var _flash := 0.0


func _dirty() -> void:
	if is_inside_tree():
		rebuild()


func _ready() -> void:
	rebuild()


func rebuild() -> void:
	for child in get_children():
		child.free()
	_parts.clear()
	_player = null
	if model and _load_model():
		return
	if _bank.is_empty() or Engine.is_editor_hint():
		_bank = (load("res://src/core/figures.tres") as Figures).parts
	for part: Array in _bank.get(kind, []):
		var node := MeshInstance3D.new()
		node.mesh = _shape(part[0])
		node.material_override = _paint(part[1])
		node.position = Vector3(part[2], part[3], part[4]) * Vector3(stretch.x, 1.0, stretch.z)
		var tag: String = part[8] if part.size() > 8 else ""
		if part.size() > 9:
			node.rotation_degrees.z = part[9]
		if part.size() > 10:
			node.rotation_degrees.y = part[10]
		if part[0] == "disc":
			node.rotation_degrees.x = 90.0
			node.scale = Vector3(part[5], part[7], part[6])
		else:
			node.scale = Vector3(part[5], part[6], part[7]) * Vector3(stretch.x, 1.0, stretch.z)
		add_child(node)
		if tag:
			_parts.get_or_add(tag, []).append([node, node.position, node.rotation])


static func _shape(shape: String) -> Mesh:
	if _shapes.has(shape):
		return _shapes[shape]
	var mesh: PrimitiveMesh
	match shape:
		"ball":
			mesh = SphereMesh.new()
			mesh.radial_segments = 20
			mesh.rings = 10
		"box":
			mesh = BoxMesh.new()
		_:
			mesh = CylinderMesh.new()
			mesh.height = 1.0
			mesh.top_radius = 0.0 if shape == "cone" else 0.5
			mesh.bottom_radius = 0.5
			mesh.radial_segments = 18
			mesh.rings = 1
	_shapes[shape] = mesh
	return mesh


## O mesmo material para a mesma cor, para o jogo ser leve.
static func _paint(color: Color) -> StandardMaterial3D:
	if not _paints.has(color):
		var paint := StandardMaterial3D.new()
		paint.albedo_color = color
		paint.roughness = 0.8
		_paints[color] = paint
	return _paints[color]


func _load_model() -> bool:
	var scene: Node
	if ResourceLoader.exists(model):
		scene = (load(model) as PackedScene).instantiate()
	elif FileAccess.file_exists(model): # no jogo já pronto, o modelo vai tal como a pessoa o deu
		var document := GLTFDocument.new()
		var state := GLTFState.new()
		if document.append_from_buffer(FileAccess.get_file_as_bytes(model), "", state) == OK:
			scene = document.generate_scene(state)
	if not scene:
		push_warning("Não consegui abrir " + model)
		return false
	add_child(scene)
	if tall > 0.0 and scene is Node3D:
		_fit(scene)
	var players := scene.find_children("*", "AnimationPlayer", true, false)
	_player = players[0] if players else null
	return true


## Põe o modelo com a altura certa, os pés no 0 e ao meio, seja qual for o tamanho com que foi feito.
func _fit(scene: Node3D) -> void:
	var whole := AABB()
	var found := false
	for node: MeshInstance3D in scene.find_children("*", "MeshInstance3D", true, false) + ([scene] if scene is MeshInstance3D else []):
		if not node.mesh:
			continue
		var place := Transform3D()
		var skeleton := node.get_node_or_null(node.skeleton) as Skeleton3D
		var up: Node = node
		if skeleton and node.skin and node.skin.get_bind_count(): # um boneco com ossos: quem manda no sítio são eles
			var bone := node.skin.get_bind_bone(0)
			if bone < 0:
				bone = skeleton.find_bone(node.skin.get_bind_name(0))
			place = skeleton.get_bone_global_rest(maxi(bone, 0)) * node.skin.get_bind_pose(0)
			up = skeleton
		while up != self and up:
			if up is Node3D:
				place = (up as Node3D).transform * place
			up = up.get_parent()
		var box := place * node.get_aabb()
		whole = whole.merge(box) if found else box
		found = true
	if not found or whole.size.y < 0.0001:
		return
	var k := tall / whole.size.y
	var middle := whole.get_center()
	scene.transform = Transform3D(Basis().scaled(Vector3.ONE * k), Vector3(-middle.x, -whole.position.y, -middle.z) * k) * scene.transform


## Toca a animação do modelo cujo nome tenha uma destas palavras.
func _play_model(words: Array) -> void:
	for word: String in words:
		var best := "" # o nome mais curto é o mais simples: Idle, e não 2H_Melee_Idle
		for title in _player.get_animation_list():
			if word in title.to_lower() and (not best or title.length() < best.length()):
				best = title
		if best:
			if _player.current_animation != best:
				_player.get_animation(best).loop_mode = Animation.LOOP_LINEAR
				_player.play(best, 0.15)
			return


func flash() -> void:
	_flash = 0.12


func _paint_light() -> void:
	for item: Array in _parts.get("light", []):
		var paint := StandardMaterial3D.new()
		paint.albedo_color = Color("#ffd95a") if lit else Color("#8c93a8")
		paint.emission_enabled = lit
		paint.emission = Color("#ffb52e")
		item[0].material_override = paint


## Mexe as pernas, os braços e o resto. speed vai de 0 a 1.
func animate(delta: float, speed := 0.0, on_floor := true, rising := false) -> void:
	time += delta
	if _flash > 0.0:
		_flash -= delta
		visible = _flash <= 0.0 or fmod(_flash, 0.06) < 0.03
	if _player:
		if not on_floor:
			_play_model(["jump", "fall", "idle"] if rising else ["fall", "jump", "idle"])
		else:
			_play_model(["run", "walk", "move"] if speed > 0.1 else ["idle", "stand"])
		return
	var step := sin(time * 13.0) * speed
	_turn("left", Vector3(0, maxf(step, 0.0) * 0.12, step * 0.2), Vector3.ZERO)
	_turn("right", Vector3(0, maxf(-step, 0.0) * 0.12, -step * 0.2), Vector3.ZERO)
	var up := 0.0 if on_floor else 0.28
	_turn("arm_left", Vector3(0, up, -step * 0.2), Vector3.ZERO)
	_turn("arm_right", Vector3(0, up, step * 0.2), Vector3.ZERO)
	_turn("head", Vector3(0, absf(step) * 0.05 + sin(time * 2.5) * 0.012, 0), Vector3.ZERO)
	_turn("tail", Vector3(sin(time * 5.0) * 0.06, 0, 0), Vector3.ZERO)
	_turn("spin", Vector3.ZERO, Vector3.ZERO)
	var flap := sin(time * 22.0) * 0.5
	for item: Array in _parts.get("wing_left", []):
		item[0].rotation.z = item[2].z - flap
		item[0].position.y = item[1].y + absf(item[1].x) * flap
	for item: Array in _parts.get("wing_right", []):
		item[0].rotation.z = item[2].z + flap
		item[0].position.y = item[1].y + absf(item[1].x) * flap
	for item: Array in _parts.get("flame", []):
		item[0].position = item[1] + Vector3(sin(time * 9.0) * 0.02, sin(time * 13.0) * 0.03, 0)
	for item: Array in _parts.get("wave", []):
		item[0].rotation.y = sin(time * 3.0) * 0.25


func _turn(part: String, move: Vector3, turn: Vector3) -> void:
	for item: Array in _parts.get(part, []):
		item[0].position = item[1] + move
		item[0].rotation = item[2] + turn
