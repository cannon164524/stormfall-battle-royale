shader_type spatial;
render_mode blend_mix, depth_draw_always, cull_disabled, specular_schlick_ggx;

uniform sampler2D reflection_tex : source_color, filter_linear, repeat_disable;
uniform sampler2D depth_tex : hint_depth_texture, filter_linear_mipmap, repeat_disable;
uniform vec3 deep_color : source_color = vec3(0.03, 0.10, 0.16);
uniform vec3 shallow_color : source_color = vec3(0.10, 0.38, 0.42);
uniform vec3 foam_color : source_color = vec3(0.86, 0.95, 1.0);
uniform float reflectivity = 0.72;

varying vec3 wpos;

void vertex() {
    wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    VERTEX.y += sin(wpos.x * 0.18 + TIME * 1.2) * 0.08 + sin(wpos.z * 0.13 + TIME * 0.9) * 0.06;
}

void fragment() {
    vec2 uv = SCREEN_UV;
    float t = TIME;
    vec2 rp = wpos.xz * 0.22;
    vec3 n = vec3(
        sin(rp.y * 1.3 + t * 1.1) * 0.5 + sin(rp.x * 2.7 - t * 0.8) * 0.35,
        0.0,
        cos(rp.x * 1.1 + t * 0.9) * 0.5 + cos(rp.y * 2.3 + t * 1.2) * 0.35
    );

    vec2 ruv = vec2(1.0 - uv.x, uv.y) + n.xz * 0.028;
    vec3 refl = texture(reflection_tex, clamp(ruv, vec2(0.001), vec2(0.999))).rgb;

    float fres = pow(1.0 - clamp(dot(normalize(NORMAL), normalize(VIEW)), 0.0, 1.0), 3.0);

    float depth = texture(depth_tex, uv).r;
    vec4 ndc = vec4(uv * 2.0 - 1.0, depth, 1.0);
    vec4 vp = INV_PROJECTION_MATRIX * ndc;
    vp.xyz /= vp.w;
    float gap = max(0.0, (-vp.z) - (-VERTEX.z));
    float shore = 1.0 - smoothstep(0.0, 1.6, gap);
    float foam_wave = sin(wpos.x * 0.6 + t * 2.0) * sin(wpos.z * 0.7 - t * 1.7) * 0.5 + 0.5;
    float foam = smoothstep(0.72, 0.98, foam_wave) * shore;

    vec3 col = mix(deep_color, shallow_color, 1.0 - smoothstep(0.0, 8.0, gap));
    col = mix(col, refl, clamp((fres + 0.28) * reflectivity, 0.0, 1.0));
    col = mix(col, foam_color, clamp(foam, 0.0, 1.0));

    ALBEDO = col;
    ROUGHNESS = mix(0.08, 0.5, foam);
    METALLIC = 0.15;
    ALPHA = mix(0.78, 0.96, foam);
    NORMAL = normalize(NORMAL + vec3(n.x, 0.0, n.z) * 0.35);
    EMISSION = vec3(0.02, 0.06, 0.08) * fres;
}
