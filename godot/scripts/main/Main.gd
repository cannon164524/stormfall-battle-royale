extends Node

const UI = preload("res://scripts/ui/UIComponents.gd")
const T = preload("res://scripts/ui/ThemeFactory.gd")
const TABS = ["PLAY","LOCKER","SPRITES","ITEM SHOP","BATTLE PASS","COMPETITIVE","SETTINGS"]
var layer := CanvasLayer.new()
var screen := Control.new()
var content: VBoxContainer
var game: Battle
var hud: BattleHud
var status: Label
var menu := 0
var paused := false
var endless := false
var level := 1
var inventory := []
var smoke := false
var photo := false
var toast: Label

func _ready() -> void:
    process_mode = Node.PROCESS_MODE_ALWAYS
    layer.layer = 10
    add_child(layer)
    layer.add_child(screen)
    screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    # the root overlay must never swallow mouse motion: the player's
    # _unhandled_input mouse-look would never receive it (its buttons still
    # receive clicks because children are picked before the parent)
    screen.mouse_filter = Control.MOUSE_FILTER_IGNORE
    screen.theme = T.get_theme()
    Settings.hud_changed.connect(scale_ui)
    VRManager.menu_action.connect(vr_menu)
    scale_ui()
    lobby()
    smoke = "--smoke" in OS.get_cmdline_user_args()
    if smoke: run_checks.call_deferred()
    elif "--vr" in OS.get_cmdline_user_args(): start_vr()

func scale_ui() -> void:
    get_window().content_scale_factor = Settings.ui_scale
    if is_instance_valid(hud):
        hud.root.modulate.a = Settings.hud_opacity
        hud.perf_label.visible = Settings.show_perf

func clear() -> void:
    for node in screen.get_children():
        screen.remove_child(node)
        node.queue_free()
    Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func base(title: String, note: String) -> void:
    clear()
    var bg := ColorRect.new()
    screen.add_child(bg)
    bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    if not is_instance_valid(game):
        var shader := ShaderMaterial.new()
        shader.shader = preload("res://shaders/ui_backdrop.gdshader")
        bg.material = shader
    else: bg.color = Color(.035,.016,.08,.82)
    var margin := MarginContainer.new()
    screen.add_child(margin)
    margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    for edge in ["top","left","right","bottom"]: margin.add_theme_constant_override("margin_"+edge,40)
    var stack := UI.vbox(20)
    margin.add_child(stack)
    var header := UI.hbox(16)
    stack.add_child(header)
    header.add_child(UI.label("STORMFALL", "TitleLabel", 44))
    header.add_child(UI.chip("CH 02   /   THE RIFT AGE",T.ROSE))
    header.add_child(UI.spacer())
    header.add_child(UI.chip("LEVEL  %d" % GameState.profile.level,T.LILAC))
    header.add_child(UI.chip("%d V-BUCKS" % GameState.profile.v_bucks))
    header.add_child(UI.chip("%d GOLD" % GameState.profile.gold,T.YELLOW))
    if not is_instance_valid(game):
        var tabs := UI.hbox(8)
        stack.add_child(tabs)
        for i in TABS.size():
            tabs.add_child(UI.button(TABS[i],"TabActive" if i==menu else "TabButton",lobby.bind(i)))
    stack.add_child(UI.separator())
    var head := UI.hbox(16)
    stack.add_child(head)
    head.add_child(UI.label(title,"TitleLabel",56))
    head.add_child(UI.spacer())
    head.add_child(UI.label(note,"AccentLabel",17))
    var scroll := ScrollContainer.new()
    scroll.follow_focus = true
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    stack.add_child(scroll)
    content = UI.vbox(16)
    content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.add_child(content)
    var foot := UI.hbox()
    stack.add_child(foot)
    toast = UI.label("","AccentLabel",17,T.YELLOW)
    foot.add_child(toast)
    foot.add_child(UI.spacer())
    foot.add_child(UI.label("WINDOWS    /    GODOT    /    v"+Version.VERSION,"MutedLabel"))
    if not is_instance_valid(game): foot.add_child(UI.button("QUIT","GhostButton",get_tree().quit))

