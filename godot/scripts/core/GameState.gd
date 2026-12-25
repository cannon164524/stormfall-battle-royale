extends Node
## Shared game data and the saved profile for the Godot Windows/VR build.

signal profile_changed

const SAVE_PATH := "user://stormfall_profile.json"

const RARITY := [
    {"name": "Common", "color": Color("#a8b2bd"), "mult": 1.00},
    {"name": "Uncommon", "color": Color("#5ad63a"), "mult": 1.05},
    {"name": "Rare", "color": Color("#3fa9f5"), "mult": 1.10},
    {"name": "Epic", "color": Color("#b45cf0"), "mult": 1.17},
    {"name": "Legendary", "color": Color("#f2a72b"), "mult": 1.25},
    {"name": "Mythic", "color": Color("#ffd23f"), "mult": 1.36},
    {"name": "Exotic", "color": Color("#3ff5ff"), "mult": 1.24},
]

# Weapon stats mirror the flat game's live Rift Age pool closely enough for the
# Godot slice; data is kept in one table so future parity passes are mechanical.
const WEAPONS := {
    "pistol": {"name": "Pistol", "ammo": "light", "dmg": 25.0, "rpm": 380.0, "mag": 16, "reload": 1.6, "spread": 0.016, "ads": 0.006, "pellets": 1, "hs": 1.9, "range": 160.0, "auto": true, "sfx": "pistol", "model": "gutter", "rarity": 0, "scoped": false},
    "smg": {"name": "SMG", "ammo": "light", "dmg": 19.0, "rpm": 750.0, "mag": 30, "reload": 2.0, "spread": 0.015, "ads": 0.008, "pellets": 1, "hs": 1.5, "range": 155.0, "auto": true, "sfx": "smg", "model": "sump", "rarity": 0, "scoped": false},
    "scoria": {"name": "Scoria AR", "ammo": "medium", "dmg": 23.0, "rpm": 470.0, "mag": 32, "reload": 2.2, "spread": 0.028, "ads": 0.011, "pellets": 1, "hs": 1.6, "range": 240.0, "auto": true, "sfx": "ar", "model": "scoria", "rarity": 2, "scoped": false},
    "cinder": {"name": "Cinder SMG", "ammo": "light", "dmg": 27.0, "rpm": 600.0, "mag": 28, "reload": 2.0, "spread": 0.050, "ads": 0.028, "pellets": 1, "hs": 1.5, "range": 130.0, "auto": true, "sfx": "smg", "model": "cinder", "rarity": 2, "scoped": false},
    "magma": {"name": "Magma Rifle", "ammo": "medium", "dmg": 45.0, "rpm": 190.0, "mag": 20, "reload": 2.6, "spread": 0.020, "ads": 0.0001, "pellets": 1, "hs": 1.8, "range": 300.0, "auto": false, "sfx": "ar", "model": "magma", "rarity": 3, "scoped": true, "zoom": "1.25X", "scoped_fov": 46.0, "scope": "reddot"},
    "emberburst": {"name": "Ember Burst", "ammo": "light", "dmg": 24.0, "rpm": 300.0, "mag": 24, "reload": 1.8, "spread": 0.026, "ads": 0.012, "pellets": 1, "hs": 1.8, "range": 200.0, "auto": true, "sfx": "pistol", "model": "emberburst", "rarity": 2, "scoped": false, "burst": 3},
    "bellows": {"name": "Bellows Shotgun", "ammo": "shells", "dmg": 17.0, "rpm": 86.0, "mag": 6, "reload": 2.6, "spread": 0.050, "ads": 0.034, "pellets": 12, "hs": 1.8, "range": 86.0, "auto": false, "sfx": "shotgun", "model": "scoria", "rarity": 2, "scoped": false},
    "pumice": {"name": "Pumice SMG", "ammo": "light", "dmg": 20.0, "rpm": 780.0, "mag": 32, "reload": 1.8, "spread": 0.046, "ads": 0.024, "pellets": 1, "hs": 1.5, "range": 134.0, "auto": true, "sfx": "smg", "model": "cinder", "rarity": 1, "scoped": false},
    "furnace": {"name": "Furnace Rifle", "ammo": "medium", "dmg": 31.0, "rpm": 430.0, "mag": 30, "reload": 2.1, "spread": 0.036, "ads": 0.013, "pellets": 1, "hs": 1.65, "range": 250.0, "auto": true, "sfx": "ar", "model": "scoria", "rarity": 2, "scoped": false},
    "tremor": {"name": "Tremor Sniper", "ammo": "heavy", "dmg": 122.0, "rpm": 44.0, "mag": 3, "reload": 2.7, "spread": 0.024, "ads": 0.0001, "pellets": 1, "hs": 2.5, "range": 424.0, "auto": false, "sfx": "sniper", "model": "silt", "rarity": 3, "scoped": true, "zoom": "6X", "scoped_fov": 24.0, "scope": "sniper"},
    "hunting": {"name": "Hunting Rifle", "ammo": "medium", "dmg": 78.0, "rpm": 55.0, "mag": 5, "reload": 2.9, "spread": 0.020, "ads": 0.0001, "pellets": 1, "hs": 2.1, "range": 340.0, "auto": false, "sfx": "sniper", "model": "jetsam", "rarity": 2, "scoped": true, "zoom": "4X", "scoped_fov": 30.0, "scope": "marksman"},
    "sniper": {"name": "Bolt Sniper", "ammo": "heavy", "dmg": 105.0, "rpm": 40.0, "mag": 1, "reload": 2.8, "spread": 0.052, "ads": 0.0001, "pellets": 1, "hs": 2.5, "range": 400.0, "auto": false, "sfx": "sniper", "model": "maelstrom", "rarity": 3, "scoped": true, "zoom": "8X", "scoped_fov": 22.0, "scope": "sniper"},
    "ranger": {"name": "Ranger Shotgun", "ammo": "shells", "dmg": 9.0, "rpm": 78.0, "mag": 6, "reload": 3.2, "spread": 0.026, "ads": 0.012, "pellets": 10, "hs": 1.7, "range": 250.0, "auto": false, "sfx": "shotgun", "model": "ranger", "rarity": 1, "scoped": false},
}

