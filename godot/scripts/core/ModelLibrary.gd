class_name ModelLibrary
extends RefCounted
## Loads the real .glb/.gltf models the Godot build ships (godot/assets/models)
## and normalises them: every model is scaled to the height the game needs,
## stands on y = 0 and is centred on its footprint, so what is drawn and what
## collides are the same shape. No mesh is built from primitives at runtime.

static var _scenes: Dictionary = {}
static var _mesh_cache: Dictionary = {}

static func scene(path: String) -> PackedScene:
    if _scenes.has(path):
        return _scenes[path]
    var ps: PackedScene = null
    if ResourceLoader.exists(path):
        var res = load(path)
        if res is PackedScene:
            ps = res
    _scenes[path] = ps
    return ps

static func _collect_meshes(node: Node, xform: Transform3D, out: Array) -> void:
    var here := xform
    if node is Node3D and node.get_parent() != null:
        here = xform * (node as Node3D).transform
    if node is MeshInstance3D and (node as MeshInstance3D).mesh != null:
        out.append([node, here])
    for child in node.get_children():
        _collect_meshes(child, here, out)

static func bounds(root: Node3D) -> AABB:
    var meshes: Array = []
    _collect_meshes(root, Transform3D.IDENTITY, meshes)
    var box := AABB()
    var first := true
    for item in meshes:
        var mi: MeshInstance3D = item[0]
        var xform: Transform3D = item[1]
        var b: AABB = xform * mi.mesh.get_aabb()
        if first:
            box = b
            first = false
        else:
            box = box.merge(b)
    return box

## Returns a wrapper Node3D with the model inside, scaled to `height` metres
## (or its own size when height <= 0), feet on y = 0, footprint centred.
## meta "size" is its world-sized bounding box at scale 1 of the wrapper.
static func spawn(path: String, height: float = 0.0) -> Node3D:
    var ps := scene(path)
    if ps == null:
        return null
    var inner := ps.instantiate()
    if inner == null or not (inner is Node3D):
        return null
    var root := inner as Node3D
    var box := bounds(root)
    if box.size.length() < 0.0001:
        inner.free()
        return null
    var s := 1.0
    if height > 0.0 and box.size.y > 0.001:
        s = height / box.size.y
    var centre := box.position + box.size * 0.5
    var offset := Vector3(-centre.x, -box.position.y, -centre.z)
    var wrapper := Node3D.new()
    wrapper.name = path.get_file().get_basename()
    root.position = offset
    root.scale = Vector3.ONE * s
    wrapper.add_child(root)
    wrapper.set_meta("size", box.size * s)
    return wrapper

## One mesh of a model, prepared for MultiMesh batching: the mesh, the
## transform of its mesh node relative to the scene root, and the bounds in
## root space.
static func mesh_info(path: String) -> Dictionary:
    if _mesh_cache.has(path):
        return _mesh_cache[path]
    var ps := scene(path)
    if ps == null:
        return {}
    var root := ps.instantiate()
    if root == null:
        return {}
    var meshes: Array = []
    _collect_meshes(root, Transform3D.IDENTITY, meshes)
    var info := {}
    if not meshes.is_empty():
        var mi: MeshInstance3D = meshes[0][0]
        var xform: Transform3D = meshes[0][1]
        var mesh: Mesh = mi.mesh
        info = {"mesh": mesh, "local": xform, "box": xform * mesh.get_aabb()}
    root.free()
    _mesh_cache[path] = info
    return info

## The MultiMesh instance transform that places a model of `info` at `pos`,
## turned by `yaw`, standing `height` metres tall and centred on its footprint.
static func place(info: Dictionary, pos: Vector3, yaw: float, height: float) -> Transform3D:
    var box: AABB = info["box"]
    var s := 1.0
    if height > 0.0 and box.size.y > 0.001:
        s = height / box.size.y
    var centre := box.position + box.size * 0.5
    var offset := Vector3(-centre.x, -box.position.y, -centre.z)
    var basis := Basis(Vector3.UP, yaw).scaled(Vector3(s, s, s))
    return Transform3D(basis, pos) * Transform3D(Basis.IDENTITY, offset) * (info["local"] as Transform3D)

## Recursively finds the first node of a class (e.g. "AnimationPlayer",
## "Skeleton3D") inside an instanced model.
static func find_node_of(root: Node, type_name: String) -> Node:
    if root.is_class(type_name):
        return root
    for child in root.get_children():
        var hit := find_node_of(child, type_name)
        if hit != null:
            return hit
    return null

## Plays the first motion in `candidates` the imported animation player has,
## looping it when asked, falling back to a substring match.
static func play_motion(player: AnimationPlayer, candidates: Array, looped := true, blend := 0.15) -> String:
    if player == null:
        return ""
    var pick := ""
    for name in candidates:
        if player.has_animation(name):
            pick = name
            break
    if pick == "":
        var list := player.get_animation_list()
        for want in candidates:
            for name in list:
                if str(name).to_lower().find(str(want).to_lower()) >= 0:
                    pick = str(name)
                    break
            if pick != "":
                break
    if pick == "":
        return ""
    if looped:
        for lib_name in player.get_animation_library_list():
            var lib = player.get_animation_library(lib_name)
            if lib != null and lib.has_animation(pick):
                var anim = lib.get_animation(pick)
                if anim != null:
                    anim.loop_mode = Animation.LOOP_LINEAR
                break
    if str(player.current_animation) != pick:
        player.play(pick, blend)
    return pick

## Tints every surface material of a model with `tint` while keeping the
## model's own real texture.
static func tint_model(root: Node, tint: Color) -> void:
    var meshes: Array = []
    _collect_meshes(root, Transform3D.IDENTITY, meshes)
    for item in meshes:
        var mi: MeshInstance3D = item[0]
        if mi.mesh == null:
            continue
        for i in mi.mesh.get_surface_count():
            var mat = mi.get_active_material(i)
            if mat is StandardMaterial3D:
                var copy = mat.duplicate()
                copy.albedo_color = tint
                mi.set_surface_override_material(i, copy)
