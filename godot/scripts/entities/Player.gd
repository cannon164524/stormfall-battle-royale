class_name PlayerCharacter
extends CharacterBody3D
## Third-person / VR player controller for the Godot Battle Royale slice.

signal stats_changed
signal died(player)
signal shot_fired(from: Vector3, to: Vector3, color: Color)
signal prompt_changed(text: String)

const M = preload("res://scripts/core/MaterialLibrary.gd")
const ML = preload("res://scripts/core/ModelLibrary.gd")
const CHARACTER_DIR := "res://assets/models/characters/"
const SKIN_FILES := {
    "default": "low-poly-soldier",
    "rift_warden": "samurai-warrior-character",
    "cinder_striker": "humanoid-robot",
    "ash_runner": "anime-gamer-girl",
    "ember_seer": "glossy-white-android-robot",
    "void_monarch": "samurai-warrior-character",
}

var hp := 100.0
var max_hp := 100.0
var shield := 0.0
var max_shield := 100.0
var alive := true
var in_bus := true
var gliding := false
var kills := 0
var damage_dealt := 0.0
var inventory: Array = []
var slot := 0
var reserve := {"light": 120, "medium": 120, "heavy": 24, "shells": 36}
var fire_cd := 0.0
var reload_t := 0.0
var reloading := false
var aim_held := false
var burst_left := 0
var yaw := 0.0
var pitch := -0.16
var cam: Camera3D
var spring: SpringArm3D
var model: Node3D
var avatar: Node3D
var anim: AnimationPlayer
var anim_state := ""
var gun_mount: Node3D
var gun_node: Node3D
var muzzle_light: OmniLight3D
var walk_phase := 0.0
var prompt_text := ""
var vr_aim_origin := Vector3.ZERO
var vr_aim_dir := Vector3(0, 0, -1)
var match_ref = null
var input_enabled := true

func _ready() -> void:
    add_to_group("player")
    collision_layer = 1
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
    _build_camera()
    _apply_skin()
    give_weapon("pistol")
    give_weapon("scoria")
    reserve["light"] = 90
    reserve["medium"] = 120
    stats_changed.emit()

func _build_model() -> void:
    model = Node3D.new()
    add_child(model)
    var body := Node3D.new()
    body.name = "Body"
    model.add_child(body)
    gun_mount = Node3D.new()
    gun_mount.position = Vector3(0.42, 1.22, -0.34)
    body.add_child(gun_mount)
    var tag := Label3D.new()
    tag.visible = false
    tag.billboard = BaseMaterial3D.BILLBOARD_ENABLED
    tag.no_depth_test = true
    tag.fixed_size = true
    tag.pixel_size = 0.002
    tag.font_size = 42
    tag.modulate = Color("#ffe14a")
    tag.outline_size = 8
    tag.outline_modulate = Color(0.04, 0.02, 0.08, 0.85)
    tag.position = Vector3(0, 2.25, 0)
    model.add_child(tag)
    muzzle_light = OmniLight3D.new()
    muzzle_light.light_color = Color("#ffb347")
    muzzle_light.light_energy = 0.0
    muzzle_light.omni_range = 7.0
    muzzle_light.position = Vector3(0.42, 1.24, -0.9)
    body.add_child(muzzle_light)

func _apply_skin() -> void:
    if model == null:
        return
    var body := model.get_node_or_null("Body")
    if body == null:
        return
    if avatar:
        body.remove_child(avatar)
        avatar.queue_free()
        avatar = null
    anim = null
    anim_state = ""
    var skin_id := str(GameState.profile.get("skin", "default"))
    var file: String = str(SKIN_FILES.get(skin_id, SKIN_FILES["default"]))
    avatar = ML.spawn(CHARACTER_DIR + file + ".glb", 1.8)
    if avatar == null:
        return
    # the character pack looks along +Z; the player faces -Z
    avatar.rotation.y = PI
    body.add_child(avatar)
    var skin := GameState.skin(skin_id)
    if skin_id == "void_monarch":
        ML.tint_model(avatar, Color(0.55, 0.45, 0.85))
    elif skin_id != "default":
        var tint: Color = skin["color"].lightened(0.35)
        ML.tint_model(avatar, Color(1.0, 1.0, 1.0).lerp(tint, 0.35))
    anim = ML.find_node_of(avatar, "AnimationPlayer") as AnimationPlayer
    _play_anim("idle")

