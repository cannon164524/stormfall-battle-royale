extends Node
## Input map, persistent settings and the quality presets.

signal quality_changed(preset: int)
signal hud_changed

const CONFIG_PATH := "user://stormfall_godot_settings.cfg"

enum Quality { LOW, MEDIUM, HIGH, ULTRA }
const QUALITY_NAMES := ["LOW", "MEDIUM", "HIGH", "ULTRA"]

var quality: int = Quality.HIGH
var render_scale: float = 1.0
var shadows: bool = true
var fog: bool = true
var bloom: bool = true
var particles: bool = true
var ssao: bool = true
var fov: float = 78.0
var ui_scale: float = 1.0
var hud_opacity: float = 1.0
var colorblind: bool = false
var subtitles: bool = true
var hold_to_aim: bool = true
var master_volume: float = 0.8
var vr_enabled: bool = false
var show_perf: bool = false
var fullscreen: bool = true
var dynamic_resolution := false
var vsync := true
var frame_cap := 0
var sample_time := 0.0
var samples := 0

func _process(dt: float) -> void:
    if not dynamic_resolution or VRManager.active: return
    samples += 1
    sample_time += dt
    if sample_time < 1.5: return
    var vp := get_viewport()
    var fps := samples/sample_time
    var limit := minf(render_scale,[.55,.77,1.0,1.4][quality])
    var goal := minf(frame_cap,60) if frame_cap>0 else 60.0
    vp.scaling_3d_scale = clampf(vp.scaling_3d_scale+(-.05 if fps<goal*.92 else (.025 if fps>=goal*.985 else 0.0)),.5,limit)
    samples = 0
    sample_time = 0

func _enter_tree() -> void:
    _register_input()

func _ready() -> void:
    load_settings()
    apply_quality(quality, false)

func _register_input() -> void:
    _key("move_forward", KEY_W)
    _key("move_back", KEY_S)
    _key("move_left", KEY_A)
    _key("move_right", KEY_D)
    _key("jump", KEY_SPACE)
    _key("sprint", KEY_SHIFT)
    _key("crouch", KEY_CTRL)
    _key("reload", KEY_R)
    _key("interact", KEY_E)
    _key("map", KEY_TAB)
    _key("pause", KEY_ESCAPE)
    _key("build", KEY_B)
    _key("heal", KEY_H)
    _key("photo_mode", KEY_F)
    _key("slot_1", KEY_1)
    _key("slot_2", KEY_2)
    _key("slot_3", KEY_3)
    _key("slot_4", KEY_4)
    _key("slot_5", KEY_5)
    _mouse("fire", MOUSE_BUTTON_LEFT)
    _mouse("aim", MOUSE_BUTTON_RIGHT)
    _mouse("slot_next", MOUSE_BUTTON_WHEEL_DOWN)
    _mouse("slot_prev", MOUSE_BUTTON_WHEEL_UP)
    _joy_button("jump", JOY_BUTTON_A)
    _joy_button("fire", JOY_BUTTON_RIGHT_SHOULDER)
    _joy_button("aim", JOY_BUTTON_LEFT_SHOULDER)
    _joy_button("reload", JOY_BUTTON_X)
    _joy_button("interact", JOY_BUTTON_Y)
    _joy_button("sprint", JOY_BUTTON_LEFT_STICK)
    _joy_axis("move_forward", JOY_AXIS_LEFT_Y, -1.0)
    _joy_axis("move_back", JOY_AXIS_LEFT_Y, 1.0)
    _joy_axis("move_left", JOY_AXIS_LEFT_X, -1.0)
    _joy_axis("move_right", JOY_AXIS_LEFT_X, 1.0)
    _joy_axis("look_left", JOY_AXIS_RIGHT_X, -1.0)
    _joy_axis("look_right", JOY_AXIS_RIGHT_X, 1.0)
    _joy_axis("look_up", JOY_AXIS_RIGHT_Y, -1.0)
    _joy_axis("look_down", JOY_AXIS_RIGHT_Y, 1.0)

func _key(action: StringName, keycode: Key) -> void:
    if not InputMap.has_action(action):
        InputMap.add_action(action, 0.25)
    for ev in InputMap.action_get_events(action):
        if ev is InputEventKey and ev.physical_keycode == keycode:
            return
    var e := InputEventKey.new()
    e.physical_keycode = keycode
    InputMap.action_add_event(action, e)

func _mouse(action: StringName, button: MouseButton) -> void:
    if not InputMap.has_action(action):
        InputMap.add_action(action, 0.25)
    for ev in InputMap.action_get_events(action):
        if ev is InputEventMouseButton and ev.button_index == button:
            return
    var e := InputEventMouseButton.new()
    e.button_index = button
    InputMap.action_add_event(action, e)

func _joy_button(action: StringName, button: JoyButton) -> void:
    if not InputMap.has_action(action):
        InputMap.add_action(action, 0.25)
    for ev in InputMap.action_get_events(action):
        if ev is InputEventJoypadButton and ev.button_index == button:
            return
    var e := InputEventJoypadButton.new()
    e.button_index = button
    InputMap.action_add_event(action, e)

func _joy_axis(action: StringName, axis: JoyAxis, value: float) -> void:
    if not InputMap.has_action(action):
        InputMap.add_action(action, 0.25)
    var e := InputEventJoypadMotion.new()
    e.axis = axis
    e.axis_value = value
    InputMap.action_add_event(action, e)

