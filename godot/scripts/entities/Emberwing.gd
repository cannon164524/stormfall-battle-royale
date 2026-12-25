class_name Emberwing
extends StaticBody3D
## Caldera boss: circles the summit inside a volumetric ember fog and drops
## burning feathers. Shooting it down drops mythic loot.

signal died(boss)

const M = preload("res://scripts/core/MaterialLibrary.gd")
const ML = preload("res://scripts/core/ModelLibrary.gd")

var hp := 650.0
var max_hp := 650.0
var alive := true
var t := 0.0
var center := Vector3(0, 47, 0)
var radius := 44.0
var match_ref = null
var body: Node3D
var wing_l: Node3D
var wing_r: Node3D
var fog: FogVolume
var drop_cd := 2.0
var boss_name := "EMBERWING"

func _ready() -> void:
    add_to_group("boss")
    collision_layer = 2
    collision_mask = 0
    var shape := CollisionShape3D.new()
    var sphere := SphereShape3D.new()
    sphere.radius = 4.2
    shape.shape = sphere
    add_child(shape)
    body = Node3D.new()
    add_child(body)
    # The Emberwing is a real dragon model with its own texture; the model
    # faces +Z, so it is turned to face -Z where the flight path points.
    var dragon := ML.spawn("res://assets/models/map/low-poly-orange-dragon.glb", 5.4)
    if dragon != null:
        dragon.rotation.y = PI
        body.add_child(dragon)
    var aura := OmniLight3D.new()
    aura.light_color = Color("#ff8a4a")
    aura.light_energy = 1.2
    aura.omni_range = 26.0
    body.add_child(aura)
    # Volumetric fog volume attached to the boss (Godot FogVolume).
    fog = FogVolume.new()
    fog.shape = RenderingServer.FOG_VOLUME_SHAPE_ELLIPSOID
    fog.size = Vector3(30, 12, 30)
    var fm := FogMaterial.new()
    fm.density = 0.09
    fm.albedo = Color("#ff9a5a")
    fm.emission = Color("#ff5a2a")
    fm.height_falloff = 0.4
    fm.edge_fade = 0.35
    fog.material = fm
    add_child(fog)

func setup(match_node) -> void:
    match_ref = match_node

func _process(delta: float) -> void:
    if not alive:
        return
    t += delta
    var ang := t * 0.32
    global_position = center + Vector3(cos(ang) * radius, sin(t * 0.8) * 3.2, sin(ang) * radius)
    rotation.y = -ang + PI
    if body:
        body.rotation.z = sin(t * 1.3) * 0.14
        body.position.y = sin(t * 4.2) * 0.25
    drop_cd -= delta
    if drop_cd <= 0.0:
        drop_cd = 2.6
        var player = get_tree().get_first_node_in_group("player")
        if player and player.alive and player.global_position.distance_to(global_position) < 60 and match_ref and match_ref.has_method("spawn_fire_patch"):
            var target_pos: Vector3 = player.global_position
            match_ref.spawn_fire_patch(Vector3(target_pos.x, CalderaIsland.elevation(Vector2(target_pos.x, target_pos.z)), target_pos.z), 4.2, 6.0)

func take_damage(amount: float, from) -> void:
    if not alive:
        return
    hp -= amount
    if hp <= 0.0:
        hp = 0.0
        alive = false
        AudioManager.play_sfx("victory", -8.0)
        died.emit(self)
        if match_ref and match_ref.has_method("on_boss_died"):
            match_ref.on_boss_died(self)
        queue_free()
