shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

uniform vec3 grass_color : source_color = vec3(0.20, 0.34, 0.18);
uniform vec3 rock_color : source_color = vec3(0.24, 0.22, 0.27);
uniform vec3 sand_color : source_color = vec3(0.62, 0.52, 0.38);
uniform vec3 ember_color : source_color = vec3(0.95, 0.32, 0.10);
uniform sampler2D noise_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap, repeat_enable;
uniform float noise_scale = 0.035;
uniform float caustics_strength = 0.55;

varying vec3 wpos;
varying vec3 wnor;

void vertex() {
    wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    wnor = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
    float n = texture(noise_tex, wpos.xz * noise_scale).r;
    float n2 = texture(noise_tex, wpos.xz * noise_scale * 3.7 + vec2(0.31, 0.17)).r;
    float slope = 1.0 - clamp(wnor.y, 0.0, 1.0);
    vec3 col = mix(grass_color, rock_color, smoothstep(0.28, 0.62, slope + (n - 0.5) * 0.18));
    col = mix(sand_color, col, smoothstep(0.6, 3.0, wpos.y + (n - 0.5) * 1.4));
    col = mix(col, vec3(0.75, 0.72, 0.78), smoothstep(48.0, 62.0, wpos.y + (n2 - 0.5) * 6.0));
    float ember = smoothstep(52.0, 68.0, wpos.y) * (1.0 - smoothstep(12.0, 34.0, length(wpos.xz)));
    col = mix(col, ember_color, ember * 0.75);

    ALBEDO = col;
    ROUGHNESS = mix(0.92, 0.72, n2);
    METALLIC = 0.02;
    NORMAL_MAP = texture(normal_tex, wpos.xz * 0.09).rgb;
    NORMAL_MAP_DEPTH = 0.75;

    // Underwater caustics projected onto the sea floor.
    float shallow = (1.0 - smoothstep(-4.0, 0.0, wpos.y)) * step(wpos.y, 0.0);
    vec2 cuv = wpos.xz * 0.09;
    float c1 = sin(cuv.x * 3.1 + TIME * 1.3 + sin(cuv.y * 2.3 + TIME * 0.9));
    float c2 = sin(cuv.y * 2.7 - TIME * 1.1 + sin(cuv.x * 2.1 + TIME * 0.7));
    float caust = pow(clamp(1.0 - abs(c1 * c2), 0.0, 1.0), 5.0);
    EMISSION = vec3(0.22, 0.55, 0.62) * caust * shallow * caustics_strength;

    AO = mix(0.75, 1.0, n2);
    AO_LIGHT_AFFECT = 0.25;
}