func _play_anim(state: String, blend := 0.18) -> void:
    if anim == null or state == anim_state:
        return
    anim_state = state
    match state:
        "jog":
            ML.play_motion(anim, ["jog", "run", "sprint"], true, blend)
        "walk":
            ML.play_motion(anim, ["walk"], true, blend)
        _:
            ML.play_motion(anim, ["idle-a", "idle"], true, blend)

func _update_avatar_anim(planar: float) -> void:
    if anim == null:
        return
    if not alive or in_bus or gliding:
        _play_anim("idle")
    elif planar > 6.8:
        _play_anim("jog")
    elif planar > 0.4:
        _play_anim("walk")
    else:
        _play_anim("idle")

func _build_camera() -> void:
    spring = SpringArm3D.new()
    spring.add_excluded_object(get_rid())
    spring.spring_length = 4.5
    spring.collision_mask = 1
    spring.position = Vector3(0, 1.62, 0)
    spring.rotation.x = pitch
    add_child(spring)
    cam = Camera3D.new()
    cam.fov = Settings.fov
    cam.near = 0.08
    cam.far = 900.0
    cam.h_offset = 0.55
    cam.current = true
    spring.add_child(cam)

func _unhandled_input(event: InputEvent) -> void:
    if not alive or not input_enabled:
        return
    if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
        return
    if event is InputEventMouseMotion:
        yaw -= event.relative.x * 0.0024
        pitch = clampf(pitch - event.relative.y * 0.0021, -1.15, 0.75)
        _apply_look()

func _apply_look() -> void:
    rotation.y = yaw
    if spring:
        spring.rotation.x = pitch
    if model:
        model.rotation.y = 0.0

func current_weapon_id() -> String:
    if inventory.is_empty() or slot < 0 or slot >= inventory.size():
        return ""
    return str(inventory[slot]["id"])

func current_weapon() -> Dictionary:
    var id := current_weapon_id()
    if id == "":
        return {}
    return GameState.weapon(id)

func _physics_process(delta: float) -> void:
    if not alive:
        return
    if in_bus:
        return
    if not input_enabled:
        velocity = Vector3.ZERO
        return
    if VRManager.active:
        var mv := VRManager.get_move_vector()
        var dir_vr := VRManager.head_yaw_basis() * Vector3(mv.x, 0.0, mv.y)
        _move(dir_vr, delta, VRManager.sprint_pressed())
        return
    var input := Vector2.ZERO
    if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
        input = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
    var look := Input.get_vector("look_left", "look_right", "look_up", "look_down")
    if look.length() > 0.05:
        yaw -= look.x * delta * 2.4
        pitch = clampf(pitch - look.y * delta * 1.8, -1.15, 0.75)
        _apply_look()
    var dir := global_transform.basis * Vector3(input.x, 0.0, input.y)
    _move(dir, delta, Input.is_action_pressed("sprint"))

func _move(dir: Vector3, delta: float, sprint: bool) -> void:
    if dir.length() > 1.0:
        dir = dir.normalized()
    var speed := 6.3
    if sprint and not aim_held:
        speed = 9.0
    if aim_held:
        speed = 3.8
    if gliding:
        speed = 11.0
    velocity.x = move_toward(velocity.x, dir.x * speed, delta * 42.0)
    velocity.z = move_toward(velocity.z, dir.z * speed, delta * 42.0)
    if is_on_floor():
        if gliding:
            gliding = false
        if Input.is_action_just_pressed("jump"):
            velocity.y = 7.3
    else:
        if gliding:
            velocity.y = move_toward(velocity.y, -7.0, delta * 12.0)
        else:
            velocity.y -= 22.0 * delta
    move_and_slide()
    if model:
        model.position.y = 0.0
    _update_avatar_anim(Vector2(velocity.x, velocity.z).length())
    if global_position.y < -30.0:
        take_damage(999.0, null)

