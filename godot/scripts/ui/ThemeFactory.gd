class_name ThemeFactory
extends RefCounted
## UI 14 palette and one shared Theme resource for the native Godot build.

const PLUM := Color("#150a26")
const DEEP := Color("#0b0616")
const PANEL := Color("#1d1036")
const PANEL_HI := Color("#2a1750")
const PANEL_SOFT := Color("#24143f")
const ROSE := Color("#ff4f8b")
const YELLOW := Color("#ffe14a")
const LILAC := Color("#b58cff")
const CYAN := Color("#4fe3ff")
const INK := Color("#f4efff")
const MUTED := Color("#a99bc4")
const GREEN := Color("#5ad63a")
const RED := Color("#ff5d5d")
const SPACING := 8

static var _theme: Theme = null
static var _font: Font = null
static var _display_font: Font = null

static func font() -> Font:
    if _font != null:
        return _font
    for path in ["res://assets/fonts/inter-latin-400-normal.woff2", "res://assets/archivo-latin-700-normal.ttf"]:
        if ResourceLoader.exists(path):
            var f = load(path)
            if f is Font:
                _font = f
                return _font
    _font = ThemeDB.fallback_font
    return _font

static func display_font() -> Font:
    if _display_font != null:
        return _display_font
    for path in ["res://assets/fonts/archivo-latin-700-normal.woff2", "res://assets/anton-latin-400-normal.ttf", "res://assets/fonts/inter-latin-400-normal.woff2"]:
        if ResourceLoader.exists(path):
            var f = load(path)
            if f is Font:
                _display_font = f
                return _display_font
    _display_font = font()
    return _display_font

static func box(bg: Color, radius: int = 12, border: Color = Color(0, 0, 0, 0), border_w: int = 0, pad: int = 16) -> StyleBoxFlat:
    var sb := StyleBoxFlat.new()
    sb.bg_color = bg
    sb.corner_radius_top_left = radius
    sb.corner_radius_top_right = radius
    sb.corner_radius_bottom_left = radius
    sb.corner_radius_bottom_right = radius
    sb.border_color = border
    sb.border_width_left = border_w
    sb.border_width_right = border_w
    sb.border_width_top = border_w
    sb.border_width_bottom = border_w
    sb.content_margin_left = pad
    sb.content_margin_right = pad
    sb.content_margin_top = pad * 0.72
    sb.content_margin_bottom = pad * 0.72
    sb.anti_aliasing = true
    return sb

static func flat_box(bg: Color, radius: int = 8, pad_h: int = 12, pad_v: int = 6) -> StyleBoxFlat:
    var sb := box(bg, radius, Color(0, 0, 0, 0), 0, 0)
    sb.content_margin_left = pad_h
    sb.content_margin_right = pad_h
    sb.content_margin_top = pad_v
    sb.content_margin_bottom = pad_v
    return sb