func action(text: String, task: Callable, primary := false) -> Button:
    var b := UI.button(text,"PrimaryButton" if primary else "Button",task,Vector2(0,58))
    content.add_child(b)
    if primary: b.grab_focus()
    return b

func lobby(page := 0, message := "") -> void:
    if is_instance_valid(game):
        VRManager.detach()
        game.queue_free()
        game = null
    if is_instance_valid(hud):
        hud.queue_free()
        hud = null
    paused = false
    if VRManager.active: VRManager.menu_open = true
    menu = page
    base("CALDERA ISLAND" if page==0 else str(TABS[page]),"NATIVE EDITION   /   SOLO")
    toast.text = message
    var profile := GameState.profile
    match page:
        0:
            var row := UI.hbox(24)
            content.add_child(row)
            var cover := TextureRect.new()
            cover.texture = load("res://assets/cover-br.png")
            cover.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
            cover.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
            cover.custom_minimum_size = Vector2(440,352)
            cover.size_flags_horizontal = Control.SIZE_EXPAND_FILL
            row.add_child(cover)
            var info := UI.card("INFINITE ROYALE" if endless else "BATTLE ROYALE","48 FIGHTERS     /     5 LANDING ZONES")
            row.add_child(info.panel)
            info.panel.custom_minimum_size.x = 470
            info.body.add_child(UI.gap())
            info.body.add_child(UI.label("Daily contracts","HeadingLabel"))
            for contract in GameState.CONTRACTS:
                info.body.add_child(UI.label("%s     %d / %d" % [contract.title,profile.contracts.get(contract.id,0),contract.target],"SubheadingLabel"))
            info.body.add_child(UI.gap())
            info.body.add_child(UI.button("SWITCH TO SOLO" if endless else "SWITCH TO INFINITE", "GhostButton",switch_mode))
            var claimed: bool = profile.crate_day==Time.get_date_string_from_system()
            var crate := UI.button("DAILY CRATE OPENED" if claimed else "CLAIM DAILY CRATE","Button",claim)
            crate.disabled = claimed
            info.body.add_child(crate)
            action("DEPLOY    /    SOLO" if not endless else "BEGIN RUN",deploy,true)
            if not VRManager.active: action("PLAY IN VR    /    OPENXR",start_vr)
            content.add_child(UI.label("WASD  Move     Shift  Sprint     Space  Drop / jump     E  Loot     R  Reload     H  Heal     B  Wall     Tab  Map     F  Photo", "MutedLabel",16))
        1,2:
            for item in (GameState.SKINS if page==1 else GameState.SPRITES):
                var equipped: bool = item.id == (profile.skin if page==1 else profile.sprite)
                var owned: bool = item.id in (profile.skins if page==1 else profile.sprites)
                var text := "%s     /     %s     •     %s" % [item.name,item.blurb,"EQUIPPED" if equipped else ("EQUIP" if owned else "LOCKED")]
                var button := action(text,equip.bind(item.id),equipped)
                button.disabled = not owned
                button.add_theme_color_override("font_color",item.accent if page==1 else item.color.lightened(.4))
        3:
            for item in GameState.SHOP_ITEMS:
                var owned: bool = item.grant in profile.skins or item.grant in profile.sprites
                var price := "%d V-BUCKS" % item.price if item.price else "500 GOLD"
                action(item.name+"     /     "+("OWNED" if owned else price),buy.bind(item)).disabled = owned
        4:
            content.add_child(UI.label("TIER %d   /   10       •       %d PASS XP"%[GameState.pass_tier(),profile.pass_xp],"HeadingLabel"))
            content.add_child(UI.progress(GameState.pass_progress(),T.ROSE))
            for tier in GameState.PASS_TIERS:
                var claimed: bool = tier.tier in profile.pass_claimed
                var text := "%02d    /    100 V-BUCKS    %s   •   %s"%[tier.tier,tier.skin.to_upper(),"CLAIMED" if claimed else ("CLAIM" if GameState.pass_tier()>=tier.tier else "LOCKED")]
                action(text,claim_tier.bind(tier.tier)).disabled = claimed or tier.tier>GameState.pass_tier()
        5:
            var row := UI.hbox(20)
            content.add_child(row)
            for key in ["matches","wins","kills","damage"]:
                var card := UI.card(str(key).to_upper(),"LIFETIME  /  LOCAL")
                card.panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
                card.body.add_child(UI.label(str(int(profile[key])),"TitleLabel",68,T.YELLOW))
                row.add_child(card.panel)
            action("PLAY SOLO",lobby,true)
        6: settings_page()
    if page!=0:
        var back := action("BACK TO PLAY",lobby)
        back.grab_focus()

