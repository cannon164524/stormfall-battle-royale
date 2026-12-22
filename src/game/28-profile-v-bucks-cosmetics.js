/* =========================================================================
   PROFILE · V-BUCKS · COSMETICS
   ========================================================================= */
const SKINS = [
  { id: 'default', name: 'Recruit', shirt: 0x2f7fd8, pants: 0x2a3342, skin: 0xe8b98a, accent: 0x1b2a40, rarity: 0 },
  { id: 'ember', name: 'Ember Cloak', shirt: 0xe25822, pants: 0x2b1a12, skin: 0xd8a878, accent: 0x3a1408, rarity: 3, price: 1200 },
  { id: 'tundra', name: 'Tundra Scout', shirt: 0x9fd8f0, pants: 0x2f4a5a, skin: 0xf0c9a0, accent: 0x2b3d4a, rarity: 2, price: 800 },
  { id: 'venom', name: 'Venom Strike', shirt: 0x5ad63a, pants: 0x1d2b1a, skin: 0x9fd8a0, accent: 0x14200f, rarity: 3, price: 1200 },
  { id: 'royal', name: 'Royal Guard', shirt: 0x8b5cf6, pants: 0x2a1e4a, skin: 0xe8b98a, accent: 0x3a2a66, rarity: 4, price: 1500 },
  { id: 'frost', name: 'Frostbite', shirt: 0x7fd0ff, pants: 0x253a4a, skin: 0xf0c9a0, accent: 0x1a2a3a, rarity: 2, price: 800 },
  { id: 'shadow', name: 'Shadow Ops', shirt: 0x2e3440, pants: 0x15181e, skin: 0xd8a878, accent: 0x0d0f13, rarity: 3, price: 1200 },
  { id: 'neon', name: 'Neon Pulse', shirt: 0xff3fa4, pants: 0x1a0f1f, skin: 0xe8b98a, accent: 0x3a0a28, rarity: 4, price: 1500 },
  { id: 'bp1', name: 'Storm Runner', shirt: 0x3fa9f5, pants: 0x1b2a44, skin: 0xe8b98a, accent: 0x123048, rarity: 2 },
  { id: 'bp2', name: 'Void Walker', shirt: 0x2b1b3a, pants: 0x120a1e, skin: 0xb07a4a, accent: 0x4a2a66, rarity: 3 },
  { id: 'bp3', name: 'Crimson Ace', shirt: 0xc0392b, pants: 0x2b0f0f, skin: 0xf0c9a0, accent: 0x5a1a1a, rarity: 3 },
  { id: 'bp4', name: 'Aurora', shirt: 0x7fe3ff, pants: 0x1d3a4a, skin: 0xd8a878, accent: 0x2a5a6a, rarity: 4 },
  { id: 's3a', name: 'Frost Warden', shirt: 0x8fe3ff, pants: 0x1d3a4a, skin: 0xf0c9a0, accent: 0x2a5a6a, rarity: 2 },
  { id: 's3b', name: 'Neon Ronin', shirt: 0xff3fa4, pants: 0x20101e, skin: 0xe8b98a, accent: 0x40102a, rarity: 3 },
  { id: 's3c', name: 'Storm Sage', shirt: 0x6bd0ff, pants: 0x243a52, skin: 0xb07a4a, accent: 0x14304a, rarity: 3 },
  { id: 's3d', name: 'Crimson Vanguard', shirt: 0xc0392b, pants: 0x2b0f0f, skin: 0xd8a878, accent: 0x5a1a1a, rarity: 4 },
  { id: 's3e', name: 'Mythic Core', shirt: 0xffc844, pants: 0x3a2a08, skin: 0xe8b98a, accent: 0x7a5a10, rarity: 4 },
  // Season 4 battle pass
  { id: 's4a', name: 'Ember Warden', shirt: 0xff7a3d, pants: 0x2b1508, skin: 0xe8b98a, accent: 0x5a2208, rarity: 2 },
  { id: 's4b', name: 'Glacier Ops', shirt: 0x7fd0ff, pants: 0x1d3a4a, skin: 0xf0c9a0, accent: 0x1a3040, rarity: 3 },
  { id: 's4c', name: 'Venom Reign', shirt: 0x8dff5a, pants: 0x1a2b12, skin: 0x9fd8a0, accent: 0x14200f, rarity: 3 },
  { id: 's4d', name: 'Solar Flare', shirt: 0xffc844, pants: 0x3a2a08, skin: 0xe8b98a, accent: 0x7a5a10, rarity: 4 },
  { id: 's4e', name: 'Obsidian Prime', shirt: 0x2b2f3a, pants: 0x0f1116, skin: 0xd8a878, accent: 0x5eead4, rarity: 4 },
  // Season 5 battle pass
  { id: 's5a', name: 'Rift Marauder', shirt: 0x5b7cff, pants: 0x141a2e, skin: 0xe8b98a, accent: 0x2a3a6a, rarity: 2 },
  { id: 's5b', name: 'Ashfall', shirt: 0x8a94a6, pants: 0x1c2028, skin: 0xd8a878, accent: 0x3b4552, rarity: 3 },
  { id: 's5c', name: 'Volt Ranger', shirt: 0x7dffb0, pants: 0x123023, skin: 0xb07a4a, accent: 0x1e5a3a, rarity: 3 },
  { id: 's5d', name: 'Solar Sentinel', shirt: 0xffd23f, pants: 0x3a2d08, skin: 0xf0c9a0, accent: 0x7a5c10, rarity: 4 },
  { id: 's5e', name: 'Nightfall Prime', shirt: 0x2b2f5a, pants: 0x0f1120, skin: 0xb07a4a, accent: 0xa06bff, rarity: 4 },
  // Season 6 battle pass — the island's own materials
  { id: 's6a', name: 'Null Courier', shirt: 0x2a6f7a, pants: 0x0f1f24, skin: 0xe8b98a, accent: 0x4ff0d0, rarity: 2 },
  { id: 's6b', name: 'Circuit Fold', shirt: 0x3a4a5e, pants: 0x141a24, skin: 0xd8a878, accent: 0x9fe8ff, rarity: 3 },
  { id: 's6c', name: 'Helix Runner', shirt: 0x1f4b45, pants: 0x0e2020, skin: 0xb07a4a, accent: 0xc6ff4a, rarity: 3 },
  { id: 's6d', name: 'Prism Warden', shirt: 0x5e4a8e, pants: 0x17122a, skin: 0xf0c9a0, accent: 0xff5ea8, rarity: 4 },
  { id: 's6e', name: 'Zero Signal', shirt: 0x111820, pants: 0x0a0e13, skin: 0xd8a878, accent: 0x6dffd8, rarity: 4 },
  { id: 's7a', name: 'Salt Wake', shirt: 0x2f8f9a, pants: 0x123236, skin: 0xe8b98a, accent: 0x5fe0d0, rarity: 2 },
  { id: 's7b', name: 'Tar Hand', shirt: 0x3a3a44, pants: 0x16161c, skin: 0xb07a4a, accent: 0xffc844, rarity: 3 },
  { id: 's7c', name: 'Red Sail', shirt: 0xb03a34, pants: 0x2b1210, skin: 0xf0c9a0, accent: 0xe8dcc0, rarity: 3 },
  { id: 's7d', name: 'Kraken Mark', shirt: 0x1f5a6b, pants: 0x0d2530, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 4 },
  { id: 's7e', name: "Dead Man's Toll", shirt: 0x14181c, pants: 0x0a0c0f, skin: 0xd8cbb0, accent: 0xffc844, rarity: 4 },
  // Season 7 item shop rotation
  { id: 'shop_corsair', name: 'Corsair', shirt: 0x2b4a6b, pants: 0x101c2b, skin: 0xe8b98a, accent: 0xffc844, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_galleon', name: 'Galleon Warden', shirt: 0x6b4a2e, pants: 0x2b1c10, skin: 0xd8a878, accent: 0xe8dcc0, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_powder', name: 'Powder Monkey', shirt: 0xffa63d, pants: 0x3a2208, skin: 0xb07a4a, accent: 0x8a2f2f, rarity: 2, price: 800, fresh: true },
  { id: 'shop_bonecoin', name: 'Bonecrown', shirt: 0xe8e2cf, pants: 0x2a2a2e, skin: 0x9fd8c0, accent: 0xffc844, rarity: 4, price: 1500, fresh: true },
  // Season 5 item shop rotation
  { id: 'shop_rift', name: 'Riftwalker', shirt: 0x7b6bff, pants: 0x161228, skin: 0xe8b98a, accent: 0x3a2a7a, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_tide', name: 'Tide Breaker', shirt: 0x39c6c0, pants: 0x0f2a2a, skin: 0xf0c9a0, accent: 0x1a4a48, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_sun', name: 'Sunstrike', shirt: 0xffa63d, pants: 0x3a2208, skin: 0xd8a878, accent: 0x7a3a08, rarity: 2, price: 800, fresh: true },
  { id: 'shop_hoar', name: 'Hoarfrost', shirt: 0xd8f4ff, pants: 0x243a4a, skin: 0xf0c9a0, accent: 0x6ab8d8, rarity: 4, price: 1500, fresh: true },
  { id: 'shop_grave', name: 'Grave Warden', shirt: 0x4a5a68, pants: 0x161a20, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 4, price: 1500, fresh: true },
  { id: 'shop_pulse', name: 'Pulse Gambit', shirt: 0xff3fa4, pants: 0x1a0f1f, skin: 0xe8b98a, accent: 0x6b2fff, rarity: 2, price: 800, fresh: true },
  // Last season's rotation — still owned by whoever bought them.
  { id: 'shop_dune', name: 'Dune Raider', shirt: 0xd8b06a, pants: 0x4a3a1e, skin: 0xb07a4a, accent: 0x2a2010, rarity: 2, price: 800 },
  { id: 'shop_coral', name: 'Coral Drift', shirt: 0xff8fa3, pants: 0x3a1a26, skin: 0xf0c9a0, accent: 0x5a2030, rarity: 3, price: 1200 },
  { id: 'shop_verdant', name: 'Verdant Ghost', shirt: 0x6bd07f, pants: 0x1d3a26, skin: 0xd8a878, accent: 0x103018, rarity: 3, price: 1200 },
  { id: 'shop_ice', name: 'Ice Monarch', shirt: 0xcfefff, pants: 0x2a4a5a, skin: 0xf0c9a0, accent: 0x1a3040, rarity: 4, price: 1500 },
  { id: 'shop_cyber', name: 'Cyber Wraith', shirt: 0x9b5cff, pants: 0x18122a, skin: 0xb07a4a, accent: 0x2a1a4a, rarity: 4, price: 1500 },
  { id: 'shop_ronin', name: 'Ash Ronin', shirt: 0x6f7787, pants: 0x22262e, skin: 0xd8a878, accent: 0x3a3f4a, rarity: 2, price: 800 },
  // Season 10 · DROWNED COAST — seventy-five new outfits, sold five at a time
  { id: 's10_01', name: 'Wreck Diver', shirt: 0x2b4a5e, pants: 0x101c24, skin: 0xd8a878, accent: 0x4ff0d0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_02', name: 'Tide Warden', shirt: 0x2f8f9a, pants: 0x123236, skin: 0xf0c9a0, accent: 0x5ce1ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_03', name: 'Salt Ranger', shirt: 0x9fd8f0, pants: 0x1d3a4a, skin: 0xe8b98a, accent: 0x2a5a6a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_04', name: 'Beacon Keeper', shirt: 0xffc844, pants: 0x3a2a08, skin: 0xb07a4a, accent: 0xff8a3d, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_05', name: 'Deep Mariner', shirt: 0x1f3a5e, pants: 0x0b1420, skin: 0xd8a878, accent: 0x7fe3ff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_06', name: 'Coral King', shirt: 0xff8fa3, pants: 0x3a1a26, skin: 0xf0c9a0, accent: 0xffd451, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_07', name: 'Lantern Wraith', shirt: 0x3a3a52, pants: 0x14141e, skin: 0xd8cbb0, accent: 0xffb03d, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_08', name: 'Riptide', shirt: 0x39c6c0, pants: 0x0f2a2a, skin: 0xe8b98a, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_09', name: 'Low Road', shirt: 0x4a3a2a, pants: 0x1a140e, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_10', name: 'Flood Watch', shirt: 0x2a6f9e, pants: 0x0f2438, skin: 0xf0c9a0, accent: 0xff5a6e, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_11', name: 'Causeway', shirt: 0x6b7a8a, pants: 0x22262e, skin: 0xd8a878, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_12', name: 'Kelp Shade', shirt: 0x2f5e3a, pants: 0x102018, skin: 0x9fd8a0, accent: 0x9fe8ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_13', name: 'Anchor Hand', shirt: 0x3a3a44, pants: 0x16161c, skin: 0xd8a878, accent: 0x5ce1ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_14', name: 'Brass Diver', shirt: 0xb08a3a, pants: 0x3a2a10, skin: 0xf0c9a0, accent: 0xfff0b0, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_15', name: 'Undertow', shirt: 0x1f2a3a, pants: 0x0b0f16, skin: 0xd8a878, accent: 0x6dffd8, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_16', name: 'Night Ferry', shirt: 0x2b2f5a, pants: 0x0f1120, skin: 0xb07a4a, accent: 0xffd23f, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_17', name: 'Dock Rat', shirt: 0x8a6a4a, pants: 0x2b2016, skin: 0xb07a4a, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_18', name: 'Bell Buoy', shirt: 0xff7a3d, pants: 0x3a1a08, skin: 0xe8b98a, accent: 0xfff0b0, rarity: 2, price: 800, newDrop: true },
  { id: 's10_19', name: 'Squall Line', shirt: 0x5b7cff, pants: 0x141a2e, skin: 0xd8a878, accent: 0x9fe8ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_20', name: 'Sea Glass', shirt: 0x9fe8d8, pants: 0x1d3a34, skin: 0xf0c9a0, accent: 0xff8fa3, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_21', name: 'Driftwood', shirt: 0x8a7a62, pants: 0x2b261e, skin: 0xd8a878, accent: 0xc6ff4a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_22', name: 'Cabin Hand', shirt: 0x2f4a6a, pants: 0x101a24, skin: 0xe8b98a, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_23', name: 'Grog Master', shirt: 0xa04a2e, pants: 0x2b1408, skin: 0xd8a878, accent: 0xffd451, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_24', name: 'Spar Deck', shirt: 0x3a4a3e, pants: 0x141a16, skin: 0xf0c9a0, accent: 0x8dff5a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_25', name: 'Powder Ghost', shirt: 0x2e3440, pants: 0x15181e, skin: 0xd8cbb0, accent: 0xff9f6a, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_26', name: 'Stern Watch', shirt: 0x1f4b5e, pants: 0x0d2028, skin: 0xd8a878, accent: 0x7fe3ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_27', name: 'Tidesman', shirt: 0x7f9fbf, pants: 0x222c38, skin: 0xe8b98a, accent: 0x5ce1ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_28', name: 'Wharf Cat', shirt: 0x4a4a2e, pants: 0x1a1a10, skin: 0xb07a4a, accent: 0xffd23f, rarity: 2, price: 800, newDrop: true },
  { id: 's10_29', name: 'Deep Six', shirt: 0x14181c, pants: 0x0a0c0f, skin: 0xd8cbb0, accent: 0xff5a6e, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_30', name: 'Silt Walker', shirt: 0x5e5242, pants: 0x201a14, skin: 0x9fd8c0, accent: 0x9fe8ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_31', name: 'Moon Shoal', shirt: 0x3a3a5e, pants: 0x14142a, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_32', name: 'Saltmarsh', shirt: 0x6a7a4a, pants: 0x242a18, skin: 0xd8a878, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_33', name: 'Galleon Hand', shirt: 0x6b4a2e, pants: 0x2b1c10, skin: 0xf0c9a0, accent: 0xe8dcc0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_34', name: 'Bilge Rat', shirt: 0x3a4a5e, pants: 0x141a24, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_35', name: 'Highwater', shirt: 0x2f7fd8, pants: 0x10203a, skin: 0xe8b98a, accent: 0x4ff0d0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_36', name: 'Wrack Line', shirt: 0x8a94a6, pants: 0x1c2028, skin: 0xd8a878, accent: 0xff8fa3, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_37', name: 'Reef Warden', shirt: 0x1fa08a, pants: 0x0d2a24, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_38', name: 'Blue Peter', shirt: 0x3a6ed8, pants: 0x121e2e, skin: 0xf0c9a0, accent: 0xfff0b0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_39', name: 'Shackle', shirt: 0x2b2f3a, pants: 0x0f1116, skin: 0xd8a878, accent: 0xff5a6e, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_40', name: 'Long Watch', shirt: 0x4a5a68, pants: 0x161a20, skin: 0xb07a4a, accent: 0x7fe3ff, rarity: 4, price: 1500, newDrop: true },
  /* second wave: another thirty-five, so the daily line keeps dealing new
     outfits for fifteen days before anything has to come back around */
  { id: 's10_41', name: 'Slack Water', shirt: 0x6f8a96, pants: 0x1a262c, skin: 0xe8b98a, accent: 0x9fe8ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_42', name: 'Flood Tide', shirt: 0x2a5e8a, pants: 0x0f1c2a, skin: 0xd8a878, accent: 0x4ff0d0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_43', name: 'Mainmast', shirt: 0x7a6a4e, pants: 0x24201a, skin: 0xb07a4a, accent: 0xffc844, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_44', name: 'Deck Hand', shirt: 0x4a6a7a, pants: 0x18242a, skin: 0xf0c9a0, accent: 0xff8fa3, rarity: 2, price: 800, newDrop: true },
  { id: 's10_45', name: 'Grey Reef', shirt: 0x5a6f78, pants: 0x1c2428, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_46', name: 'Barrel House', shirt: 0x8a5e3a, pants: 0x2b1c10, skin: 0xd8a878, accent: 0xfff0b0, rarity: 2, price: 800, newDrop: true },
  { id: 's10_47', name: 'Salt Bell', shirt: 0xd8b04a, pants: 0x3a2c10, skin: 0xe8b98a, accent: 0xffffff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_48', name: 'Mud Lark', shirt: 0x6a5e42, pants: 0x22201a, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_49', name: 'Gulf Wraith', shirt: 0x1f2a3e, pants: 0x0b1018, skin: 0xd8cbb0, accent: 0x9fe8ff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_50', name: 'Jetty Runner', shirt: 0x2f7a6a, pants: 0x0f2622, skin: 0xd8a878, accent: 0xffd451, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_51', name: 'Scuttle', shirt: 0x3a3a3a, pants: 0x141414, skin: 0xb07a4a, accent: 0xff5a6e, rarity: 2, price: 800, newDrop: true },
  { id: 's10_52', name: 'Channel Buoy', shirt: 0xff8f3d, pants: 0x3a1e08, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_53', name: 'Rope Walk', shirt: 0x9a8a6a, pants: 0x2b261a, skin: 0xe8b98a, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_54', name: 'Drowned Priest', shirt: 0x1a1e2e, pants: 0x0a0c14, skin: 0xd8cbb0, accent: 0xffd451, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_55', name: 'Shanty Man', shirt: 0x5a4a7a, pants: 0x1c1628, skin: 0xd8a878, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_56', name: 'Squall Coat', shirt: 0x3a5a8a, pants: 0x121c2c, skin: 0xf0c9a0, accent: 0x5ce1ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_57', name: 'Black Shoal', shirt: 0x101418, pants: 0x07090b, skin: 0x9fd8c0, accent: 0x6dffd8, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_58', name: 'Keel Haul', shirt: 0x4a3a2e, pants: 0x1a1208, skin: 0xb07a4a, accent: 0xff9f6a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_59', name: 'Brine Hound', shirt: 0x7a8a9a, pants: 0x242a30, skin: 0xd8a878, accent: 0x9fe8ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_60', name: 'Coral Debt', shirt: 0xff6f8a, pants: 0x3a1420, skin: 0xf0c9a0, accent: 0xffd451, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_61', name: 'Low Tide Lurk', shirt: 0x2f4a3a, pants: 0x0f1a14, skin: 0x9fd8a0, accent: 0x8dff5a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_62', name: 'Stern Light', shirt: 0x3a3a5e, pants: 0x141420, skin: 0xe8b98a, accent: 0xffd23f, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_63', name: 'Salt Wife', shirt: 0xb8c4cc, pants: 0x2a3038, skin: 0xf0c9a0, accent: 0x7fe3ff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_64', name: 'Weather Gauge', shirt: 0x6a7a6a, pants: 0x202820, skin: 0xd8a878, accent: 0xfff0b0, rarity: 2, price: 800, newDrop: true },
  { id: 's10_65', name: 'Chum', shirt: 0x8a3a3a, pants: 0x2b1010, skin: 0xb07a4a, accent: 0xff5a6e, rarity: 2, price: 800, newDrop: true },
  { id: 's10_66', name: 'Still Water', shirt: 0x4a6a8a, pants: 0x16202c, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_67', name: 'Trawler', shirt: 0x2f5e4a, pants: 0x0f2018, skin: 0xd8a878, accent: 0xffc844, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_68', name: 'Fog Signal', shirt: 0x9a9a8a, pants: 0x2a2a24, skin: 0xe8b98a, accent: 0xff8a3d, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_69', name: 'Reef Break', shirt: 0x1fa0a8, pants: 0x0d2a2c, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_70', name: 'Bitter Salt', shirt: 0x5e5e4a, pants: 0x1e1e16, skin: 0xb07a4a, accent: 0xffd451, rarity: 2, price: 800, newDrop: true },
  { id: 's10_71', name: 'Ferryman', shirt: 0x22262e, pants: 0x0c0e12, skin: 0xd8cbb0, accent: 0xffd23f, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_72', name: 'Hull Breach', shirt: 0x3a4a5e, pants: 0x141a22, skin: 0xd8a878, accent: 0xff5a6e, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_73', name: 'Gale Watch', shirt: 0x5b7cff, pants: 0x141a2e, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_74', name: 'Sinker', shirt: 0x2a3a3a, pants: 0x0e1414, skin: 0x9fd8c0, accent: 0x6dffd8, rarity: 2, price: 800, newDrop: true },
  { id: 's10_75', name: 'Final Depth', shirt: 0x121820, pants: 0x080a0e, skin: 0xd8a878, accent: 0x4ff0d0, rarity: 4, price: 1500, newDrop: true },
  /* the Season 10 pass: five outfits with no price, so the only way to hold
     one is to earn its tier — they never reach the item shop */
  { id: 's10b1', name: 'Castaway', shirt: 0x8a7a5a, pants: 0x2a2418, skin: 0xe8b98a, accent: 0xd8ff7a, rarity: 4 },
  { id: 's10b2', name: 'Tar Hand', shirt: 0x4a3a2a, pants: 0x1a1410, skin: 0xb07a4a, accent: 0xffb06a, rarity: 4 },
  { id: 's10b3', name: 'Neap Tide', shirt: 0x5fd0ff, pants: 0x123040, skin: 0xf0c9a0, accent: 0xffffff, rarity: 4 },
  { id: 's10b4', name: 'Fresh Wreck', shirt: 0x2f6a58, pants: 0x0f2620, skin: 0xd8a878, accent: 0xc6ff4a, rarity: 5 },
  { id: 's10b5', name: 'Grey Gull', shirt: 0xb8c4cc, pants: 0x2a3038, skin: 0xf0c9a0, accent: 0x7fe3ff, rarity: 5 },
  /* the Infinite Royale track: forty Infinite eliminations unlock it. It has no
     price and no shop line, so the track is the only way to hold it */
  { id: 'inf_rose', name: 'Rebloomed Night Rose', shirt: 0x5a1e3a, pants: 0x1c0c18, skin: 0xe8b98a, accent: 0xff5ea8, rarity: 5 },
];

/* ---- the item shop line ----
   Only five outfits are on sale at a time. The seventy-five new ones come up in
   order, five a day for fifteen days; once they are out the older ones return in
   a mix that is reshuffled every day. The line changes at 12:55 on the device's
   own clock — local time, never UTC and never a fixed Pacific hour. */
const SHOP_SLOTS = 5;
const SHOP_REFRESH_HOUR = 12;
const SHOP_REFRESH_MIN = 55;

/* The next local 12:55 as a real instant. Built from local calendar fields, so
   the browser applies the device's timezone and its daylight-saving rules; a
   device with no timezone is simply treated as UTC by the platform, which is
   still its own local time. */
function shopRefreshAt(now) {
  const d = new Date(now);
  const target = new Date(
    d.getFullYear(), d.getMonth(), d.getDate(),
    SHOP_REFRESH_HOUR, SHOP_REFRESH_MIN, 0, 0
  ).getTime();
  if (now < target) return target;
  return new Date(
    d.getFullYear(), d.getMonth(), d.getDate() + 1,
    SHOP_REFRESH_HOUR, SHOP_REFRESH_MIN, 0, 0
  ).getTime();
}

/* The local calendar day of an instant, as a stable integer. Using local year,
   month and day means one line per local day regardless of timezone offset or a
   23/25-hour daylight-saving day. */
function shopDayIndex(now) {
  const d = new Date(now);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

/* The line in force now: the local day of the most recent 12:55 that passed. */
function shopCycle(now) {
  return shopDayIndex(shopRefreshAt(now - 86400000));
}

function shopLine(now) {
  const newOnes = SKINS.filter((s) => s.price && s.newDrop);
  const returns = SKINS.filter((s) => s.price && !s.newDrop);
  const day = shopCycle(now);
  // The first 12:55 a profile ever sees is its day one, so the new line starts
  // from the top for everyone instead of from wherever a fixed epoch left it.
  if (!profile.shopEpoch) { profile.shopEpoch = day; saveProfile(); }
  const rel = ((day - profile.shopEpoch) % 200 + 200) % 200;
  const newDays = Math.ceil(newOnes.length / SHOP_SLOTS);
  const line = [];
  if (rel < newDays) {
    // the new outfits, five a day in order
    for (let i = 0; i < SHOP_SLOTS; i++) {
      const s = newOnes[rel * SHOP_SLOTS + i];
      if (s) line.push(s);
    }
    if (line.length >= SHOP_SLOTS) return line;
    // the last of the new ones: the rest of the row is filled from the returns
    const filler = returns.slice();
    const rng = mulberry32(9000 + day);
    for (let i = filler.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = filler[i]; filler[i] = filler[j]; filler[j] = t;
    }
    for (let i = 0; i < filler.length && line.length < SHOP_SLOTS; i++) {
      if (line.indexOf(filler[i]) < 0) line.push(filler[i]);
    }
    return line;
  }
  // out of new ones: the older outfits come back, reshuffled daily
  const pool = returns.slice();
  const rng = mulberry32(7000 + rel);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
  }
  return pool.slice(0, SHOP_SLOTS);
}

/* The Season 10 pass: ten tiers, five of them V-Bucks and five of them the
   season's own outfits. It pays back the 1000 it costs across the V-Bucks
   tiers, under the same 3000 ceiling as the wallet. */
const BP_TIERS = [
  { xp: 250, type: 'vb', amount: 100, name: '100 V-BUCKS' },
  { xp: 500, type: 'skin', id: 's10b1', name: 'Castaway' },
  { xp: 800, type: 'vb', amount: 150, name: '150 V-BUCKS' },
  { xp: 1100, type: 'skin', id: 's10b2', name: 'Tar Hand' },
  { xp: 1450, type: 'vb', amount: 200, name: '200 V-BUCKS' },
  { xp: 1800, type: 'skin', id: 's10b3', name: 'Neap Tide' },
  { xp: 2200, type: 'vb', amount: 250, name: '250 V-BUCKS' },
  { xp: 2600, type: 'skin', id: 's10b4', name: 'Fresh Wreck' },
  { xp: 3000, type: 'vb', amount: 300, name: '300 V-BUCKS' },
  { xp: 3500, type: 'skin', id: 's10b5', name: 'Grey Gull' },
];
const BP_COST = 1000;
const PROFILE_KEY = 'stormfall.profile.v1';

/* The pass and the ranks are per-season: this is the season the profile is
   saved against, so a new one renews the pass (unbought, tier 0) and wipes the
   two ladders. It reads VERSION, so a season cannot ship under an old key. */
const SEASON = VERSION.season;

/* The two ladders only soft-reset when this is bumped on purpose, so a season
   change renews the pass without taking anybody's rank with it. */
const RANK_SEASON = 'season-10';

const TOURNEY_GAMES = 3;

/* Easier modes pay less: the prize is the tournament's base times this. */
const TOURNEY_MODE_MULT = { br: 1, reload: 0.85, blitz: 0.7, gungame: 0.8, duos: 1.15 };

const TOURNAMENTS = [
  { id: 'rookie', name: 'ROOKIE CUP', modes: ['br', 'blitz', 'reload'], tier: 0, prize: 750, qualify: 8, field: 12 },
  { id: 'blitzbrawl', name: 'BLITZ BRAWL', modes: ['blitz', 'gungame'], tier: 0, prize: 1200, qualify: 6, field: 10 },
  { id: 'reloadrush', name: 'RELOAD RUSH', modes: ['reload', 'br'], tier: 1, prize: 2000, qualify: 5, field: 10 },
  { id: 'duoduel', name: 'DUO DUEL', modes: ['duos', 'reload'], tier: 2, prize: 3000, qualify: 4, field: 8 },
  { id: 'gunguantlet', name: 'GUN GAUNTLET', modes: ['gungame', 'duos'], tier: 3, prize: 4500, qualify: 3, field: 8 },
  { id: 'diamondinvite', name: 'DIAMOND INVITATIONAL', modes: ['br', 'reload'], tier: 4, prize: 6000, qualify: 2, field: 8 },
  { id: 'eliteseries', name: 'ELITE SERIES', modes: ['br', 'duos', 'gungame'], tier: 5, prize: 8000, qualify: 2, field: 8 },
  { id: 'championcircuit', name: 'CHAMPION CIRCUIT', modes: ['br', 'duos'], tier: 6, prize: 12000, qualify: 1, field: 8 },
  { id: 'unrealmasters', name: 'UNREAL MASTERS', modes: ['br', 'duos'], tier: 7, prize: 20000, qualify: 1, field: 8 },
  { id: 'ascendantseries', name: 'ASCENDANT SERIES', modes: ['br', 'duos'], tier: 8, prize: 40000, qualify: 1, field: 8 },
  { id: 'celestialcup', name: 'CELESTIAL CUP', modes: ['br', 'duos'], tier: 9, prize: 65000, qualify: 1, field: 8 },
  { id: 'eternalchampionship', name: 'ETERNAL CHAMPIONSHIP', modes: ['br', 'duos', 'reload'], tier: 10, prize: 100000, qualify: 1, field: 8 },
];

function tourneyDef(id) {
  for (let i = 0; i < TOURNAMENTS.length; i++) if (TOURNAMENTS[i].id === id) return TOURNAMENTS[i];
  return null;
}

function tourneyModeFor(def) {
  const pickMode = profile.tourneyModes && profile.tourneyModes[def.id];
  return def.modes.indexOf(pickMode) >= 0 ? pickMode : def.modes[0];
}

function tourneyPrizeFor(def, mode) {
  return Math.round(def.prize * (TOURNEY_MODE_MULT[mode] || 1));
}

/* Bump this id to wipe every account's V-Bucks once, on next load. */
const VB_RESET_ID = 'wipe-6.5.3';
/* The wallet holds three thousand and no more: the chip reads CAP at the top. */
const VB_CAP = 3000;
/* Set when a saved profile is loaded from another season: the pass and the
   ranks were just renewed, and the boot says so once. */
let passRenewedThisLoad = false;

function defaultProfile() {
  return {
    vbucks: 0, vbReset: VB_RESET_ID, owned: ['default'], equipped: 'default',
    battlePass: false, bpXp: 0, claimed: [], deepPearl: false,
    tokenPending: false, tokenOfferMin: false,
    pearlCycle: 0,
    infiniteLevel: 0,
    // the Infinite Royale: the best Run ever reached, the Infinite eliminations
    // toward the track, the milestones claimed, the Anchors held, and the
    // loadout the last win was taken with (the one an invasion drops with)
    infiniteBest: 0,
    infiniteKills: 0,
    infiniteClaimed: [],
    infiniteAnchors: 0,
    infiniteLoadout: null,
    freeShop: null,
    sprites: {}, sprite: '', spritePicked: false,
    pocket: 'shock',
    rankRp: 0,
    reloadRp: 0,
    cash: 0,
    // the daily crate: the gold it paid out that rides into the next match,
    // the day it was last claimed and the streak of days in a row, and the gun
    // it opened for (51-daily-crate.js)
    gold: 0,
    dailyCrate: null,
    crateGun: null,
    tourney: null,
    tourneyModes: {},
    mods: {},
    season: SEASON,
    rankSeason: RANK_SEASON,
    banUntil: 0,
    keys: {},
    settings: { sens: 1, fps: false, dmg: true, autoSprint: false, perf: false, motion: false, perfHud: false },
    // first person is chosen on DEPLOY (or in the lobby's Settings): Battle
    // Royale and Duos only, and it is remembered
    firstPerson: false,
    // the how-to-play card is shown on a first launch and never again
    tutorialDone: false,
  };
}

function loadProfile() {
  let p = null;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) p = JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return loadProfileFrom(p);
}

/* Builds a profile from any saved object: this device's, or the account's. */
function loadProfileFrom(p) {
  const base = defaultProfile();
  try {
    if (p && typeof p === 'object') {
      {
        // the wallet holds three thousand wherever a profile is loaded from,
        // the account's included, so a balance over the cap lands at the cap
        base.vbucks = clamp(Math.floor(p.vbucks || 0), 0, VB_CAP);
        base.owned = Array.isArray(p.owned) ? p.owned : ['default'];
        base.equipped = p.equipped || 'default';
        base.pocket = p.pocket || 'shock';
        base.rankRp = Math.max(0, Math.floor(p.rankRp || 0));
        base.reloadRp = Math.max(0, Math.floor(p.reloadRp || 0));
        base.cash = Math.max(0, Math.floor(p.cash || 0));
        // the daily crate: the gold bank, the day it was last claimed and the
        // streak of days in a row, and the gun it opened for (51-daily-crate.js)
        base.gold = Math.max(0, Math.floor(p.gold || 0));
        base.dailyCrate = typeof normalizeDailyCrate === 'function' ? normalizeDailyCrate(p.dailyCrate) : null;
        base.crateGun = typeof normalizeCrateGun === 'function' ? normalizeCrateGun(p.crateGun) : null;
        base.tourney = normalizeTourney(p.tourney);
        base.tourneyModes = (p.tourneyModes && typeof p.tourneyModes === 'object') ? p.tourneyModes : {};
        base.mods = (p.mods && typeof p.mods === 'object') ? p.mods : {};
        base.banUntil = Math.max(0, Math.floor(p.banUntil || 0));
        base.vbReset = p.vbReset || '';
        base.settings = Object.assign({ sens: 1, fps: false, dmg: true, autoSprint: false, motion: false, perfHud: false }, p.settings || {});
        // first person is a remembered choice, not a reset one: the DEPLOY
        // card and the lobby's switch write the same field
        base.firstPerson = !!p.firstPerson;
        // ... and so is the tutorial: once it has been seen, it never opens again
        base.tutorialDone = !!p.tutorialDone;
        base.keys = (p.keys && typeof p.keys === 'object') ? p.keys : {};
        base.sprites = (p.sprites && typeof p.sprites === 'object') ? p.sprites : {};
        base.sprite = typeof p.sprite === 'string' ? p.sprite : '';
        base.spritePicked = !!p.spritePicked;
        base.deepPearl = !!(p.deepPearl || p.pirateToken);
        // which shop cycle the last pearl was found in: one pearl per refresh,
        // and the record follows the account
        base.pearlCycle = Math.max(0, Math.floor(p.pearlCycle || 0));
        // the Run: the level it stands at now (zero is no Run at all), the best
        // Run ever reached, and the Infinite Royale track. All of it follows
        // the account.
        base.infiniteLevel = Math.max(0, Math.floor(p.infiniteLevel || 0));
        base.infiniteBest = Math.max(base.infiniteLevel, Math.floor(p.infiniteBest || 0));
        base.infiniteKills = Math.max(0, Math.min(100, Math.floor(p.infiniteKills || 0)));
        base.infiniteClaimed = Array.isArray(p.infiniteClaimed)
          ? p.infiniteClaimed.map((n) => Math.floor(n)).filter((n) => n > 0 && n <= 100)
          : [];
        base.infiniteAnchors = Math.max(0, Math.min(99, Math.floor(p.infiniteAnchors || 0)));
        base.infiniteLoadout = Array.isArray(p.infiniteLoadout) ? p.infiniteLoadout : null;
        // a pearl held on the account waits on every machine, not just this one
        base.tokenPending = !!p.tokenPending;
        base.tokenOfferMin = !!p.tokenOfferMin;
        // the pearl's free line is kept only while its 12:55 still holds
        base.freeShop = normalizeFreeShop(p.freeShop);
        if (p.season === SEASON) {
          base.battlePass = !!p.battlePass;
          base.bpXp = Math.max(0, p.bpXp || 0);
          base.claimed = Array.isArray(p.claimed) ? p.claimed : [];
        } else {
          // the pass renews with the season; the ranks do not
          if (p.season !== undefined) passRenewedThisLoad = true;
        }
        // The two ladders soft-reset only when RANK_SEASON is bumped on
        // purpose. A save with no key yet, or with the current one, keeps
        // its RP: a season change on its own never took a rank.
        if (p.rankSeason && p.rankSeason !== RANK_SEASON) {
          base.rankRp = 0;
          base.reloadRp = 0;
        }
      }
    }
  } catch (e) { /* ignore */ }
  if (base.owned.indexOf('default') < 0) base.owned.push('default');
  return base;
}

let profile = loadProfile();
if (profile.vbucks > VB_CAP) profile.vbucks = VB_CAP;

/* One-time wipe: every account starts this build with an empty V-Bucks balance. */
if (profile.vbReset !== VB_RESET_ID) {
  profile.vbucks = 0;
  profile.vbReset = VB_RESET_ID;
  saveProfile();
}

function saveProfile() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* ignore */ }
  // the account block is declared further down the module; skip until it exists
  if (typeof scheduleAccountSave === 'function') scheduleAccountSave();
}

function skinById(id) {
  for (let i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
  return SKINS[0];
}
function equippedSkin() { return skinById(profile.equipped); }
function ownsSkin(id) { return profile.owned.indexOf(id) >= 0; }
function bpTierCount() {
  let n = 0;
  for (let i = 0; i < BP_TIERS.length; i++) if (profile.bpXp >= BP_TIERS[i].xp) n++;
  return n;
}

function refreshWallet() {
  refreshCash();
  renderTokenOffer();
  const el = document.getElementById('vbAmount');
  if (el) el.textContent = String(profile.vbucks);
  const capEl = document.getElementById('vbCap');
  if (capEl) capEl.classList.toggle('hide', profile.vbucks < VB_CAP);
  const buy = document.getElementById('buyPassBtn');
  if (buy) {
    if (profile.battlePass) {
      buy.textContent = 'BATTLE PASS OWNED';
      buy.disabled = true;
      buy.classList.add('owned');
    } else {
      buy.textContent = 'BUY BATTLE PASS · 1000 V-BUCKS';
      buy.disabled = false;
      buy.classList.remove('owned');
    }
  }
  const pcSkin = document.getElementById('pcSkin');
  const pcAvatar = document.getElementById('pcAvatar');
  const heroFig = document.getElementById('lobbyHeroFig');
  if (pcSkin) {
    const sk = equippedSkin();
    pcSkin.textContent = sk.name.toUpperCase();
    if (pcAvatar && pcAvatar.dataset.skin !== sk.id) {
      pcAvatar.dataset.skin = sk.id;
      pcAvatar.innerHTML = miniHTML(sk);
    }
    if (heroFig && heroFig.dataset.skin !== sk.id) {
      heroFig.dataset.skin = sk.id;
      heroFig.innerHTML = miniHTML(sk);
    }
    // the name plate over the figure is the player's, not the outfit's: the
    // front end fills it (and the level badge beside it) when the room is drawn
    if (typeof renderFrontEnd === 'function') renderFrontEnd();
  }
}

function refreshRank() {
  const rpv = rankedRp();
  const info = rankInfo(rpv);
  const crest = document.getElementById('rankCrest');
  const name = document.getElementById('rankName');
  const rp = document.getElementById('rankRp');
  const fill = document.getElementById('rankFill');
  if (crest) paintCrest(crest, info);
  if (name) name.textContent = info.name;
  if (rp) rp.textContent = rpv + ' RP';
  if (fill) fill.style.width = (info.progress * 100).toFixed(1) + '%';
  const lbl = document.querySelector('#rankPanel .seatLabel');
  if (lbl) lbl.textContent = isRankedReload() ? 'RELOAD RANK' : 'RANK';
}

function renderMods() {
  document.querySelectorAll('.modChip').forEach((c) => {
    c.classList.toggle('on', !!(profile.mods && profile.mods[c.dataset.mod]));
  });
}
document.querySelectorAll('.modChip').forEach((c) => {
  c.addEventListener('click', () => {
    profile.mods = profile.mods || {};
    profile.mods[c.dataset.mod] = !profile.mods[c.dataset.mod];
    saveProfile();
    state.mods = Object.assign({}, profile.mods);
    renderMods();
    audioInit();
    sfx('switch');
  });
});

/* ---------------- settings · graphics ---------------- */

/* Shadows are off and the render target is 0.8x on every device now, so the
   graphics ladder has one rung. Performance mode only touches the interface. */
function applyGraphics() {
  try {
    renderer.shadowMap.enabled = false;
    sun.castShadow = false;
    // the XR session owns the drawing buffer while presenting; the flat layout
    // is put back on session end (62-webxr.js calls this again there)
    if (typeof vrPresenting === 'function' && vrPresenting()) return;
    renderer.setPixelRatio(PERF_PIXEL_RATIO * pixelScale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  } catch (e) { /* renderer not ready yet */ }
}

function settingOn(key) {
  return !!(profile.settings && profile.settings[key]);
}

function renderOpts() {
  document.querySelectorAll('.optChip').forEach((c) => {
    c.classList.toggle('on', settingOn(c.dataset.opt));
  });
  const switches = {
    perfSwitch: 'perf', sprintSwitch: 'autoSprint',
    fpsSwitch: 'fps', dmgSwitch: 'dmg', motionSwitch: 'motion',
  };
  Object.keys(switches).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('aria-checked', settingOn(switches[id]) ? 'true' : 'false');
  });
  // first person is the profile's own field, not a setting: the lobby's switch
  // is the guest's only way to pick it, since DEPLOY is the host's
  const firstSw = document.getElementById('firstSwitch');
  if (firstSw) firstSw.setAttribute('aria-checked', profile.firstPerson ? 'true' : 'false');
  // the sensitivity slider reads and writes the same multiplier the look uses
  const range = document.getElementById('sensRange');
  const val = document.getElementById('sensVal');
  const s = lookScale();
  if (range) range.value = String(Math.round(s * 100));
  if (val) val.textContent = s.toFixed(2) + '×';
  const fpsTag = document.getElementById('fpsTag');
  if (fpsTag) fpsTag.classList.toggle('hide', !settingOn('fps'));
  const stateEl = document.getElementById('settingsState');
  if (stateEl) stateEl.textContent = settingOn('perf') ? 'GRAPHICS: PERFORMANCE' : 'GRAPHICS: STANDARD';
}

/* The look multiplier: one number for the mouse and the thumb alike. */
function lookScale() {
  const s = profile.settings && profile.settings.sens;
  return s ? clamp(s, 0.5, 2) : 1;
}

function applyOpts() {
  document.body.classList.toggle('perf', settingOn('perf'));
  document.body.classList.toggle('less-motion', settingOn('motion'));
  // the performance readout rides with the other switches (58-sandbox-director)
  if (typeof directorSyncPerfHud === 'function') directorSyncPerfHud();
  applyGraphics();
}

function setSetting(key, on) {
  profile.settings = profile.settings || {};
  profile.settings[key] = !!on;
  saveProfile();
  renderOpts();
  applyOpts();
  audioInit();
  sfx('switch');
}

document.querySelectorAll('.optChip').forEach((c) => {
  c.addEventListener('click', () => setSetting(c.dataset.opt, !settingOn(c.dataset.opt)));
});
const perfSwitchEl = document.getElementById('perfSwitch');
if (perfSwitchEl) perfSwitchEl.addEventListener('click', () => setSetting('perf', !settingOn('perf')));
const sprintSwitchEl = document.getElementById('sprintSwitch');
if (sprintSwitchEl) sprintSwitchEl.addEventListener('click', () => setSetting('autoSprint', !settingOn('autoSprint')));
const fpsSwitchEl = document.getElementById('fpsSwitch');
if (fpsSwitchEl) fpsSwitchEl.addEventListener('click', () => setSetting('fps', !settingOn('fps')));
const dmgSwitchEl = document.getElementById('dmgSwitch');
if (dmgSwitchEl) dmgSwitchEl.addEventListener('click', () => setSetting('dmg', !settingOn('dmg')));
const motionSwitchEl = document.getElementById('motionSwitch');
if (motionSwitchEl) motionSwitchEl.addEventListener('click', () => setSetting('motion', !settingOn('motion')));
/* First person is the profile's own field, not one of the settings: the same
   switch the DEPLOY card sets, so a party guest — whose DEPLOY is the host's —
   can still pick it from the lobby. */
const firstSwitchEl = document.getElementById('firstSwitch');
if (firstSwitchEl) firstSwitchEl.addEventListener('click', () => {
  profile.firstPerson = !profile.firstPerson;
  saveProfile();
  renderOpts();
  fpRenderPick();
  sfx('switch');
});

const sensRangeEl = document.getElementById('sensRange');
if (sensRangeEl) {
  sensRangeEl.addEventListener('input', () => {
    profile.settings = profile.settings || {};
    profile.settings.sens = clamp(parseInt(sensRangeEl.value, 10) / 100, 0.5, 2);
    const val = document.getElementById('sensVal');
    if (val) val.textContent = lookScale().toFixed(2) + '×';
  });
  sensRangeEl.addEventListener('change', () => { saveProfile(); sfx('switch'); });
}

/* ---------------- keybinds + fullscreen ---------------- */
function renderControlHints() {
  document.querySelectorAll('[data-bind]').forEach((el) => {
    const ids = String(el.dataset.bind).split(',');
    el.textContent = ids.map((id) => codeLabel(bindOf(id))).join(' ');
  });
}

function renderKeybinds() {
  const el = document.getElementById('bindList');
  if (!el) return;
  el.innerHTML = KEY_ACTIONS.map((a) =>
    '<div class="bindRow"><span class="bindLabel">' + a.label + '</span>' +
    '<button class="bindKey' + (keyCapture === a.id ? ' wait' : '') + '" data-bindkey="' + a.id + '">' +
    (keyCapture === a.id ? 'PRESS…' : codeLabel(bindOf(a.id))) + '</button></div>'
  ).join('');
  el.querySelectorAll('.bindKey').forEach((b) => {
    b.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      beginKeyCapture(b.dataset.bindkey);
    });
  });
}

function setBind(action, code) {
  profile.keys = profile.keys || {};
  for (let i = 0; i < KEY_ACTIONS.length; i++) {
    const id = KEY_ACTIONS[i].id;
    if (id !== action && bindOf(id) === code) delete profile.keys[id];
  }
  profile.keys[action] = code;
  saveProfile();
  for (const k in keys) keys[k] = false;
  updateMoveFromKeys();
  renderControlHints();
  sfx('switch');
}

function beginKeyCapture(action) {
  keyCapture = action;
  renderKeybinds();
  const finish = () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mousedown', onMouse, true);
    keyCapture = null;
    renderKeybinds();
  };
  function onKey(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.code !== 'Escape') setBind(action, e.code);
    finish();
  }
  function onMouse(e) {
    if (e.button === 1) return;
    e.preventDefault();
    e.stopPropagation();
    setBind(action, 'Mouse' + e.button);
    finish();
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
}