func _process(delta: float) -> void:
    if not alive:
        return
    fire_cd = maxf(0.0, fire_cd - delta)
    if muzzle_light and muzzle_light.light_energy > 0.0:
        muzzle_light.light_energy = move_toward(muzzle_light.light_energy, 0.0, delta * 18.0)
    if reloading:
        reload_t -= delta
        if reload_t <= 0.0:
            _finish_reload()
    if in_bus or not input_enabled:
        _update_prompt()
        return
    if VRManager.active:
        aim_held = VRManager.grip_pressed()
        vr_aim_origin = VRManager.aim_origin()
        vr_aim_dir = VRManager.aim_direction()
        if VRManager.trigger_pressed(): fire()
    else:
        if Input.is_action_just_pressed("fire"):
            fire()
        elif Input.is_action_pressed("fire") and bool(current_weapon().get("auto", false)):
            fire()
        if Settings.hold_to_aim: aim_held = Input.is_action_pressed("aim")
        elif Input.is_action_just_pressed("aim"): aim_held = not aim_held
        for i in 5:
            if Input.is_action_just_pressed("slot_%d" % (i + 1)):
                select_slot(i)
        if Input.is_action_just_pressed("slot_next"):
            select_slot(slot + 1)
        if Input.is_action_just_pressed("slot_prev"):
            select_slot(slot - 1)
        if Input.is_action_just_pressed("reload"):
            start_reload()
        if Input.is_action_just_pressed("interact"):
            try_interact()
        if Input.is_action_just_pressed("heal"):
            use_heal()
    if burst_left > 0 and fire_cd <= 0.0 and not reloading:
        fire()
    var target_fov := Settings.fov
    var w := current_weapon()
    if aim_held and not w.is_empty() and bool(w.get("scoped", false)):
        target_fov = float(w.get("scoped_fov", 40.0))
    if cam and not VRManager.active:
        cam.fov = lerpf(cam.fov, target_fov, 1.0 - exp(-12.0 * delta))
    _update_prompt()

func _update_prompt() -> void:
    var best := ""
    var best_d := 3.0
    for node in get_tree().get_nodes_in_group("interactable"):
        if not is_instance_valid(node):
            continue
        var p = node.global_position
        var d := global_position.distance_to(p)
        if d < best_d and node.has_method("prompt_text"):
            best_d = d
            best = str(node.prompt_text())
    if best != prompt_text:
        prompt_text = best
        prompt_changed.emit(prompt_text)

func try_interact() -> void:
    var best: Node = null
    var best_d := 3.0
    for node in get_tree().get_nodes_in_group("interactable"):
        if not is_instance_valid(node):
            continue
        var d := global_position.distance_to(node.global_position)
        if d < best_d and node.has_method("interact"):
            best_d = d
            best = node
    if best:
        best.interact(self)

var heals := 2
func use_heal() -> void:
    if hp < max_hp and heals > 0:
        heals -= 1
        hp = minf(max_hp, hp + 25.0)
        stats_changed.emit()

func fire() -> void:
    if not alive or in_bus or not input_enabled:
        return
    if reloading or fire_cd > 0.0:
        return
    var w := current_weapon()
    if w.is_empty():
        return
    var it = inventory[slot]
    if int(it["mag"]) <= 0:
        start_reload()
        return
    it["mag"] = int(it["mag"]) - 1
    fire_cd = 60.0 / float(w["rpm"])
    if int(w.get("burst", 0)) > 1 and burst_left <= 0:
        burst_left = int(w["burst"])
    _shoot_once()
    if int(it["mag"]) <= 0:
        start_reload()
    stats_changed.emit()