func switch_mode() -> void:
    endless = not endless
    lobby()

func claim() -> void:
    var result := GameState.claim_daily_crate()
    lobby(0,result.get("detail","Already claimed"))

func equip(id: String) -> void:
    if menu==1: GameState.equip_skin(id)
    else: GameState.equip_sprite(id)
    lobby(menu,"Equipped")

func buy(item: Dictionary) -> void:
    lobby(3,"Purchase complete" if GameState.buy_shop_item(item) else "Not enough currency")

func claim_tier(tier: int) -> void:
    if GameState.claim_pass_tier(tier): lobby(4,"Tier %d claimed"%tier)

func settings_page() -> void:
    content.add_child(UI.option_row("Graphics preset",Settings.QUALITY_NAMES,Settings.quality,func(i): Settings.set_setting("quality",i)))
    for key in ["shadows","fog","ssao","bloom","particles","fullscreen","show_perf","hold_to_aim","colorblind","subtitles","dynamic_resolution","vsync"]:
        content.add_child(UI.toggle_row(key.capitalize(),"",bool(Settings.get(key)),setting.bind(key)))
    for s in [["render_scale",.5,1.4,.05],["fov",60,110,1],["ui_scale",.8,1.5,.05],["hud_opacity",.25,1,.05],["master_volume",0,1,.05],["frame_cap",0,240,15]]:
        content.add_child(UI.slider_row(s[0].capitalize(),float(s[1]),float(s[2]),float(s[3]),float(Settings.get(s[0])),"%.2f",setting.bind(s[0])))

func setting(value, key: String) -> void:
    Settings.set_setting(key,value)

func vr_menu(what: String) -> void:
    match what:
        "pause":
            if paused: resume()
            elif game and game.playing: pause_match()

func start_vr() -> void:
    if VRManager.start(layer): lobby(0,"OpenXR active")
    else: toast.text = "No OpenXR session. Start Quest Link or SteamVR and relaunch."

func deploy(continuing := false) -> void:
    if is_instance_valid(game):
        VRManager.detach()
        game.queue_free()
    if is_instance_valid(hud): hud.queue_free()
    if not continuing:
        level = 1
        inventory.clear()
    paused = false
    VRManager.menu_open = true
    game = Battle.new()
    game.smoke = smoke
    game.process_mode = Node.PROCESS_MODE_PAUSABLE
    game.endless = endless
    game.level = level
    game.carried = inventory.duplicate()
    base("DROPPING INTO CALDERA", "ROUND %02d"%level)
    var bar := UI.progress(.05,T.YELLOW,500,16)
    content.add_child(bar)
    game.progress.connect(func(t): bar.value = t)
    game.loaded.connect(enter_match)
    game.finished.connect(results)
    add_child(game)

func enter_match() -> void:
    clear()
    hud = BattleHud.new()
    if VRManager.active: VRManager.hud_view.add_child(hud)
    else: add_child(hud)
    hud.setup(game.player,game.storm,game)
    scale_ui()
    if not VRManager.active: Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
    VRManager.menu_open = false