const LOOT_WEAPONS := ["scoria", "cinder", "magma", "emberburst", "bellows", "pumice", "furnace", "tremor", "hunting", "ranger", "sniper", "pistol", "smg"]
const STARTER_WEAPONS := ["pistol", "scoria", "pumice", "bellows", "hunting"]

const MODES := [
    {"id": "battle_royale", "name": "BATTLE ROYALE", "sub": "SOLO · CALDERA ISLAND", "players": 48, "desc": "Drop from the bus, loot the Rift Age arsenal, outrun the storm and be the last one standing on the caldera.", "color": Color("#ff4f8b"), "tag": "FEATURED"},
    {"id": "infinite", "name": "INFINITE ROYALE", "sub": "ENDLESS CLIMB", "players": 24, "desc": "Survive escalating waves and climb the Infinite Level. The longer you last, the hotter the loot.", "color": Color("#b58cff"), "tag": "NEW"},
    {"id": "duos", "name": "DUOS", "sub": "2-PLAYER PARTY", "players": 48, "desc": "Bring a friend through the party relay. Cross-play with the Chromebook build is on the roadmap.", "color": Color("#4fe3ff"), "tag": "PARTY"},
    {"id": "reload", "name": "RELOAD", "sub": "DAY-ONE ISLAND", "players": 40, "desc": "Back to the original island with a tight loot pool and faster storm phases.", "color": Color("#ffe14a"), "tag": "CLASSIC"},
]