func _shoot_once() -> void:
    var w := current_weapon()
    if w.is_empty():
        return
    if burst_left > 0:
        burst_left -= 1
    var origin := cam.project_ray_origin(cam.get_viewport().get_visible_rect().size*.5)
    var dir := cam.project_ray_normal(cam.get_viewport().get_visible_rect().size*.5)
    if VRManager.active:
        origin = vr_aim_origin
        dir = vr_aim_dir
    var spread := float(w.get("spread", 0.02))
    if aim_held:
        spread = float(w.get("ads", spread * 0.5))
    var pellets := int(w.get("pellets", 1))
    var range_m := float(w.get("range", 180.0))
    var muzzle := vr_aim_origin if VRManager.active else gun_mount.global_position
    var world := get_world_3d()
    var hit_any := false
    for i in pellets:
        var d := dir
        if i > 0 or spread > 0.0002:
            d = (dir + cam.global_basis.x * randf_range(-spread, spread) + cam.global_basis.y * randf_range(-spread, spread)).normalized()
        var from := origin
        var to := origin + d * range_m
        var query := PhysicsRayQueryParameters3D.create(from, to, 1 | 2, [get_rid()])
        var hit := world.direct_space_state.intersect_ray(query)
        var end := to
        if not hit.is_empty():
            end = hit["position"]
            var col = hit["collider"]
            if col and col.has_method("take_damage"):
                var dmg := float(w["dmg"]) * float(GameState.RARITY[clampi(int(w.get("rarity", 0)), 0, GameState.RARITY.size() - 1)]["mult"])
                if col is BotCharacter and end.y > col.global_position.y + 1.35:
                    dmg *= float(w.get("hs", 1.5))
                col.take_damage(dmg, self)
                damage_dealt += dmg
                match_ref.show_damage(end,roundi(dmg))
                hit_any = true
        shot_fired.emit(muzzle, end, Color("#ffe9a8"))
        if i == 0:
            AudioManager.play_sfx("shot-" + str(w.get("sfx", "ar")), -3.0, randf_range(0.96, 1.04))
    if muzzle_light:
        muzzle_light.light_energy = 3.2
    if hit_any and match_ref: match_ref.on_player_hit()
    if VRManager.active: return
    pitch = clampf(pitch + randf_range(0.006, 0.017) * (0.55 if aim_held else 1.0), -1.15, 0.75)
    yaw += randf_range(-0.006, 0.006)
    _apply_look()

func start_reload() -> void:
    if reloading:
        return
    var w := current_weapon()
    if w.is_empty():
        return
    var ammo_type := str(w.get("ammo", "light"))
    if int(reserve.get(ammo_type, 0)) <= 0:
        return
    var it = inventory[slot]
    if int(it["mag"]) >= int(w["mag"]):
        return
    reloading = true
    reload_t = float(w.get("reload", 2.0))
    AudioManager.play_sfx("reload", -4.0)
    stats_changed.emit()

func _finish_reload() -> void:
    reloading = false
    var w := current_weapon()
    if w.is_empty():
        return
    var ammo_type := str(w.get("ammo", "light"))
    var it = inventory[slot]
    var need := int(w["mag"]) - int(it["mag"])
    var take := mini(need, int(reserve.get(ammo_type, 0)))
    it["mag"] = int(it["mag"]) + take
    reserve[ammo_type] = int(reserve.get(ammo_type, 0)) - take
    stats_changed.emit()

func select_slot(i: int) -> void:
    if inventory.is_empty():
        return
    var n := inventory.size()
    burst_left = 0
    slot = ((i % n) + n) % n
    reloading = false
    _rebuild_gun()
    stats_changed.emit()

func give_weapon(id: String) -> void:
    burst_left = 0
    reloading = false
    if not GameState.WEAPONS.has(id):
        return
    var w := GameState.weapon(id)
    var entry := {"id": id, "mag": int(w["mag"])}
    if inventory.size() < 5:
        inventory.append(entry)
        slot = inventory.size() - 1
    else:
        inventory[slot] = entry
    _rebuild_gun()
    stats_changed.emit()

func pickup_ammo(ammo_type: String, amount: int) -> void:
    reserve[ammo_type] = int(reserve.get(ammo_type, 0)) + amount
    stats_changed.emit()

func pickup_shield(amount: float) -> void:
    shield = minf(max_shield, shield + amount)
    stats_changed.emit()

