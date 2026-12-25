class_name HudMapOverlay
extends Control
## Full map overlay (Tab): island, POIs, storm rings, player arrow and gates.

var player = null
var storm = null
var battle = null

func _ready() -> void:
    set_anchors_preset(Control.PRESET_FULL_RECT)
    mouse_filter = Control.MOUSE_FILTER_IGNORE
    visible = false

func _process(_delta: float) -> void:
    if visible:
        queue_redraw()

func _draw() -> void:
    draw_rect(Rect2(Vector2.ZERO, size), Color(0.03, 0.015, 0.065, 0.88), true)
    var c := size * 0.5
    var R := minf(size.x, size.y) * 0.4
    var sc := R / 170.0
    var font := ThemeFactory.font()
    draw_circle(c, R, Color(0.08, 0.06, 0.16, 0.9))
    draw_circle(c, 148.0 * sc, Color(0.13, 0.23, 0.20, 0.95))
    draw_circle(c, 92.0 * sc, Color(0.18, 0.29, 0.21, 0.85))
    draw_circle(c, 44.0 * sc, Color(0.34, 0.20, 0.16, 0.85))
    draw_circle(c, 15.0 * sc, Color(0.95, 0.42, 0.15, 0.7))
    draw_arc(c, R, 0.0, TAU, 96, Color(0.72, 0.58, 1.0, 0.5), 2.0)
    for i in CalderaIsland.POIS.size():
        var p: Vector2 = CalderaIsland.POIS[i]
        draw_circle(c + p * sc, 8.0, Color("#ffe14a"))
        draw_circle(c + p * sc, 4.0, Color("#1d1036"))
        draw_string(font, c + p * sc + Vector2(12, 5), CalderaIsland.NAMES[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("#f4efff"))
    if storm:
        draw_arc(c + storm.center * sc, maxf(1.0, storm.radius * sc), 0.0, TAU, 96, Color(0.85, 0.35, 1.0, 0.95), 3.0)
        if storm.shrinking:
            draw_arc(c + storm.next_center * sc, maxf(1.0, storm.next_radius * sc), 0.0, TAU, 96, Color(1, 1, 1, 0.45), 2.0)
    if battle:
        for chest in battle.chests:
            if is_instance_valid(chest) and not chest.opened:
                draw_circle(c + Vector2(chest.position.x, chest.position.z) * sc, 3.2, Color("#ffe14a"))
        for gate in battle.gates:
            draw_arc(c + Vector2(gate.position.x, gate.position.z) * sc, 7.0, 0.0, TAU, 20, Color("#4fe3ff"), 2.0)
        for pad in battle.pads:
            draw_circle(c + Vector2(pad.position.x, pad.position.z) * sc, 4.0, Color("#b58cff"))
        for bot in battle.bots:
            if is_instance_valid(bot) and bot.alive and not bot.in_bus and (bot.global_position.distance_to(player.global_position) < 60.0 if player else false):
                draw_circle(c + Vector2(bot.position.x, bot.position.z) * sc, 3.6, Color("#ff5d5d"))
    if player:
        var pp := c + Vector2(player.position.x, player.position.z) * sc
        var dir := Vector2(-sin(player.rotation.y), -cos(player.rotation.y))
        var side := Vector2(-dir.y, dir.x)
        draw_colored_polygon(PackedVector2Array([pp + dir * 14.0, pp - dir * 8.0 - side * 8.0, pp - dir * 8.0 + side * 8.0]), Color("#ffe14a"))
    draw_string(font, Vector2(42, 58), "CALDERA ISLAND", HORIZONTAL_ALIGNMENT_LEFT, -1, 34, ThemeFactory.YELLOW)
    draw_string(font, Vector2(44, 86), "RIFT AGE  ·  TAB TO CLOSE", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, ThemeFactory.MUTED)
