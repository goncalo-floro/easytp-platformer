@tool
class_name Ground
extends StaticBody3D
## O chão, visto de cima: cada letra é a altura de um quadrado (1 a 9, e depois a = 10, b = 11...). Um ponto é vazio, e ~ é água.
## Muda as linhas em rows e vê logo o resultado no editor.

const LETTERS := "0123456789abcdefghijklmnopqrstuvwxyz"
const VOID := -100

@export var rows: PackedStringArray = []:
	set(value):
		rows = value
		_build()
@export var scenery: Scenery:
	set(value):
		scenery = value
		_build()


func _ready() -> void:
	_build()


## A altura do chão num quadrado, ou VOID.
func height(x: int, z: int) -> int:
	if z < 0 or z >= rows.size() or x < 0 or x >= rows[z].length():
		return VOID
	var found := LETTERS.find(rows[z][x])
	return found if found >= 0 else VOID


func is_water(at: Vector3) -> bool:
	var x := roundi(at.x)
	var z := roundi(at.z)
	return z >= 0 and z < rows.size() and x >= 0 and x < rows[z].length() and rows[z][x] == "~"


func _build() -> void:
	if not is_inside_tree() or not scenery:
		return
	for child in get_children(true):
		child.free()
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var wet := SurfaceTool.new()
	wet.begin(Mesh.PRIMITIVE_TRIANGLES)
	var has_water := false
	for z in rows.size():
		for x in rows[z].length():
			if rows[z][x] == "~":
				has_water = true
				_quad(wet, [Vector3(x - 0.5, 0.55, z - 0.5), Vector3(x + 0.5, 0.55, z - 0.5), Vector3(x + 0.5, 0.55, z + 0.5), Vector3(x - 0.5, 0.55, z + 0.5)], Vector3.UP, [scenery.water])
				continue
			var top := height(x, z)
			if top == VOID:
				continue
			_quad(tool, [Vector3(x - 0.5, top, z - 0.5), Vector3(x + 0.5, top, z - 0.5), Vector3(x + 0.5, top, z + 0.5), Vector3(x - 0.5, top, z + 0.5)], Vector3.UP, [scenery.ground if (x + z) % 2 else scenery.ground2])
			for way: Vector2i in [Vector2i.UP, Vector2i.DOWN, Vector2i.LEFT, Vector2i.RIGHT]:
				_side(tool, x, z, top, way)
			_tuft(tool, x, z, top)
	_show(tool.commit())
	if has_water:
		_show(wet.commit(), true)
	_collide()


func _side(tool: SurfaceTool, x: int, z: int, top: int, way: Vector2i) -> void:
	var beside := height(x + way.x, z + way.y)
	if beside >= top:
		return
	var low := float(beside) if beside != VOID else -1.2
	var normal := Vector3(way.x, 0, way.y)
	var across := Vector3(-way.y, 0, way.x) * 0.5
	var middle := Vector3(x, 0, z) + normal * 0.5
	var lip := top - 0.22
	for band: Array in [[float(top), lip, scenery.ground2.darkened(0.06), scenery.ground2.darkened(0.06)], [lip, low, scenery.side, scenery.deep if beside == VOID else scenery.side.darkened(0.12)]]:
		_quad(tool, [middle - across + Vector3.UP * band[0], middle + across + Vector3.UP * band[0], middle + across + Vector3.UP * band[1], middle - across + Vector3.UP * band[1]], normal, [band[2], band[2], band[3], band[3]])


## Erva aqui e ali, sempre nos mesmos sítios.
func _tuft(tool: SurfaceTool, x: int, z: int, top: int) -> void:
	var chance := (x * 7919 + z * 104729) % 11
	if chance > 2:
		return
	for i in 3:
		var at := Vector3(x + (chance - 1) * 0.25 + i * 0.09 - 0.1, top, z + (i % 2) * 0.12 - 0.2 + chance * 0.15)
		for normal: Vector3 in [Vector3.BACK, Vector3.FORWARD]:
			tool.set_normal(Vector3.UP)
			tool.set_color(scenery.ground2.darkened(0.16))
			for point: Vector3 in [Vector3(-0.04, 0, 0), Vector3((i - 1) * 0.05, 0.2 + i % 2 * 0.06, 0), Vector3(0.04, 0, 0)]:
				tool.add_vertex(at + (point if normal == Vector3.BACK else Vector3(-point.x, point.y, point.z)))


func _quad(tool: SurfaceTool, corners: Array, normal: Vector3, colors: Array) -> void:
	for i: int in [0, 1, 2, 0, 2, 3]:
		tool.set_normal(normal)
		tool.set_color(colors[i % colors.size()])
		tool.add_vertex(corners[i])


func _show(mesh: Mesh, water := false) -> void:
	var paint := StandardMaterial3D.new()
	paint.vertex_color_use_as_albedo = true
	paint.vertex_color_is_srgb = true
	paint.roughness = 0.25 if water else 0.95
	paint.cull_mode = BaseMaterial3D.CULL_DISABLED
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = paint
	add_child(node, false, Node.INTERNAL_MODE_FRONT)


## Junta quadrados da mesma altura em caixas grandes: são menos, e não se tropeça entre elas.
func _collide() -> void:
	var done := {}
	for z in rows.size():
		for x in rows[z].length():
			var top := height(x, z)
			if top == VOID or done.has(Vector2i(x, z)):
				continue
			var wide := 1
			while height(x + wide, z) == top and not done.has(Vector2i(x + wide, z)):
				wide += 1
			var deep := 1
			while range(wide).all(func(i: int) -> bool: return height(x + i, z + deep) == top and not done.has(Vector2i(x + i, z + deep))):
				deep += 1
			for i in wide:
				for j in deep:
					done[Vector2i(x + i, z + j)] = true
			var shape := BoxShape3D.new()
			shape.size = Vector3(wide, top + 1.2, deep)
			var node := CollisionShape3D.new()
			node.shape = shape
			node.position = Vector3(x + (wide - 1) / 2.0, (top - 1.2) / 2.0, z + (deep - 1) / 2.0)
			add_child(node, false, Node.INTERNAL_MODE_FRONT)
