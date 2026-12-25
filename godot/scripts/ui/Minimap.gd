class_name HudMinimap
extends Control
## Circular minimap drawn with the island, storm ring, POIs and nearby enemies.

var player = null
var storm = null
var match_ref = null
var world_radius := 170.0

func _ready() -> void:
    custom_minimum_size = Vector2(188, 188)
    mouse_filter = Control.MOUSE_FILTER_IGNORE

func _process(_delta: float) -> void:
    queue_redraw()

func _draw() -> void:
    var c := size * 0.5
    var r := minf(size.x, size.y) * 0.5 - 3.0
    var sc := r / world_radius
    draw_circle(c, r, Color(0.04, 0.02, 0.08, 0.82))
    draw_arc(c, r, 0.0, TAU, 72, Color(0.72, 0.58, 1.0, 0.55), 2.0)
    # island silhouette
    draw_circle(c, 148.0 * sc, Color(0.13, 0.22, 0.19, 0.95))
    draw_circle(c, 92.0 * sc, Color(0.18, 0.28, 0.2, 0.9))
    draw_circle(c, 44.0 * sc, Color(0.34, 0.2, 0.16, 0.9))
    draw_circle(c, 15.0 * sc, Color(0.95, 0.42, 0.15, 0.85))
    if match_ref and match_ref.pois:
        for i in match_ref.pois.size():
            var p: Vector2 = match_ref.pois[i]
            draw_circle(c + p * sc, 4.0, Color(0.95, 0.9, 1.0, 0.9))
    if storm:
        draw_arc(c + storm.center * sc, maxf(1.0, storm.radius * sc), 0.0, TAU, 64, Color(0.85, 0.35, 1.0, 0.95), 2.4)
        if storm.shrinking:
            draw_arc(c + storm.next_center * sc, maxf(1.0, storm.next_radius * sc), 0.0, TAU, 48, Color(1, 1, 1, 0.4), 1.5)
    if match_ref and match_ref.chests:
        for chest in match_ref.chests:
            if is_instance_valid(chest) and not chest.opened:
                var cp := Vector2(chest.global_position.x, chest.global_position.z) * sc
                if cp.length() < r - 6.0:
                    draw_circle(c + cp, 2.2, Color("#ffe14a"))
    var enemy_col := Color("#ff9a2e") if Settings.colorblind else Color("#ff5d5d")
    if match_ref and match_ref.bots:
        for b in match_ref.bots:
            if is_instance_valid(b) and b.alive and not b.in_bus:
                var bp := Vector2(b.global_position.x, b.global_position.z) * sc
                if player and b.global_position.distance_to(player.global_position) < 62.0:
                    draw_circle(c + bp, 2.6, enemy_col)
    if player:
        var pp := Vector2(player.global_position.x, player.global_position.z) * sc
        var dir := Vector2(-sin(player.rotation.y), -cos(player.rotation.y))
        var side := Vector2(-dir.y, dir.x)
        var tip := c + pp + dir * 8.0
        var bl := c + pp - dir * 4.5 - side * 4.5
        var br := c + pp - dir * 4.5 + side * 4.5
        draw_colored_polygon(PackedVector2Array([tip, bl, br]), Color("#ffe14a"))
        draw_arc(c + pp, 7.0, 0.0, TAU, 16, Color(0.05, 0.03, 0.08, 0.7), 1.5)
