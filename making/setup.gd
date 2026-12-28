extends SceneTree
## Escreve o project.godot e o tiles.tres, com o próprio Godot. Ver making/setup.sh


func key(code: Key) -> InputEventKey:
	var event := InputEventKey.new()
	event.physical_keycode = code
	return event


func button(index: JoyButton) -> InputEventJoypadButton:
	var event := InputEventJoypadButton.new()
	event.button_index = index
	return event


func stick(axis: JoyAxis, value: float) -> InputEventJoypadMotion:
	var event := InputEventJoypadMotion.new()
	event.axis = axis
	event.axis_value = value
	return event


func _init() -> void:
	var actions := {
		"move_left": [key(KEY_LEFT), key(KEY_A), button(JOY_BUTTON_DPAD_LEFT), stick(JOY_AXIS_LEFT_X, -1.0)],
		"move_right": [key(KEY_RIGHT), key(KEY_D), button(JOY_BUTTON_DPAD_RIGHT), stick(JOY_AXIS_LEFT_X, 1.0)],
		"jump": [key(KEY_SPACE), key(KEY_W), key(KEY_UP), button(JOY_BUTTON_A)],
		"action_1": [key(KEY_J), button(JOY_BUTTON_X)],
		"action_2": [key(KEY_K), button(JOY_BUTTON_Y)],
		"action_3": [key(KEY_L), button(JOY_BUTTON_B)],
		"action_4": [key(KEY_U), button(JOY_BUTTON_LEFT_SHOULDER)],
		"action_5": [key(KEY_I), button(JOY_BUTTON_RIGHT_SHOULDER)],
		"action_6": [key(KEY_O), button(JOY_BUTTON_BACK)],
		"pause": [key(KEY_ESCAPE), key(KEY_P), button(JOY_BUTTON_START)],
	}
	var settings := {
		"application/config/name": "NAME", "application/config/description": "ABOUT",
		"application/run/main_scene": "res://src/ui/main.tscn", "application/config/icon": "res://assets/icon.png",
		"application/config/features": PackedStringArray(["4.3", "GL Compatibility"]),
		"autoload/Settings": "*res://src/core/settings.gd", "autoload/Sound": "*res://src/core/sound.gd", "autoload/Game": "*res://src/core/game.gd",
		"audio/buses/default_bus_layout": "res://src/core/audio_buses.tres",
		"display/window/size/viewport_width": 320, "display/window/size/viewport_height": 180,
		"display/window/size/window_width_override": 1280, "display/window/size/window_height_override": 720,
		"display/window/stretch/mode": "canvas_items", "display/window/stretch/aspect": "keep_height", # num ecrã mais comprido vê-se mais nível
		 "display/window/handheld/orientation": 4, "rendering/textures/vram_compression/import_etc2_astc": true,
		"layer_names/2d_physics/layer_1": "world", "layer_names/2d_physics/layer_2": "player", "layer_names/2d_physics/layer_3": "enemies", "layer_names/2d_physics/layer_4": "objects",
		"rendering/textures/canvas_textures/default_texture_filter": 0, "rendering/2d/snap/snap_2d_transforms_to_pixel": true,
		"importer_defaults/texture": {"mipmaps/generate": true}, # para as imagens grandes com arte suave
		"rendering/renderer/rendering_method": "gl_compatibility", "rendering/renderer/rendering_method.mobile": "gl_compatibility",
	}
	for name in actions:
		settings["input/" + name] = {"deadzone": 0.3, "events": actions[name]}
	for name in settings:
		ProjectSettings.set_setting(name, settings[name])
	ProjectSettings.save_custom("res://out.godot")

	var tiles := TileSet.new()
	tiles.tile_size = Vector2i(16, 16)
	tiles.add_physics_layer()
	tiles.set_physics_layer_collision_layer(0, 1)
	tiles.set_physics_layer_collision_mask(0, 0)
	tiles.add_terrain_set()
	tiles.set_terrain_set_mode(0, TileSet.TERRAIN_MODE_MATCH_SIDES)
	tiles.add_terrain(0)
	tiles.set_terrain_name(0, 0, "Ground")
	tiles.set_terrain_color(0, 0, Color(0.45, 0.75, 0.36))
	var atlas := TileSetAtlasSource.new()
	atlas.texture = load("res://assets/sprites/tiles.png")
	atlas.texture_region_size = Vector2i(16, 16)
	tiles.add_source(atlas, 0)
	var sides := {1: TileSet.CELL_NEIGHBOR_TOP_SIDE, 2: TileSet.CELL_NEIGHBOR_RIGHT_SIDE, 4: TileSet.CELL_NEIGHBOR_BOTTOM_SIDE, 8: TileSet.CELL_NEIGHBOR_LEFT_SIDE}
	for i in 24:
		var place := Vector2i(i % 4, i / 4)
		atlas.create_tile(place)
		var data := atlas.get_tile_data(place, 0)
		if i < 16:
			data.add_collision_polygon(0)
			data.set_collision_polygon_points(0, 0, PackedVector2Array([Vector2(-8, -8), Vector2(8, -8), Vector2(8, 8), Vector2(-8, 8)]))
			data.terrain_set = 0
			data.terrain = 0
			for side in sides:
				if i & side:
					data.set_terrain_peering_bit(sides[side], 0)
		elif i < 20:
			data.add_collision_polygon(0)
			data.set_collision_polygon_points(0, 0, PackedVector2Array([Vector2(-8, -8), Vector2(8, -8), Vector2(8, -3), Vector2(-8, -3)]))
			data.set_collision_polygon_one_way(0, 0, true)
	ResourceSaver.save(tiles, "res://out.tres")
	quit()