const SKINS := [
    {"id": "default", "name": "Rookie", "color": Color("#3b4a9c"), "accent": Color("#ffe14a"), "tier": 0, "blurb": "Standard drop gear."},
    {"id": "rift_warden", "name": "Rift Warden", "color": Color("#6d34d8"), "accent": Color("#4fe3ff"), "tier": 2, "blurb": "Wears a tear in the sky like a cloak."},
    {"id": "cinder_striker", "name": "Cinder Striker", "color": Color("#ff5a2a"), "accent": Color("#ffe14a"), "tier": 4, "blurb": "Caldera-forged plates with ember seams."},
    {"id": "ash_runner", "name": "Ash Runner", "color": Color("#4a4a52"), "accent": Color("#ff4f8b"), "tier": 6, "blurb": "Light, quiet and stained with ash."},
    {"id": "ember_seer", "name": "Ember Seer", "color": Color("#ffb020"), "accent": Color("#b58cff"), "tier": 8, "blurb": "Sees the storm before it turns."},
    {"id": "void_monarch", "name": "Void Monarch", "color": Color("#1b1238"), "accent": Color("#4fe3ff"), "tier": 10, "blurb": "Crowned by the Riftkeeper's own tear."},
]

const SPRITES := [
    {"id": "none", "name": "No Sprite", "color": Color("#6b6680"), "blurb": "Travel alone."},
    {"id": "rift_sprite", "name": "Rift Sprite", "color": Color("#4fe3ff"), "blurb": "A hovering shard of the tear."},
    {"id": "ember_wisp", "name": "Ember Wisp", "color": Color("#ff8a3d"), "blurb": "Warm light that follows close."},
    {"id": "ash_moth", "name": "Ash Moth", "color": Color("#c9b8ff"), "blurb": "Leaves a trail of grey dust."},
    {"id": "storm_orb", "name": "Storm Orb", "color": Color("#b58cff"), "blurb": "Crackles before the ring closes."},
]

const SHOP_ITEMS := [
    {"id": "skin_cinder", "name": "Cinder Striker Skin", "desc": "Legendary Rift Age outfit", "price": 1200, "kind": "skin", "grant": "cinder_striker"},
    {"id": "skin_ash", "name": "Ash Runner Skin", "desc": "Epic Rift Age outfit", "price": 900, "kind": "skin", "grant": "ash_runner"},
    {"id": "skin_ember", "name": "Ember Seer Skin", "desc": "Legendary Rift Age outfit", "price": 1500, "kind": "skin", "grant": "ember_seer"},
    {"id": "sprite_rift", "name": "Rift Sprite", "desc": "Companion sprite", "price": 400, "kind": "sprite", "grant": "rift_sprite"},
    {"id": "sprite_wisp", "name": "Ember Wisp", "desc": "Companion sprite", "price": 400, "kind": "sprite", "grant": "ember_wisp"},
    {"id": "sprite_moth", "name": "Ash Moth", "desc": "Companion sprite", "price": 400, "kind": "sprite", "grant": "ash_moth"},
    {"id": "v_bucks_small", "name": "1,000 V-Bucks", "desc": "Wallet top-up", "price": 0, "kind": "v_bucks", "grant": "1000", "cost_gold": 500},
]

const PASS_TIER_XP := 500
const PASS_TIERS := [
    {"tier": 1, "v_bucks": 100, "skin": ""},
    {"tier": 2, "v_bucks": 100, "skin": "rift_warden"},
    {"tier": 3, "v_bucks": 100, "skin": ""},
    {"tier": 4, "v_bucks": 100, "skin": "cinder_striker"},
    {"tier": 5, "v_bucks": 100, "skin": ""},
    {"tier": 6, "v_bucks": 100, "skin": "ash_runner"},
    {"tier": 7, "v_bucks": 100, "skin": ""},
    {"tier": 8, "v_bucks": 100, "skin": "ember_seer"},
    {"tier": 9, "v_bucks": 100, "skin": ""},
    {"tier": 10, "v_bucks": 100, "skin": "void_monarch"},
]