const bindResetEl = document.getElementById('bindReset');
if (bindResetEl) {
  bindResetEl.addEventListener('click', () => {
    profile.keys = {};
    saveProfile();
    for (const k in keys) keys[k] = false;
    updateMoveFromKeys();
    renderKeybinds();
    renderControlHints();
    sfx('switch');
  });
}

/* The plain one: the site itself in a new tab, address bar and all. */
function openFullscreenTab() {
  const base = location.href.split('#')[0];
  const w = window.open(base + '#fullscreen', '_blank');
  if (!w) toast('ALLOW POP-UPS TO PLAY FULLSCREEN', 'sub');
}

/* Opens a genuinely blank tab — about:blank — and puts the real game in a
   full-viewport frame inside it. The frame is what loads the 3D engine, so the
   blank document never has to resolve the module import itself, which is the
   part that used to fail and throw the "engine couldn't be loaded" screen. */
function openFullscreenBlank() {
  const base = location.href.split('#')[0];
  const w = window.open('about:blank', '_blank');
  if (!w) { toast('ALLOW POP-UPS TO PLAY FULLSCREEN', 'sub'); return; }
  const safe = base.replace(/"/g, '&quot;');
  const shell = '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">' +
    '<title>Stormfall</title>' +
    '<style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#05070a}' +
    'iframe{display:block;width:100%;height:100%;border:0}</style></head><body>' +
    '<iframe id="gameFrame" src="' + safe + '#fullscreen" allow="fullscreen; autoplay; pointer-lock" allowfullscreen></iframe>' +
    '</body></html>';
  try {
    w.document.open();
    w.document.write(shell);
    w.document.close();
  } catch (e) {
    try { w.location.href = base + '#fullscreen'; } catch (e2) { try { w.close(); } catch (e3) { /* ignore */ } }
    return;
  }
  // If the frame never navigated away from about:blank it was blocked, so send
  // the tab straight at the game instead of leaving a black rectangle.
  setTimeout(() => {
    let blocked = false;
    try {
      const f = w.document.getElementById('gameFrame');
      const href = (f && f.contentWindow) ? String(f.contentWindow.location.href) : '';
      blocked = !href || href.indexOf('about:blank') === 0;
    } catch (e) { blocked = false; }
    if (blocked) {
      try { w.location.href = base + '#fullscreen'; } catch (e) { /* tab closed */ }
    }
  }, 4000);
}

/* A tab opened by that button asks for the screen once the player actually
   touches it, which is when browsers allow the request. */
function maybeGoFullscreen() {
  if (location.hash !== '#fullscreen') return;
  const go = () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        const p = document.documentElement.requestFullscreen();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) { /* the tab still plays without fullscreen */ }
  };
  window.addEventListener('pointerdown', go, { once: true });
  window.addEventListener('keydown', go, { once: true });
  setTimeout(go, 800);
}
maybeGoFullscreen();

