class_name SoundBank
extends Resource
## Que som toca em cada momento. Cada um é {"stream": som, "volume": 0 a 2}.

@export var sounds: Dictionary = {}
@export_range(0.0, 1.0) var master := 1.0
@export_range(0.0, 1.0) var music := 0.6
@export_range(0.0, 1.0) var effects := 0.8
