class_name StormRing
extends Node3D
## Shrinking safe zone with a translucent storm wall and phase clock.

signal phase_changed(phase: int)
signal ring_closed

const WAITS := [38.0, 30.0, 26.0, 22.0, 18.0]
const RADII := [155.0, 105.0, 64.0, 34.0, 14.0, 0.0]

var center := Vector2.ZERO
var radius := 155.0
var next_center := Vector2.ZERO
var next_radius := 105.0
var phase := 0
var time_left: float = WAITS[0]
var shrinking := false
var active := false
var move_speed := 6.0
var damage_per_sec := 4.0
var ring: MeshInstance3D
var rng := RandomNumberGenerator.new()

func _ready() -> void:
    rng.seed = 20261228
    var mesh := CylinderMesh.new()
    mesh.top_radius = 1.0
    mesh.bottom_radius = 1.0
    mesh.height = 280.0
    mesh.radial_segments = 64
    mesh.rings = 1
    mesh.cap_top = false
    mesh.cap_bottom = false
    ring = MeshInstance3D.new()
    ring.mesh = mesh
    ring.material_override = MaterialLibrary.storm_material()
    ring.position.y = 110.0
    ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(ring)
    _update_ring()
    set_process(false)

func start() -> void:
    active = true
    set_process(true)

func _process(delta: float) -> void:
    if not active:
        return
    if shrinking:
        radius = move_toward(radius, next_radius, move_speed * delta)
        center = center.move_toward(next_center, move_speed * delta)
        if radius <= next_radius + 0.05:
            radius = next_radius
            center = next_center
            shrinking = false
            phase += 1
            phase_changed.emit(phase)
            if phase >= RADII.size() - 1:
                time_left = 0.0
                active = false
                ring_closed.emit()
            else:
                time_left = WAITS[mini(phase, WAITS.size() - 1)]
                _prepare_next()
    else:
        time_left -= delta
        if time_left <= 0.0:
            shrinking = true
            time_left = 0.0
    damage_per_sec = 4.0 + phase * 2.5
    _update_ring()

func _prepare_next() -> void:
    var target_r: float = RADII[mini(phase + 1, RADII.size() - 1)]
    var max_shift := maxf(0.0, radius - target_r)
    var ang := rng.randf() * TAU
    var dist := rng.randf() * max_shift * 0.65
    next_center = center + Vector2(cos(ang), sin(ang)) * dist
    next_radius = target_r
    var span := radius - next_radius
    move_speed = maxf(1.5, span / maxf(12.0, WAITS[mini(phase, WAITS.size() - 1)] * 0.8))

func _update_ring() -> void:
    if ring == null:
        return
    ring.position.x = center.x
    ring.position.z = center.y
    ring.scale = Vector3(maxf(0.1, radius), 1.0, maxf(0.1, radius))

func is_safe(pos: Vector3) -> bool:
    return Vector2(pos.x, pos.z).distance_to(center) <= radius

func damage_at(pos: Vector3) -> float:
    if is_safe(pos):
        return 0.0
    return damage_per_sec

func time_text() -> String:
    if not active:
        return "CLOSED"
    if shrinking:
        return "SHRINKING"
    var t := maxf(0.0, time_left)
    return "%d:%02d" % [int(t) / 60, int(t) % 60]

func phase_text() -> String:
    return "PHASE %d" % mini(phase + 1, RADII.size() - 1)
