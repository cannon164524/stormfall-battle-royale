class_name Battle
extends Node3D

signal loaded
signal finished(result: Dictionary)
signal feed(text: String)
signal progress(fraction: float)

const Island = preload("res://scripts/main/Island.gd")
const M = preload("res://scripts/core/MaterialLibrary.gd")
const Loot = preload("res://scripts/world/Loot.gd")
const WEAPONS = preload("res://scripts/core/GameState.gd").LOOT_WEAPONS
const COUNT := 48
var island := Island.new()
var player := PlayerCharacter.new()
var storm := StormRing.new()
var pois = Island.POIS
var chests := []
var bots: Array[BotCharacter] = []
var fighters := []
var bus := Node3D.new()
var canopy := Node3D.new()
var alive := COUNT
var elapsed := 0.0
var playing := false
var done := false
var worker := Thread.new()
var next_tick := 0.0
var bolts: Array[MeshInstance3D] = []
var timers := PackedFloat32Array()
var cursor := 0
var patches := []
var gates := []
var pads := []
var materials := 5
var gate_time := 0.0
var boss: Emberwing
var level := 1
var endless := false
var carried := []
var smoke := false
var sprite_node: Node3D
var last_hit := 0.0
var ash_time := 0.0
var photo: Camera3D
var photo_angle := 0.0
var fire_lights: Array[OmniLight3D] = []
var hit_labels: Array[Label3D] = []
var spark: GPUParticles3D

func _ready() -> void:
    worker.start(Island.terrain_data)
    add_child(island)
    while worker.is_alive():
        await get_tree().process_frame
    var data: Array = worker.wait_to_finish()
    for i in data.size():
        island.tile(data[i])
        if i%4 == 3:
            progress.emit(.1+.58*(i+1)/data.size())
            await get_tree().process_frame
    island.scenery()
    progress.emit(.75)
    await get_tree().process_frame
    add_child(storm)
    storm.phase_changed.connect(phase_changed)
    player.match_ref = self
    player.position = Vector3(-116,92,0)
    add_child(player)
    player.input_enabled = false
    if not carried.is_empty():
        player.inventory.clear()
        for id in carried: player.give_weapon(id)
    player.shot_fired.connect(spawn_tracer)
    fighters.append(player)
    var companion := GameState.sprite(GameState.profile.sprite)
    if companion.id != "none":
        sprite_node = island.box(self,Vector3.ZERO,Vector3.ONE*.23,M.emissive(companion.color,2))
    for i in COUNT-1:
        var bot := BotCharacter.new()
        bot.position = player.position
        bot.visible = false
        bot.collision_layer = 0
        add_child(bot)
        bot.collision_layer = 0
        bot.setup(self,i)
        bot.hp += (level-1)*12
        bots.append(bot)
        fighters.append(bot)
        if i%12 == 11:
            progress.emit(.76+.15*i/COUNT)
            await get_tree().process_frame
    bus.position = player.position
    add_child(bus)
    var stripe := M.emissive(ThemeFactory.CYAN,1.8)
    # The drop bus and the glide wing are real models with painted textures.
    var bus_scene := ModelLibrary.scene("res://assets/models/custom/battle-bus.glb")
    if bus_scene != null:
        bus.add_child(bus_scene.instantiate())
    player.add_child(canopy)
    var wing_scene := ModelLibrary.scene("res://assets/models/custom/glider.glb")
    if wing_scene != null:
        var wing := wing_scene.instantiate() as Node3D
        if wing != null:
            wing.position = Vector3(0, 2.6, 0.2)
            canopy.add_child(wing)
    player.model.hide()
    canopy.hide()
    player.spring.spring_length = 13
    player.pitch = -.52
    player._apply_look()
    for town in pois:
        for offset in [Vector2.ZERO,Vector2(0,-11),Vector2(0,10),Vector2(15,0)]:
            chest_at(town+offset)
        var pad := island.box(self,Island.at(town+Vector2(4,0),.15),Vector3(3,.4,3),stripe)
        pads.append(pad)
        var gate := Node3D.new()
        add_child(gate)
        gate.position = Island.at(town+Vector2(-4,0))
        for side in [-1,1]: island.box(gate,Vector3(side,1.6,0),Vector3(.18,3.2,.35),stripe)
        island.box(gate,Vector3(0,3.1,0),Vector3(2.2,.25,.4),stripe)
        island.box(gate,Vector3(0,1.5,0),Vector3(2,3,.15),M.glass(ThemeFactory.LILAC,.45))
        gates.append(gate)
    for i in 28:
        var p := Vector2.RIGHT.rotated(i*2.4)*randf_range(48,127)
        if i%2 == 0: chest_at(p)
        else: pickup(Island.at(p,.18),WEAPONS.pick_random())
    var tracer := M.emissive(ThemeFactory.YELLOW,2.8)
    for i in 40:
        var obj := island.box(self,Vector3.ZERO,Vector3.ONE,tracer)
        obj.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
        obj.hide()
        bolts.append(obj)
        timers.append(0)
    for i in 4:
        var light := OmniLight3D.new()
        light.light_color = Color("ff7040")
        light.distance_fade_enabled = true
        light.distance_fade_begin = 24
        light.omni_range = 7
        light.visible = false
        add_child(light)
        fire_lights.append(light)
        var number := Label3D.new()
        number.billboard = BaseMaterial3D.BILLBOARD_ENABLED
        number.modulate = ThemeFactory.YELLOW
        number.outline_size = 9
        number.font_size = 48
        number.hide()
        add_child(number)
        hit_labels.append(number)
    spark = island.plume(Vector3.ZERO,tracer,.075,Vector3.DOWN*7)
    spark.one_shot = true
    spark.lifetime = .3
    spark.emitting = false
    if VRManager.active: VRManager.attach(player)
    player.input_enabled = true
    progress.emit(1.0)
    playing = true
    loaded.emit()

