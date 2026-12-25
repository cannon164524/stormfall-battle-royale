class_name BattleHud
extends CanvasLayer
## Flat-style in-match HUD: separate head-locked widgets at the edges.

var player: PlayerCharacter
var storm: StormRing
var battle
var root: Control

var hp_label: Label
var sh_label: Label
var hp_bar: ProgressBar
var sh_bar: ProgressBar
var alive_label: Label
var storm_label: Label
var phase_label: Label
var leader_label: Label
var weapon_name: Label
var weapon_rarity: Label
var mag_label: Label
var reserve_label: Label
var slot_boxes: Array[PanelContainer] = []
var slot_labels: Array[Label] = []

var minimap: HudMinimap
var compass: HudCompass
var crosshair: HudCrosshair
var scope: HudScope
var prompt_panel: PanelContainer
var prompt_label: Label
var reload_label: Label
var announce_label: Label
var perf_label: Label
var hit_label: Label
var feed_box: VBoxContainer
var hit_t := 0.0
var announce_t := 0.0
var perf_t := 0.0
var map_overlay: HudMapOverlay
var vignette: ColorRect
var announce_text := ""

func _ready() -> void:
    layer = 5
    process_mode = Node.PROCESS_MODE_ALWAYS
    _build()

func setup(p: PlayerCharacter, s: StormRing, b) -> void:
    player = p
    storm = s
    battle = b
    if minimap:
        minimap.player = p
        minimap.storm = s
        minimap.match_ref = b
    if compass:
        compass.heading = _heading()
    if map_overlay:
        map_overlay.player = p
        map_overlay.storm = s
        map_overlay.battle = b
    if player:
        player.stats_changed.connect(_refresh_player)
        _refresh_player()
    if battle:
        battle.feed.connect(add_feed)
    if storm:
        storm.phase_changed.connect(_on_phase)
    _refresh_player()