const QUESTS := [
    {"id": "rift_gate", "title": "Step through a rift gate", "target": 1, "xp": 250, "desc": "Find a portal and cross the tear."},
    {"id": "ride_tear", "title": "Ride a tear", "target": 1, "xp": 250, "desc": "Use a rift tear to reposition."},
    {"id": "survive_rift_storm", "title": "Survive a Rift Storm", "target": 1, "xp": 300, "desc": "Live through the Rift Storm phase."},
    {"id": "rift_gun_kill", "title": "Kill with a Rift Age gun", "target": 3, "xp": 300, "desc": "Eliminate 3 enemies with Scoria, Cinder, Magma or Tremor."},
    {"id": "portal_chest", "title": "Open a portal chest", "target": 1, "xp": 250, "desc": "Crack open a chest near a rift gate."},
    {"id": "slay_riftkeeper", "title": "Slay the Riftkeeper", "target": 1, "xp": 500, "desc": "Take down the fourth caldera boss."},
    {"id": "bank_rift_rush", "title": "Bank the Rift Rush beacon", "target": 1, "xp": 350, "desc": "Deliver the beacon in Rift Rush."},
    {"id": "win_caldera", "title": "Win on the caldera", "target": 1, "xp": 750, "desc": "Take first place on the caldera island.", "skin": "rift_warden"},
]

const CONTRACTS := [
    {"id": "open_chests", "title": "Open 3 chests", "target": 3, "xp": 150},
    {"id": "get_kills", "title": "Get 3 eliminations", "target": 3, "xp": 200},
    {"id": "survive_phases", "title": "Survive 3 storm phases", "target": 3, "xp": 150},
]

var profile: Dictionary = {}

var arsenal: Dictionary = WEAPONS.duplicate(true)

func _ready() -> void:
    if FileAccess.file_exists("res://assets/weapons.json"):
        var stats = JSON.parse_string(FileAccess.get_file_as_string("res://assets/weapons.json"))
        for id in arsenal:
            if stats.has(id):
                arsenal[id].merge(stats[id], true)
    if "--smoke" in OS.get_cmdline_user_args():
        profile = _default_profile()
    else:
        load_profile()

func _default_profile() -> Dictionary:
    return {
        "v_bucks": 1200,
        "gold": 500,
        "xp": 0,
        "level": 1,
        "pass_xp": 0,
        "pass_claimed": [],
        "skins": ["default"],
        "skin": "default",
        "sprites": ["none"],
        "sprite": "none",
        "crate_day": "",
        "crate_streak": 0,
        "quests": {},
        "quests_done": [],
        "contracts": {},
        "wins": 0,
        "kills": 0,
        "matches": 0,
        "damage": 0,
        "best_placement": 99,
    }

func load_profile() -> void:
    var data := _default_profile()
    if FileAccess.file_exists(SAVE_PATH):
        var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
        if f:
            var parsed = JSON.parse_string(f.get_as_text())
            if typeof(parsed) == TYPE_DICTIONARY:
                for k in parsed.keys():
                    data[k] = parsed[k]
    # JSON turns numeric arrays into floats; normalize the small lists we keep.
    data["pass_claimed"] = _int_array(data.get("pass_claimed", []))
    data["quests_done"] = _str_array(data.get("quests_done", []))
    data["skins"] = _str_array(data.get("skins", ["default"]))
    data["sprites"] = _str_array(data.get("sprites", ["none"]))
    var today := Time.get_date_string_from_system()
    if data.get("contract_day","") != today:
        data.contract_day = today
        data.contracts = {}
    profile = data
    profile_changed.emit()

func _int_array(v) -> Array:
    var out: Array = []
    if typeof(v) == TYPE_ARRAY:
        for x in v:
            out.append(int(x))
    return out

func _str_array(v) -> Array:
    var out: Array = []
    if typeof(v) == TYPE_ARRAY:
        for x in v:
            out.append(str(x))
    return out

func save_profile() -> void:
    if "--smoke" in OS.get_cmdline_user_args(): return
    var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
    if f:
        f.store_string(JSON.stringify(profile, "\t"))
    profile_changed.emit()

func reset_profile() -> void:
    profile = _default_profile()
    save_profile()

func weapon(id: String) -> Dictionary:
    return arsenal.get(id, arsenal["pistol"])

func weapon_color(id: String) -> Color:
    var w := weapon(id)
    var idx := clampi(int(w.get("rarity", 0)), 0, RARITY.size() - 1)
    return RARITY[idx]["color"]

func skin(id: String) -> Dictionary:
    for s in SKINS:
        if s["id"] == id:
            return s
    return SKINS[0]

