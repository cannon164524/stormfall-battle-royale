class_name UIComponents
extends RefCounted
## Reusable control builders for the clean native UI theme.

static func label(text: String, variation: String = "Label", size: int = 0, color: Color = Color(0, 0, 0, 0)) -> Label:
    var l := Label.new()
    l.text = text
    if variation != "Label":
        l.theme_type_variation = variation
    if size > 0:
        l.add_theme_font_size_override("font_size", size)
    if color.a > 0.0:
        l.add_theme_color_override("font_color", color)
    return l

static func button(text: String, variation: String = "Button", cb: Callable = Callable(), min_size: Vector2 = Vector2.ZERO) -> Button:
    var b := Button.new()
    b.text = text
    if variation != "Button":
        b.theme_type_variation = variation
    b.focus_mode = Control.FOCUS_ALL
    if min_size != Vector2.ZERO:
        b.custom_minimum_size = min_size
    if cb.is_valid():
        b.pressed.connect(cb)
    b.mouse_entered.connect(func(): b.create_tween().tween_property(b, "modulate", Color(1.18,1.18,1.18), 0.10))
    b.mouse_exited.connect(func(): b.create_tween().tween_property(b, "modulate", Color.WHITE, 0.14))
    b.button_down.connect(func(): b.create_tween().tween_property(b, "modulate", Color(.78,.78,.85), 0.04))
    b.button_up.connect(func(): b.create_tween().tween_property(b, "modulate", Color.WHITE, 0.08))
    b.focus_entered.connect(func(): b.create_tween().tween_property(b, "self_modulate", Color(1.12,1.12,1.12), 0.12))
    b.focus_exited.connect(func(): b.self_modulate = Color.WHITE)
    b.pressed.connect(func(): AudioManager.play_ui())
    return b

static func panel(variation: String = "CardPanel") -> PanelContainer:
    var p := PanelContainer.new()
    p.theme_type_variation = variation
    return p

static func vbox(sep: int = 8) -> VBoxContainer:
    var v := VBoxContainer.new()
    v.add_theme_constant_override("separation", sep)
    return v

static func hbox(sep: int = 10) -> HBoxContainer:
    var h := HBoxContainer.new()
    h.add_theme_constant_override("separation", sep)
    return h

static func spacer(expand: bool = true, min_size: Vector2 = Vector2.ZERO) -> Control:
    var s := Control.new()
    s.size_flags_horizontal = Control.SIZE_EXPAND_FILL if expand else Control.SIZE_SHRINK_BEGIN
    if min_size != Vector2.ZERO:
        s.custom_minimum_size = min_size
    return s

static func gap(size: int = 16) -> Control:
    var s := Control.new()
    s.custom_minimum_size = Vector2(size, size)
    return s

static func separator(color: Color = Color(1, 1, 1, 0.08)) -> ColorRect:
    var c := ColorRect.new()
    c.color = color
    c.custom_minimum_size = Vector2(0, 1)
    c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    return c

static func chip(text: String, color: Color = ThemeFactory.CYAN) -> PanelContainer:
    var p := PanelContainer.new()
    p.add_theme_stylebox_override("panel", ThemeFactory.flat_box(Color(color.r, color.g, color.b, 0.16), 999, 12, 5))
    var l := label(text, "ChipLabel", 12, color)
    p.add_child(l)
    return p

static func progress(value: float, color: Color = ThemeFactory.CYAN, width: float = 240.0, height: float = 10.0) -> ProgressBar:
    var p := ProgressBar.new()
    p.min_value = 0.0
    p.max_value = 1.0
    p.value = clampf(value, 0.0, 1.0)
    p.show_percentage = false
    p.custom_minimum_size = Vector2(width, height)
    p.add_theme_stylebox_override("background", ThemeFactory.flat_box(Color(1, 1, 1, 0.09), int(height * 0.5), 0, 0))
    p.add_theme_stylebox_override("fill", ThemeFactory.flat_box(color, int(height * 0.5), 0, 0))
    return p

static func toggle_row(title: String, description: String, value: bool, cb: Callable) -> HBoxContainer:
    var row := hbox(12)
    var text_col := vbox(2)
    text_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    text_col.add_child(label(title, "SubheadingLabel"))
    if description != "":
        text_col.add_child(label(description, "MutedLabel"))
    row.add_child(text_col)
    var sw := CheckButton.new()
    sw.button_pressed = value
    sw.focus_mode = Control.FOCUS_ALL
    sw.toggled.connect(func(on: bool):
        AudioManager.play_ui("ui-click")
        cb.call(on))
    row.add_child(sw)
    return row

static func slider_row(title: String, min_v: float, max_v: float, step: float, value: float, fmt: String, cb: Callable) -> VBoxContainer:
    var col := vbox(4)
    var head := hbox(8)
    head.add_child(label(title, "SubheadingLabel"))
    head.add_child(spacer(true))
    var val_label := label(fmt % value, "AccentLabel")
    head.add_child(val_label)
    col.add_child(head)
    var sl := HSlider.new()
    sl.min_value = min_v
    sl.max_value = max_v
    sl.step = step
    sl.value = value
    sl.custom_minimum_size = Vector2(280, 24)
    sl.focus_mode = Control.FOCUS_ALL
    sl.value_changed.connect(func(v: float):
        val_label.text = fmt % v
        cb.call(v))
    col.add_child(sl)
    return col

static func option_row(title: String, items: Array, selected: int, cb: Callable) -> HBoxContainer:
    var row := hbox(12)
    row.add_child(label(title, "SubheadingLabel"))
    row.add_child(spacer(true))
    var ob := OptionButton.new()
    for it in items:
        ob.add_item(str(it))
    ob.selected = clampi(selected, 0, maxi(0, items.size() - 1))
    ob.custom_minimum_size = Vector2(200, 40)
    ob.item_selected.connect(func(i: int):
        AudioManager.play_ui("ui-click")
        cb.call(i))
    row.add_child(ob)
    return row

static func card(title: String, subtitle: String = "") -> Dictionary:
    var p := panel("CardPanel")
    var v := vbox(8)
    p.add_child(v)
    if title != "":
        v.add_child(label(title, "HeadingLabel"))
    if subtitle != "":
        v.add_child(label(subtitle, "MutedLabel"))
    return {"panel": p, "body": v}
