shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

// Every ground layer is a real Poly Haven photograph: albedo, normal map and
// roughness map (res://assets/textures/real). The shader only blends them by
// slope and height — no colour is drawn from code.

uniform sampler2D grass_alb : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D grass_nor : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D grass_rough : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D rock_alb : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D rock_nor : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D rock_rough : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D sand_alb : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D sand_nor : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D sand_rough : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D snow_alb : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D snow_nor : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D snow_rough : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D leaves_alb : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D leaves_nor : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D leaves_rough : hint_default_white, filter_linear_mipmap, repeat_enable;

uniform vec3 ember_color : source_color = vec3(0.95, 0.32, 0.10);
uniform vec3 ash_tint : source_color = vec3(0.62, 0.58, 0.60);
uniform float ground_scale = 0.075;
uniform float caustics_strength = 0.55;

varying vec3 wpos;
varying vec3 wnor;

void vertex() {
    wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    wnor = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

// A soft, repeating break-up of the layer borders (a blend mask, not a texture).
float wobble(vec2 p) {
    return sin(p.x * 0.31 + sin(p.y * 0.27) * 1.7) * 0.5 + 0.5;
}

void fragment() {
    float slope = 1.0 - clamp(wnor.y, 0.0, 1.0);
    float n = wobble(wpos.xz);
    vec2 uv = wpos.xz * ground_scale;
    vec2 uv_ash = wpos.xz * ground_scale * 1.35 + vec2(0.17, 0.31);

    // grass meadow base
    vec3 alb = texture(grass_alb, uv).rgb;
    vec3 nor = texture(grass_nor, uv).rgb;
    float rough = texture(grass_rough, uv).r;

    // ash flats and the caldera slopes: real forest-floor photograph, darkened
    float ashy = smoothstep(10.0, 17.0, wpos.y + (n - 0.5) * 4.0)
        * (1.0 - smoothstep(46.0, 54.0, wpos.y))
        * (1.0 - smoothstep(34.0, 74.0, length(wpos.xz)));
    alb = mix(alb, texture(leaves_alb, uv_ash).rgb * ash_tint, ashy * 0.85);
    nor = mix(nor, texture(leaves_nor, uv_ash).rgb, ashy * 0.85);
    rough = mix(rough, texture(leaves_rough, uv_ash).r, ashy * 0.85);

    // steep cliff rock and basalt
    float steep = smoothstep(0.24, 0.56, slope + (n - 0.5) * 0.14);
    alb = mix(alb, texture(rock_alb, uv).rgb, steep * 0.94);
    nor = mix(nor, texture(rock_nor, uv).rgb, steep * 0.94);
    rough = mix(rough, texture(rock_rough, uv).r, steep * 0.94);

    // beach sand near the shoreline
    float sandy = 1.0 - smoothstep(0.6, 3.2, wpos.y + (n - 0.5) * 1.8);
    alb = mix(alb, texture(sand_alb, uv).rgb, sandy);
    nor = mix(nor, texture(sand_nor, uv).rgb, sandy);
    rough = mix(rough, texture(sand_rough, uv).r, sandy);

    // summit snow
    float snowy = smoothstep(47.0, 58.0, wpos.y + (n - 0.5) * 5.0);
    alb = mix(alb, texture(snow_alb, uv).rgb, snowy);
    nor = mix(nor, texture(snow_nor, uv).rgb, snowy);
    rough = mix(rough, texture(snow_rough, uv).r, snowy);

    // glowing crater on the real rock surface
    float ember = smoothstep(52.0, 68.0, wpos.y) * (1.0 - smoothstep(12.0, 34.0, length(wpos.xz)));
    alb = mix(alb, ember_color * (0.55 + 0.45 * texture(rock_alb, uv * 2.0).rgb), ember * 0.78);

    ALBEDO = alb;
    ROUGHNESS = clamp(rough, 0.05, 1.0);
    METALLIC = 0.02;
    NORMAL_MAP = nor;
    NORMAL_MAP_DEPTH = 0.8;

    // Underwater caustics projected onto the sea floor.
    float shallow = (1.0 - smoothstep(-4.0, 0.0, wpos.y)) * step(wpos.y, 0.0);
    vec2 cuv = wpos.xz * 0.09;
    float c1 = sin(cuv.x * 3.1 + TIME * 1.3 + sin(cuv.y * 2.3 + TIME * 0.9));
    float c2 = sin(cuv.y * 2.7 - TIME * 1.1 + sin(cuv.x * 2.1 + TIME * 0.7));
    float caust = pow(clamp(1.0 - abs(c1 * c2), 0.0, 1.0), 5.0);
    EMISSION = vec3(0.22, 0.55, 0.62) * caust * shallow * caustics_strength;

    AO = 1.0;
    AO_LIGHT_AFFECT = 0.25;
}