func results(result: Dictionary) -> void:
    hud.visible = false
    VRManager.menu_open = true
    base("VICTORY" if result.won else "PLACED #%d"%result.placement,"SOLO  /  ROUND %02d"%level)
    content.add_child(UI.label("%d ELIMINATIONS      •      %d DAMAGE"%[result.kills,result.damage],"HeadingLabel",30,T.CYAN))
    if endless and result.won:
        inventory.clear()
        for entry in game.player.inventory: inventory.append(entry.id)
        level += 1
        action("CONTINUE RUN",deploy.bind(true),true)
    else: action("PLAY AGAIN",deploy,true)
    action("LOBBY",lobby)

func pause_match(options := false) -> void:
    paused = true
    VRManager.menu_open = true
    game.process_mode = Node.PROCESS_MODE_DISABLED
    hud.visible = false
    base("SETTINGS" if options else "PAUSED","CALDERA ISLAND")
    action("RESUME",resume,true)
    if options: settings_page()
    else: action("SETTINGS",pause_match.bind(true))
    action("LEAVE MATCH",lobby)

func resume() -> void:
    paused = false
    game.process_mode = Node.PROCESS_MODE_PAUSABLE
    hud.visible = true
    clear()
    VRManager.menu_open = false
    if not VRManager.active: Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _unhandled_input(event: InputEvent) -> void:
    if event is InputEventKey and event.pressed and event.keycode == KEY_F11:
        Settings.set_setting("fullscreen", not Settings.fullscreen)
    if not is_instance_valid(game):
        if event.is_action_pressed("pause"): lobby()
        return
    if is_instance_valid(game) and not game.playing: return
    if photo:
        if event is InputEventMouseMotion:
            game.photo_angle += event.relative.x*.008
            game.photo.position = game.player.position + Vector3(0,2.5,4).rotated(Vector3.UP,game.photo_angle)
            game.photo.look_at(game.player.position+Vector3.UP)
        if event.is_action_pressed("fire"):
            get_viewport().get_texture().get_image().save_png("user://Caldera-%d.png" % int(Time.get_unix_time_from_system()))
        if event.is_action_pressed("pause") or event.is_action_pressed("photo_mode"):
            game.player.cam.make_current()
            game.photo.queue_free()
            photo = false
            resume()
        return
    if paused and event.is_action_pressed("pause"):
        resume()
        return
    if event.is_action_pressed("pause") and not paused and not VRManager.active:
        pause_match()
    elif not paused and not VRManager.active and event.is_action_pressed("photo_mode"):
        photo = true
        game.process_mode = Node.PROCESS_MODE_DISABLED
        hud.visible = false
        game.photo = Camera3D.new()
        game.add_child(game.photo)
        game.photo.global_transform = game.player.cam.global_transform
        game.photo.make_current()

func run_checks() -> void:
    for page in TABS.size(): lobby(page)
    lobby()
    deploy()
    await game.loaded
    await get_tree().physics_frame
    # Real art check: the character, map models and textures must all be loaded.
    var art_ok := (game.player.avatar != null and not game.island.batches.is_empty()
        and game.island.grounds.get_shader_parameter("rock_nor") != null
        and ResourceLoader.exists("res://assets/textures/sky/belfast_sunset_puresky_2k.hdr")
        and ResourceLoader.exists("res://assets/models/map/medieval-castle-fortress.glb"))
    if not art_ok:
        push_error("REAL_ART_MISSING")
        get_tree().quit(1)
        return
    game.drop()
    game.player.give_weapon("tremor")
    game.player.fire()
    game.chests[0].interact(game.player)
    game.storm.start()
    for i in 12: await get_tree().physics_frame
    pause_match(true)
    resume()
    var nodes := get_tree().get_node_count()
    print("BUDGET nodes=",nodes," draws=",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," triangles=",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," particle systems=",game.island.emissions.size()," fps=",Engine.get_frames_per_second())
    if nodes>8000 or game.bots.size()!=47 or game.player.in_bus or not game.chests[0].opened or game.player.inventory[2].mag!=2:
        get_tree().quit(1)
        return
    game.finish(false)
    await get_tree().process_frame
    deploy()
    await game.loaded
    game.finish(true)
    lobby()
    await get_tree().process_frame
    print("STORMFALL_SMOKE_OK ",Version.VERSION)
    get_tree().quit()
