class_name SoundBank
extends Resource
## Que som toca em cada momento. Cada um é {"stream": som, "volume": 0 a 2, "bus": "SFX" ou "UI"}.
## Os três volumes passam ainda pelo geral.

@export var sounds: Dictionary = {}
@export_range(0.0, 1.0) var master := 1.0
@export_range(0.0, 1.0) var music := 0.6
@export_range(0.0, 1.0) var sfx := 0.8
@export_range(0.0, 1.0) var ui := 0.8
