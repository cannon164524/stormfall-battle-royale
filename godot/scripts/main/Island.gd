class_name CalderaIsland
extends Node3D

const M = preload("res://scripts/core/MaterialLibrary.gd")
const ML = preload("res://scripts/core/ModelLibrary.gd")
const POIS = [Vector2(-81,-62), Vector2(77,-72), Vector2(98,37), Vector2(-75,68), Vector2(9,109)]
const NAMES = ["THE KILN", "RIFT WATCH", "CINDER BAY", "ASH CAMP", "THE LANDING"]
# Real building models for each POI, as [model file, height in metres].
const TOWN_MODELS := [
    [["medieval-blacksmith-shop", 7.5], ["cooling-tower", 11.0], ["industrial-storage-tank", 7.0], ["factory-smokestack", 12.0]],
    [["medieval-castle-fortress", 11.0], ["medieval-bell-tower", 13.0], ["fantasy-town-center", 7.0], ["medieval-barracks", 7.5]],
    [["medieval-harbor-port", 7.0], ["shipwreck", 5.5], ["pirate-rowboat", 2.2], ["medieval-fantasy-inn", 8.0]],
    [["survival-camping-tent", 3.2], ["medieval-barracks", 7.0], ["medieval-farmstead", 6.5], ["medieval-castle-gate", 8.0]],
    [["medieval-castle-gate", 9.0], ["medieval-fantasy-inn", 8.5], ["medieval-wooden-gazebo", 4.5], ["medieval-market-stand", 3.0]],
]
# Real tree models as [model file, height in metres].
const TREE_MODELS := [
    ["low-poly-game-oak-tree", 7.5],
    ["low-poly-autumn-oak-tree", 7.0],
    ["low-poly-game-pine-tree", 8.5],
    ["low-poly-round-pine-tree", 7.0],
    ["low-poly-tall-pine-tree", 9.0],
    ["low-poly-conifer-cone-tree", 6.5],
    ["low-poly-tall-palm-tree", 8.0],
]
const ROCK_MODELS := ["rock_single_A", "rock_single_B", "rock_single_C", "rock_single_D", "rock_single_E"]
const MAP_DIR := "res://assets/models/map/"
const ROCK_DIR := "res://assets/models/rocks/"
const TREE_DIR := "res://assets/models/"

var env := Environment.new()
var sun := DirectionalLight3D.new()
var probe := ReflectionProbe.new()
var reflection := SubViewport.new()
var mirror := Camera3D.new()
var chunks: Array[MeshInstance3D] = []
var emissions: Array[GPUParticles3D] = []
var grounds := M.terrain_material()
var water: ShaderMaterial
var rng := RandomNumberGenerator.new()
var batches: Dictionary = {}
var lit := M.emissive(Color("ff863b"), 2.6)
var basalt := M.rock_material()
var box_mesh := BoxMesh.new()
var occluders := Node3D.new()
var detail := Node3D.new()

static func elevation(p: Vector2) -> float:
    var d := p.length()
    var coast := d + sin(p.x*.09)*4.0 + cos(p.y*.05)*4.0
    var base := 5.4 + sin(p.x*.088)*cos(p.y*.064)*2.2 + sin(p.y*.13)*.8
    var cone := smoothstep(64,14,d)*29.0 - smoothstep(15,5,d)*9.0
    return base + cone - smoothstep(128,158,coast)*12.0

static func at(p: Vector2, dy := 0.0) -> Vector3:
    return Vector3(p.x, elevation(p)+dy, p.y)

# Worker thread only returns packed data; all rendering and physics server
# objects are created in bounded batches on the main thread.
static func terrain_data() -> Array:
    var tiles := []
    for z in range(-4,4):
        for x in range(-4,4):
            var arrays := []
            arrays.resize(Mesh.ARRAY_MAX)
            var vertices := PackedVector3Array()
            var normals := PackedVector3Array()
            var indices := PackedInt32Array()
            var tangents := PackedFloat32Array()
            for j in 21:
                for i in 21:
                    var p := Vector2(x*40+i*2,z*40+j*2)
                    var right := at(p+Vector2.RIGHT)-at(p-Vector2.RIGHT)
                    var front := at(p+Vector2.DOWN)-at(p-Vector2.DOWN)
                    vertices.push_back(at(p))
                    normals.push_back(front.cross(right).normalized())
                    var t := right.normalized()
                    tangents.append_array(PackedFloat32Array([t.x,t.y,t.z,1.0]))
                    if i < 20 and j < 20:
                        var n := j*21+i
                        indices.append_array(PackedInt32Array([n,n+1,n+21,n+1,n+22,n+21]))
            arrays[Mesh.ARRAY_VERTEX] = vertices
            arrays[Mesh.ARRAY_NORMAL] = normals
            arrays[Mesh.ARRAY_TANGENT] = tangents
            arrays[Mesh.ARRAY_INDEX] = indices
            tiles.append(arrays)
    return tiles

func tile(data: Array) -> void:
    var mesh := ArrayMesh.new()
    mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
    var part := instance(self,mesh,grounds,Vector3.ZERO)
    chunks.append(part)
    part.create_trimesh_collision()

