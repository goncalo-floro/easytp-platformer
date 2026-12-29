class_name Scenery
extends Resource
## As cores de um mundo, e o que há à volta dele.

enum Around { SEA, CLOUDS, LAND }
const DEPTHS: Array[float] = [0.52, -3.0, -7.0] ## A altura do mar, das nuvens e da terra lá em baixo.

@export var ground := Color("#72c24e")
@export var ground2 := Color("#66b545")
@export var side := Color("#9a6540")
@export var deep := Color("#5e3d33")
@export var water := Color("#4fb7dd")
@export var sky_top := Color("#5db7e8")
@export var sky_low := Color("#cdf0ea")
@export var hills := Color("#5ba487")
@export var sun := Color("#fff3d6")
@export var around := Around.SEA ## O que se vê até ao horizonte, e onde se cai.
