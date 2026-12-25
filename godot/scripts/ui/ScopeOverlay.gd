class_name HudScope
extends Control
## Flat-style scope lens: black mask around a circular lens with a duplex reticle.

var lens_radius := 0.42

func _ready() -> void:
    mouse_filter = Control.MOUSE_FILTER_IGNORE
    set_anchors_preset(Control.PRESET_FULL_RECT)
    var mask := ColorRect.new()
    mask.set_anchors_preset(Control.PRESET_FULL_RECT)
    mask.mouse_filter = Control.MOUSE_FILTER_IGNORE
    var mat := ShaderMaterial.new()
    mat.shader = load("res://shaders/scope_mask.gdshader")
    mat.set_shader_parameter("radius", lens_radius)
    mask.material = mat
    add_child(mask)

func _process(_delta: float) -> void:
    if visible:
        queue_redraw()

func _draw() -> void:
    var c := size * 0.5
    var r := minf(size.x, size.y) * lens_radius
    var ink := Color(0.02, 0.03, 0.04, 0.92)
    draw_arc(c, r, 0.0, TAU, 96, Color(0.55, 0.72, 0.85, 0.35), 3.0)
    draw_line(c - Vector2(r - 8.0, 0), c + Vector2(r - 8.0, 0), ink, 2.0)
    draw_line(c - Vector2(0, r - 8.0), c + Vector2(0, r - 8.0), ink, 2.0)
    for k in [0.24, 0.1]:
        var tick := 14.0 if k > 0.2 else 9.0
        for sgn in [-1.0, 1.0]:
            draw_line(c + Vector2(-tick, r * k * sgn), c + Vector2(tick, r * k * sgn), ink, 2.0)
    draw_circle(c, 4.0, Color("#ff3b3b"))
    draw_circle(c, 1.6, Color("#ffd9d9"))
