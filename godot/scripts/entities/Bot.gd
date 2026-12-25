class_name BotCharacter
extends CharacterBody3D
## Simple Battle Royale bot: drops, roams, fights, takes storm damage.

signal died(bot)

const M = preload("res://scripts/core/MaterialLibrary.gd")
const ML = preload("res://scripts/core/ModelLibrary.gd")
const CHARACTER_DIR := "res://assets/models/characters/"
const CHARACTERS := ["low-poly-soldier", "samurai-warrior-character", "humanoid-robot", "anime-gamer-girl", "glossy-white-android-robot"]
const TINTS := [Color("#ff8a8a"), Color("#8ab8ff"), Color("#ffd27a"), Color("#9cf0b4"), Color("#d9a6ff"), Color("#ffb38a")]

var hp := 100.0
var max_hp := 100.0
var alive := true
var team := 1
var in_bus := true
var gliding := true
var target: Node3D = null
var match_ref = null
var state := "drop"
var fire_cd := 0.0
var think_t := 0.0
var move_target := Vector3.ZERO
var bot_name := "BOT"
var model: Node3D
var avatar: Node3D
var anim: AnimationPlayer
var anim_state := ""
var label: Label3D
var gun_mesh: Node3D
var rng := RandomNumberGenerator.new()
var drop_delay := 0.0
var has_dropped := false

func _ready() -> void:
    add_to_group("bots")
    collision_layer = 2
    collision_mask = 1 | 2
    floor_max_angle = deg_to_rad(48.0)
    var shape := CollisionShape3D.new()
    var capsule := CapsuleShape3D.new()
    capsule.radius = 0.38
    capsule.height = 1.8
    shape.shape = capsule
    shape.position.y = 0.9
    add_child(shape)
    _build_model()

func _build_model() -> void:
    model = Node3D.new()
    add_child(model)
    var body := Node3D.new()
    body.name = "Body"
    model.add_child(body)
    gun_mesh = Node3D.new()
    gun_mesh.position = Vector3(0.42, 1.22, -0.35)
    var gun_scene := ModelLibrary.scene("res://assets/models/scoria.glb")
    if gun_scene != null:
        var gun_inst = gun_scene.instantiate()
        if gun_inst is Node3D:
            gun_inst.rotation_degrees = Vector3(0, 180, 0)
            gun_inst.scale = Vector3(0.85, 0.85, 0.85)
            gun_mesh.add_child(gun_inst)
    body.add_child(gun_mesh)
    label = Label3D.new()
    label.text = bot_name
    label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
    label.no_depth_test = false
    label.visibility_range_end = 18
    label.fixed_size = true
    label.pixel_size = 0.0016
    label.font_size = 28
    label.modulate = Color("#ff8a8a")
    label.outline_size = 6
    label.outline_modulate = Color(0.05, 0.02, 0.04, 0.8)
    label.position = Vector3(0, 2.2, 0)
    model.add_child(label)

func _build_avatar(idx: int) -> void:
    var body := model.get_node_or_null("Body")
    if body == null:
        return
    var file: String = CHARACTERS[idx % CHARACTERS.size()]
    avatar = ML.spawn(CHARACTER_DIR + file + ".glb", 1.8)
    if avatar == null:
        return
    avatar.rotation.y = PI
    body.add_child(avatar)
    var tint: Color = TINTS[idx % TINTS.size()]
    ML.tint_model(avatar, Color(1.0, 0.92, 0.92).lerp(tint, 0.32))
    anim = ML.find_node_of(avatar, "AnimationPlayer") as AnimationPlayer
    _set_anim("idle")

func _set_anim(state: String) -> void:
    if anim == null or state == anim_state:
        return
    anim_state = state
    match state:
        "jog":
            ML.play_motion(anim, ["jog", "run", "sprint"], true, 0.2)
        "walk":
            ML.play_motion(anim, ["walk"], true, 0.2)
        _:
            ML.play_motion(anim, ["idle-a", "idle"], true, 0.25)

func setup(match_node, idx: int) -> void:
    match_ref = match_node
    bot_name = "BOT %02d" % (idx + 1)
    if label:
        label.text = bot_name
    rng.seed = hash(bot_name) + idx * 7919
    drop_delay = rng.randf_range(1.0, 18.0)
    move_target = global_position
    _build_avatar(idx)