func sprite(id: String) -> Dictionary:
    for s in SPRITES:
        if s["id"] == id:
            return s
    return SPRITES[0]

func xp_for_level(level: int) -> int:
    return 500 + level * 250

func add_xp(amount: int) -> void:
    profile["xp"] = int(profile.get("xp", 0)) + amount
    while int(profile["xp"]) >= xp_for_level(int(profile.get("level", 1))):
        profile["xp"] = int(profile["xp"]) - xp_for_level(int(profile.get("level", 1)))
        profile["level"] = int(profile.get("level", 1)) + 1

func add_pass_xp(amount: int) -> void:
    profile["pass_xp"] = int(profile.get("pass_xp", 0)) + amount
    save_profile()

func pass_tier() -> int:
    return clampi(int(profile.get("pass_xp", 0)) / PASS_TIER_XP, 0, PASS_TIERS.size())

func pass_progress() -> float:
    if pass_tier() >= PASS_TIERS.size():
        return 1.0
    return float(int(profile.get("pass_xp", 0)) % PASS_TIER_XP) / float(PASS_TIER_XP)

func claim_pass_tier(tier: int) -> bool:
    if tier < 1 or tier > pass_tier():
        return false
    var claimed: Array = profile.get("pass_claimed", [])
    if claimed.has(tier):
        return false
    var row = PASS_TIERS[tier - 1]
    claimed.append(tier)
    profile["pass_claimed"] = claimed
    profile["v_bucks"] = int(profile.get("v_bucks", 0)) + int(row["v_bucks"])
    if str(row["skin"]) != "":
        grant_skin(str(row["skin"]))
    save_profile()
    return true

func grant_skin(id: String) -> void:
    var skins: Array = profile.get("skins", ["default"])
    if not skins.has(id):
        skins.append(id)
        profile["skins"] = skins

func grant_sprite(id: String) -> void:
    var sprites: Array = profile.get("sprites", ["none"])
    if not sprites.has(id):
        sprites.append(id)
        profile["sprites"] = sprites

func equip_skin(id: String) -> void:
    if profile.get("skins", ["default"]).has(id):
        profile["skin"] = id
        save_profile()

func equip_sprite(id: String) -> void:
    if profile.get("sprites", ["none"]).has(id):
        profile["sprite"] = id
        save_profile()

func buy_shop_item(item: Dictionary) -> bool:
    if item.get("kind", "") == "v_bucks":
        var cost := int(item.get("cost_gold", 500))
        if int(profile.get("gold", 0)) < cost:
            return false
        profile["gold"] = int(profile["gold"]) - cost
        profile["v_bucks"] = int(profile.get("v_bucks", 0)) + int(item.get("grant", "1000"))
        save_profile()
        return true
    var price := int(item.get("price", 0))
    if int(profile.get("v_bucks", 0)) < price:
        return false
    if item.get("kind", "") == "skin":
        if profile.get("skins", []).has(item.get("grant", "")):
            return false
        profile["v_bucks"] = int(profile["v_bucks"]) - price
        grant_skin(str(item["grant"]))
    elif item.get("kind", "") == "sprite":
        if profile.get("sprites", []).has(item.get("grant", "")):
            return false
        profile["v_bucks"] = int(profile["v_bucks"]) - price
        grant_sprite(str(item["grant"]))
    else:
        return false
    save_profile()
    return true

