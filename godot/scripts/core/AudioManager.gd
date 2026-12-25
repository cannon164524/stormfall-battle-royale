extends Node
## Small pooled sound player. Missing audio files are skipped quietly so the
## project boots before tools/sync-godot-assets.mjs has copied assets.

const POOL_SIZE := 10

var _players: Array[AudioStreamPlayer] = []
var _next := 0
var _cache: Dictionary = {}

func _ready() -> void:
    process_mode = Node.PROCESS_MODE_ALWAYS
    for i in POOL_SIZE:
        var p := AudioStreamPlayer.new()
        add_child(p)
        _players.append(p)
    _apply_volume()

func _apply_volume() -> void:
    var db := -80.0
    if Settings.master_volume > 0.001:
        db = linear_to_db(Settings.master_volume)
    for p in _players:
        p.volume_db = db

func _stream(name: String) -> AudioStream:
    if _cache.has(name):
        return _cache[name]
    var path := "res://assets/audio/%s.wav" % name
    var stream: AudioStream = null
    if ResourceLoader.exists(path):
        stream = load(path)
    _cache[name] = stream
    return stream

func play_sfx(name: String, volume_db: float = 0.0, pitch: float = 1.0) -> void:
    var stream := _stream(name)
    if stream == null:
        return
    var p := _players[_next]
    _next = (_next + 1) % POOL_SIZE
    p.stream = stream
    p.volume_db = (-80.0 if Settings.master_volume <= 0.001 else linear_to_db(Settings.master_volume)) + volume_db
    p.pitch_scale = pitch
    p.play()

func play_ui(name: String = "ui-click") -> void:
    play_sfx(name, -8.0)
