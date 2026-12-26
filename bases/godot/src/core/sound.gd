extends Node
## Toca os sons de sounds.tres pelo nome: Sound.play("coin")
## Há três faixas, Music, SFX e UI, e todas passam pela principal, Master. Vê-as em baixo, no separador Audio do Godot.

var bank: SoundBank = load("res://src/core/sounds.tres")
var _music := AudioStreamPlayer.new()


func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	_music.bus = "Music"
	add_child(_music)


func play(event: String) -> void:
	var sound: Dictionary = bank.sounds.get(event, {})
	play_stream(sound.get("stream"), sound.get("volume", 1.0), sound.get("bus", "SFX"))


## Um exemplo de uma faixa, para se ouvir o volume ao mudá-lo.
func sample(bus: String) -> void:
	for event: String in bank.sounds:
		if bus in ["Master", bank.sounds[event].get("bus", "SFX")]:
			return play(event)


func play_stream(stream: AudioStream, volume := 1.0, bus := "SFX") -> void:
	if not stream:
		return
	var player := AudioStreamPlayer.new()
	player.stream = stream
	player.volume_db = linear_to_db(maxf(volume, 0.0001))
	player.bus = bus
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