func _build() -> void:
    root = Control.new()
    root.set_anchors_preset(Control.PRESET_FULL_RECT)
    root.mouse_filter = Control.MOUSE_FILTER_IGNORE
    root.theme = ThemeFactory.get_theme()
    add_child(root)

    # damage vignette under everything
    vignette = ColorRect.new()
    vignette.set_anchors_preset(Control.PRESET_FULL_RECT)
    vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
    vignette.color = Color(0.85, 0.1, 0.12, 0.0)
    root.add_child(vignette)

    # top-left minimap
    var map_panel := UIComponents.panel("HudPanel")
    map_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(map_panel, Control.PRESET_TOP_LEFT, 24, 24, 228, 228)
    root.add_child(map_panel)
    minimap = HudMinimap.new()
    map_panel.add_child(minimap)

    # top-right status cluster
    var status := UIComponents.panel("HudPanel")
    status.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(status, Control.PRESET_TOP_RIGHT, -250, 24, -24, 178)
    root.add_child(status)
    var sv := UIComponents.vbox(2)
    sv.alignment = BoxContainer.ALIGNMENT_BEGIN
    status.add_child(sv)
    sv.add_child(UIComponents.label("ALIVE", "MutedLabel", 12))
    alive_label = UIComponents.label("48", "TitleLabel", 42)
    sv.add_child(alive_label)
    storm_label = UIComponents.label("STORM --", "AccentLabel", 18, ThemeFactory.LILAC)
    sv.add_child(storm_label)
    phase_label = UIComponents.label("PHASE 1", "MutedLabel", 12)
    sv.add_child(phase_label)
    leader_label = UIComponents.label("KILL LEADER —", "MutedLabel", 12, ThemeFactory.YELLOW)
    sv.add_child(leader_label)

    # top-center compass
    compass = HudCompass.new()
    _place(compass, Control.PRESET_CENTER_TOP, -280, 20, 280, 66)
    root.add_child(compass)

    # bottom-left vitals
    var vitals := UIComponents.panel("HudPanel")
    vitals.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(vitals, Control.PRESET_BOTTOM_LEFT, 24, -156, 384, -24)
    root.add_child(vitals)
    var vv := UIComponents.vbox(6)
    vitals.add_child(vv)
    var hp_row := UIComponents.hbox(10)
    hp_row.add_child(UIComponents.label("HEALTH", "MutedLabel", 13))
    hp_row.add_child(UIComponents.spacer(true))
    hp_label = UIComponents.label("100", "TitleLabel", 34)
    hp_row.add_child(hp_label)
    vv.add_child(hp_row)
    hp_bar = UIComponents.progress(1.0, ThemeFactory.GREEN, 312, 12)
    vv.add_child(hp_bar)
    var sh_row := UIComponents.hbox(10)
    sh_row.add_child(UIComponents.label("SHIELD", "MutedLabel", 13, ThemeFactory.CYAN))
    sh_row.add_child(UIComponents.spacer(true))
    sh_label = UIComponents.label("0", "HeadingLabel", 24, ThemeFactory.CYAN)
    sh_row.add_child(sh_label)
    vv.add_child(sh_row)
    sh_bar = UIComponents.progress(0.0, ThemeFactory.CYAN, 312, 8)
    vv.add_child(sh_bar)

    # bottom-right weapon cluster
    var weapon_panel := UIComponents.panel("HudPanel")
    weapon_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(weapon_panel, Control.PRESET_BOTTOM_RIGHT, -444, -184, -24, -24)
    root.add_child(weapon_panel)
    var wv := UIComponents.vbox(4)
    weapon_panel.add_child(wv)
    weapon_name = UIComponents.label("PISTOL", "HeadingLabel", 23)
    wv.add_child(weapon_name)
    weapon_rarity = UIComponents.label("COMMON", "MutedLabel", 12)
    wv.add_child(weapon_rarity)
    var ammo_row := UIComponents.hbox(8)
    mag_label = UIComponents.label("16", "TitleLabel", 44, ThemeFactory.YELLOW)
    ammo_row.add_child(mag_label)
    reserve_label = UIComponents.label("/ 90", "SubheadingLabel", 18, ThemeFactory.MUTED)
    ammo_row.add_child(reserve_label)
    ammo_row.add_child(UIComponents.spacer(true))
    wv.add_child(ammo_row)
    var slots := UIComponents.hbox(6)
    wv.add_child(slots)
    for i in 5:
        var box := PanelContainer.new()
        box.custom_minimum_size = Vector2(72, 34)
        box.mouse_filter = Control.MOUSE_FILTER_IGNORE
        var sl := UIComponents.label("%d" % (i + 1), "ChipLabel", 13)
        sl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
        sl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
        box.add_child(sl)
        slots.add_child(box)
        slot_boxes.append(box)
        slot_labels.append(sl)

    # center crosshair, scope, hit marker
    crosshair = HudCrosshair.new()
    root.add_child(crosshair)
    scope = HudScope.new()
    scope.lens_radius = 0.42
    root.add_child(scope)
    scope.visible = false
    hit_label = UIComponents.label("✕", "TitleLabel", 36, ThemeFactory.YELLOW)
    hit_label.set_anchors_preset(Control.PRESET_CENTER)
    hit_label.offset_left = -24
    hit_label.offset_top = -30
    hit_label.offset_right = 24
    hit_label.offset_bottom = 20
    hit_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    hit_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    hit_label.modulate.a = 0.0
    hit_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
    root.add_child(hit_label)

    # bottom-center prompt + announce + reload
    prompt_panel = UIComponents.panel("ToastPanel")
    prompt_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(prompt_panel, Control.PRESET_CENTER_BOTTOM, -250, -126, 250, -82)
    root.add_child(prompt_panel)
    prompt_label = UIComponents.label("", "SubheadingLabel", 19, ThemeFactory.YELLOW)
    prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    prompt_panel.add_child(prompt_label)
    prompt_panel.visible = false

    reload_label = UIComponents.label("RELOADING", "AccentLabel", 16, ThemeFactory.YELLOW)
    reload_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    _place(reload_label, Control.PRESET_CENTER_BOTTOM, -160, -164, 160, -138)
    root.add_child(reload_label)
    reload_label.visible = false

    announce_label = UIComponents.label("", "HeadingLabel", 24, ThemeFactory.INK)
    announce_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    announce_label.modulate.a = 0.0
    announce_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(announce_label, Control.PRESET_CENTER_BOTTOM, -460, -210, 460, -170)
    root.add_child(announce_label)

    # kill feed, top-right under status
    feed_box = UIComponents.vbox(3)
    feed_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(feed_box, Control.PRESET_TOP_RIGHT, -450, 188, -24, 320)
    root.add_child(feed_box)

    # performance readout
    perf_label = UIComponents.label("", "MutedLabel", 12, ThemeFactory.CYAN)
    perf_label.modulate.a = 0.8
    perf_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _place(perf_label, Control.PRESET_TOP_LEFT, 24, 236, 430, 300)
    root.add_child(perf_label)
    perf_label.visible = Settings.show_perf

    map_overlay = HudMapOverlay.new()
    root.add_child(map_overlay)

