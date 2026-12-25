shader_type canvas_item;
render_mode unshaded;

uniform vec3 plum : source_color = vec3(0.075, 0.035, 0.14);
uniform vec3 violet : source_color = vec3(0.24, 0.09, 0.42);
uniform vec3 rose : source_color = vec3(0.75, 0.22, 0.48);
uniform vec3 cyan : source_color = vec3(0.20, 0.72, 0.90);

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void fragment() {
    vec2 uv = UV;
    float t = TIME * 0.035;
    float n = noise(uv * vec2(4.0, 2.4) + vec2(t, -t * 0.6));
    float n2 = noise(uv * vec2(9.0, 5.0) - vec2(t * 1.7, t * 0.9));
    float cloud = smoothstep(0.35, 0.85, n * 0.65 + n2 * 0.45);
    vec3 col = mix(plum, violet, cloud * 0.9);
    float glow_a = exp(-distance(uv, vec2(0.18, 0.18)) * 2.6);
    float glow_b = exp(-distance(uv, vec2(0.86, 0.72)) * 2.4);
    col += rose * glow_a * 0.28 + cyan * glow_b * 0.16;
    float vignette = smoothstep(1.25, 0.35, length(uv - vec2(0.5)));
    col *= 0.65 + vignette * 0.45;
    // faint star dust
    vec2 cell = floor(uv * vec2(180.0, 100.0));
    float star = step(0.995, hash(cell)) * (0.6 + 0.4 * sin(TIME * 2.0 + hash(cell + 3.0) * 30.0));
    col += vec3(0.75, 0.85, 1.0) * star * 0.5;
    COLOR = vec4(col, 1.0);
}
