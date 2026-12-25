class_name Emberwing
extends StaticBody3D
## Caldera boss: circles the summit inside a volumetric ember fog and drops
## burning feathers. Shooting it down drops mythic loot.

signal died(boss)

const M = preload("res://scripts/core/MaterialLibrary.gd")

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
    var hide := M.character_material(Color("#3a2638"), Color("#ff8a3d"))
    hide.emission_enabled = true
    hide.emission = Color("#ff5a2a")
    hide.emission_energy_multiplier = 0.45
    var torso := MeshInstance3D.new()
    var torso_mesh := BoxMesh.new()
    torso_mesh.size = Vector3(2.2, 1.4, 4.6)
    torso.mesh = torso_mesh
    torso.material_override = hide
    body.add_child(torso)
    var head := MeshInstance3D.new()
    var head_mesh := BoxMesh.new()
    head_mesh.size = Vector3(1.4, 1.1, 1.7)
    head.mesh = head_mesh
    head.position = Vector3(0, 0.25, -3.0)
    head.material_override = hide
    body.add_child(head)
    for sx in [-1.0, 1.0]:
        var eye := MeshInstance3D.new()
        var eye_mesh := BoxMesh.new()
        eye_mesh.size = Vector3(0.22, 0.18, 0.18)
        eye.mesh = eye_mesh
        eye.position = Vector3(0.42 * sx, 0.5, -3.85)
        eye.material_override = M.emissive(Color("#ffe14a"), 5.0)
        body.add_child(eye)
        var wing := Node3D.new()
        wing.position = Vector3(1.0 * sx, 0.4, 0.4)
        body.add_child(wing)
        var wing_mesh := MeshInstance3D.new()
        var wing_box := BoxMesh.new()
        wing_box.size = Vector3(7.4, 0.16, 2.8)
        wing_mesh.mesh = wing_box
        wing_mesh.position = Vector3(3.7 * sx, 0, 0.2)
        wing_mesh.material_override = M.foliage_material(Color("#5b2c44"))
        wing_mesh.material_override.emission_enabled = true
        wing_mesh.material_override.emission = Color("#ff6a2a")
        wing_mesh.material_override.emission_energy_multiplier = 0.5
        wing.add_child(wing_mesh)
        if sx < 0:
            wing_l = wing
        else:
            wing_r = wing
    var tail := MeshInstance3D.new()
    var tail_mesh := BoxMesh.new()
    tail_mesh.size = Vector3(0.7, 0.5, 3.2)
    tail.mesh = tail_mesh
    tail.position = Vector3(0, 0.1, 3.2)
    tail.material_override = hide
    body.add_child(tail)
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
    if wing_l and wing_r:
        var flap := sin(t * 4.2) * 0.38
        wing_l.rotation.z = flap
        wing_r.rotation.z = -flap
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
