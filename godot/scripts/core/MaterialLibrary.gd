class_name MaterialLibrary
extends RefCounted
## One PBR material library shared by world, guns, characters, foliage and props.
## Textures are procedural NoiseTexture2D maps so the build carries no large
## external texture set while still feeding normal, roughness and AO channels.

static var _cache: Dictionary = {}

static func _noise(seed_value: int, freq: float) -> FastNoiseLite:
    var n := FastNoiseLite.new()
    n.seed = seed_value
    n.frequency = freq
    n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
    n.fractal_octaves = 4
    n.fractal_lacunarity = 2.0
    n.fractal_gain = 0.5
    return n

static func noise_gray(seed_value: int = 1, freq: float = 0.05) -> NoiseTexture2D:
    var key := "gray_%d_%s" % [seed_value, freq]
    if _cache.has(key):
        return _cache[key]
    var t := NoiseTexture2D.new()
    t.width = 256
    t.height = 256
    t.seamless = true
    t.generate_mipmaps = true
    t.noise = _noise(seed_value, freq)
    _cache[key] = t
    return t

static func noise_normal(seed_value: int = 1, freq: float = 0.05, bump: float = 6.0) -> NoiseTexture2D:
    var key := "normal_%d_%s_%s" % [seed_value, freq, bump]
    if _cache.has(key):
        return _cache[key]
    var t := NoiseTexture2D.new()
    t.width = 256
    t.height = 256
    t.seamless = true
    t.generate_mipmaps = true
    t.as_normal_map = true
    t.bump_strength = bump
    t.noise = _noise(seed_value, freq)
    _cache[key] = t
    return t

static func pbr(albedo: Color, roughness: float = 0.78, metallic: float = 0.0, seed_value: int = 1,
        rim: float = 0.0, emissive: Color = Color.BLACK, emissive_energy: float = 0.0,
        sss: bool = false, triplanar_scale: float = 0.35) -> StandardMaterial3D:
    var m := StandardMaterial3D.new()
    m.albedo_color = albedo
    m.roughness = roughness
    m.metallic = metallic
    m.metallic_specular = 0.5
    m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
    m.normal_enabled = true
    m.normal_texture = noise_normal(seed_value, 0.045, 5.0)
    m.normal_scale = 0.65
    m.roughness_texture = noise_gray(seed_value + 11, 0.07)
    m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
    m.ao_enabled = true
    m.ao_texture = noise_gray(seed_value + 23, 0.11)
    m.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
    m.ao_light_affect = 0.22
    m.uv1_triplanar = true
    m.uv1_world_triplanar = true
    m.uv1_scale = Vector3(triplanar_scale, triplanar_scale, triplanar_scale)
    if rim > 0.0:
        m.rim_enabled = true
        m.rim = rim
        m.rim_tint = 0.6
    if emissive_energy > 0.0:
        m.emission_enabled = true
        m.emission = emissive
        m.emission_energy_multiplier = emissive_energy
    if sss:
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
    return pbr(Color("#4a4652"), 0.88, 0.02, 67, 0.15, Color.BLACK, 0.0, false, 0.25)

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
    mat.set_shader_parameter("noise_tex", noise_gray(101, 0.012))
    mat.set_shader_parameter("normal_tex", noise_normal(102, 0.03, 4.0))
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

static func sky_material() -> ProceduralSkyMaterial:
    var m := ProceduralSkyMaterial.new()
    m.sky_top_color = Color(0.09, 0.07, 0.22)
    m.sky_horizon_color = Color(0.86, 0.42, 0.42)
    m.sky_curve = 0.12
    m.sky_energy_multiplier = 1.0
    m.ground_bottom_color = Color(0.04, 0.03, 0.08)
    m.ground_horizon_color = Color(0.42, 0.22, 0.32)
    m.ground_curve = 0.08
    m.sun_angle_max = 12.0
    m.sun_curve = 0.08
    return m
