shader_type canvas_item;

uniform float radius = 0.42;
uniform float aspect = 1.7777;

void fragment() {
    vec2 p = (UV - 0.5) * vec2(aspect, 1.0);
    float d = length(p);
    float a = smoothstep(radius - 0.004, radius + 0.004, d);
    COLOR = vec4(0.0, 0.0, 0.0, a);
}
