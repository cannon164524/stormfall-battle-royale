class_name CalderaIsland
extends Node3D

const M = preload("res://scripts/core/MaterialLibrary.gd")
const POIS = [Vector2(-81,-62), Vector2(77,-72), Vector2(98,37), Vector2(-75,68), Vector2(9,109)]
const NAMES = ["THE KILN", "RIFT WATCH", "CINDER BAY", "ASH CAMP", "THE LANDING"]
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

func batch(key: String, mesh: Mesh, mat: Material, poses: Array, distance: float) -> MultiMeshInstance3D:
    var multi := MultiMesh.new()
    multi.transform_format = MultiMesh.TRANSFORM_3D
    multi.mesh = mesh
    multi.instance_count = poses.size()
    for i in poses.size():
        multi.set_instance_transform(i,poses[i])
    var group := MultiMeshInstance3D.new()
    group.multimesh = multi
    group.material_override = mat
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
    var wall := M.building_material(Color("dfad88"))
    var roof := M.building_material(Color("325878"))
    var glow := M.emissive(Color("7debff"),1.3)
    basalt.albedo_texture = load("res://assets/textures/rock.png")
    for i in POIS.size():
        var walls := []
        var roofs := []
        var windows := []
        for side in [-1,1]:
            for row in [-1,1]:
                var p := at(POIS[i]+Vector2(side*10,row*9))
                var h := rng.randf_range(4.5,8.0)
                var size := Vector3(9,h+3,8)
                var center := p+Vector3.UP*(h-3)*.5
                walls.append(Transform3D(Basis.from_scale(size),center))
                solid(center,size)
                var occ := OccluderInstance3D.new()
                var occ_shape := BoxOccluder3D.new()
                occ_shape.size = size*.94
                occ.occluder = occ_shape
                occ.position = center
                occluders.add_child(occ)
                roofs.append(Transform3D(Basis.from_scale(Vector3(9.8,.65,8.7)),p+Vector3.UP*h))
                for face in [-1,1]:
                    for a in [-2,0,2]:
                        windows.append(Transform3D(Basis.from_scale(Vector3(1.45,1.2,.1)),p+Vector3(a,h-1.8,face*4)))
        batch("Walls%d"%i,box_mesh,wall,walls,350)
        batch("Roofs%d"%i,box_mesh,roof,roofs,350)
        batch("Windows%d"%i,box_mesh,glow,windows,165)
    var leaf := M.foliage_material(Color("418364"))
    var trunk := M.building_material(Color("634554"))
    var low := CylinderMesh.new()
    low.radial_segments = 5
    low.rings = 1
    low.top_radius = .08
    low.bottom_radius = .7
    low.height = 1
    for sector in 8:
        var trunks := []
        var crowns := []
        var stones := []
        var grass := []
        for i in 210:
            var p := Vector2.RIGHT.rotated((sector+rng.randf())*TAU/8)*rng.randf_range(38,135)
            var clear := true
            for town in POIS:
                if p.distance_to(town)<23: clear = false
            if not clear: continue
            var s := rng.randf_range(.65,1.3)
            if i < 32:
                trunks.append(Transform3D(Basis.from_scale(Vector3(.55,3,.55)*s),at(p,s)))
                crowns.append(Transform3D(Basis.from_scale(Vector3(3,5,3)*s),at(p,4*s)))
                solid(at(p,1.2),Vector3(.55,3.5,.55)*s)
            elif i < 55:
                var dim := Vector3(2.4,2,1.8)*s
                stones.append(Transform3D(Basis.from_scale(dim),at(p)))
                solid(at(p),dim)
            else:
                grass.append(Transform3D(Basis.from_scale(Vector3(.65,.82,.65)*s),at(p,.25)))
        batch("Trunks%d"%sector,box_mesh,trunk,trunks,205)
        batch("Pines%d"%sector,low,leaf,crowns,205)
        batch("Stones%d"%sector,box_mesh,basalt,stones,165)
        batch("Grass%d"%sector,low,leaf,grass,75).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    var crater := CylinderMesh.new()
    crater.top_radius = 11
    crater.bottom_radius = 11
    crater.height = 1
    instance(self,crater,lit,Vector3(0,28,0))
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
