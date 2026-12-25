class_name LootNodes
extends RefCounted

class Chest extends StaticBody3D:
    var opened := false
    var match_ref = null
    var lid: MeshInstance3D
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
        var base := MeshInstance3D.new()
        var base_mesh := BoxMesh.new()
        base_mesh.size = Vector3(1.0, 0.55, 0.72)
        base.mesh = base_mesh
        base.position.y = 0.3
        base.material_override = MaterialLibrary.building_material(Color("#3b2a5a"))
        add_child(base)
        lid = MeshInstance3D.new()
        var lid_mesh := BoxMesh.new()
        lid_mesh.size = Vector3(1.02, 0.22, 0.74)
        lid.mesh = lid_mesh
        lid.position = Vector3(0, 0.68, 0)
        lid.material_override = MaterialLibrary.building_material(Color("#6a4c9c"))
        add_child(lid)
        var glow := MeshInstance3D.new()
        var glow_mesh := BoxMesh.new()
        glow_mesh.size = Vector3(0.16, 0.08, 0.76)
        glow.mesh = glow_mesh
        glow.position = Vector3(0, 0.58, 0)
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
        if lid:
            lid.rotation_degrees.x = -78.0
            lid.position.y = 0.78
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
    var mesh: MeshInstance3D
    var t := 0.0
    var picked := false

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
        mesh = MeshInstance3D.new()
        var box := BoxMesh.new()
        box.size = Vector3(0.42, 0.3, 0.72) if kind == "weapon" else Vector3(0.3, 0.3, 0.3)
        mesh.mesh = box
        mesh.position.y = 0.55
        var col := Color("#9aa5b5")
        if kind == "weapon":
            col = GameState.weapon_color(item_id)
        elif kind == "shield":
            col = Color("#4fe3ff")
        else:
            col = Color("#ffb347")
        mesh.material_override = MaterialLibrary.emissive(col, 1.2)
        add_child(mesh)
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
