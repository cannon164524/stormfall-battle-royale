class_name HudCompass
extends Control
## Top compass strip with cardinal labels.

var heading := 0.0

func _ready() -> void:
    custom_minimum_size = Vector2(560, 46)
    mouse_filter = Control.MOUSE_FILTER_IGNORE

func _process(_delta: float) -> void:
    queue_redraw()

func _draw() -> void:
    var w := size.x
    var h := size.y
    var c := w * 0.5
    draw_rect(Rect2(0, 0, w, h), Color(0.03, 0.02, 0.06, 0.46), true)
    draw_rect(Rect2(0, h - 1, w, 1), Color(0.72, 0.58, 1.0, 0.25), true)
    var labels := {0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW"}
    var span := 120.0
    var font := ThemeFactory.font()
    for deg in range(0, 360, 15):
        var diff := wrapf(float(deg) - heading, -180.0, 180.0)
        if absf(diff) <= span * 0.5:
            var x := c + (diff / (span * 0.5)) * (w * 0.5 - 18.0)
            var major := deg % 45 == 0
            draw_line(Vector2(x, h - 15.0 if major else h - 9.0), Vector2(x, h - 3.0), Color(1, 1, 1, 0.65 if major else 0.3), 2.0 if major else 1.0)
            if major:
                var txt := str(labels.get(deg, ""))
                var ts := font.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 15)
                draw_string(font, Vector2(x - ts.x * 0.5, h - 19.0), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color("#ffe14a") if deg == 0 else Color("#f4efff"))
    draw_line(Vector2(c, 2), Vector2(c, 10), Color("#ffe14a"), 2.5)
    draw_circle(Vector2(c, 12), 2.2, Color("#ffe14a"))