static func instance(parent: Node, mesh: Mesh, mat: Material, pos: Vector3) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    node.mesh = mesh
    node.material_override = mat
    node.position = pos
    parent.add_child(node)
    return node

func box(parent: Node, pos: Vector3, dimensions: Vector3, mat: Material) -> MeshInstance3D:
    var node := instance(parent,box_mesh,mat,pos)
    node.scale = dimensions
    return node

func solid(pos: Vector3, dimensions: Vector3) -> StaticBody3D:
    var body := StaticBody3D.new()
    var shape := CollisionShape3D.new()
    var cube := BoxShape3D.new()
    cube.size = dimensions
    shape.shape = cube
    body.add_child(shape)
    body.position = pos
    add_child(body)
    return body

## Places a real model with its own texture at `pos`, scaled to `height`
## metres, standing on the ground and centred on the spot. `collide` adds a
## matching box collider, `occlude` a matching box occluder.
func place_model(path: String, pos: Vector3, height: float, yaw: float, collide := true, occlude := false) -> Node3D:
    var node := ML.spawn(path, height)
    if node == null:
        return null
    node.position = pos
    node.rotation.y = yaw
    add_child(node)
    if collide:
        var size: Vector3 = node.get_meta("size")
        var col := Vector3(maxf(size.x * 0.72, 0.6), maxf(size.y, 0.6), maxf(size.z * 0.72, 0.6))
        var body := solid(pos + Vector3.UP * (col.y * 0.5), col)
        body.rotation.y = yaw
        if occlude:
            var occ := OccluderInstance3D.new()
            var occ_shape := BoxOccluder3D.new()
            occ_shape.size = col * 0.94
            occ.occluder = occ_shape
            occ.position = pos + Vector3.UP * (col.y * 0.5)
            occ.rotation.y = yaw
            occluders.add_child(occ)
    return node

## Batches one real model mesh over many transforms (trees, rocks).
func model_batch(key: String, path: String, transforms: Array, distance: float) -> MultiMeshInstance3D:
    if transforms.is_empty():
        return null
    var info := ML.mesh_info(path)
    if info.is_empty():
        return null
    var multi := MultiMesh.new()
    multi.transform_format = MultiMesh.TRANSFORM_3D
    multi.mesh = info["mesh"]
    multi.instance_count = transforms.size()
    for i in transforms.size():
        multi.set_instance_transform(i, transforms[i])
    var group := MultiMeshInstance3D.new()
    group.multimesh = multi
    group.visibility_range_end = distance
    group.visibility_range_end_margin = 6
    group.name = key
    add_child(group)
    batches[key] = group
    return group

func scenery() -> void:
    rng.seed = 1212
    add_child(occluders)
    add_child(detail)
    # Buildings: real models for every town, with matching colliders and occluders.
    for i in POIS.size():
        var row := TOWN_MODELS[i]
        var slot := 0
        for side in [-1,1]:
            for back in [-1,1]:
                var offset := Vector2(side * 10.5, back * 9.5)
                var p := at(POIS[i] + offset)
                var spec = row[slot % row.size()]
                var file: String = spec[0]
                var height: float = float(spec[1])
                var yaw := atan2(-offset.x, -offset.y)
                place_model(MAP_DIR + file + ".glb", p, height, yaw, true, true)
                slot += 1
    # Trees: real tree models batched per species around the island.
    var tree_sets := {}
    for sector in 8:
        for i in 210:
            var p := Vector2.RIGHT.rotated((sector + rng.randf()) * TAU / 8) * rng.randf_range(38, 135)
            var clear := true
            for town in POIS:
                if p.distance_to(town) < 26: clear = false
            if not clear: continue
            var s := rng.randf_range(0.7, 1.3)
            if i < 32:
                var spec = TREE_MODELS[rng.randi() % TREE_MODELS.size()]
                var file: String = spec[0]
                if file == "low-poly-tall-palm-tree" and p.length() < 112: continue
                var tpath := TREE_DIR + file + ".glb"
                if not tree_sets.has(tpath): tree_sets[tpath] = []
                var info := ML.mesh_info(tpath)
                if info.is_empty(): continue
                tree_sets[tpath].append(ML.place(info, at(p), rng.randf() * TAU, float(spec[1]) * s))
                solid(at(p, 1.2), Vector3(.56, 3.4, .56) * Vector3(s, 1, s))
            elif i < 55:
                var rock_file: String = ROCK_MODELS[rng.randi() % ROCK_MODELS.size()]
                var rpath := ROCK_DIR + rock_file + ".gltf"
                if not tree_sets.has(rpath): tree_sets[rpath] = []
                var rinfo := ML.mesh_info(rpath)
                if rinfo.is_empty(): continue
                var rsize := rng.randf_range(1.1, 2.8) * s
                tree_sets[rpath].append(ML.place(rinfo, at(p), rng.randf() * TAU, rsize))
                if rsize > 1.9:
                    solid(at(p, rsize * 0.35), Vector3(rsize * 0.8, rsize * 0.7, rsize * 0.8))
    for path in tree_sets.keys():
        var kind := "Rocks" if str(path).contains("/rocks/") else "Trees"
        model_batch(str(kind) + str(path).get_file(), str(path), tree_sets[path], 165 if str(path).contains("/rocks/") else 205)
    # A ring of real rocks around the crater rim.
    for i in 10:
        var ang := i * TAU / 10.0
        var p := Vector2(cos(ang), sin(ang)) * rng.randf_range(14.5, 17.5)
        var rock_file: String = ROCK_MODELS[i % ROCK_MODELS.size()]
        place_model(ROCK_DIR + rock_file + ".gltf", at(p), rng.randf_range(3.2, 5.2), rng.randf() * TAU, true, false)
    for i in 6:
        var pos := Vector3(6,29,0).rotated(Vector3.UP,i*TAU/6)
        plume(pos,lit,.1,Vector3.UP*2.4)
        plume(pos,M.unshaded(Color("5e5261"),.3),.85,Vector3.UP*4.5)
    lighting()
    Settings.quality_changed.connect(quality)
    quality(Settings.quality)

