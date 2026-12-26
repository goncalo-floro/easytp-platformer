extends Node
## Toca sons e música pelo nome do ficheiro: Sound.play("coin")

const SOUNDS := "res://assets/sounds/%s.wav"
const MUSIC := "res://assets/music/%s.ogg"

var _music := AudioStreamPlayer.new()


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	_music.volume_db = -10.0
	add_child(_music)


func play(sound: String) -> void:
	var player := AudioStreamPlayer.new()
	player.stream = load(SOUNDS % sound)
	player.volume_db = -6.0
	player.finished.connect(player.queue_free)
	add_child(player)
	player.play()


## Continua a mesma música se já estiver a tocar.
func play_music(song: String) -> void:
	var stream: AudioStreamOggVorbis = load(MUSIC % song)
	if _music.stream == stream and _music.playing:
		return
	stream.loop = true
	_music.stream = stream
	_music.play()