func _place(node: Control, preset: int, left: float, top: float, right: float, bottom: float) -> void:
    node.set_anchors_preset(preset)
    node.offset_left = left
    node.offset_top = top
    node.offset_right = right
    node.offset_bottom = bottom

func _refresh_player() -> void:
    if player == null:
        return
    if hp_label:
        hp_label.text = str(int(ceil(player.hp)))
        hp_bar.value = clampf(player.hp / player.max_hp, 0.0, 1.0)
        hp_bar.modulate = Color(1, 1, 1, 1) if player.hp > 35.0 else Color(1.4, 0.65, 0.65, 1)
        sh_label.text = str(int(ceil(player.shield)))
        sh_bar.value = clampf(player.shield / player.max_shield, 0.0, 1.0)
    var id := player.current_weapon_id()
    if id != "":
        var w := GameState.weapon(id)
        weapon_name.text = str(w.get("name", id)).to_upper()
        weapon_name.add_theme_color_override("font_color", GameState.weapon_color(id).lightened(0.2))
        weapon_rarity.text = GameState.rarity_name(int(w.get("rarity", 0))).to_upper()
        if player.slot < player.inventory.size():
            mag_label.text = str(int(player.inventory[player.slot]["mag"]))
        var ammo_type := str(w.get("ammo", "light"))
        reserve_label.text = "/ %d" % int(player.reserve.get(ammo_type, 0))
    else:
        weapon_name.text = "UNARMED"
        weapon_rarity.text = ""
        mag_label.text = "—"
        reserve_label.text = ""
    crosshair.color = ThemeFactory.YELLOW if Settings.colorblind else Color(1, 1, 1, 0.9)
    for i in 5:
        var box := slot_boxes[i]
        var have := i < player.inventory.size()
        var active := i == player.slot and have
        box.add_theme_stylebox_override("panel", ThemeFactory.flat_box(Color(ThemeFactory.YELLOW.r, ThemeFactory.YELLOW.g, ThemeFactory.YELLOW.b, 0.2) if active else Color(1, 1, 1, 0.06), 7, 4, 4))
        var sl := slot_labels[i]
        if have:
            var sid := str(player.inventory[i]["id"])
            var sname := str(GameState.weapon(sid).get("name", sid))
            sl.text = "%d %s" % [i + 1, sname.substr(0, 6).to_upper()]
            sl.add_theme_color_override("font_color", ThemeFactory.YELLOW if active else ThemeFactory.INK)
        else:
            sl.text = str(i + 1)
            sl.add_theme_color_override("font_color", Color(1, 1, 1, 0.25))