func _rebuild_gun() -> void:
    if gun_mount == null:
        return
    if gun_node:
        gun_node.queue_free()
        gun_node = null
    var id := current_weapon_id()
    if id == "":
        return
    gun_node = _build_gun(id)
    gun_mount.add_child(gun_node)

func _build_gun(id: String) -> Node3D:
    var w := GameState.weapon(id)
    var root := Node3D.new()
    var color := GameState.weapon_color(id)
    var mat := M.weapon_material(color)
    var dark := M.weapon_material(Color("#20242e"))
    var model_name := str(w.get("model", id))
    var path := "res://assets/models/%s.glb" % model_name
    if ResourceLoader.exists(path):
        var ps = load(path)
        if ps is PackedScene:
            var inst = ps.instantiate()
            inst.rotation_degrees = Vector3(0, 180, 0)
            inst.scale = Vector3(0.85, 0.85, 0.85)
            root.add_child(inst)
            return root
    # Primitive fallback: blocky rifle built along -Z.
    var barrel := MeshInstance3D.new()
    var barrel_mesh := BoxMesh.new()
    barrel_mesh.size = Vector3(0.08, 0.08, 0.62)
    barrel.mesh = barrel_mesh
    barrel.position = Vector3(0, 0, -0.36)
    barrel.material_override = dark
    root.add_child(barrel)
    var body := MeshInstance3D.new()
    var body_mesh := BoxMesh.new()
    body_mesh.size = Vector3(0.14, 0.2, 0.42)
    body.mesh = body_mesh
    body.position = Vector3(0, -0.02, 0.02)
    body.material_override = mat
    root.add_child(body)
    var grip := MeshInstance3D.new()
    var grip_mesh := BoxMesh.new()
    grip_mesh.size = Vector3(0.1, 0.24, 0.1)
    grip.mesh = grip_mesh
    grip.position = Vector3(0, -0.18, 0.14)
    grip.rotation_degrees.x = -16.0
    grip.material_override = dark
    root.add_child(grip)
    if bool(w.get("scoped", false)):
        var scope := MeshInstance3D.new()
        var scope_mesh := CylinderMesh.new()
        scope_mesh.top_radius = 0.045
        scope_mesh.bottom_radius = 0.045
        scope_mesh.height = 0.3
        scope.mesh = scope_mesh
        scope.rotation_degrees.x = 90.0
        scope.position = Vector3(0, 0.14, -0.05)
        scope.material_override = dark
        root.add_child(scope)
    return root

func take_damage(amount: float, from) -> void:
    if not alive:
        return
    var dmg := amount
    if shield > 0.0:
        var absorbed := minf(shield, dmg)
        shield -= absorbed
        dmg -= absorbed
        AudioManager.play_sfx("hit-shield", -6.0)
    if dmg > 0.0:
        hp -= dmg
        AudioManager.play_sfx("hit-flesh", -4.0)
    stats_changed.emit()
    if hp <= 0.0:
        hp = 0.0
        die(from)

func die(from) -> void:
    if not alive:
        return
    alive = false
    velocity = Vector3.ZERO
    collision_layer = 0
    collision_mask = 0
    if anim:
        anim.stop()
    if model:
        model.rotation_degrees.z = 78.0
    AudioManager.play_sfx("bodyfall", -4.0)
    died.emit(self)

func set_in_bus(v: bool) -> void:
    in_bus = v
    if not v:
        gliding = true
        velocity = Vector3.ZERO

func revive_for_match() -> void:
    alive = true
    hp = max_hp
    shield = 0.0
    collision_layer = 1
    collision_mask = 1 | 2
    if model:
        model.rotation_degrees.z = 0.0
    anim_state = ""
    _play_anim("idle")
    inventory.clear()
    slot = 0
    reserve = {"light": 120, "medium": 120, "heavy": 24, "shells": 36}
    give_weapon("pistol")
    give_weapon("scoria")
    stats_changed.emit()

func _exit_tree() -> void:
    if cam:
        cam.current = false