func _exit_tree() -> void:
    if worker.is_started(): worker.wait_to_finish()

func chest_at(p: Vector2) -> void:
    var chest := Loot.Chest.new()
    chest.match_ref = self
    chest.position = Island.at(p,.15)
    add_child(chest)
    chests.append(chest)

func pickup(pos: Vector3, id: String, kind := "weapon", amount := 1) -> void:
    var drop := Loot.Pickup.new()
    drop.position = pos
    drop.item_id = id
    drop.kind = kind
    drop.amount = amount
    drop.match_ref = self
    add_child(drop)

func on_chest_opened(chest: Node3D) -> void:
    var id: String = WEAPONS.pick_random()
    pickup(chest.position+Vector3.RIGHT,id)
    pickup(chest.position+Vector3.LEFT,id,"ammo",30)
    pickup(chest.position+Vector3.BACK,id,"shield",35)
    materials += 2
    GameState.contract_add("open_chests")
    for gate in gates:
        if chest.position.distance_to(gate.position)<7: GameState.quest_add("portal_chest")
    feed.emit("Cache opened   /   +2 walls")

func spawn_tracer(start: Vector3, end: Vector3, tint: Color) -> void:
    if start.distance_squared_to(end) < .02: return
    var obj := bolts[cursor]
    obj.position = start.lerp(end,.5)
    obj.look_at(end,Vector3.UP if absf((end-start).normalized().y)<.99 else Vector3.RIGHT)
    obj.scale = Vector3(.018,.018,start.distance_to(end))
    obj.show()
    timers[cursor] = .055
    cursor = (cursor+1)%bolts.size()
    if tint == Color("ffe9a8") and Settings.particles:
        spark.position = end
        spark.restart()

func show_damage(pos: Vector3, amount: int) -> void:
    var number := hit_labels[cursor%4]
    number.position = pos+Vector3.UP*.45
    number.pixel_size = clampf(player.position.distance_to(pos)*.0007,.006,.1)
    number.text = str(amount)
    number.show()
    var tween := create_tween()
    tween.tween_property(number,"position:y",number.position.y+.6,.43)
    tween.tween_callback(number.hide)

func on_player_hit() -> void:
    AudioManager.play_sfx("hitmarker",-7)
    last_hit = .12

func drop() -> void:
    if not player.in_bus: return
    player.set_in_bus(false)
    player.input_enabled = true
    player.spring.spring_length = 5
    player.model.visible = not VRManager.active
    player.position.y -= 4
    feed.emit("Glide   /   steer toward a cache")

func phase_changed(phase: int) -> void:
    GameState.contract_add("survive_phases")
    if phase == 1:
        feed.emit("ERUPTION    /    Emberwing awakened")
        boss = Emberwing.new()
        boss.setup(self)
        add_child(boss)
        ash_time = 14
        for i in 16:
            var p := Vector2.RIGHT.rotated(i*TAU/16)*randf_range(18,55)
            spawn_fire_patch(Island.at(p),3,12)
    else: feed.emit("Storm phase %d   /   get inside the ring" % (phase+1))