static func get_theme() -> Theme:
    if _theme != null:
        return _theme
    var t := Theme.new()
    t.default_font = font()
    t.default_font_size = 18

    t.set_color("font_color", "Label", INK)
    t.set_font_size("font_size", "Label", 18)

    # Buttons
    t.set_stylebox("normal", "Button", box(PANEL_HI, 12, Color(LILAC.r, LILAC.g, LILAC.b, 0.28), 1, 14))
    t.set_stylebox("hover", "Button", box(Color("#3a2170"), 12, LILAC, 1, 14))
    t.set_stylebox("pressed", "Button", box(Color("#24133f"), 12, CYAN, 1, 14))
    t.set_stylebox("focus", "Button", box(Color(0, 0, 0, 0), 12, YELLOW, 2, 14))
    t.set_stylebox("disabled", "Button", box(Color("#1a122b"), 12, Color(1, 1, 1, 0.05), 1, 14))
    t.set_color("font_color", "Button", INK)
    t.set_color("font_hover_color", "Button", Color.WHITE)
    t.set_color("font_pressed_color", "Button", YELLOW)
    t.set_color("font_focus_color", "Button", YELLOW)
    t.set_color("font_disabled_color", "Button", Color(MUTED.r, MUTED.g, MUTED.b, 0.4))
    t.set_font_size("font_size", "Button", 17)

    t.set_type_variation("PrimaryButton", "Button")
    t.set_stylebox("normal", "PrimaryButton", box(YELLOW, 14, Color("#fff4b0"), 1, 18))
    t.set_stylebox("hover", "PrimaryButton", box(Color("#fff06e"), 14, Color.WHITE, 2, 18))
    t.set_stylebox("pressed", "PrimaryButton", box(ROSE, 14, Color.WHITE, 1, 18))
    t.set_stylebox("focus", "PrimaryButton", box(Color(0, 0, 0, 0), 14, Color.WHITE, 2, 18))
    t.set_stylebox("disabled", "PrimaryButton", box(Color("#6b6480"), 14, Color(1, 1, 1, 0.08), 1, 18))
    t.set_color("font_color", "PrimaryButton", DEEP)
    t.set_color("font_hover_color", "PrimaryButton", DEEP)
    t.set_color("font_pressed_color", "PrimaryButton", Color.WHITE)
    t.set_color("font_focus_color", "PrimaryButton", DEEP)
    t.set_color("font_disabled_color", "PrimaryButton", Color("#2b2540"))
    t.set_font_size("font_size", "PrimaryButton", 22)

    t.set_type_variation("GhostButton", "Button")
    t.set_stylebox("normal", "GhostButton", box(Color(1, 1, 1, 0.04), 12, Color(LILAC.r, LILAC.g, LILAC.b, 0.16), 1, 14))
    t.set_stylebox("hover", "GhostButton", box(Color(LILAC.r, LILAC.g, LILAC.b, 0.18), 12, LILAC, 1, 14))
    t.set_stylebox("pressed", "GhostButton", box(Color(CYAN.r, CYAN.g, CYAN.b, 0.18), 12, CYAN, 1, 14))
    t.set_stylebox("focus", "GhostButton", box(Color(0, 0, 0, 0), 12, YELLOW, 2, 14))

    t.set_type_variation("DangerButton", "Button")
    t.set_stylebox("normal", "DangerButton", box(Color("#3a1424"), 12, Color(RED.r, RED.g, RED.b, 0.5), 1, 14))
    t.set_stylebox("hover", "DangerButton", box(Color("#5a1b30"), 12, RED, 1, 14))
    t.set_stylebox("pressed", "DangerButton", box(Color("#7a2038"), 12, Color.WHITE, 1, 14))
    t.set_color("font_color", "DangerButton", Color("#ffd9df"))
    t.set_color("font_hover_color", "DangerButton", Color.WHITE)

    t.set_type_variation("TabButton", "Button")
    t.set_stylebox("normal", "TabButton", box(Color(1, 1, 1, 0.03), 10, Color(1, 1, 1, 0.0), 0, 12))
    t.set_stylebox("hover", "TabButton", box(Color(1, 1, 1, 0.08), 10, Color(LILAC.r, LILAC.g, LILAC.b, 0.25), 1, 12))
    t.set_stylebox("pressed", "TabButton", box(Color(YELLOW.r, YELLOW.g, YELLOW.b, 0.16), 10, YELLOW, 1, 12))
    t.set_stylebox("focus", "TabButton", box(Color(0, 0, 0, 0), 10, YELLOW, 2, 12))
    t.set_color("font_color", "TabButton", MUTED)
    t.set_color("font_hover_color", "TabButton", INK)
    t.set_color("font_pressed_color", "TabButton", YELLOW)
    t.set_color("font_focus_color", "TabButton", YELLOW)
    t.set_font_size("font_size", "TabButton", 14)

    t.set_type_variation("TabActive", "Button")
    t.set_stylebox("normal", "TabActive", box(Color(YELLOW.r, YELLOW.g, YELLOW.b, 0.18), 10, YELLOW, 1, 12))
    t.set_stylebox("hover", "TabActive", box(Color(YELLOW.r, YELLOW.g, YELLOW.b, 0.24), 10, YELLOW, 1, 12))
    t.set_stylebox("pressed", "TabActive", box(Color(YELLOW.r, YELLOW.g, YELLOW.b, 0.24), 10, YELLOW, 1, 12))
    t.set_stylebox("focus", "TabActive", box(Color(0, 0, 0, 0), 10, Color.WHITE, 2, 12))
    t.set_color("font_color", "TabActive", YELLOW)
    t.set_color("font_hover_color", "TabActive", Color.WHITE)
    t.set_color("font_pressed_color", "TabActive", YELLOW)
    t.set_color("font_focus_color", "TabActive", YELLOW)
    t.set_font_size("font_size", "TabActive", 14)

    # Label variations
    t.set_type_variation("TitleLabel", "Label")
    t.set_font("font", "TitleLabel", display_font())
    t.set_font_size("font_size", "TitleLabel", 40)
    t.set_color("font_color", "TitleLabel", INK)

    t.set_type_variation("HeadingLabel", "Label")
    t.set_font("font", "HeadingLabel", display_font())
    t.set_font_size("font_size", "HeadingLabel", 26)
    t.set_color("font_color", "HeadingLabel", INK)

    t.set_type_variation("SubheadingLabel", "Label")
    t.set_font_size("font_size", "SubheadingLabel", 18)
    t.set_color("font_color", "SubheadingLabel", INK)

    t.set_type_variation("MutedLabel", "Label")
    t.set_font_size("font_size", "MutedLabel", 14)
    t.set_color("font_color", "MutedLabel", MUTED)

    t.set_type_variation("AccentLabel", "Label")
    t.set_font_size("font_size", "AccentLabel", 15)
    t.set_color("font_color", "AccentLabel", CYAN)

    t.set_type_variation("ChipLabel", "Label")
    t.set_font_size("font_size", "ChipLabel", 12)
    t.set_color("font_color", "ChipLabel", INK)

    # Panels
    t.set_stylebox("panel", "PanelContainer", box(PANEL, 16, Color(LILAC.r, LILAC.g, LILAC.b, 0.16), 1, 18))
    t.set_type_variation("CardPanel", "PanelContainer")
    t.set_stylebox("panel", "CardPanel", box(Color(PANEL.r, PANEL.g, PANEL.b, 0.88), 18, Color(LILAC.r, LILAC.g, LILAC.b, 0.22), 1, 20))
    t.set_type_variation("SoftPanel", "PanelContainer")
    t.set_stylebox("panel", "SoftPanel", box(Color(1, 1, 1, 0.045), 12, Color(1, 1, 1, 0.07), 1, 12))
    t.set_type_variation("HudPanel", "PanelContainer")
    t.set_stylebox("panel", "HudPanel", box(Color(0.03, 0.02, 0.06, 0.58), 14, Color(LILAC.r, LILAC.g, LILAC.b, 0.2), 1, 12))
    t.set_type_variation("ToastPanel", "PanelContainer")
    t.set_stylebox("panel", "ToastPanel", box(Color("#2a1750"), 12, YELLOW, 1, 14))

    # ProgressBar
    t.set_stylebox("background", "ProgressBar", flat_box(Color(1, 1, 1, 0.09), 6, 0, 0))
    t.set_stylebox("fill", "ProgressBar", flat_box(CYAN, 6, 0, 0))

    # Sliders
    t.set_stylebox("slider", "HSlider", flat_box(Color(1, 1, 1, 0.12), 4, 0, 3))
    t.set_stylebox("grabber_area", "HSlider", flat_box(LILAC, 4, 0, 3))
    t.set_stylebox("grabber_area_highlight", "HSlider", flat_box(CYAN, 4, 0, 3))

    # Scrollbars kept subtle
    t.set_stylebox("scroll", "VScrollBar", flat_box(Color(1, 1, 1, 0.04), 5, 4, 4))
    t.set_stylebox("grabber", "VScrollBar", flat_box(Color(LILAC.r, LILAC.g, LILAC.b, 0.5), 5, 4, 4))
    t.set_stylebox("grabber_highlight", "VScrollBar", flat_box(LILAC, 5, 4, 4))
    t.set_stylebox("grabber_pressed", "VScrollBar", flat_box(CYAN, 5, 4, 4))

    t.set_constant("separation", "VBoxContainer", 8)
    t.set_constant("separation", "HBoxContainer", 10)

    _theme = t
    return _theme
