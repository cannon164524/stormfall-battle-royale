extends Node
## OpenXR uses the same Controls as desktop. The panel forwards pointer events
## into a SubViewport; no invisible collision boxes or duplicate menu state.
signal menu_action(action: String)
var active := false
var menu_open := true
var origin := XROrigin3D.new()
var cam := XRCamera3D.new()
var right := XRController3D.new()
var left := XRController3D.new()
var hud_view: SubViewport
var panel: MeshInstance3D
var laser: MeshInstance3D
var player
var gun := Node3D.new()
var current := ""
var latched := false
var turned := false
var support := false
var drawn := true
var last_grip := false
var lens_view: SubViewport
var lens: Camera3D
var optic: MeshInstance3D
var magnified := false
var hip: MeshInstance3D
var sight_up := .125
var pointer := Vector2.ZERO
var previously_open := false
var held := false
var button_down := false

func _ready() -> void:
    process_mode = Node.PROCESS_MODE_ALWAYS
    add_child(origin)
    origin.add_child(cam)
    cam.current = false
    cam.near = .025
    origin.add_child(left)
    origin.add_child(right)
    left.tracker = &"left_hand"
    right.tracker = &"right_hand"
    left.pose = &"grip"
    right.pose = &"aim"
    origin.add_child(gun)
    origin.hide()
    origin.current = false

func start(layer: CanvasLayer) -> bool:
    if active: return true
    if DisplayServer.get_name() == "headless": return false
    var xr := XRServer.find_interface("OpenXR")
    if xr == null or not (xr.is_initialized() or xr.initialize()): return false
    active = true
    origin.show()
    origin.current = true
    cam.make_current()
    var vp := get_viewport()
    vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
    vp.scaling_3d_scale = .85
    vp.msaa_3d = Viewport.MSAA_2X
    vp.use_taa = false
    vp.use_xr = true
    DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
    Engine.max_fps = 0
    hud_view = SubViewport.new()
    hud_view.size = Vector2i(1600,900)
    hud_view.transparent_bg = true
    hud_view.disable_3d = true
    hud_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    add_child(hud_view)
    layer.custom_viewport = hud_view
    panel = MeshInstance3D.new()
    var quad := QuadMesh.new()
    quad.size = Vector2(2.4,1.35)
    panel.mesh = quad
    var mat := MaterialLibrary.unshaded(Color.WHITE,.999)
    mat.albedo_texture = hud_view.get_texture()
    mat.no_depth_test = true
    mat.render_priority = 50
    panel.material_override = mat
    panel.layers = 4
    panel.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    cam.add_child(panel)
    panel.position.z = -1.65
    laser = MeshInstance3D.new()
    laser.mesh = BoxMesh.new()
    var beam := MaterialLibrary.unshaded(ThemeFactory.CYAN,.9)
    beam.no_depth_test = true
    beam.render_priority = 55
    laser.material_override = beam
    right.add_child(laser)
    lens_view = SubViewport.new()
    lens_view.size = Vector2i(384,384)
    lens_view.render_target_update_mode = SubViewport.UPDATE_DISABLED
    add_child(lens_view)
    lens = Camera3D.new()
    lens.cull_mask = 3
    lens.near = .03
    lens_view.add_child(lens)
    hip = MeshInstance3D.new()
    var ring := SphereMesh.new()
    ring.radius = .06
    ring.height = .12
    hip.mesh = ring
    hip.material_override = MaterialLibrary.emissive(ThemeFactory.CYAN,2)
    hip.layers = 4
    origin.add_child(hip)
    right.button_pressed.connect(right_press)
    left.button_pressed.connect(left_press)
    return true

func right_press(key: String) -> void:
    if menu_open or not is_instance_valid(player): return
    if key=="ax_button":
        if player.in_bus: player.match_ref.drop()
        elif player.is_on_floor(): player.velocity.y = 7.3
    if key=="by_button": player.start_reload()
    if key=="primary_click": player.select_slot(player.slot+1)

func left_press(key: String) -> void:
    if key=="primary_click": menu_action.emit("pause")
    if menu_open or not is_instance_valid(player): return
    if key=="ax_button": player.try_interact()
    if key=="by_button": player.use_heal()

func attach(p) -> void:
    player = p
    player.model.hide()
    origin.global_position = player.global_position
    cam.make_current()
    current = ""
    menu_open = false
    drawn = true

func detach() -> void:
    player = null
    if not active: return
    origin.transform = Transform3D.IDENTITY
    cam.make_current()
    gun.hide()
    hip.hide()
    menu_open = true