func load_settings() -> void:
    var cfg := ConfigFile.new()
    if cfg.load(CONFIG_PATH) != OK:
        return
    quality = clampi(int(cfg.get_value("video", "quality", quality)), 0, 3)
    for key in ["dynamic_resolution","vsync","frame_cap"]: set(key,cfg.get_value("video",key,get(key)))
    render_scale = clampf(float(cfg.get_value("video", "render_scale", render_scale)), 0.5, 1.5)
    shadows = bool(cfg.get_value("video", "shadows", shadows))
    fog = bool(cfg.get_value("video", "fog", fog))
    bloom = bool(cfg.get_value("video", "bloom", bloom))
    particles = bool(cfg.get_value("video", "particles", particles))
    ssao = bool(cfg.get_value("video", "ssao", ssao))
    fov = clampf(float(cfg.get_value("video", "fov", fov)), 60.0, 110.0)
    fullscreen = bool(cfg.get_value("video", "fullscreen", fullscreen))
    ui_scale = clampf(float(cfg.get_value("ui", "scale", ui_scale)), 0.75, 1.5)
    hud_opacity = clampf(float(cfg.get_value("ui", "hud_opacity", hud_opacity)), 0.25, 1.0)
    colorblind = bool(cfg.get_value("ui", "colorblind", colorblind))
    subtitles = bool(cfg.get_value("ui", "subtitles", subtitles))
    show_perf = bool(cfg.get_value("ui", "show_perf", show_perf))
    hold_to_aim = bool(cfg.get_value("controls", "hold_to_aim", hold_to_aim))
    master_volume = clampf(float(cfg.get_value("audio", "master", master_volume)), 0.0, 1.0)
    vr_enabled = bool(cfg.get_value("xr", "enabled", vr_enabled))

func save_settings() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("video", "quality", quality)
    cfg.set_value("video", "render_scale", render_scale)
    cfg.set_value("video", "shadows", shadows)
    cfg.set_value("video", "fog", fog)
    cfg.set_value("video", "bloom", bloom)
    cfg.set_value("video", "particles", particles)
    cfg.set_value("video", "ssao", ssao)
    cfg.set_value("video", "fov", fov)
    cfg.set_value("video", "fullscreen", fullscreen)
    cfg.set_value("ui", "scale", ui_scale)
    cfg.set_value("ui", "hud_opacity", hud_opacity)
    cfg.set_value("ui", "colorblind", colorblind)
    cfg.set_value("ui", "subtitles", subtitles)
    cfg.set_value("ui", "show_perf", show_perf)
    cfg.set_value("controls", "hold_to_aim", hold_to_aim)
    cfg.set_value("audio", "master", master_volume)
    cfg.set_value("xr", "enabled", vr_enabled)
    for key in ["dynamic_resolution","vsync","frame_cap"]: cfg.set_value("video",key,get(key))
    cfg.save(CONFIG_PATH)

func apply_quality(preset: int, save: bool = true) -> void:
    quality = clampi(preset, 0, 3)
    var vp := get_viewport()
    if vp and DisplayServer.get_name() != "headless" and not VRManager.active:
        match quality:
            Quality.LOW:
                vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR2
                vp.scaling_3d_scale = minf(render_scale, 0.55)
                vp.msaa_3d = Viewport.MSAA_DISABLED
                vp.use_taa = false
                vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
            Quality.MEDIUM:
                vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR2
                vp.scaling_3d_scale = minf(render_scale, 0.77)
                vp.msaa_3d = Viewport.MSAA_DISABLED
                vp.use_taa = true
                vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
            Quality.HIGH:
                vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR2
                vp.scaling_3d_scale = render_scale
                vp.msaa_3d = Viewport.MSAA_2X
                vp.use_taa = true
                vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
            Quality.ULTRA:
                vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
                vp.scaling_3d_scale = maxf(render_scale, 1.0)
                vp.msaa_3d = Viewport.MSAA_4X
                vp.use_taa = false
                vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
    apply_window()
    if save:
        save_settings()
    quality_changed.emit(quality)
    hud_changed.emit()

func apply_window() -> void:
    if DisplayServer.get_name() == "headless":
        return
    if VRManager.active: return
    Engine.max_fps = frame_cap
    DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if vsync else DisplayServer.VSYNC_DISABLED)
    var mode := DisplayServer.WINDOW_MODE_FULLSCREEN if fullscreen else DisplayServer.WINDOW_MODE_WINDOWED
    if DisplayServer.window_get_mode() != mode:
        DisplayServer.window_set_mode(mode)

func set_setting(key: String, value: Variant) -> void:
    match key:
        "quality":
            apply_quality(int(value))
            return
        "render_scale":
            render_scale = clampf(float(value), 0.5, 1.5)
            apply_quality(quality, false)
        "shadows":
            shadows = bool(value)
        "fog":
            fog = bool(value)
        "bloom":
            bloom = bool(value)
        "particles":
            particles = bool(value)
        "ssao":
            ssao = bool(value)
        "fov":
            fov = clampf(float(value), 60.0, 110.0)
        "ui_scale":
            ui_scale = clampf(float(value), 0.75, 1.5)
        "hud_opacity":
            hud_opacity = clampf(float(value), 0.25, 1.0)
        "colorblind":
            colorblind = bool(value)
        "subtitles":
            subtitles = bool(value)
        "hold_to_aim":
            hold_to_aim = bool(value)
        "master_volume":
            master_volume = clampf(float(value), 0.0, 1.0)
        "show_perf":
            show_perf = bool(value)
        "fullscreen":
            fullscreen = bool(value)
            apply_window()
        "vr_enabled":
            vr_enabled = bool(value)
        "dynamic_resolution", "vsync", "frame_cap":
            set(key, int(value) if key == "frame_cap" else bool(value))
            apply_quality(quality,false)
        _:
            return
    save_settings()
    quality_changed.emit(quality)
    hud_changed.emit()
