extends Node
## Toca os sons de sounds.tres pelo nome: Sound.play("coin")

var bank: SoundBank = load("res://src/core/sounds.tres")
var _music := AudioStreamPlayer.new()


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	_music.bus = "Music"
	add_child(_music)


func play(event: String) -> void:
	var sound: Dictionary = bank.sounds.get(event, {})
	play_stream(sound.get("stream"), sound.get("volume", 1.0))


func play_stream(stream: AudioStream, volume := 1.0) -> void:
	if not stream:
		return
	var player := AudioStreamPlayer.new()
	player.stream = stream
	player.volume_db = linear_to_db(maxf(volume, 0.0001))
	player.bus = "Effects"
	player.finished.connect(player.queue_free)
	add_child(player)
	player.play()


## Continua a mesma música se já estiver a tocar. Sem música, para a que estiver.
func play_music(stream: AudioStream, volume := 1.0) -> void:
	_music.volume_db = linear_to_db(maxf(volume, 0.0001))
	if _music.stream == stream and _music.playing:
		return
	_music.stop()
	_music.stream = stream
	if stream:
		if stream is AudioStreamWAV:
			stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
			stream.loop_end = int(stream.get_length() * stream.mix_rate)
		else:
			stream.loop = true
		_music.play()