func spawn_fire_patch(pos: Vector3, radius: float, duration: float) -> void:
    var disk := CylinderMesh.new()
    disk.top_radius = radius
    disk.bottom_radius = radius
    disk.height = .28
    var fx := Island.instance(self,disk,island.lit,pos+Vector3.UP*.24)
    var light := fire_lights[patches.size()%4]
    light.position = pos+Vector3.UP*1.2
    light.show()
    patches.append([fx, radius, elapsed+duration, light])

func on_boss_died(dragon: Node3D) -> void:
    pickup(Island.at(Vector2(dragon.position.x,dragon.position.z),.3),"tremor")
    feed.emit("EMBERWING DOWN   /   Tremor dropped")

func _physics_process(dt: float) -> void:
    if not playing or done: return
    elapsed += dt
    last_hit = maxf(0,last_hit-dt)
    if elapsed <= 21:
        bus.position.x = elapsed*12-116
        if player.in_bus:
            player.position = bus.position
            if Input.is_action_just_pressed("jump") or elapsed>=19: drop()
        for bot in bots:
            if bot.in_bus and elapsed >= bot.drop_delay:
                bot.in_bus = false
                bot.show()
                bot.collision_layer = 2
                bot.position = bus.position+Vector3(0,-5,randf_range(-5,5))
                bot.move_target = Island.at(Vector2(randf_range(-90,90),randf_range(-100,100)))
        if elapsed>=20 and not storm.active:
            storm.start()
            bus.hide()
    canopy.visible = player.gliding and not VRManager.active
    if sprite_node:
        sprite_node.position = player.position+player.basis*Vector3(-.9,1.65+.12*sin(3*elapsed),.6)
        sprite_node.rotation.y = elapsed*2
    if not player.in_bus:
        if Input.is_action_just_pressed("build") and materials>0 and not player.gliding:
            var pos := player.position-player.basis.z*3+Vector3.UP*1.25
            var size := Vector3(4,3,.25)
            island.box(self,pos,size,island.basalt).rotation.y = player.rotation.y
            island.solid(pos,size).rotation.y = player.rotation.y
            materials -= 1
        if elapsed > gate_time:
            for i in gates.size():
                if player.position.distance_to(gates[i].position)<1.6:
                    player.position = gates[(i+1)%gates.size()].position+Vector3.UP*15
                    player.gliding = true
                    GameState.quest_add("rift_gate")
                    GameState.quest_add("ride_tear")
                    gate_time = elapsed+3
                    break
            for pad in pads:
                if player.position.distance_to(pad.position)<1.6:
                    player.velocity.y = 27
                    gate_time = elapsed+2
    for i in timers.size():
        if timers[i] > 0:
            timers[i] -= dt
            if timers[i]<=0: bolts[i].hide()
    if ash_time>0:
        ash_time -= dt
        island.env.fog_density = .018 if ash_time>0 else .00165
    if elapsed>=next_tick:
        next_tick = elapsed+.5
        hazard_tick()
    if player.position.y < -3 and player.alive: player.take_damage(999,null)
    if not player.alive or alive<=1: finish(player.alive)

func hazard_tick() -> void:
    for i in range(patches.size()-1,-1,-1):
        var patch = patches[i]
        if elapsed > patch[2]:
            patch[0].queue_free()
            patch[3].hide()
            patches.remove_at(i)
    alive = 0
    for unit in fighters:
        if not unit.alive: continue
        if not unit.in_bus and not unit.gliding:
            var amount: float = storm.damage_at(unit.position)*.5
            if unit.position.y<0: amount += 10
            if Vector2(unit.position.x,unit.position.z).length()<11: amount += 9
            for patch in patches:
                if unit.position.distance_to(patch[0].position)<patch[1]: amount += 5
            if amount>0: unit.take_damage(amount,null)
        if unit.alive: alive += 1

func _process(_dt: float) -> void:
    if playing and not done: island.reflect(player.cam)

func finish(won: bool) -> void:
    if done: return
    done = true
    playing = false
    var placement := 1
    for bot in bots:
        if bot.alive: placement += 1
    var result := {"placement":1 if won else maxi(2,placement),"won":won,"kills":player.kills,"damage":int(player.damage_dealt)}
    GameState.record_match(result)
    process_mode = Node.PROCESS_MODE_DISABLED
    finished.emit(result)