const fsBlankEl = document.getElementById('fsLaunchBlank');
if (fsBlankEl) fsBlankEl.addEventListener('click', openFullscreenBlank);
const fsTabEl = document.getElementById('fsLaunchTab');
if (fsTabEl) fsTabEl.addEventListener('click', openFullscreenTab);

/* Deep in settings: wipe both ranked ladders back to Bronze I. */
const rankResetBtn = document.getElementById('rankResetBtn');
if (rankResetBtn) {
  let rankArmTimer = 0;
  const disarm = () => {
    rankResetBtn.classList.remove('armed');
    rankResetBtn.textContent = 'RESET MY RANKS';
  };
  rankResetBtn.addEventListener('click', () => {
    if (!rankResetBtn.classList.contains('armed')) {
      rankResetBtn.classList.add('armed');
      rankResetBtn.textContent = 'CLICK AGAIN TO WIPE YOUR RANKS';
      clearTimeout(rankArmTimer);
      rankArmTimer = setTimeout(disarm, 3500);
      return;
    }
    clearTimeout(rankArmTimer);
    disarm();
    profile.rankRp = 0;
    profile.reloadRp = 0;
    saveProfile();
    refreshRank();
    renderCompetitive();
    sfx('switch');
    toast('RANKS RESET · BRONZE I', 'sub');
  });
}

renderKeybinds();
renderControlHints();

