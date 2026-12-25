class_name HudCrosshair
extends Control

var color := Color(1, 1, 1, 0.9)

func _ready() -> void:
    mouse_filter = Control.MOUSE_FILTER_IGNORE
    set_anchors_preset(Control.PRESET_FULL_RECT)

func _draw() -> void:
    var c := size * 0.5
    var gap := 7.0
    var length := 11.0
    for i in 4:
        var dir := Vector2.RIGHT.rotated(i * PI * 0.5)
        var a := c + dir * gap
        var b := c + dir * (gap + length)
        draw_line(a, b, Color(0.02, 0.02, 0.05, 0.65), 4.0)
        draw_line(a, b, color, 2.0)
    draw_circle(c, 2.6, Color(0.02, 0.02, 0.05, 0.65))
    draw_circle(c, 1.6, color)