func claim_daily_crate() -> Dictionary:
    var today := Time.get_date_string_from_system()
    if str(profile.get("crate_day", "")) == today:
        return {}
    var streak := 1
    var last := str(profile.get("crate_day", ""))
    if last != "":
        var last_unix := Time.get_unix_time_from_datetime_string(last + "T00:00:00")
        var today_unix := Time.get_unix_time_from_datetime_string(today + "T00:00:00")
        var diff := int(round((today_unix - last_unix) / 86400.0))
        if diff == 1:
            streak = int(profile.get("crate_streak", 0)) + 1
        elif diff <= 0:
            streak = int(profile.get("crate_streak", 1))
    profile["crate_day"] = today
    profile["crate_streak"] = streak
    var rng := RandomNumberGenerator.new()
    rng.seed = hash(today)
    var roll := rng.randi_range(0, 3)
    var reward := {"label": "", "amount": 0, "detail": ""}
    match roll:
        0:
            var amount := 75 + 25 * mini(streak, 4)
            if streak >= 3:
                amount += 50
            profile["v_bucks"] = int(profile.get("v_bucks", 0)) + amount
            reward = {"label": "V-BUCKS", "amount": amount, "detail": "+%d V-Bucks" % amount}
        1:
            var amount_g := 150 + 50 * mini(streak, 4)
            profile["gold"] = int(profile.get("gold", 0)) + amount_g
            reward = {"label": "GOLD", "amount": amount_g, "detail": "+%d Gold" % amount_g}
        2:
            var px := 150 + 50 * mini(streak, 4)
            profile["pass_xp"] = int(profile.get("pass_xp", 0)) + px
            reward = {"label": "PASS XP", "amount": px, "detail": "+%d Pass XP" % px}
        _:
            var skin_id := "rift_warden" if streak < 7 else "void_monarch"
            if streak < 7:
                profile["v_bucks"] = int(profile.get("v_bucks", 0)) + 150
                reward = {"label": "V-BUCKS", "amount": 150, "detail": "Rare drop: +150 V-Bucks"}
            else:
                grant_skin(skin_id)
                reward = {"label": "MYTHIC ROLL", "amount": 1, "detail": "7-day streak: Void Monarch unlocked"}
    if streak >= 3 and roll != 3:
        profile["v_bucks"] = int(profile.get("v_bucks", 0)) + 50
        reward["detail"] = str(reward["detail"]) + " · 3-day streak +50 V-Bucks"
    save_profile()
    return reward

func quest_add(id: String, amount: int = 1) -> void:
    var quest: Dictionary = {}
    for q in QUESTS:
        if q["id"] == id:
            quest = q
            break
    if quest.is_empty():
        return
    var done: Array = profile.get("quests_done", [])
    if done.has(id):
        return
    var qs: Dictionary = profile.get("quests", {})
    var prev := int(qs.get(id, 0))
    var now := mini(int(quest["target"]), prev + amount)
    qs[id] = now
    profile["quests"] = qs
    if now >= int(quest["target"]):
        done.append(id)
        profile["quests_done"] = done
        add_xp(int(quest["xp"]))
        profile["pass_xp"] = int(profile.get("pass_xp", 0)) + int(quest["xp"])
        if str(quest.get("skin", "")) != "":
            grant_skin(str(quest["skin"]))
    save_profile()

func contract_add(id: String, amount: int = 1) -> void:
    var target := 0
    var xp := 0
    for c in CONTRACTS:
        if c["id"] == id:
            target = int(c["target"])
            xp = int(c["xp"])
            break
    if target <= 0:
        return
    var cs: Dictionary = profile.get("contracts", {})
    var prev := int(cs.get(id, 0))
    var now := mini(target, prev + amount)
    cs[id] = now
    profile["contracts"] = cs
    if now >= target and prev < target:
        add_xp(xp)
    save_profile()

func record_match(result: Dictionary) -> void:
    profile["matches"] = int(profile.get("matches", 0)) + 1
    profile["kills"] = int(profile.get("kills", 0)) + int(result.get("kills", 0))
    profile["damage"] = int(profile.get("damage", 0)) + int(result.get("damage", 0))
    if bool(result.get("won", false)):
        profile["wins"] = int(profile.get("wins", 0)) + 1
        quest_add("win_caldera", 1)
    profile["best_placement"] = mini(int(profile.get("best_placement", 99)), int(result.get("placement", 99)))
    var xp := int(result.get("kills", 0)) * 100 + (600 if bool(result.get("won", false)) else 150)
    add_xp(xp)
    profile["pass_xp"] = int(profile.get("pass_xp", 0)) + xp
    save_profile()

func rarity_name(idx: int) -> String:
    return RARITY[clampi(idx, 0, RARITY.size() - 1)]["name"]