func _process(delta: float) -> void:
    if player == null:
        return
    hit_t = maxf(0.0, hit_t - delta)
    if hit_label:
        hit_label.modulate.a = clampf(hit_t / 0.16, 0.0, 1.0)
    if announce_t > 0.0:
        announce_t -= delta
        announce_label.modulate.a = clampf(announce_t / 0.5, 0.0, 1.0)
    else:
        announce_label.modulate.a = 0.0
    if storm:
        var alive_text := "?"
        if battle:
            alive_text = str(battle.alive)
        alive_label.text = alive_text
        storm_label.text = "STORM " + storm.time_text() if battle.elapsed>20 else "STORM IN %ds"%ceili(20-battle.elapsed)
        phase_label.text = storm.phase_text() + ("  ·  SHRINKING" if storm.shrinking else "")
    if battle:
        leader_label.text = "%d KOs   /   %d walls   /   %d heals" % [player.kills,battle.materials,player.heals]
        if battle.last_hit > 0: hit_t = .16
        if is_instance_valid(battle.boss): phase_label.text = "EMBERWING   %d HP"%battle.boss.hp
    compass.heading = _heading()
    var id := player.current_weapon_id()
    var w: Dictionary = GameState.weapon(id) if id != "" else {}
    var scoped := player.aim_held and bool(w.get("scoped", false)) and not VRManager.active
    scope.visible = scoped
    if scoped:
        scope.lens_radius = 0.44 if str(w.get("scope", "")) == "sniper" else 0.38
    crosshair.visible = player.alive and not scoped and not player.in_bus and not map_overlay.visible and not VRManager.active
    reload_label.visible = player.reloading
    if player.reloading:
        reload_label.text = "RELOADING  %.1fs" % maxf(0.0, player.reload_t)
    var prompt := ""
    if player.in_bus:
        prompt = "SPACE   JUMP FROM THE BUS"
    elif player.gliding:
        prompt = "GLIDING   ·   STEER WITH WASD"
    elif player.prompt_text != "":
        prompt = player.prompt_text
    if VRManager.active: prompt = prompt.replace("SPACE", "A").replace("WASD", "LEFT STICK").replace("E  ","X  ")
    prompt_label.text = prompt
    prompt_panel.visible = prompt != ""
    var low := 1.0 - clampf(player.hp / 35.0, 0.0, 1.0)
    vignette.color = Color(0.85, 0.1, 0.12, low * 0.28)
    if Input.is_action_just_pressed("map") and not get_tree().paused:
        map_overlay.visible = not map_overlay.visible
    if perf_label.visible:
        perf_t -= delta
        if perf_t <= 0.0:
            perf_t = 0.25
            var dc := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
            var ob := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME)
            perf_label.text = "FPS %d   ·   %.1f ms   ·   %d draws   ·   %d objects   ·   %d nodes" % [Engine.get_frames_per_second(), 1000.0 / maxf(1.0, Engine.get_frames_per_second()), dc, ob, get_tree().get_node_count()]

func _heading() -> float:
    if VRManager.active:
        return fposmod(rad_to_deg(VRManager.heading_yaw()), 360.0)
    return fposmod(-rad_to_deg(player.yaw), 360.0)

func _on_phase(phase: int) -> void:
    if phase == 1:
        announce("ERUPTION — THE EMBERWING WAKES")
    else:
        announce("STORM PHASE %d — GET INSIDE THE RING" % (phase + 1))

func announce(text: String, duration: float = 3.2) -> void:
    announce_text = text
    announce_label.text = text
    announce_t = duration
    announce_label.modulate.a = 1.0
    AudioManager.play_ui("ui-open")

func add_feed(text: String) -> void:
    if feed_box == null or not Settings.subtitles:
        return
    var l := UIComponents.label(text, "MutedLabel", 13, ThemeFactory.INK)
    l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
    l.modulate.a = 0.95
    feed_box.add_child(l)
    while feed_box.get_child_count() > 5:
        var old := feed_box.get_child(0)
        feed_box.remove_child(old)
        old.queue_free()
    var tw := create_tween()
    tw.tween_interval(4.0)
    tw.tween_property(l, "modulate:a", 0.0, 1.2)
    tw.tween_callback(l.queue_free)

func on_hit() -> void:
    hit_t = 0.16
