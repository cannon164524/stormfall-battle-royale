shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_never, unshaded;

uniform vec3 storm_color : source_color = vec3(0.68, 0.28, 1.0);
uniform float energy = 2.4;

varying vec3 wpos;
varying float h;

void vertex() {
    wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    h = UV.y;
}

void fragment() {
    float bands = sin(wpos.y * 0.45 - TIME * 2.0) * 0.5 + 0.5;
    float edge = pow(1.0 - abs(dot(normalize(NORMAL), normalize(VIEW))), 1.6);
    float fade = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.82, 1.0, h));
    float alpha = (0.10 + edge * 0.55 + bands * 0.12) * fade;
    ALBEDO = storm_color * (1.0 + bands * 0.5);
    EMISSION = storm_color * energy * (0.35 + bands * 0.5) * fade;
    ALPHA = clamp(alpha, 0.0, 0.78);
}