func plume(pos: Vector3, mat: Material, diameter: float, drift: Vector3) -> GPUParticles3D:
    var cloud := GPUParticles3D.new()
    var process_mat := ParticleProcessMaterial.new()
    process_mat.gravity = drift
    process_mat.direction = Vector3.UP
    process_mat.spread = 60
    process_mat.initial_velocity_min = 1
    process_mat.initial_velocity_max = 4
    process_mat.scale_min = .35
    process_mat.scale_max = 1.1
    cloud.process_material = process_mat
    var shape := BoxMesh.new()
    shape.size = Vector3.ONE*diameter
    shape.material = mat
    cloud.draw_pass_1 = shape
    cloud.amount = 30
    cloud.lifetime = 2.8
    cloud.visibility_aabb = AABB(Vector3(-12,-3,-12), Vector3(24,37,24))
    cloud.position = pos
    cloud.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(cloud)
    emissions.append(cloud)
    cloud.emitting = Settings.particles
    return cloud

func lighting() -> void:
    var atmosphere := WorldEnvironment.new()
    env.background_mode = Environment.BG_SKY
    env.sky = Sky.new()
    env.sky.sky_material = M.sky_material()
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("d1d8ff")
    env.ambient_light_energy = .88
    env.tonemap_mode = Environment.TONE_MAPPER_ACES
    env.tonemap_exposure = 1.12
    env.adjustment_enabled = true
    env.adjustment_saturation = 1.12
    env.glow_intensity = .65
    env.glow_bloom = .07
    env.fog_density = .00165
    env.fog_height = 8
    env.fog_height_density = .014
    env.fog_light_color = Color("e6b1d9")
    env.volumetric_fog_density = .0015
    atmosphere.environment = env
    add_child(atmosphere)
    sun.rotation_degrees = Vector3(-48,-34,0)
    sun.light_color = Color("ffe6c4")
    sun.light_energy = 1.85
    sun.light_angular_distance = .45
    sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
    add_child(sun)
    probe.position.y = 40
    probe.size = Vector3(320,130,320)
    probe.update_mode = ReflectionProbe.UPDATE_ONCE
    probe.cull_mask = 1
    add_child(probe)
    reflection.size = Vector2i(640,360)
    reflection.render_target_update_mode = SubViewport.UPDATE_DISABLED
    add_child(reflection)
    mirror.cull_mask = 1
    reflection.add_child(mirror)
    var ocean := PlaneMesh.new()
    ocean.size = Vector2(900,900)
    ocean.subdivide_depth = 140
    ocean.subdivide_width = 140
    water = M.water_material(reflection.get_texture())
    var surface := instance(self,ocean,water,Vector3.ZERO)
    surface.layers = 2
    surface.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func quality(q: int) -> void:
    if VRManager.active: q = 1
    sun.shadow_enabled = Settings.shadows and q>0
    sun.directional_shadow_max_distance = 35+q*20
    env.fog_enabled = Settings.fog
    env.volumetric_fog_enabled = Settings.fog and q>=2
    env.glow_enabled = Settings.bloom and q>0
    env.ssao_enabled = Settings.ssao and q>=2
    env.ssil_enabled = q>=3
    env.ssr_enabled = q>=2
    probe.visible = q>0
    for e in emissions: e.emitting = Settings.particles and q>0
    water.set_shader_parameter("reflectivity",.72 if q>=2 else 0.0)

func reflect(cam: Camera3D) -> void:
    if Settings.quality<2 or VRManager.active or cam.global_position.y<.5: return
    if Engine.get_frames_drawn()%3 != 0: return
    var normal := Vector3.UP
    var forward := (-cam.global_basis.z).bounce(normal)
    var up := cam.global_basis.y.bounce(normal)
    mirror.fov = cam.fov
    mirror.global_position = cam.global_position.bounce(normal)
    mirror.look_at(mirror.global_position+forward,up)
    reflection.render_target_update_mode = SubViewport.UPDATE_ONCE