func _physics_process(delta: float) -> void:
    if not alive:
        return
    if in_bus:
        return
    think_t -= delta
    fire_cd = maxf(0.0, fire_cd - delta)
    if think_t <= 0.0:
        think_t = rng.randf_range(0.6, 1.2)
        _think()
    var desired := Vector3.ZERO
    if gliding:
        desired = (move_target - global_position)
        desired.y = 0.0
        if desired.length() > 1.0:
            desired = desired.normalized() * 9.0
        velocity.x = desired.x
        velocity.z = desired.z
        velocity.y = move_toward(velocity.y, -7.0, delta * 12.0)
    else:
        velocity.y -= 22.0 * delta
        if target and is_instance_valid(target) and target.alive:
            var to_target := target.global_position - global_position
            to_target.y = 0.0
            var dist := to_target.length()
            if dist > 0.1:
                look_at(global_position + to_target, Vector3.UP)
            var side := Vector3(-to_target.z, 0, to_target.x).normalized()
            var strafe := side * (1.0 if rng.randf() > 0.5 else -1.0) * 2.2
            var approach := Vector3.ZERO
            if dist > 26.0:
                approach = to_target.normalized() * 3.8
            elif dist < 8.0:
                approach = -to_target.normalized() * 2.4
            desired = strafe + approach
            if fire_cd <= 0.0 and dist < 70.0:
                _try_shoot(target)
        else:
            var to_goal := move_target - global_position
            to_goal.y = 0.0
            if to_goal.length() < 2.0:
                _pick_goal()
            else:
                desired = to_goal.normalized() * 3.6
                look_at(global_position + to_goal, Vector3.UP)
        if match_ref and match_ref.storm and not match_ref.storm.is_safe(global_position):
            var to_center := Vector3(match_ref.storm.center.x,0,match_ref.storm.center.y) - global_position
            to_center.y = 0.0
            desired = to_center.normalized() * 5.2
        velocity.x = move_toward(velocity.x, desired.x, delta * 22.0)
        velocity.z = move_toward(velocity.z, desired.z, delta * 22.0)
    move_and_slide()
    if gliding and is_on_floor():
        gliding = false
    if gliding or in_bus:
        _set_anim("idle")
    else:
        var planar := Vector2(velocity.x, velocity.z).length()
        _set_anim("jog" if planar > 5.2 else ("walk" if planar > 0.4 else "idle"))
    if global_position.y < -25.0:
        die(null)

func _think() -> void:
    if gliding: return
    var nearest := 58.0
    target = null
    for other in match_ref.fighters:
        if other == self or not other.alive or other.in_bus or other.gliding: continue
        var d := global_position.distance_to(other.global_position)
        if d < nearest:
            target = other
            nearest = d
    if target == null and rng.randf() < 0.35:
        _pick_goal()

func _pick_goal() -> void:
    if match_ref and match_ref.storm:
        var ang := rng.randf() * TAU
        var rad := rng.randf() * maxf(12.0, match_ref.storm.radius * 0.72)
        var p := Vector3(match_ref.storm.center.x,0,match_ref.storm.center.y) + Vector3(cos(ang) * rad, 0.0, sin(ang) * rad)
        p.y = CalderaIsland.elevation(Vector2(p.x, p.z))
        move_target = p
    else:
        move_target = global_position + Vector3(rng.randf_range(-25, 25), 0, rng.randf_range(-25, 25))

func _try_shoot(player) -> void:
    fire_cd = rng.randf_range(0.45, 0.95)
    var from := global_position + Vector3(0, 1.45, 0)
    var to: Vector3 = player.global_position + Vector3(rng.randf_range(-.6,.6), 1.2, rng.randf_range(-.6,.6))
    var world := get_world_3d()
    var query := PhysicsRayQueryParameters3D.create(from, to, 1 | 2, [get_rid()])
    var hit := world.direct_space_state.intersect_ray(query)
    var end := to
    if not hit.is_empty():
        end = hit["position"]
        if hit["collider"] == player:
            var dmg := rng.randf_range(7.0, 12.0)
            player.take_damage(dmg, self)
            if match_ref and match_ref.has_method("spawn_tracer"):
                match_ref.spawn_tracer(from, end, Color("#ff8a6a"))
    elif match_ref and match_ref.has_method("spawn_tracer"):
        match_ref.spawn_tracer(from, end, Color("#ff8a6a"))
    if match_ref.player.global_position.distance_to(from) < 42:
        AudioManager.play_sfx("shot-ar", -22.0, rng.randf_range(0.92, 1.06))

func take_damage(amount: float, from) -> void:
    if not alive:
        return
    hp -= amount
    if from is PlayerCharacter:
        target = from
        think_t = 0.0
    if hp <= 0.0:
        hp = 0.0
        die(from)

func die(from) -> void:
    if not alive:
        return
    alive = false
    collision_layer = 0
    collision_mask = 0
    velocity = Vector3.ZERO
    if anim:
        anim.stop()
    if model:
        model.rotation_degrees.z = 85.0
    if label:
        label.visible = false
    set_physics_process(false)
    if from == match_ref.player:
        from.kills += 1
        GameState.contract_add("get_kills")
        if from.current_weapon_id() in ["scoria","magma","cinder","tremor"]: GameState.quest_add("rift_gun_kill")
    died.emit(self)
