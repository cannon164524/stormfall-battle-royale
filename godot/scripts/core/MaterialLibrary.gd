class_name MaterialLibrary
extends RefCounted
## One PBR material library shared by world, guns, characters, foliage and props.
## Every surface wears real Poly Haven photographs shipped under
## res://assets/textures/real — albedo, normal and roughness maps — while the
## real models carry their own textures; nothing here draws a texture from
## noise.

static var _cache: Dictionary = {}

static func texture(path: String) -> Texture2D:
    if _cache.has(path):
        return _cache[path]
    var tex: Texture2D = null
    if ResourceLoader.exists(path):
        var res = load(path)
        if res is Texture2D:
            tex = res
    _cache[path] = tex
    return tex

## A PBR material built from a real photograph set in res://assets/textures/real:
## <name>.jpg albedo, <name>_normal.jpg and <name>_rough.jpg.
static func real_material(name: String, tint: Color = Color.WHITE, roughness: float = 1.0,
        metallic: float = 0.0, triplanar_scale: float = 0.35) -> StandardMaterial3D:
    var key := "real_%s_%s_%s_%s_%s" % [name, tint.to_html(), roughness, metallic, triplanar_scale]
    if _cache.has(key):
        return _cache[key]
    var m := StandardMaterial3D.new()
    m.albedo_color = tint
    m.albedo_texture = texture("res://assets/textures/real/%s.jpg" % name)
    m.roughness = clampf(roughness, 0.0, 1.0)
    m.metallic = metallic
    m.metallic_specular = 0.5
    m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
    m.normal_enabled = true
    m.normal_texture = texture("res://assets/textures/real/%s_normal.jpg" % name)
    m.normal_scale = 0.85
    m.roughness_texture = texture("res://assets/textures/real/%s_rough.jpg" % name)
    m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
    m.uv1_triplanar = true
    m.uv1_world_triplanar = true
    m.uv1_scale = Vector3(triplanar_scale, triplanar_scale, triplanar_scale)
    _cache[key] = m
    return m

static func pbr(albedo: Color, roughness: float = 0.78, metallic: float = 0.0, seed_value: int = 1,
        rim: float = 0.0, emissive: Color = Color.BLACK, emissive_energy: float = 0.0,
        sss: bool = false, triplanar_scale: float = 0.35) -> StandardMaterial3D:
    var m := real_material("rock", albedo, roughness, metallic, triplanar_scale)
    if rim > 0.0 and not m.rim_enabled:
        m.rim_enabled = true
        m.rim = rim
        m.rim_tint = 0.6
    if emissive_energy > 0.0 and not m.emission_enabled:
        m.emission_enabled = true
        m.emission = emissive
        m.emission_energy_multiplier = emissive_energy
    if sss and not m.subsurf_scatter_enabled:
        m.subsurf_scatter_enabled = true
        m.subsurf_scatter_strength = 0.35
    return m

static func character_material(color: Color, accent: Color = Color("#ffe14a")) -> StandardMaterial3D:
    var m := pbr(color, 0.62, 0.05, 31, 0.9, accent, 0.25, true, 0.5)
    m.normal_scale = 0.5
    return m

static func weapon_material(color: Color) -> StandardMaterial3D:
    var m := pbr(color, 0.34, 0.78, 47, 0.55, color, 0.08, false, 0.7)
    m.normal_scale = 0.4
    return m

static func foliage_material(color: Color = Color("#2f6b3a")) -> StandardMaterial3D:
    var m := pbr(color, 0.86, 0.0, 59, 0.35, Color.BLACK, 0.0, true, 0.5)
    m.cull_mode = BaseMaterial3D.CULL_DISABLED
    m.normal_scale = 0.8
    return m

static func rock_material() -> StandardMaterial3D:
    return pbr(Color("#8a8694"), 0.92, 0.02, 67, 0.15, Color.BLACK, 0.0, false, 0.25)

static func building_material(tint: Color) -> StandardMaterial3D:
    return pbr(tint, 0.8, 0.04, 73, 0.2, Color.BLACK, 0.0, false, 0.22)

static func emissive(color: Color, energy: float = 4.0) -> StandardMaterial3D:
    var m := StandardMaterial3D.new()
    m.albedo_color = color.darkened(0.5)
    m.roughness = 0.35
    m.emission_enabled = true
    m.emission = color
    m.emission_energy_multiplier = energy
    m.emission_operator = BaseMaterial3D.EMISSION_OP_ADD
    return m

static func unshaded(color: Color, alpha: float = 1.0) -> StandardMaterial3D:
    var m := StandardMaterial3D.new()
    m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    m.albedo_color = Color(color.r, color.g, color.b, alpha)
    if alpha < 1.0:
        m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    return m

static func glass(color: Color, alpha: float = 0.25) -> StandardMaterial3D:
    var m := StandardMaterial3D.new()
    m.albedo_color = Color(color.r, color.g, color.b, alpha)
    m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    m.roughness = 0.08
    m.metallic = 0.1
    m.rim_enabled = true
    m.rim = 0.8
    m.rim_tint = 0.4
    return m

static func terrain_material() -> ShaderMaterial:
    var mat := ShaderMaterial.new()
    mat.shader = load("res://shaders/terrain.gdshader")
    for set_name in ["grass", "rock", "sand", "snow", "leaves"]:
        mat.set_shader_parameter(set_name + "_alb", texture("res://assets/textures/real/%s.jpg" % set_name))
        mat.set_shader_parameter(set_name + "_nor", texture("res://assets/textures/real/%s_normal.jpg" % set_name))
        mat.set_shader_parameter(set_name + "_rough", texture("res://assets/textures/real/%s_rough.jpg" % set_name))
    return mat

static func water_material(reflection: Texture) -> ShaderMaterial:
    var mat := ShaderMaterial.new()
    mat.shader = load("res://shaders/water.gdshader")
    mat.set_shader_parameter("reflection_tex", reflection)
    return mat

static func storm_material() -> ShaderMaterial:
    var mat := ShaderMaterial.new()
    mat.shader = load("res://shaders/storm.gdshader")
    return mat

static func sky_material() -> PanoramaSkyMaterial:
    var m := PanoramaSkyMaterial.new()
    m.panorama = texture("res://assets/textures/sky/belfast_sunset_puresky_2k.hdr")
    m.energy_multiplier = 0.9
    m.filter = true
    return m