func point_menu(trigger: bool) -> void:
    var start := panel.to_local(right.global_position)
    var dir := panel.global_basis.inverse()*(-right.global_basis.z)
    var reach := -start.z/dir.z if dir.z < -.01 else -1.0
    var hit := start+dir*reach
    var over := reach>0 and reach<5 and absf(hit.x)<1.2 and absf(hit.y)<.675
    var length := reach if over else 2.5
    laser.scale = Vector3(.004,.004,length)
    laser.position.z = -length*.5
    if over:
        var motion := InputEventMouseMotion.new()
        motion.position = (Vector2(hit.x,-hit.y)/Vector2(2.4,1.35)+Vector2(.5,.5))*Vector2(hud_view.size)
        motion.relative = motion.position-pointer
        pointer = motion.position
        if button_down: motion.button_mask = MOUSE_BUTTON_MASK_LEFT
        hud_view.push_input(motion,true)
    if (over and trigger and not latched) or (button_down and not trigger):
        var click := InputEventMouseButton.new()
        click.position = pointer
        click.button_index = MOUSE_BUTTON_LEFT
        click.pressed = trigger
        button_down = trigger
        hud_view.push_input(click,true)
    if over and absf(left.get_vector2("primary").y)>.5 and Engine.get_physics_frames()%6==0:
        var wheel := InputEventMouseButton.new()
        wheel.position = pointer
        wheel.button_index = MOUSE_BUTTON_WHEEL_UP if left.get_vector2("primary").y>0 else MOUSE_BUTTON_WHEEL_DOWN
        wheel.pressed = true
        hud_view.push_input(wheel,true)

func _physics_process(_dt: float) -> void:
    if not active: return
    var trigger := right.get_float("trigger")>.55
    if menu_open and not previously_open: latched = trigger
    laser.visible = menu_open
    gun.visible = false
    hip.visible = false
    if menu_open:
        if not previously_open:
            panel.top_level = true
            panel.global_transform = cam.global_transform.translated_local(Vector3(0,0,-1.65))
        previously_open = true
        point_menu(trigger)
        latched = trigger
        return
    previously_open = false
    panel.top_level = false
    panel.transform = Transform3D(Basis.IDENTITY,Vector3(0,0,-1.75))
    latched = trigger
    if not is_instance_valid(player): return
    origin.global_position = player.global_position
    var turn := right.get_vector2("primary").x
    if absf(turn)>.72 and not turned:
        origin.rotate_y(-signf(turn)*PI/6)
        turned = true
    if absf(turn)<.35: turned = false
    if player.in_bus or not right.get_is_active(): return
    var grip := grip_pressed()
    if grip and not last_grip and right.global_position.distance_to(cam.global_position+cam.global_basis*Vector3(.24,-.64,0))<.27:
        drawn = not drawn
    last_grip = grip
    if not drawn: return
    gun.visible = true
    gun.global_transform = right.global_transform
    var offset := left.global_position-right.global_position
    support = left.get_float("grip")>.45 and offset.length()>.16 and offset.normalized().dot(-right.global_basis.z)>.55
    if support: gun.look_at(left.global_position,right.global_basis.y)
    if current != player.current_weapon_id(): rebuild()
    var eye_local := gun.to_local(cam.global_position)
    var off := Vector2(absf(eye_local.x)-.032,eye_local.y-sight_up)
    var aligned := off.length()<.038 and eye_local.z>0 and eye_local.z<.45
    if magnified and aligned:
        lens.global_transform = Transform3D(gun.global_basis,aim_origin())
        lens_view.render_target_update_mode = SubViewport.UPDATE_ONCE
    hip.visible = not aligned
    if hip.visible:
        var query := PhysicsRayQueryParameters3D.create(aim_origin(),aim_origin()+aim_direction()*180,3,[player.get_rid()])
        var hit := cam.get_world_3d().direct_space_state.intersect_ray(query)
        hip.global_position = hit.get("position",query.to)-aim_direction()*.06
        hip.scale = Vector3.ONE*clampf(hip.global_position.distance_to(cam.global_position)*.035,.06,6)

func rebuild() -> void:
    for node in gun.get_children(): node.queue_free()
    current = player.current_weapon_id()
    var weapon: Dictionary = player.current_weapon()
    var model: Node3D = player._build_gun(current)
    model.position.z = -.22
    gun.add_child(model)
    magnified = weapon.get("scope","") in ["sniper","marksman"]
    lens.fov = rad_to_deg(2*atan(.2/maxf(1,str(weapon.get("zoom","1")).to_float())))
    optic = MeshInstance3D.new()
    var quad := QuadMesh.new()
    quad.size = Vector2(.08,.08)
    optic.mesh = quad
    optic.position = Vector3(0,sight_up,-.1)
    gun.add_child(optic)
    var glass := ShaderMaterial.new()
    glass.shader = preload("res://shaders/optic.gdshader")
    glass.set_shader_parameter("scope",magnified)
    glass.set_shader_parameter("image",lens_view.get_texture())
    optic.material_override = glass
    for node in gun.find_children("*","MeshInstance3D",true,false): node.layers = 4

func trigger_pressed() -> bool:
    return drawn and gun.visible and not menu_open and right.get_float("trigger")>.55

func grip_pressed() -> bool:
    return right.get_float("grip")>.5 or support

func sprint_pressed() -> bool:
    return left.get_vector2("primary").length()>.93

func get_move_vector() -> Vector2:
    var v := left.get_vector2("primary")
    return Vector2(v.x,-v.y) if v.length()>.15 else Vector2.ZERO

func aim_origin() -> Vector3:
    return gun.to_global(Vector3(0,sight_up,-.1))

func aim_direction() -> Vector3:
    return -gun.global_basis.z

func head_yaw_basis() -> Basis:
    return Basis(Vector3.UP,cam.global_rotation.y)

func heading_yaw() -> float:
    return -cam.global_rotation.y
