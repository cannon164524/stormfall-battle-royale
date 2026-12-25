class_name LootNodes
extends RefCounted

class Chest extends StaticBody3D:
    var opened := false
    var match_ref = null
    var model: Node3D
    var glow: MeshInstance3D
    var label: Label3D

    func _ready() -> void:
        add_to_group("interactable")
        collision_layer = 1
        collision_mask = 1
        var shape := CollisionShape3D.new()
        var box := BoxShape3D.new()
        box.size = Vector3(1.1, 0.9, 0.8)
        shape.shape = box
        shape.position.y = 0.45
        add_child(shape)
        # A real treasure chest model with its own texture.
        model = ModelLibrary.spawn("res://assets/models/map/fantasy-treasure-chest.glb", 0.9)
        if model != null:
            add_child(model)
        glow = MeshInstance3D.new()
        var glow_mesh := BoxMesh.new()
        glow_mesh.size = Vector3(0.5, 0.06, 0.06)
        glow.mesh = glow_mesh
        glow.position = Vector3(0, 0.62, 0.36)
        glow.material_override = MaterialLibrary.emissive(Color("#ffe14a"), 2.2)
        add_child(glow)
        label = Label3D.new()
        label.text = "CHEST"
        label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
        label.no_depth_test = false
        label.visibility_range_end = 18
        label.fixed_size = true
        label.pixel_size = 0.0018
        label.font_size = 28
        label.modulate = Color("#ffe14a")
        label.outline_size = 6
        label.outline_modulate = Color(0.04, 0.02, 0.08, 0.8)
        label.position = Vector3(0, 1.25, 0)
        add_child(label)

    func prompt_text() -> String:
        return "" if opened else "E  OPEN CHEST"

    func interact(player) -> void:
        if opened:
            return
        opened = true
        remove_from_group("interactable")
        if glow:
            glow.visible = false
        if label:
            label.visible = false
        AudioManager.play_sfx("chest", -3.0)
        if match_ref and match_ref.has_method("on_chest_opened"):
            match_ref.on_chest_opened(self)

class Pickup extends Area3D:
    var item_id := ""
    var kind := "weapon"
    var amount := 0
    var match_ref = null
    var label: Label3D
    var mesh: Node3D
    var t := 0.0
    var picked := false

    func _gun_model() -> Node3D:
        var model_name := str(GameState.weapon(item_id).get("model", item_id))
        if model_name == "":
            return null
        var path := "res://assets/models/%s.glb" % model_name
        if not ResourceLoader.exists(path):
            return null
        var ps = load(path)
        if ps is PackedScene:
            var inst = ps.instantiate()
            if inst is Node3D:
                inst.rotation_degrees = Vector3(0, 180, 0)
                inst.scale = Vector3(0.8, 0.8, 0.8)
                return inst
        return null

    func _ready() -> void:
        add_to_group("interactable")
        collision_layer = 4
        collision_mask = 0
        var shape := CollisionShape3D.new()
        var sphere := SphereShape3D.new()
        sphere.radius = 0.65
        shape.shape = sphere
        shape.position.y = 0.55
        add_child(shape)
        mesh = Node3D.new()
        mesh.position.y = 0.55
        if kind == "weapon":
            var gun := _gun_model()
            if gun != null:
                mesh.add_child(gun)
        else:
            # A real first-aid kit model, tinted cyan for shield and amber for ammo.
            var kit := ModelLibrary.spawn("res://assets/models/map/quaternius-first-aid-kit.glb", 0.42)
            if kit != null:
                ModelLibrary.tint_model(kit, Color("#4fe3ff") if kind == "shield" else Color("#ffb347"))
                mesh.add_child(kit)
        add_child(mesh)
        var col := Color("#9aa5b5")
        if kind == "weapon":
            col = GameState.weapon_color(item_id)
        elif kind == "shield":
            col = Color("#4fe3ff")
        else:
            col = Color("#ffb347")
        label = Label3D.new()
        if kind == "weapon":
            label.text = str(GameState.weapon(item_id).get("name", item_id)).to_upper()
        elif kind == "shield":
            label.text = "SHIELD +%d" % amount
        else:
            label.text = "AMMO +%d" % amount
        label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
        label.no_depth_test = false
        label.visibility_range_end = 18
        label.fixed_size = true
        label.pixel_size = 0.0014
        label.font_size = 26
        label.modulate = col.lightened(0.3)
        label.outline_size = 6
        label.outline_modulate = Color(0.04, 0.02, 0.08, 0.85)
        label.position = Vector3(0, 1.15, 0)
        add_child(label)

    func _process(delta: float) -> void:
        t += delta
        if mesh:
            mesh.position.y = 0.55 + sin(t * 2.4) * 0.08
            mesh.rotation.y += delta * 1.1
        var player = get_tree().get_first_node_in_group("player")
        if player and player.alive and not picked:
            if player.global_position.distance_to(global_position) < 1.45:
                interact(player)

    func prompt_text() -> String:
        return "" if picked else "E  PICK UP"

    func interact(player) -> void:
        if picked:
            return
        picked = true
        if kind == "weapon":
            player.give_weapon(item_id)
        elif kind == "shield":
            player.pickup_shield(float(amount))
        else:
            var w := GameState.weapon(item_id) if item_id != "" else {}
            var ammo_type := str(w.get("ammo", item_id))
            player.pickup_ammo(ammo_type, maxi(1, amount))
        AudioManager.play_sfx("loot", -5.0)
        queue_free()
