(function registerExpansionContent(global) {
  "use strict";

  const abilities = [
    {
      id: "berserk",
      name: "Berserk",
      unlockLevel: 1,
      focusCost: 1,
      furyCost: 50,
      kind: "attack",
      multiplier: 1.5,
      description: "Strike one foe for 150% damage with +25 percentage points of critical chance.",
      tags: ["critical"],
    },
    {
      id: "shield-bash",
      name: "Shield Bash",
      unlockLevel: 1,
      focusCost: 2,
      kind: "attack",
      multiplier: 0.72,
      description: "Interrupts a dangerous intent and leaves the enemy Exposed for 2 turns.",
      tags: ["interrupt", "vulnerable"],
    },
    {
      id: "rend",
      name: "Rend",
      unlockLevel: 2,
      focusCost: 1,
      kind: "attack",
      multiplier: 0.68,
      description: "A measured cut that inflicts Bleed for 3 turns.",
      tags: ["bleed"],
    },
    {
      id: "rally",
      name: "Rally",
      unlockLevel: 3,
      focusCost: 2,
      kind: "support",
      description: "Recover health and gain Fortify before the enemy acts.",
      tags: ["heal", "fortify"],
    },
    {
      id: "riposte",
      name: "Riposte",
      unlockLevel: 4,
      focusCost: 1,
      kind: "stance",
      description: "Reduce every hit in the next enemy intent and answer it with a counterattack.",
      tags: ["counter", "mitigation"],
    },
    {
      id: "execute",
      name: "Execute",
      unlockLevel: 5,
      focusCost: 3,
      kind: "attack",
      multiplier: 1,
      description: "Deals dramatically more damage to an enemy below 35% health.",
      tags: ["finisher"],
    },
    {
      id: "war-cry",
      name: "War Cry",
      unlockLevel: 6,
      focusCost: 2,
      kind: "support",
      description: "Break enemy momentum, gain Focus, and extend Exposed.",
      tags: ["vulnerable", "focus"],
    },
    {
      id: "whirlwind",
      name: "Whirlwind",
      unlockLevel: 7,
      focusCost: 3,
      kind: "attack",
      multiplier: 0.48,
      hits: 3,
      description: "Three sweeping hits punish unarmored foes but test each layer of Armor.",
      tags: ["multi-hit", "pressure"],
    },
    {
      id: "aegis",
      name: "Aegis",
      unlockLevel: 8,
      focusCost: 2,
      kind: "stance",
      description: "Brace immediately and gain Fortify for this turn and the next.",
      tags: ["brace", "fortify"],
    },
    {
      id: "second-wind",
      name: "Second Wind",
      unlockLevel: 9,
      focusCost: 2,
      kind: "support",
      description: "Restore 28% max HP and remove Frail before the enemy acts.",
      tags: ["heal", "cleanse"],
    },
    {
      id: "hamstring",
      name: "Hamstring",
      unlockLevel: 10,
      focusCost: 1,
      kind: "attack",
      multiplier: 0.76,
      description: "Deal light damage and Weaken the enemy's next two attacks.",
      tags: ["weaken", "control"],
    },
    {
      id: "sunder",
      name: "Sunder",
      unlockLevel: 11,
      focusCost: 2,
      kind: "attack",
      multiplier: 1.05,
      description: "Bypass the block, reduce Armor by 3 and Expose the target for 3 rounds.",
      tags: ["armor-break", "vulnerable"],
    },
    {
      id: "reckoning",
      name: "Reckoning",
      unlockLevel: 12,
      focusCost: 3,
      kind: "attack",
      multiplier: 1.05,
      description: "A desperate finisher that grows up to 2.2x power as your HP falls.",
      tags: ["missing-health", "finisher"],
    },
  ];

  const boons = [
    { id: "keen-edge", name: "Keen Edge", description: "+3 run Attack.", attack: 3 },
    { id: "stone-skin", name: "Stone Skin", description: "+2 run Armor.", armor: 2 },
    { id: "quick-blood", name: "Quick Blood", description: "+8% critical chance.", criticalChance: 0.08 },
    { id: "deep-reserves", name: "Deep Reserves", description: "+10 potion healing.", potionHeal: 10 },
    { id: "scavenger-luck", name: "Scavenger's Luck", description: "+15 points of bonus material chance.", dropChance: 0.15 },
    { id: "guardian-oath", name: "Guardian's Oath", description: "Brace reduces 12% more damage.", braceReduction: 0.12 },
  ];

  const affixes = [
    { id: "savage", name: "Savage", stats: { attack: 2, vitality: 0, agility: 0, intelligence: 0 } },
    { id: "stalwart", name: "Stalwart", stats: { attack: 0, vitality: 3, agility: 0, intelligence: 0 } },
    { id: "keen", name: "Keen", stats: { attack: 0, vitality: 0, agility: 2, intelligence: 0 } },
    { id: "sage", name: "Sage", stats: { attack: 0, vitality: 0, agility: 0, intelligence: 2 } },
    { id: "balanced", name: "Balanced", stats: { attack: 1, vitality: 1, agility: 1, intelligence: 0 } },
    { id: "runed", name: "Runed", stats: { attack: 1, vitality: 0, agility: 0, intelligence: 2 } },
    { id: "warden", name: "Warden", stats: { attack: 0, vitality: 2, agility: 0, intelligence: 1 } },
    { id: "duelist", name: "Duelist", stats: { attack: 1, vitality: 0, agility: 2, intelligence: 0 } },
  ];

  const sets = [
    {
      id: "wyvern-ward",
      name: "Wyvern Ward",
      itemIds: ["wyvern-edge", "guardian-mail", "hero-signet"],
      bonuses: [
        { pieces: 2, description: "+2 Attack and +1 Armor.", attack: 2, armor: 1 },
        { pieces: 3, description: "+15% damage against regional bosses.", bossDamageBonus: 0.15 },
      ],
    },
    {
      id: "white-siege",
      name: "White Siege",
      itemIds: ["white-siege-blade", "white-siege-mail", "white-siege-seal"],
      bonuses: [
        { pieces: 2, description: "+3 Armor and +8 potion healing.", armor: 3, potionHeal: 8 },
        { pieces: 3, description: "Brace grants 1 additional Focus.", braceFocusBonus: 1 },
      ],
    },
    {
      id: "crown-of-noon",
      name: "Crown of Noon",
      itemIds: ["noon-edge", "pilgrim-carapace", "crown-of-noon"],
      bonuses: [
        { pieces: 2, description: "+3 Attack and +6% critical chance.", attack: 3, criticalChance: 0.06 },
        { pieces: 3, description: "+12% damage while carrying Heat in Sunscar.", heatDamageBonus: 0.12 },
      ],
    },
    {
      id: "living-index",
      name: "Living Index",
      itemIds: ["kings-last-word", "unwritten-regalia", "crownless-seal"],
      bonuses: [
        { pieces: 2, description: "+4 Intelligence and +10 potion healing.", intelligence: 4, potionHeal: 10 },
        { pieces: 3, description: "Your beneficial and inflicted statuses last 1 additional turn.", statusDurationBonus: 1 },
      ],
    },
  ];

  const eliteTraits = [
    {
      id: "armored",
      name: "Ironbound",
      description: "Extra HP and +3 Armor.",
      hpMultiplier: 1.28,
      attackMultiplier: 1,
      armor: 3,
      rewardMultiplier: 1.3,
    },
    {
      id: "brutal",
      name: "Brutal",
      description: "Favors heavy intents and hits much harder.",
      hpMultiplier: 1.1,
      attackMultiplier: 1.24,
      intentBias: "heavy",
      rewardMultiplier: 1.35,
    },
    {
      id: "vampiric",
      name: "Bloodbound",
      description: "Recovers health after dealing damage.",
      hpMultiplier: 1.16,
      attackMultiplier: 1.08,
      healOnHit: 0.4,
      rewardMultiplier: 1.4,
    },
    {
      id: "cunning",
      name: "Cunning",
      description: "Uses hexes and avoids repeating predictable attacks.",
      hpMultiplier: 1.12,
      attackMultiplier: 1.08,
      intentBias: "control",
      rewardMultiplier: 1.35,
    },
    {
      id: "volatile",
      name: "Volatile",
      description: "Detonates on defeat unless finished with Breaker or Execute.",
      hpMultiplier: 1.05,
      attackMultiplier: 1.12,
      deathBurst: 9,
      rewardMultiplier: 1.45,
    },
  ];

  const events = [
    {
      id: "moonwell",
      regionId: "verdant-woods",
      name: "Moonwell",
      text: "A cup hangs beside the well. Someone has scratched a warning on the handle. “Drink first. Dip your blade at your peril.”",
      choices: [
        { id: "drink", label: "Drink", detail: "Restore 28% HP.", effects: { healPercent: 0.28 } },
        { id: "anoint", label: "Anoint the Blade", detail: "Lose 12% HP. Gain Keen Edge.", effects: { damagePercent: 0.12, boon: "keen-edge" } },
      ],
    },
    {
      id: "relic-vault",
      regionId: "verdant-woods",
      name: "Sealed Reliquary",
      text: "Coins rattle inside a bronze strongbox. Each time you touch the lock, a blue spark jumps to your hand.",
      choices: [
        { id: "force", label: "Force the Lock", detail: "Pack 30 gold. Suffer 8 damage.", effects: { pendingGold: 30, damage: 8 } },
        { id: "study", label: "Study the Wards", detail: "Gain 1 Focus and Quick Blood.", effects: { focus: 1, boon: "quick-blood" } },
      ],
    },
    {
      id: "lost-scout",
      regionId: "verdant-woods",
      name: "Lost Scout",
      text: "A scout sits with a splint across one knee. “I can show you the way from here. Spare a dressing and I’ll give you what’s left of my pack.”",
      choices: [
        { id: "aid", label: "Spend a Potion", detail: "Lose 1 potion; gain materials and Renown.", effects: { potion: -1, materials: { hide: 1, iron: 2, fang: 0, ember: 0 }, renown: 1 } },
        { id: "directions", label: "Take Directions", detail: "Begin the next combat with the Vanguard at full Energy.", effects: { setFocus: 3 } },
      ],
    },
    {
      id: "boulder-cave",
      regionId: "verdant-woods",
      name: "The blocked cave",
      text: "A boulder blocks the cave mouth. Through a gap you can see goblins sitting on a chest, playing dice.",
      choices: [
        { id: "push", label: "Push the boulder", detail: "A Vanguard with at least 20 max Attack can move it. Fight the goblins inside.", effects: { strength: 20 } },
        { id: "blast", label: "Blast a passage", detail: "Spend 25 Arcanist Mana to get in and fight the goblins.", effects: { mana: 25 } },
        { id: "demolish", label: "Set explosives", detail: "Spend 1 Supply Kit to get in and fight the goblins.", effects: { potion: -1 } },
        { id: "outside", label: "Search outside", detail: "Pack 4 gold and leave safely.", effects: { pendingGold: 4 } },
      ],
    },
    {
      id: "ember-forge",
      regionId: "verdant-woods",
      name: "Wandering Forge",
      text: "A smith pumps the bellows of a travelling forge. “I can put an edge on that blade or take the dents out of your plate. Coin up front.”",
      choices: [
        { id: "weapon", label: "Hone Weapon", detail: "Keen Edge adds 3 Attack for this patrol.", effects: { fieldForge: true, boon: "keen-edge" } },
        { id: "armor", label: "Temper Armor", detail: "Stone Skin adds 2 Armor for this patrol.", effects: { fieldForge: true, boon: "stone-skin" } },
        { id: "leave", label: "Move On", detail: "Keep your gold.", effects: {} },
      ],
    },
    {
      id: "hunter-cache",
      regionId: "verdant-woods",
      name: "Hunter's Cache",
      text: "Muddy boot prints end at a heap of dry leaves. Underneath, a hunter has stashed a box of supplies.",
      choices: [
        { id: "gear", label: "Gather scraps", detail: "Pack 2 Iron and 1 Hide.", effects: { materials: { iron: 2, hide: 1 } } },
        { id: "supplies", label: "Take Supplies", detail: "Take a Supply Kit and Deep Reserves. Pack 12 gold.", effects: { potion: 1, pendingGold: 12, boon: "deep-reserves" } },
      ],
    },
    {
      id: "cursed-idol",
      regionId: "verdant-woods",
      name: "Cursed Idol",
      text: "Coins spill from a crack in the idol’s belly. Its eyes follow your hand.",
      choices: [
        { id: "plunder", label: "Plunder", detail: "Gain 44g and become Frail for 2 enemy turns.", effects: { pendingGold: 44, playerStatus: { id: "frail", turns: 2, potency: 2 } } },
        { id: "shatter", label: "Shatter It", detail: "Gain Guardian's Oath and 1 Renown.", effects: { boon: "guardian-oath", renown: 1 } },
      ],
    },
    {
      id: "waystone",
      regionId: "verdant-woods",
      name: "Frontier Waystone",
      text: "Names of missing patrols cover both faces of a split stone. Someone keeps coming back to carve the dates.",
      choices: [
        { id: "remember", label: "Read the Names", detail: "Heal 15% HP. Gain 1 Focus.", effects: { healPercent: 0.15, focus: 1 } },
        { id: "vow", label: "Make a Vow", detail: "Gain Scavenger’s Luck. You’re more likely to meet elites.", effects: { boon: "scavenger-luck", eliteChance: 0.12 } },
      ],
    },
    {
      id: "battlefield",
      regionId: "verdant-woods",
      name: "Forgotten Battlefield",
      text: "An old shield sticks out of the mud. When you pull it free, you find a fang driven clean through the iron.",
      choices: [
        { id: "salvage", label: "Salvage", detail: "Gain 3 Iron and 1 Fang. Lose 6 HP.", effects: { damage: 6, materials: { iron: 3, fang: 1 } } },
        { id: "train", label: "Study the Fallen", detail: "Gain 1 Focus and Stone Skin.", effects: { boon: "stone-skin", focus: 1 } },
      ],
    },
  ];

  events.push(
    {
      id: "frost-brazier",
      regionId: "frostpeak-bastion",
      name: "Last Ember Brazier",
      text: "Under the ice in the brazier, one coal still glows. A peddler offers you kindling for 12 gold.",
      choices: [
        { id: "kindle", label: "Kindle the Coal", detail: "Pay 12 gold from your pack to remove 3 Cold and gain Stone Skin.", effects: { pendingGold: -12, coldDelta: -3, boon: "stone-skin" } },
        { id: "warm-rations", label: "Warm the Rations", detail: "Heal 18% HP and remove 1 Cold.", effects: { healPercent: 0.18, coldDelta: -1 } },
      ],
    },
    {
      id: "icebound-armory",
      regionId: "frostpeak-bastion",
      name: "Icebound Armory",
      text: "Ice has forced the armory door off its hinges. Rime coats the spearheads so thickly that the rack bows under their weight.",
      choices: [
        { id: "take-arms", label: "Strip the arms", detail: "Pack 3 Rime Crystal and gain 1 Cold.", effects: { materials: { rime: 3 }, coldDelta: 1 } },
        { id: "strip-racks", label: "Strip the Racks", detail: "Pack 3 Iron and 2 Rime Crystal.", effects: { materials: { iron: 3, rime: 2 } } },
      ],
    },
    {
      id: "stranded-cohort",
      regionId: "frostpeak-bastion",
      name: "Stranded Cohort",
      text: "Three outriders crouch behind a wall of shields. “We crossed the pass this morning. Come out of the wind. I’ll draw you a map.”",
      choices: [
        { id: "share-tonic", label: "Share a Potion", detail: "Spend 1 Supply Kit to gain 2 Renown and remove 1 Cold.", effects: { potion: -1, renown: 2, coldDelta: -1 } },
        { id: "learn-route", label: "Learn Their Route", detail: "Begin the next fight at full Focus.", effects: { setFocus: 3 } },
      ],
    },
    {
      id: "avalanche-pass",
      regionId: "frostpeak-bastion",
      name: "Avalanche Pass",
      text: "A crack runs across the snow above you. There’s cover under a ledge, but a purse lies in the open, just within reach.",
      choices: [
        { id: "take-shelter", label: "Take Shelter", detail: "Remove 1 Cold and gain Guardian's Oath.", effects: { coldDelta: -1, boon: "guardian-oath" } },
        { id: "outrun", label: "Outrun It", detail: "Pack 28 gold and gain 1 Cold. Suffer 7 damage.", effects: { damage: 7, pendingGold: 28, coldDelta: 1 } },
      ],
    },
    {
      id: "oath-bell",
      regionId: "frostpeak-bastion",
      name: "Bell of the White Oath",
      text: "A bell rings high on the wall. From the guardroom below, you hear the scrape of chairs and the clatter of steel.",
      choices: [
        { id: "answer", label: "Answer the Bell", detail: "Gain Keen Edge and Quick Blood. You’re much more likely to meet elites.", effects: { boons: ["keen-edge", "quick-blood"], eliteChance: 0.2 } },
        { id: "silence", label: "Muffle the Bell", detail: "Pack 18 gold and remove 2 Cold.", effects: { pendingGold: 18, coldDelta: -2 } },
      ],
    }
  );

  events.push(
    {
      id: "glass-oasis",
      regionId: "sunscar-wastes",
      name: "Glass Oasis",
      text: "A sheet of glass shades the last pool in the oasis. Sunshards grow along its rim.",
      choices: [
        { id: "drink-deep", label: "Drink Deep", detail: "Heal 24% HP and reduce Heat by 2.", effects: { healPercent: 0.24, heatDelta: -2 } },
        { id: "harvest-glass", label: "Harvest the Rim", detail: "Pack 3 Sunshard and gain Quick Blood. Heat rises by 1.", effects: { materials: { sunshard: 3 }, boon: "quick-blood", heatDelta: 1 } },
      ],
    },
    {
      id: "caravan-duel",
      regionId: "sunscar-wastes",
      name: "Caravan Duel",
      text: "A caravan guard sets a purse on the sand and draws a line with a sword. “One pass for the purse. Or we can talk about what’s in your waterskin.”",
      choices: [
        { id: "accept-duel", label: "Accept the Duel", detail: "Gain Keen Edge and pack 34 gold. Suffer 9 damage.", effects: { damage: 9, pendingGold: 34, boon: "keen-edge" } },
        { id: "trade-water", label: "Trade Water", detail: "Trade 1 Supply Kit for 3 Sunshard.", effects: { potion: -1, materials: { sunshard: 3 } } },
      ],
    },
    {
      id: "buried-observatory",
      regionId: "sunscar-wastes",
      name: "Buried Observatory",
      text: "A brass ring turns in the sand. Brush the lens clean and you can see a star in the midday sky.",
      choices: [
        { id: "align-lens", label: "Align the Lens", detail: "Gain full Focus and 2 Renown. You’re more likely to meet elites.", effects: { setFocus: 3, renown: 2, eliteChance: 0.15 } },
        { id: "strip-brass", label: "Strip the Brass", detail: "Pack 3 Iron, 2 Sunshard and 18 gold.", effects: { materials: { iron: 3, sunshard: 2 }, pendingGold: 18 } },
      ],
    },
    {
      id: "singing-dunes",
      regionId: "sunscar-wastes",
      name: "Singing Dunes",
      text: "The dunes hum as loose glass slides down their slopes. A low note sounds where the wind has uncovered a cool path.",
      choices: [
        { id: "follow-harmony", label: "Follow the Harmony", detail: "Reduce Heat by 2 and gain Guardian's Oath.", effects: { heatDelta: -2, boon: "guardian-oath" } },
        { id: "race-wind", label: "Race the Wind", detail: "Pack 42 gold and gain Scavenger’s Luck. Heat rises by 2.", effects: { pendingGold: 42, boon: "scavenger-luck", heatDelta: 2 } },
      ],
    },
    {
      id: "sunken-menagerie",
      regionId: "sunscar-wastes",
      name: "Sunken Menagerie",
      text: "Only the tops of the cages show above the sand. The bars of the largest one bend outwards. Something inside is dragging a chain.",
      choices: [
        { id: "open-cage", label: "Open the Largest Cage", detail: "Pack 4 Sunshard. Elites are much more likely in the next eligible fight.", effects: { materials: { sunshard: 4 }, eliteChance: 0.25 } },
        { id: "salvage-chain", label: "Salvage the Chain", detail: "Gain 4 Iron and Stone Skin.", effects: { materials: { iron: 4 }, boon: "stone-skin" } },
      ],
    }
  );

  events.push(
    {
      id: "falling-star-scriptorium",
      regionId: "astral-archive",
      name: "Scriptorium of Falling Stars",
      text: "A speck of burning rock skates across an open book, tracing a map of the stars. “You missed one,” whispers a voice at your elbow.",
      choices: [
        { id: "copy-constellation", label: "Copy the Constellation", detail: "Pack 3 Void Ink. Gain full Focus. Suffer 7 damage from the burning script.", effects: { materials: { voidink: 3 }, setFocus: 3, damage: 7 } },
        { id: "close-folio", label: "Close the Folio", detail: "Heal 18% HP and gain Stone Skin.", effects: { healPercent: 0.18, boon: "stone-skin" } },
      ],
    },
    {
      id: "index-of-the-dead",
      regionId: "astral-archive",
      name: "Index of the Dead",
      text: "The brass drawers bear the names of explorers who never came back. A clerk slides a new card into place. It has your name on it.",
      choices: [
        { id: "read-own-card", label: "Read Your Card", detail: "Gain 2 Renown and Quick Blood. You’re more likely to meet elites.", effects: { renown: 2, boon: "quick-blood", eliteChance: 0.18 } },
        { id: "erase-name", label: "Erase Your Name", detail: "Spend 1 Supply Kit to draw another Law and pack 20 gold.", effects: { potion: -1, lawReroll: true, pendingGold: 20 } },
      ],
    },
    {
      id: "last-loan-desk",
      regionId: "astral-archive",
      name: "The Last Loan Desk",
      text: "“Due yesterday,” says the librarian, tapping a wet ink stamp. “I don’t care when you borrowed it.” The book is dated next spring.",
      choices: [
        { id: "borrow-relic", label: "Gather Ink", detail: "Pack 4 Void Ink. Elites are much more likely in the next eligible fight.", effects: { materials: { voidink: 4 }, eliteChance: 0.24 } },
        { id: "pay-fine", label: "Pay the Fine", detail: "Pay 24 gold from your pack. Heal 25% HP. Gain 1 Focus.", effects: { pendingGold: -24, healPercent: 0.25, focus: 1 } },
      ],
    },
    {
      id: "censored-wing",
      regionId: "astral-archive",
      name: "The Censored Wing",
      text: "A reader sounds out a title under a smear of black ink. The shelf vanishes, taking the reader with it. One word is still legible.",
      choices: [
        { id: "speak-title", label: "Speak a Hidden Title", detail: "Pack 4 Void Ink and gain Keen Edge. Suffer 12 damage.", effects: { damage: 12, materials: { voidink: 4 }, boon: "keen-edge" } },
        { id: "walk-margins", label: "Walk the Margins", detail: "Choose a new regional Law and gain Guardian's Oath.", effects: { lawChoice: true, boon: "guardian-oath" } },
      ],
    },
    {
      id: "living-marginalia",
      regionId: "astral-archive",
      name: "Living Marginalia",
      text: "Two ink knights fence along the edge of a page. “A second!” cries the one with an asterisk on his shield. His opponent offers you the purse to call it a draw.",
      choices: [
        { id: "champion-asterisk", label: "Champion the Asterisk", detail: "Gain 1 Focus, Keen Edge and Scavenger’s Luck.", effects: { boons: ["keen-edge", "scavenger-luck"], focus: 1 } },
        { id: "settle-duel", label: "Settle the Duel", detail: "Pack 36 gold, 2 Iron and 2 Void Ink.", effects: { pendingGold: 36, materials: { iron: 2, voidink: 2 } } },
      ],
    },
    {
      id: "silent-reading-room",
      regionId: "astral-archive",
      name: "Silent Reading Room",
      text: "Even your boots fall silent on the reading room tiles. On the desk, a pen rests beside a copy of the Law. Your cuts begin to close.",
      choices: [
        { id: "rest-in-silence", label: "Rest in Silence", detail: "Heal 32% HP and remove hostile player statuses.", effects: { healPercent: 0.32, cleansePlayerStatuses: true } },
        { id: "annotate-law", label: "Annotate the Law", detail: "Draw another Law and pack 28 gold. Gain full Focus.", effects: { lawReroll: true, setFocus: 3, pendingGold: 28 } },
      ],
    }
  );

  // These encounters can occur anywhere. Each needs a standing companion
  // with their exploration kit. Greedy choices alert the whole enemy group.
  const specialistEvents = [
    {
      id: "fallen-gate", specialist: "vanguard", name: "The Fallen Gate",
      text: "A rusted gate pins a cart across the old road. Garran slips the Breaching Bar under a loose hinge. Beyond the bars, the sentries are changing watch. There’s time to force a way through or pry the iron free.",
      choices: [
        { id: "breach", label: "Breach the Gate", detail: "Sunder all foes for three rounds and gain 24 Fury." },
        { id: "hinges", label: "Salvage the Hinges", detail: "Pack 4 Iron. The noise charges every foe.", effects: { materials: { iron: 4 }, charged: true } },
      ],
    },
    {
      id: "double-trail", specialist: "ranger", name: "The Double Trail",
      text: "Rowan studies two sets of prints through the Trail Lens. “Same boots, coming and going. They’ll be back for the payroll.”",
      choices: [
        { id: "ambush", label: "Spring an Ambush", detail: "Hit every foe for 15% of its max HP. Shields absorb damage first. Drain all enemy Energy." },
        { id: "payroll", label: "Snatch the Payroll", detail: "Add 40 gold to the pack.", effects: { pendingGold: 40, charged: true } },
      ],
    },
    {
      id: "broken-cart", specialist: "warden", name: "The Broken Cart",
      text: "A supply cart has lost a wheel at the crossing. Mara sets the Folding Barricade against the axle. The escort is already on its way back.",
      choices: [
        { id: "hold", label: "Hold the Crossing", detail: "Refill each standing ally’s Guard. Each gains 16 Energy unless they use Mana." },
        { id: "strip", label: "Strip the Cart", detail: "Pack 4 Iron and 22 gold.", effects: { materials: { iron: 4 }, pendingGold: 22, charged: true } },
      ],
    },
    {
      id: "glass-knot", specialist: "arcanist", name: "The Glass Knot",
      text: "Ilyan turns the Rune Prism until the wards come into view. “See that knot? Pull one thread and every Shield comes apart.”",
      choices: [
        { id: "unravel", label: "Unravel the Wards", detail: "Break every enemy Shield and Expose all foes at the start of the fight." },
        { id: "crystallize", label: "Crystallize the Knot", detail: "Gain Keen Edge and pack 2 Ember.", effects: { boon: "keen-edge", materials: { ember: 2 }, charged: true } },
      ],
    },
    {
      id: "last-bandage", specialist: "medic", name: "A Moment to Breathe",
      text: "Sable opens the Rescue Satchel on a field hospital cot. “Time for one dressing, if we’re quick.” Boots crunch on the gravel outside.",
      choices: [
        { id: "triage", label: "Tend the Wounded", detail: "Heal the most injured standing ally for 45% of max HP before regional effects. They gain 30 Energy unless they use Mana." },
        { id: "supplies", label: "Gather Supplies", detail: "Gain Deep Reserves and pack 3 Hide.", effects: { boon: "deep-reserves", materials: { hide: 3 }, charged: true } },
      ],
    },
    {
      id: "first-blood-wager", specialist: "duelist", name: "The Opening Wager",
      text: "Vey tosses a Challenge Token at the champion’s feet. While the two square up, the others pile their stakes on a cloak.",
      choices: [
        { id: "feint", label: "Feint and Strike", detail: "Hit the toughest foe for 40% of its max HP. Its Shield absorbs damage first." },
        { id: "stakes", label: "Sweep the Stakes", detail: "Pack 3 Fang and 30 gold.", effects: { materials: { fang: 3 }, pendingGold: 30, charged: true } },
      ],
    },
    {
      id: "toll-song", specialist: "cantor", name: "The Toll Song",
      text: "Orin plays a low note on the Echo Pipe. The squad falls into step. A note higher and the lock on the toll box starts to turn.",
      choices: [
        { id: "refrain", label: "Play the Refrain", detail: "Give each standing ally 36 Energy. This won’t restore Mana." },
        { id: "toll", label: "Sound the Toll", detail: "Gain Quick Blood and pack 25 gold.", effects: { boon: "quick-blood", pendingGold: 25, charged: true } },
      ],
    },
    {
      id: "quick-distillation", specialist: "alchemist", name: "A Hasty Distillation",
      text: "Nim fills the Still Flask at a spring. “Give me a minute and I can brew a tonic. Any faster and they’ll see the steam.”",
      choices: [
        { id: "distill", label: "Brew a Tonic", detail: "Replenish 1 Supply Kit. If you already have as many as you can carry, standing allies gain 24 Energy instead. This won’t restore Mana." },
        { id: "flash", label: "Flash Boil", detail: "Pack 2 Ember, 2 Iron and 20 gold.", effects: { materials: { ember: 2, iron: 2 }, pendingGold: 20, charged: true } },
      ],
    },
  ];

  const achievements = [
    { id: "first-blood", name: "First Blood", description: "Defeat your first enemy.", target: 1, rewardRenown: 1 },
    { id: "safe-hands", name: "Safe Hands", description: "Bring five patrols home safely. Cancelled patrols don’t count.", target: 5, rewardRenown: 2 },
    { id: "guardian-fallen", name: "Guardian Fallen", description: "Defeat the Wyvern Guardian.", target: 1, rewardRenown: 3 },
    { id: "white-siege", name: "The White Siege", description: "Defeat the Rimebound Castellan.", target: 1, rewardRenown: 4 },
    { id: "glass-pilgrim", name: "Glass Pilgrim", description: "Defeat the Gilded Devourer.", target: 1, rewardRenown: 5 },
    { id: "untouched", name: "Untouched", description: "Win a boss fight without taking damage.", target: 1, rewardRenown: 4 },
    { id: "elite-hunter", name: "Elite Hunter", description: "Defeat ten elite enemies.", target: 10, rewardRenown: 3 },
    { id: "wayfarer", name: "Wayfarer", description: "Complete eight different Patrol Events.", target: 8, rewardRenown: 3 },
    { id: "arsenal", name: "Arsenal", description: "Collect 20 different gear designs. You don’t have to keep every piece.", target: 20, rewardRenown: 3 },
    { id: "master-smith", name: "Master Smith", description: "Craft fifteen items.", target: 15, rewardRenown: 3 },
    { id: "living-index", name: "The Living Index", description: "Defeat the Unwritten King in the Astral Archive.", target: 1, rewardRenown: 6 },
    { id: "six-impossible-laws", name: "Six Impossible Laws", description: "Win encounters under all six Laws of the Astral Archive.", target: 6, rewardRenown: 5 },
  ];

  const laws = [
    {
      id: "law-red-ink",
      name: "The Law of Red Ink",
      description: "Your squad deals 18% more damage. Enemies deal 15% more.",
      note: "Foes deal 15% more damage",
      playerDamageMultiplier: 1.18,
      enemyDamageMultiplier: 1.15,
    },
    {
      id: "law-generous-margin",
      name: "The Law of the Generous Margin",
      description: "Heroes gain 12 extra Energy whenever Energy is earned. Mana is unchanged. Enemies deal 8% more damage.",
      focusGainBonus: 1,
      note: "Foes deal 8% more damage",
      enemyDamageMultiplier: 1.08,
    },
    {
      id: "law-bound-mercies",
      name: "The Law of Bound Mercies",
      description: "Healing restores 35% more HP. Timed conditions last one extra round.",
      healingMultiplier: 1.35,
      statusDurationBonus: 1,
    },
    {
      id: "law-censorial-edict",
      name: "The Censorial Edict",
      description: "Foes ignore 85% of Armor. Your party deals 12% more damage.",
      note: "Foes ignore 85% of Armor",
      armorPenetration: 85,
      playerDamageMultiplier: 1.12,
    },
    {
      id: "law-recursive-index",
      name: "The Law of the Recursive Index",
      description: "Conditions last one extra round. Each Energy gain adds 12 more, except for Mana. Healing restores 10% less HP.",
      statusDurationBonus: 1,
      focusGainBonus: 1,
      healingMultiplier: 0.9,
    },
    {
      id: "law-quiet-catalogue",
      name: "The Law of the Quiet Catalogue",
      description: "Your squad deals 12% less damage and enemies deal 14% less. Healing restores 25% less HP.",
      playerDamageMultiplier: 0.88,
      enemyDamageMultiplier: 0.86,
      healingMultiplier: 0.75,
    },
  ];

  const quests = [
    {
      id: "frostpeak-patrol", name: "Hold the White Road", description: "Defeat 8 enemies in Frostpeak Bastion so the outriders can use the pass.",
      type: "kills", target: 8, regionId: "frostpeak-bastion", unlockRegionId: "frostpeak-bastion",
      rewardGold: 90, rewardMaterials: { iron: 2, rime: 3 }, rewardRenown: 1,
    },
    {
      id: "frostpeak-witness", name: "Voices in the Whiteout", description: "Complete 3 Patrol Events in Frostpeak Bastion. The outriders need news from the far side of the pass.",
      type: "events", target: 3, regionId: "frostpeak-bastion", unlockRegionId: "frostpeak-bastion",
      rewardGold: 80, rewardMaterials: { fang: 2, rime: 2 },
    },
    {
      id: "frostpeak-siege", name: "Break the White Siege", description: "Defeat the Rimebound Castellan at the top of Frostpeak Bastion.",
      type: "bosses", target: 1, regionId: "frostpeak-bastion", enemyId: "rimebound-castellan", unlockRegionId: "frostpeak-bastion",
      rewardGold: 150, rewardMaterials: { iron: 4, rime: 5 },
    },
    {
      id: "sunscar-pilgrims", name: "Guard the Glass Pilgrims", description: "Defeat 10 enemies in the Sunscar Wastes. The pilgrims need a clear road to the oasis.",
      type: "kills", target: 10, regionId: "sunscar-wastes", unlockRegionId: "sunscar-wastes",
      rewardGold: 125, rewardMaterials: { hide: 2, sunshard: 4 }, rewardRenown: 1,
    },
    {
      id: "sunscar-songs", name: "Songs Beneath the Sand", description: "Complete 3 Patrol Events in the Sunscar Wastes. The caravan wants to know what’s making the dunes sing.",
      type: "events", target: 3, regionId: "sunscar-wastes", unlockRegionId: "sunscar-wastes",
      rewardGold: 115, rewardMaterials: { ember: 2, sunshard: 3 },
    },
    {
      id: "sunscar-crown", name: "Shatter the Crown of Noon", description: "Defeat the Gilded Devourer at the Crown of Noon.",
      type: "bosses", target: 1, regionId: "sunscar-wastes", enemyId: "gilded-devourer", unlockRegionId: "sunscar-wastes",
      rewardGold: 210, rewardMaterials: { fang: 3, sunshard: 6 }, rewardRenown: 2,
    },
    {
      id: "astral-footnotes", name: "Collect the Living Footnotes", description: "Defeat 12 enemies in the Astral Archive. The scribes need room to work.",
      type: "kills", target: 12, regionId: "astral-archive", unlockRegionId: "astral-archive",
      rewardGold: 180, rewardMaterials: { rime: 2, sunshard: 2, voidink: 5 }, rewardRenown: 1,
    },
    {
      id: "astral-contradictions", name: "Catalogue Contradictions", description: "Complete 4 Patrol Events in the Astral Archive. The librarian keeps a separate file for things that shouldn’t exist.",
      type: "events", target: 4, regionId: "astral-archive", unlockRegionId: "astral-archive",
      rewardGold: 175, rewardMaterials: { ember: 3, voidink: 5 },
    },
    {
      id: "astral-last-word", name: "Write the Last Word", description: "Defeat the Unwritten King in the last chapter of the Astral Archive.",
      type: "bosses", target: 1, regionId: "astral-archive", enemyId: "unwritten-king", unlockRegionId: "astral-archive",
      rewardGold: 320, rewardMaterials: { rime: 3, sunshard: 3, voidink: 9 }, rewardRenown: 3,
    },
    {
      id: "elite-contract", name: "No Ordinary Quarry", description: "Defeat 10 elite enemies. Elites from any region count.",
      type: "elites", target: 10, unlockRenown: 6,
      rewardGold: 160, rewardMaterials: { iron: 4, ember: 3 }, rewardRenown: 2,
    },
    {
      id: "bastion-clears", name: "Hold the Pass", description: "Defeat the Castellan’s group 3 times in Frostpeak Bastion. Each victory counts when you return safely.",
      type: "clears", target: 3, regionId: "frostpeak-bastion", unlockRenown: 6,
      rewardGold: 240, rewardMaterials: { rime: 3, sunshard: 3, voidink: 2 }, rewardRenown: 3,
    },
    {
      id: "archive-clears", name: "Keepers of the Archive", description: "Defeat the King’s group 3 times in the Astral Archive. Return safely to have the victories recorded.",
      type: "clears", target: 3, regionId: "astral-archive", unlockRegionId: "astral-archive", unlockRenown: 18,
      rewardGold: 420, rewardMaterials: { ember: 5, rime: 4, sunshard: 4, voidink: 5 }, rewardRenown: 5,
    },
  ];

  const enemies = [
    {
      id: "icefang-lynx", name: "Icefang Lynx", initiative: 16, regionId: "frostpeak-bastion", depths: [1],
      hp: 58, attack: [9, 13], gold: [18, 25], materials: { hide: 2, fang: 1, rime: 1 }, color: "#a9ddff",
      artPath: "assets/art/icefang-lynx.png", intentWeights: { quick: 35, strike: 30, multi: 20, heavy: 15 },
    },
    {
      id: "rime-legionary", name: "Rime Legionary", initiative: 9, regionId: "frostpeak-bastion", depths: [1, 2, 3],
      hp: 64, attack: [10, 14], gold: [20, 28], materials: { iron: 2, rime: 1 }, color: "#9fb6d8",
      artPath: "assets/art/rime-legionary.png", intentWeights: { strike: 30, guard: 25, heavy: 20, multi: 15, enrage: 10 },
    },
    {
      id: "hailwing-harrier", name: "Hailwing Harrier", initiative: 9, regionId: "frostpeak-bastion", depths: [2],
      hp: 70, attack: [11, 15], gold: [24, 32], materials: { hide: 1, fang: 2, rime: 1 }, color: "#d8f1ff",
      artPath: "assets/art/hailwing-harrier.png", intentWeights: { quick: 25, multi: 30, strike: 20, heavy: 15, hex: 10 },
    },
    {
      id: "frost-seer", name: "Frost Seer", initiative: 9, regionId: "frostpeak-bastion", depths: [2, 3],
      hp: 74, attack: [10, 16], gold: [26, 35], materials: { fang: 1, ember: 1, rime: 2 }, color: "#bdafff",
      artPath: "assets/art/frost-seer.png", intentWeights: { hex: 25, mend: 20, strike: 20, enrage: 15, heavy: 20 },
    },
    {
      id: "glacier-brute", name: "Glacier Brute", initiative: 6, regionId: "frostpeak-bastion", depths: [3, 4],
      hp: 88, attack: [13, 18], gold: [31, 42], materials: { hide: 2, iron: 2, rime: 2 }, color: "#7cc7e8",
      artPath: "assets/art/glacier-brute.png", intentWeights: { heavy: 35, strike: 25, guard: 20, enrage: 15, quick: 5 },
    },
    {
      id: "blackice-revenant", name: "Blackice Revenant", initiative: 9, regionId: "frostpeak-bastion", depths: [3, 4],
      hp: 82, attack: [12, 18], gold: [32, 44], materials: { iron: 3, ember: 1, rime: 2 }, color: "#6684b5",
      artPath: "assets/art/blackice-revenant.png", intentWeights: { strike: 25, hex: 20, guard: 20, heavy: 20, mend: 15 },
    },
    {
      id: "whiteout-warden", name: "Whiteout Warden", initiative: 9, regionId: "frostpeak-bastion", depths: [4],
      hp: 104, attack: [14, 20], gold: [38, 50], materials: { iron: 3, fang: 2, rime: 3 }, color: "#e7f4ff",
      artPath: "assets/art/whiteout-warden.png", intentWeights: { guard: 25, heavy: 25, multi: 20, hex: 15, enrage: 15 },
    },
    {
      id: "rimebound-castellan", name: "Rimebound Castellan", initiative: 12, regionId: "frostpeak-bastion", depths: [5], boss: true,
      hp: 154, attack: [15, 22], gold: [55, 72], materials: { iron: 4, fang: 2, ember: 2, rime: 5 }, color: "#9fc5ff",
      artPath: "assets/art/rimebound-castellan.png", intentWeights: { strike: 20, guard: 15, heavy: 25, multi: 15, hex: 10, enrage: 10, mend: 5 },
      phase: { threshold: 0.5, name: "The White Siege", attackMultiplier: 1.15, armor: 1 },
    },
  ];

  const items = [
    { id: "rimesteel-sabre", name: "Rimesteel Sabre", slot: "weapon", rarity: "Common", regionId: "frostpeak-bastion", attack: 7, vitality: 0, agility: 1, intelligence: 0 },
    { id: "snowguard-coat", name: "Snowguard Coat", slot: "armor", rarity: "Common", regionId: "frostpeak-bastion", attack: 0, vitality: 8, agility: 1, intelligence: 0 },
    { id: "iceglass-charm", name: "Iceglass Charm", slot: "trinket", rarity: "Common", regionId: "frostpeak-bastion", attack: 1, vitality: 1, agility: 0, intelligence: 3 },
    { id: "bastion-halberd", name: "Bastion Halberd", slot: "weapon", rarity: "Uncommon", regionId: "frostpeak-bastion", attack: 10, vitality: 2, agility: 0, intelligence: 0 },
    { id: "oathplate", name: "Oathplate", slot: "armor", rarity: "Uncommon", regionId: "frostpeak-bastion", attack: 0, vitality: 12, agility: 0, intelligence: 1 },
    { id: "winter-sigil", name: "Winter Sigil", slot: "trinket", rarity: "Uncommon", regionId: "frostpeak-bastion", attack: 2, vitality: 2, agility: 1, intelligence: 3 },
    { id: "white-siege-blade", name: "White Siege Blade", slot: "weapon", rarity: "Rare", regionId: "frostpeak-bastion", attack: 13, vitality: 2, agility: 1, intelligence: 0 },
    { id: "white-siege-mail", name: "White Siege Mail", slot: "armor", rarity: "Rare", regionId: "frostpeak-bastion", attack: 1, vitality: 16, agility: 0, intelligence: 1 },
    { id: "white-siege-seal", name: "White Siege Seal", slot: "trinket", rarity: "Rare", regionId: "frostpeak-bastion", attack: 3, vitality: 3, agility: 2, intelligence: 4 },
    { id: "avalanche-mantle", name: "Avalanche Mantle", slot: "armor", rarity: "Rare", regionId: "frostpeak-bastion", attack: 0, vitality: 18, agility: 0, intelligence: 2 },
    { id: "castellans-edge", name: "Castellan's Edge", slot: "weapon", rarity: "Epic", regionId: "frostpeak-bastion", attack: 16, vitality: 3, agility: 2, intelligence: 1 },
    { id: "glacier-heart", name: "Glacier Heart", slot: "trinket", rarity: "Epic", regionId: "frostpeak-bastion", attack: 4, vitality: 5, agility: 1, intelligence: 6 },
  ];

  const recipes = [
    { id: "forge-bastion-halberd", name: "Forge Bastion Halberd", description: "A sentry on the wall can reach a climber several rungs down a ladder.", costGold: 85, materials: { iron: 5, rime: 3 }, createItemId: "bastion-halberd", unlockRegionId: "frostpeak-bastion" },
    { id: "forge-oathplate", name: "Forge Oathplate", description: "The iron plates overlap like shingles on a guardhouse roof.", costGold: 95, materials: { hide: 3, iron: 4, rime: 3 }, createItemId: "oathplate", unlockRegionId: "frostpeak-bastion" },
    { id: "forge-winter-sigil", name: "Forge Winter Sigil", description: "Two fangs hold a sliver of iceglass over a live ember.", costGold: 80, materials: { fang: 2, ember: 1, rime: 4 }, createItemId: "winter-sigil", unlockRegionId: "frostpeak-bastion" },
    { id: "forge-white-siege-mail", name: "Forge White Siege Mail", description: "The Castellan’s guard wore this close weave of rimesteel rings.", costGold: 150, materials: { hide: 4, iron: 7, ember: 2, rime: 7 }, createItemId: "white-siege-mail", unlockRegionId: "frostpeak-bastion", unlockRenown: 10 },
  ];

  enemies.push(
    {
      id: "dune-stalker", name: "Dune Stalker", initiative: 16, regionId: "sunscar-wastes", depths: [1],
      hp: 84, attack: [13, 18], gold: [30, 40], materials: { hide: 2, fang: 2, sunshard: 1 }, color: "#d9a441",
      artPath: "assets/art/dune-stalker.png", intentWeights: { quick: 30, strike: 25, multi: 25, heavy: 15, enrage: 5 },
    },
    {
      id: "sunscar-raider", name: "Sunscar Raider", initiative: 16, regionId: "sunscar-wastes", depths: [1, 2, 3],
      hp: 90, attack: [14, 19], gold: [32, 43], materials: { hide: 1, iron: 2, sunshard: 1 }, color: "#e7a83e",
      artPath: "assets/art/sunscar-raider.png", intentWeights: { quick: 25, strike: 25, guard: 15, multi: 20, heavy: 15 },
    },
    {
      id: "glass-scorpion", name: "Glass Scorpion", initiative: 9, regionId: "sunscar-wastes", depths: [2],
      hp: 102, attack: [14, 20], gold: [36, 48], materials: { hide: 2, fang: 2, sunshard: 2 }, color: "#f2ce63",
      artPath: "assets/art/glass-scorpion.png", intentWeights: { guard: 25, multi: 25, strike: 20, heavy: 20, hex: 10 },
    },
    {
      id: "mirage-adept", name: "Mirage Adept", initiative: 9, regionId: "sunscar-wastes", depths: [2, 3],
      hp: 96, attack: [14, 21], gold: [38, 50], materials: { fang: 1, ember: 2, sunshard: 2 }, color: "#b78ad9",
      artPath: "assets/art/mirage-adept.png", intentWeights: { hex: 25, quick: 15, mend: 15, enrage: 15, strike: 15, heavy: 15 },
    },
    {
      id: "obsidian-juggernaut", name: "Obsidian Juggernaut", initiative: 9, regionId: "sunscar-wastes", depths: [3, 4],
      hp: 120, attack: [17, 23], gold: [44, 58], materials: { iron: 3, ember: 1, sunshard: 3 }, color: "#553c42",
      artPath: "assets/art/obsidian-juggernaut.png", intentWeights: { heavy: 35, guard: 25, strike: 20, enrage: 15, quick: 5 },
    },
    {
      id: "sand-wraith", name: "Sand Wraith", initiative: 9, regionId: "sunscar-wastes", depths: [3, 4],
      hp: 108, attack: [16, 23], gold: [45, 60], materials: { fang: 2, ember: 2, sunshard: 3 }, color: "#d8b28c",
      artPath: "assets/art/sand-wraith.png", intentWeights: { hex: 25, multi: 20, quick: 20, strike: 15, mend: 10, heavy: 10 },
    },
    {
      id: "devourer-herald", name: "Devourer Herald", initiative: 9, regionId: "sunscar-wastes", depths: [4],
      hp: 134, attack: [18, 25], gold: [52, 68], materials: { iron: 2, fang: 3, ember: 2, sunshard: 4 }, color: "#f0b93d",
      artPath: "assets/art/devourer-herald.png", intentWeights: { enrage: 20, heavy: 25, multi: 20, guard: 15, strike: 15, mend: 5 },
    },
    {
      id: "gilded-devourer", name: "The Gilded Devourer", initiative: 12, regionId: "sunscar-wastes", depths: [5], boss: true,
      hp: 225, attack: [20, 29], gold: [78, 98], materials: { hide: 2, iron: 4, fang: 3, ember: 3, sunshard: 7 }, color: "#f4c653",
      artPath: "assets/art/gilded-devourer.png", intentWeights: { strike: 15, guard: 10, heavy: 25, multi: 20, hex: 10, enrage: 15, mend: 5 },
      phase: { threshold: 0.5, name: "Crown of Noon", attackMultiplier: 1.2, armor: 3 },
    }
  );

  enemies.push(
    {
      id: "footnote-shade", name: "Footnote Shade", initiative: 9, regionId: "astral-archive", depths: [1],
      hp: 118, attack: [17, 23], gold: [42, 54], materials: { ember: 1, voidink: 1 }, color: "#9b8bd8",
      artPath: "assets/art/footnote-shade.png", intentWeights: { quick: 30, strike: 25, hex: 20, multi: 15, mend: 10 },
    },
    {
      id: "index-hound", name: "Index Hound", initiative: 16, regionId: "astral-archive", depths: [1, 2],
      hp: 126, attack: [18, 24], gold: [44, 58], materials: { hide: 2, fang: 2, voidink: 1 }, color: "#7ac5d8",
      artPath: "assets/art/index-hound.png", intentWeights: { quick: 25, strike: 25, multi: 25, heavy: 15, enrage: 10 },
    },
    {
      id: "astral-curator", name: "Astral Curator", initiative: 9, regionId: "astral-archive", depths: [1, 2, 3],
      hp: 136, attack: [18, 25], gold: [48, 62], materials: { iron: 2, rime: 1, voidink: 2 }, color: "#8fd4ff",
      artPath: "assets/art/astral-curator.png", intentWeights: { strike: 20, guard: 20, hex: 20, mend: 15, multi: 15, enrage: 10 },
    },
    {
      id: "palimpsest-mimic", name: "Palimpsest Mimic", initiative: 9, regionId: "astral-archive", depths: [2, 3],
      hp: 148, attack: [19, 27], gold: [52, 68], materials: { hide: 2, fang: 1, voidink: 2 }, color: "#c59bd8",
      artPath: "assets/art/palimpsest-mimic.png", intentWeights: { guard: 20, quick: 15, multi: 25, heavy: 20, hex: 10, mend: 10 },
    },
    {
      id: "catalog-knight", name: "Catalog Knight", initiative: 6, regionId: "astral-archive", depths: [2, 3, 4],
      hp: 162, attack: [20, 28], gold: [56, 72], materials: { iron: 3, sunshard: 1, voidink: 2 }, color: "#7885b7",
      artPath: "assets/art/catalog-knight.png", intentWeights: { guard: 25, strike: 20, heavy: 25, enrage: 15, multi: 10, quick: 5 },
    },
    {
      id: "void-illuminator", name: "Void Illuminator", initiative: 9, regionId: "astral-archive", depths: [3, 4],
      hp: 154, attack: [20, 29], gold: [58, 76], materials: { ember: 2, rime: 1, voidink: 3 }, color: "#cf8dff",
      artPath: "assets/art/void-illuminator.png", intentWeights: { hex: 25, mend: 15, enrage: 15, heavy: 15, strike: 15, multi: 15 },
    },
    {
      id: "theorem-serpent", name: "Theorem Serpent", initiative: 9, regionId: "astral-archive", depths: [3, 4, 5],
      hp: 174, attack: [22, 30], gold: [62, 80], materials: { fang: 3, sunshard: 2, voidink: 3 }, color: "#72d5c0",
      artPath: "assets/art/theorem-serpent.png", intentWeights: { quick: 20, multi: 25, strike: 15, heavy: 20, hex: 15, enrage: 5 },
    },
    {
      id: "censored-giant", name: "Censored Giant", initiative: 6, regionId: "astral-archive", depths: [4, 5],
      hp: 206, attack: [24, 33], gold: [68, 88], materials: { hide: 3, iron: 4, voidink: 4 }, color: "#55506f",
      artPath: "assets/art/censored-giant.png", intentWeights: { heavy: 35, guard: 20, strike: 20, enrage: 15, multi: 5, mend: 5 },
    },
    {
      id: "royal-redactor", name: "Royal Redactor", initiative: 9, regionId: "astral-archive", depths: [5],
      hp: 218, attack: [25, 35], gold: [74, 94], materials: { iron: 3, ember: 2, sunshard: 2, voidink: 5 }, color: "#bd6c9a",
      artPath: "assets/art/royal-redactor.png", intentWeights: { hex: 20, heavy: 25, multi: 20, guard: 15, strike: 10, enrage: 10 },
    },
    {
      id: "unwritten-king", name: "The Unwritten King", initiative: 12, regionId: "astral-archive", depths: [6], boss: true,
      hp: 342, attack: [28, 39], gold: [110, 138], materials: { iron: 5, fang: 3, ember: 4, rime: 3, sunshard: 3, voidink: 9 }, color: "#dbc8ff",
      artPath: "assets/art/unwritten-king.png", intentWeights: { strike: 10, guard: 10, heavy: 25, multi: 20, hex: 15, enrage: 15, mend: 5 },
      phase: { threshold: 0.5, name: "The Missing Final Chapter", attackMultiplier: 1.24, armor: 4 },
    }
  );

  items.push(
    { id: "dune-knife", name: "Dune Knife", slot: "weapon", rarity: "Common", regionId: "sunscar-wastes", attack: 10, vitality: 0, agility: 2, intelligence: 0 },
    { id: "caravan-scale", name: "Caravan Scale", slot: "armor", rarity: "Common", regionId: "sunscar-wastes", attack: 0, vitality: 11, agility: 1, intelligence: 0 },
    { id: "sun-dial", name: "Sun Dial", slot: "trinket", rarity: "Common", regionId: "sunscar-wastes", attack: 2, vitality: 1, agility: 1, intelligence: 4 },
    { id: "glassfalchion", name: "Glassfalchion", slot: "weapon", rarity: "Uncommon", regionId: "sunscar-wastes", attack: 13, vitality: 1, agility: 2, intelligence: 0 },
    { id: "mirage-wrap", name: "Mirage Wrap", slot: "armor", rarity: "Uncommon", regionId: "sunscar-wastes", attack: 1, vitality: 14, agility: 2, intelligence: 1 },
    { id: "brass-orbit", name: "Brass Orbit", slot: "trinket", rarity: "Uncommon", regionId: "sunscar-wastes", attack: 3, vitality: 2, agility: 2, intelligence: 5 },
    { id: "noon-edge", name: "Noon Edge", slot: "weapon", rarity: "Rare", regionId: "sunscar-wastes", attack: 17, vitality: 2, agility: 3, intelligence: 0 },
    { id: "pilgrim-carapace", name: "Pilgrim Carapace", slot: "armor", rarity: "Rare", regionId: "sunscar-wastes", attack: 1, vitality: 20, agility: 1, intelligence: 2 },
    { id: "mirage-prism", name: "Mirage Prism", slot: "trinket", rarity: "Rare", regionId: "sunscar-wastes", attack: 4, vitality: 3, agility: 3, intelligence: 6 },
    { id: "juggernaut-shell", name: "Juggernaut Shell", slot: "armor", rarity: "Rare", regionId: "sunscar-wastes", attack: 0, vitality: 23, agility: 0, intelligence: 1 },
    { id: "devourers-fang", name: "Devourer's Fang", slot: "weapon", rarity: "Epic", regionId: "sunscar-wastes", attack: 21, vitality: 3, agility: 3, intelligence: 1 },
    { id: "crown-of-noon", name: "Crown of Noon", slot: "trinket", rarity: "Epic", regionId: "sunscar-wastes", attack: 5, vitality: 5, agility: 2, intelligence: 8 }
  );

  items.push(
    { id: "comet-quill", name: "Comet Quill", slot: "weapon", rarity: "Common", regionId: "astral-archive", attack: 14, vitality: 0, agility: 2, intelligence: 1 },
    { id: "vellum-ward", name: "Vellum Ward", slot: "armor", rarity: "Common", regionId: "astral-archive", attack: 0, vitality: 15, agility: 1, intelligence: 2 },
    { id: "star-index", name: "Star Index", slot: "trinket", rarity: "Common", regionId: "astral-archive", attack: 3, vitality: 2, agility: 1, intelligence: 6 },
    { id: "redactors-blade", name: "Redactor's Blade", slot: "weapon", rarity: "Uncommon", regionId: "astral-archive", attack: 18, vitality: 2, agility: 2, intelligence: 1 },
    { id: "cataloguer-mantle", name: "Cataloguer Mantle", slot: "armor", rarity: "Uncommon", regionId: "astral-archive", attack: 1, vitality: 19, agility: 2, intelligence: 3 },
    { id: "orbiting-bookmark", name: "Orbiting Bookmark", slot: "trinket", rarity: "Uncommon", regionId: "astral-archive", attack: 4, vitality: 3, agility: 2, intelligence: 8 },
    { id: "marginalia-lance", name: "Marginalia Lance", slot: "weapon", rarity: "Rare", regionId: "astral-archive", attack: 23, vitality: 3, agility: 3, intelligence: 2 },
    { id: "midnight-binding", name: "Midnight Binding", slot: "armor", rarity: "Rare", regionId: "astral-archive", attack: 1, vitality: 25, agility: 2, intelligence: 4 },
    { id: "theorem-lens", name: "Theorem Lens", slot: "trinket", rarity: "Rare", regionId: "astral-archive", attack: 5, vitality: 4, agility: 3, intelligence: 10 },
    { id: "null-serif", name: "Null Serif", slot: "weapon", rarity: "Epic", regionId: "astral-archive", attack: 28, vitality: 4, agility: 4, intelligence: 3 },
    { id: "censored-plate", name: "Censored Plate", slot: "armor", rarity: "Rare", regionId: "astral-archive", attack: 2, vitality: 27, agility: 1, intelligence: 4 },
    { id: "living-footnote", name: "Living Footnote", slot: "trinket", rarity: "Rare", regionId: "astral-archive", attack: 6, vitality: 5, agility: 4, intelligence: 11 },
    { id: "kings-last-word", name: "King's Last Word", slot: "weapon", rarity: "Epic", regionId: "astral-archive", attack: 31, vitality: 5, agility: 4, intelligence: 4 },
    { id: "unwritten-regalia", name: "Unwritten Regalia", slot: "armor", rarity: "Epic", regionId: "astral-archive", attack: 3, vitality: 33, agility: 2, intelligence: 6 },
    { id: "crownless-seal", name: "Crownless Seal", slot: "trinket", rarity: "Epic", regionId: "astral-archive", attack: 8, vitality: 6, agility: 4, intelligence: 14 }
  );

  recipes.push(
    { id: "forge-glassfalchion", name: "Forge Glassfalchion", description: "A strip of sun glass forms the cutting edge.", costGold: 120, materials: { iron: 4, ember: 2, sunshard: 4 }, createItemId: "glassfalchion", unlockRegionId: "sunscar-wastes" },
    { id: "forge-mirage-wrap", name: "Weave Mirage Wrap", description: "Thin layers of hide leave room for air to move between them.", costGold: 130, materials: { hide: 5, rime: 1, sunshard: 4 }, createItemId: "mirage-wrap", unlockRegionId: "sunscar-wastes" },
    { id: "forge-brass-orbit", name: "Assemble Brass Orbit", description: "A belt buckle with a working model of the observatory inside.", costGold: 115, materials: { iron: 3, fang: 2, sunshard: 5 }, createItemId: "brass-orbit", unlockRegionId: "sunscar-wastes" },
    { id: "forge-noon-edge", name: "Forge Noon Edge", description: "At noon the blade shines through its scabbard.", costGold: 190, materials: { iron: 7, ember: 4, sunshard: 8 }, createItemId: "noon-edge", unlockRegionId: "sunscar-wastes", unlockRenown: 16 }
  );

  recipes.push(
    { id: "forge-redactors-blade", name: "Forge Redactor's Blade", description: "Void Ink runs along the edge. Even the maker’s mark has vanished.", costGold: 170, materials: { iron: 6, ember: 2, voidink: 4 }, createItemId: "redactors-blade", unlockRegionId: "astral-archive" },
    { id: "weave-cataloguer-mantle", name: "Weave Cataloguer Mantle", description: "The lining is a map of the stacks, stitched into the hide.", costGold: 180, materials: { hide: 6, rime: 2, voidink: 4 }, createItemId: "cataloguer-mantle", unlockRegionId: "astral-archive" },
    { id: "set-theorem-lens", name: "Set Theorem Lens", description: "Turn the glass and the figures on the rim add themselves up.", costGold: 205, materials: { fang: 3, sunshard: 3, voidink: 6 }, createItemId: "theorem-lens", unlockRegionId: "astral-archive" },
    { id: "forge-null-serif", name: "Forge Null Serif", description: "The edge is so fine it slips between the pages of a closed book.", costGold: 285, materials: { iron: 9, ember: 5, voidink: 10 }, createItemId: "null-serif", unlockRegionId: "astral-archive", unlockRenown: 26 },
    { id: "bind-unwritten-regalia", name: "Bind Unwritten Regalia", description: "Rime and sun glass meet at the collar. Void Ink hides the royal crest.", costGold: 360, materials: { hide: 8, rime: 4, sunshard: 4, voidink: 12 }, createItemId: "unwritten-regalia", unlockRegionId: "astral-archive", unlockRenown: 30 }
  );

  const regions = [
    {
      id: "verdant-woods",
      name: "Verdant Woods",
      subtitle: "The Wyvern Road",
      unlockRenown: 0,
      floors: 4,
      depthCount: 4,
      playable: true,
      eventChance: 0.58,
      bossCacheGold: 25,
      depthNames: ["Verdant Woods", "Flooded Crypt", "Ash Chapel", "Wyvern Sanctum"],
      sceneByDepth: {
        1: "assets/scenes/verdant-gate.png",
        2: "assets/scenes/floor-2.png",
        3: "assets/scenes/floor-3.png",
        4: "assets/scenes/floor-4.png",
      },
      mechanic: "Descend through the forest ruins to reach the Wyvern Guardian. Bring home hide and iron for the forge.",
      boss: "Wyvern Guardian",
    },
    {
      id: "frostpeak-bastion",
      name: "Frostpeak Bastion",
      subtitle: "The White Siege",
      unlockRenown: 4,
      floors: 5,
      depthCount: 5,
      playable: true,
      eventChance: 0.5,
      bossCacheGold: 50,
      materialId: "rime",
      mechanicId: "cold",
      depthNames: ["Pilgrim Ascent", "White Siege Wall", "Glacier Cavern", "Aurora Ramparts", "Castellan’s Crown"],
      sceneByDepth: {
        1: "assets/scenes/frostpeak-bastion-1.png",
        2: "assets/scenes/frostpeak-bastion-2.png",
        3: { src: "assets/scenes/frostpeak-depths.png", row: 0 },
        4: { src: "assets/scenes/frostpeak-depths.png", row: 1 },
        5: "assets/scenes/frostpeak-bastion-boss.png",
      },
      mechanic: "Each point of Cold cuts healing by 10%. A brazier can warm you up. Guard recovery stays the same.",
      boss: "Rimebound Castellan",
    },
    {
      id: "sunscar-wastes",
      name: "Sunscar Wastes",
      subtitle: "The Glass Pilgrimage",
      unlockRenown: 11,
      floors: 5,
      depthCount: 5,
      playable: true,
      eventChance: 0.48,
      bossCacheGold: 75,
      materialId: "sunshard",
      mechanicId: "heat",
      depthNames: ["Glass Pilgrim Road", "Observatory of Mirages", "Fossil Canyon", "Sun Vault", "Crown of Noon"],
      sceneByDepth: {
        1: "assets/scenes/sunscar-wastes-1.png",
        2: "assets/scenes/sunscar-wastes-2.png",
        3: { src: "assets/scenes/sunscar-depths.png", row: 0 },
        4: { src: "assets/scenes/sunscar-depths.png", row: 1 },
        5: "assets/scenes/sunscar-wastes-boss.png",
      },
      mechanic: "Heat increases your damage and the gold you earn from foes. At 3 Heat, Scorch starts hurting your squad.",
      boss: "The Gilded Devourer",
    },
    {
      id: "astral-archive",
      name: "Astral Archive",
      subtitle: "Library Beyond Midnight",
      unlockRenown: 20,
      floors: 6,
      depthCount: 6,
      playable: true,
      eventChance: 0.52,
      bossCacheGold: 110,
      materialId: "voidink",
      mechanicId: "law",
      depthNames: ["Uncatalogued Threshold", "Palimpsest Stacks", "Cartographer’s Gallery", "Theorem Observatory", "Eclipse Causeway", "The Missing Final Chapter"],
      lawIds: laws.map((law) => law.id),
      sceneByDepth: {
        1: "assets/scenes/astral-archive-1.png",
        2: "assets/scenes/astral-archive-2.png",
        3: { src: "assets/scenes/astral-depths.png", row: 0 },
        4: "assets/scenes/astral-archive-3.png",
        5: { src: "assets/scenes/astral-depths.png", row: 1 },
        6: "assets/scenes/astral-archive-boss.png",
      },
      mechanic: "Check Patrol each time you descend. A new Law can change how much damage you deal or how well you heal.",
      boss: "The Unwritten King",
    },
  ];

  // Each row is one dungeon level. The lead and its support appear first.
  // Larger groups cycle through the remaining roster. Boss rows list escorts only.
  function formation(name, opening, ...roster) {
    return { name, opening, roster, elite: opening === "wall" || opening === "ambush" };
  }

  function verdantParties() {
    const wolf = "moss-wolf", scout = "bandit-scout", spider = "crypt-spider";
    const cultist = "ash-cultist", whelp = "wyvern-whelp", knight = "gloom-knight";
    return [
      [
        formation("Wolf pack", "rush", wolf, wolf),
        formation("Road patrol", "guard", scout, scout, wolf),
        formation("Hunting dogs", "normal", scout, wolf, wolf),
        formation("Silk snares", "normal", spider, scout, spider),
        formation("Den raiders", "rush", wolf, spider, spider),
        formation("Web colony", "normal", spider, spider, wolf),
      ], [
        formation("Crypt hunters", "rush", wolf, cultist, scout),
        formation("Tomb watch", "guard", scout, spider, cultist),
        formation("Brood nest", "normal", spider, spider, cultist),
        formation("Lost patrol", "guard", scout, cultist, scout, spider),
        formation("Ash procession", "wall", cultist, spider, cultist),
        formation("Torch raid", "ambush", cultist, scout, spider),
        formation("Silken trap", "ambush", spider, wolf, cultist, spider),
      ], [
        formation("Chapel sentries", "guard", knight, scout, cultist, knight),
        formation("Cinder brood", "rush", whelp, spider, whelp, cultist),
        formation("Ash hounds", "rush", wolf, whelp, cultist, whelp),
        formation("Black vestry", "normal", cultist, knight, cultist, spider),
        formation("Black lances", "wall", knight, whelp, knight, scout),
        formation("Fire choir", "ambush", cultist, whelp, whelp, knight),
        formation("Brood wardens", "wall", knight, spider, whelp, spider),
      ], [
        formation("Nest guard", "guard", knight, whelp, whelp),
        formation("Cinder flight", "rush", whelp, whelp, cultist, whelp),
        formation("Oath keepers", "normal", knight, cultist, knight, whelp),
        formation("Webbed roost", "guard", spider, whelp, knight, spider),
        // Beside the first boss this group keeps one elite and one knight per pair. Two of each was won far less often than any other.
        { ...formation("Royal guard", "wall", knight, whelp, spider, knight), traits: ["armored"] },
        formation("Hatchling swarm", "ambush", whelp, cultist, whelp, knight),
        formation("Sanctum siege", "wall", knight, cultist, whelp, cultist),
      ],
    ];
  }

  function frostpeakParties() {
    const lynx = "icefang-lynx", soldier = "rime-legionary", wing = "hailwing-harrier";
    const seer = "frost-seer", brute = "glacier-brute", shade = "blackice-revenant", warden = "whiteout-warden";
    return [
      [
        formation("Snow pack", "rush", lynx, lynx, soldier),
        formation("Pass sentries", "guard", soldier, soldier, lynx),
        formation("Lynx patrol", "normal", lynx, soldier, lynx),
        formation("Hail scouts", "rush", wing, soldier, wing),
        formation("Crag hunters", "normal", wing, lynx, wing),
        formation("Hail flock", "normal", wing, wing, lynx),
      ], [
        formation("Frozen vanguard", "guard", soldier, seer, soldier),
        formation("High pass", "rush", wing, lynx, seer),
        formation("Winter hunt", "normal", lynx, soldier, lynx, wing),
        formation("Hail fall", "rush", wing, wing, soldier),
        formation("Seer guard", "wall", soldier, wing, seer),
        formation("Blind descent", "ambush", wing, seer, wing),
        formation("Rime circle", "wall", seer, soldier, seer),
      ], [
        formation("Shattered line", "normal", soldier, shade, seer),
        formation("Ice pickets", "guard", brute, soldier, soldier),
        formation("Glacial echoes", "rush", shade, seer, shade),
        formation("Buried shrine", "guard", seer, brute, seer),
        formation("Blackice fist", "wall", brute, shade, brute),
        formation("Silent advance", "ambush", shade, brute, seer),
        formation("Icebreaker", "wall", brute, soldier, shade),
      ], [
        formation("Storm watch", "guard", warden, soldier, shade),
        formation("Frozen dead", "rush", shade, shade, seer),
        formation("Glacier pass", "normal", brute, seer, shade, brute),
        formation("Snowdrift", "guard", brute, soldier, warden),
        formation("Whiteout", "ambush", warden, shade, warden),
        formation("Glacier wall", "wall", brute, warden, brute),
        formation("Cold front", "ambush", shade, brute, warden),
      ], [
        formation("Gate wardens", "guard", warden, soldier, brute),
        formation("Frost heralds", "rush", seer, shade, warden),
        formation("Ice giants", "normal", brute, brute, soldier),
        formation("Dead legion", "guard", shade, soldier, shade),
        formation("Castle guard", "wall", warden, brute, warden),
        formation("Blackice tide", "ambush", shade, warden, shade),
        formation("Doom watch", "wall", brute, shade, warden, brute),
      ],
    ];
  }

  function sunscarParties() {
    const stalker = "dune-stalker", raider = "sunscar-raider", scorpion = "glass-scorpion";
    const adept = "mirage-adept", giant = "obsidian-juggernaut", wraith = "sand-wraith", herald = "devourer-herald";
    return [
      [
        formation("Dune pack", "rush", stalker, stalker, raider),
        formation("Caravan thieves", "guard", raider, raider, stalker),
        formation("Sand trackers", "normal", stalker, raider, stalker),
        formation("Glass burrow", "normal", scorpion, scorpion, raider),
        formation("Dry river", "rush", stalker, scorpion, stalker),
        formation("Venom dealers", "guard", raider, scorpion, raider),
      ], [
        formation("False oasis", "normal", adept, stalker, raider),
        formation("Glass caravan", "guard", raider, scorpion, scorpion),
        formation("Dune chase", "rush", stalker, raider, stalker),
        formation("Heat haze", "normal", adept, adept, scorpion),
        formation("Sunsteel", "wall", raider, adept, raider),
        formation("Scorpion pit", "ambush", scorpion, adept, scorpion),
        formation("Blinding sand", "ambush", adept, raider, scorpion),
      ], [
        formation("Hollow road", "rush", wraith, stalker, raider),
        formation("Sun convoy", "guard", giant, raider, raider),
        formation("Mirage host", "normal", adept, wraith, adept),
        formation("Glass trail", "guard", raider, scorpion, giant),
        formation("Black glass", "wall", giant, wraith, giant),
        formation("Sand knives", "ambush", wraith, adept, giant),
        formation("Ember guard", "wall", giant, adept, scorpion),
      ], [
        formation("Brass procession", "guard", giant, raider, herald),
        formation("Dust storm", "rush", wraith, wraith, adept),
        formation("Sun worshippers", "normal", herald, adept, adept),
        formation("Glass fortress", "guard", giant, scorpion, wraith),
        formation("Noon march", "wall", giant, herald, giant),
        formation("Burning choir", "ambush", herald, wraith, herald),
        formation("Scouring wind", "ambush", wraith, giant, herald),
      ], [
        formation("Temple sentries", "guard", giant, raider, giant),
        formation("Sand ghosts", "rush", wraith, adept, wraith),
        formation("Sun court", "normal", herald, adept, giant),
        formation("Obsidian fangs", "guard", giant, scorpion, herald),
        formation("Crown guard", "wall", giant, herald, wraith, giant),
        formation("Last mirage", "ambush", herald, adept, herald),
        formation("Dust devils", "ambush", wraith, herald, wraith),
      ],
    ];
  }

  function astralParties() {
    const shade = "footnote-shade", hound = "index-hound", curator = "astral-curator", mimic = "palimpsest-mimic";
    const knight = "catalog-knight", light = "void-illuminator", serpent = "theorem-serpent";
    const giant = "censored-giant", redactor = "royal-redactor";
    return [
      [
        formation("Loose pages", "normal", shade, shade, hound),
        formation("Shelf patrol", "guard", curator, hound, curator),
        formation("Index pack", "rush", hound, hound, shade),
        formation("Reading circle", "normal", curator, shade, curator),
        formation("Errata", "rush", hound, shade, curator),
        formation("Silent stacks", "guard", curator, curator, shade),
      ], [
        formation("False copies", "rush", mimic, shade, hound),
        formation("Locked shelves", "guard", knight, curator, shade),
        formation("Page hunt", "normal", hound, mimic, hound),
        formation("Curators", "guard", curator, curator, mimic),
        formation("Catalog guard", "wall", knight, mimic, knight),
        formation("False index", "ambush", mimic, curator, knight),
        formation("Ink chase", "ambush", hound, knight, mimic),
      ], [
        formation("Margin notes", "normal", mimic, curator, light),
        formation("Sealed scrolls", "guard", knight, curator, knight),
        formation("Coiled script", "rush", serpent, mimic, curator),
        formation("Lanterns", "normal", light, light, knight),
        formation("Binding oath", "wall", knight, serpent, knight),
        formation("Dark theorem", "ambush", serpent, light, serpent),
        formation("Vanishing text", "ambush", light, mimic, serpent),
      ], [
        formation("Restricted wing", "guard", giant, knight, curator),
        formation("Void lamps", "rush", light, mimic, light),
        formation("Rune wardens", "guard", knight, light, knight),
        formation("Lost proofs", "normal", serpent, curator, light),
        formation("Stone binding", "wall", giant, serpent, giant),
        formation("Living runes", "ambush", serpent, light, giant),
        formation("Closed stacks", "wall", knight, giant, serpent),
      ], [
        formation("Ink patrol", "guard", giant, knight, light),
        formation("Burning pages", "rush", light, serpent, light),
        formation("Royal scribes", "normal", redactor, curator, knight),
        formation("Missing text", "rush", mimic, serpent, giant),
        formation("Red seal", "wall", giant, redactor, giant),
        formation("Last proof", "ambush", serpent, redactor, serpent),
        formation("Censors", "wall", redactor, giant, serpent),
      ], [
        formation("Throne watch", "guard", knight, giant, redactor),
        formation("Stolen words", "rush", serpent, mimic, redactor),
        formation("King’s lamps", "normal", light, redactor, light),
        formation("Last chapter", "guard", giant, serpent, knight),
        formation("Royal decree", "wall", giant, redactor, redactor),
        formation("Living ink", "ambush", redactor, serpent, giant),
        formation("Final argument", "ambush", serpent, light, redactor, serpent),
      ],
    ];
  }

  const enemyParties = {
    "verdant-woods": verdantParties(),
    "frostpeak-bastion": frostpeakParties(),
    "sunscar-wastes": sunscarParties(),
    "astral-archive": astralParties(),
  };

  // The same species can arrive under different tactical orders. Key the
  // encounter title by sorted unique species, including any boss present.
  const enemyPartyNames = {
    // verdant-woods
    "cave-goblin": "Goblin sentries",
    "moss-wolf": "Wolf Pack",
    "bandit-scout": "Bandit Patrol",
    "crypt-spider": "Spider Brood",
    "ash-cultist": "Ash Coven",
    "wyvern-whelp": "Wyvern Brood",
    "gloom-knight": "Gloom Guard",
    "bandit-scout,moss-wolf": "Bandit Wolf Patrol",
    "bandit-scout,crypt-spider": "Web Trappers",
    "crypt-spider,moss-wolf": "Den Raiders",
    "ash-cultist,moss-wolf": "Ashen Hunt",
    "ash-cultist,bandit-scout,moss-wolf": "Crypt Hunters",
    "ash-cultist,bandit-scout,crypt-spider": "Tomb Watch",
    "ash-cultist,crypt-spider": "Ash Brood",
    "ash-cultist,bandit-scout": "Cult Lookouts",
    "ash-cultist,crypt-spider,moss-wolf": "Ashen Web",
    "bandit-scout,gloom-knight": "Chapel Guard",
    "ash-cultist,bandit-scout,gloom-knight": "Chapel Sentries",
    "crypt-spider,wyvern-whelp": "Webbed Brood",
    "ash-cultist,crypt-spider,wyvern-whelp": "Cinder Brood",
    "moss-wolf,wyvern-whelp": "Fang and Wing",
    "ash-cultist,moss-wolf,wyvern-whelp": "Ashen Menagerie",
    "ash-cultist,gloom-knight": "Black Vestry",
    "ash-cultist,crypt-spider,gloom-knight": "Crypt Wardens",
    "gloom-knight,wyvern-whelp": "Black Lances",
    "bandit-scout,gloom-knight,wyvern-whelp": "Black Lance Patrol",
    "ash-cultist,wyvern-whelp": "Fire Choir",
    "ash-cultist,gloom-knight,wyvern-whelp": "Chapel Host",
    "crypt-spider,gloom-knight": "Web Guard",
    "crypt-spider,gloom-knight,wyvern-whelp": "Brood Wardens",
    "gloom-knight,wyvern-guardian": "Guardian’s Knight",
    "gloom-knight,wyvern-guardian,wyvern-whelp": "Nest Guard",
    "wyvern-guardian,wyvern-whelp": "Guardian’s Brood",
    "ash-cultist,wyvern-guardian,wyvern-whelp": "Cinder Flight",
    "ash-cultist,gloom-knight,wyvern-guardian": "Oath Keepers",
    "ash-cultist,gloom-knight,wyvern-guardian,wyvern-whelp": "Sanctum Guard",
    "crypt-spider,wyvern-guardian": "Guardian’s Weaver",
    "crypt-spider,wyvern-guardian,wyvern-whelp": "Webbed Roost",
    "crypt-spider,gloom-knight,wyvern-guardian,wyvern-whelp": "Roost Wardens",

    // frostpeak-bastion
    "icefang-lynx": "Icefang Prowlers",
    "rime-legionary": "Rime Patrol",
    "hailwing-harrier": "Hailwing Flock",
    "frost-seer": "Frost Circle",
    "glacier-brute": "Glacier Clan",
    "blackice-revenant": "Revenant Host",
    "whiteout-warden": "Whiteout Guard",
    "icefang-lynx,rime-legionary": "Icefang Patrol",
    "hailwing-harrier,rime-legionary": "Hailwing Scouts",
    "hailwing-harrier,icefang-lynx": "Crag Hunters",
    "frost-seer,rime-legionary": "Seer Guard",
    "frost-seer,hailwing-harrier,icefang-lynx": "Winter Hunt",
    "hailwing-harrier,icefang-lynx,rime-legionary": "Pass Hunters",
    "frost-seer,hailwing-harrier,rime-legionary": "Rime Vanguard",
    "frost-seer,hailwing-harrier": "Storm Callers",
    "blackice-revenant,rime-legionary": "Fallen Legion",
    "blackice-revenant,frost-seer,rime-legionary": "Rimebound Dead",
    "glacier-brute,rime-legionary": "Glacier Patrol",
    "blackice-revenant,frost-seer": "Frozen Dead",
    "frost-seer,glacier-brute": "Shrine Guard",
    "blackice-revenant,glacier-brute": "Blackice Fist",
    "blackice-revenant,frost-seer,glacier-brute": "Glacier Host",
    "blackice-revenant,glacier-brute,rime-legionary": "Icebreakers",
    "rime-legionary,whiteout-warden": "Pass Sentries",
    "blackice-revenant,rime-legionary,whiteout-warden": "Storm Watch",
    "glacier-brute,rime-legionary,whiteout-warden": "Avalanche Guard",
    "blackice-revenant,whiteout-warden": "Whiteout Watch",
    "glacier-brute,whiteout-warden": "Glacier Wall",
    "blackice-revenant,glacier-brute,whiteout-warden": "Blackice Host",
    "rimebound-castellan,whiteout-warden": "Castellan’s Watch",
    "rime-legionary,rimebound-castellan,whiteout-warden": "Gate Sentries",
    "glacier-brute,rime-legionary,rimebound-castellan,whiteout-warden": "Gate Wardens",
    "frost-seer,rimebound-castellan": "Castellan’s Oracle",
    "blackice-revenant,frost-seer,rimebound-castellan": "Frost Heralds",
    "blackice-revenant,frost-seer,rimebound-castellan,whiteout-warden": "Winter Court",
    "glacier-brute,rimebound-castellan": "Castellan’s Might",
    "glacier-brute,rime-legionary,rimebound-castellan": "Siege Guard",
    "blackice-revenant,rimebound-castellan": "Castellan’s Dead",
    "blackice-revenant,rime-legionary,rimebound-castellan": "Dead Legion",
    "glacier-brute,rimebound-castellan,whiteout-warden": "Castle Guard",
    "blackice-revenant,rimebound-castellan,whiteout-warden": "Blackice Tide",
    "blackice-revenant,glacier-brute,rimebound-castellan": "Siege Revenants",
    "blackice-revenant,glacier-brute,rimebound-castellan,whiteout-warden": "Doom Watch",

    // sunscar-wastes
    "dune-stalker": "Dune Pack",
    "sunscar-raider": "Raiding Party",
    "glass-scorpion": "Scorpion Swarm",
    "mirage-adept": "Mirage Circle",
    "obsidian-juggernaut": "Obsidian Guard",
    "sand-wraith": "Wraith Host",
    "devourer-herald": "Herald Choir",
    "dune-stalker,sunscar-raider": "Caravan Hunters",
    "glass-scorpion,sunscar-raider": "Venom Dealers",
    "dune-stalker,glass-scorpion": "Dune Predators",
    "dune-stalker,mirage-adept": "Mirage Hunters",
    "dune-stalker,mirage-adept,sunscar-raider": "Oasis Ambush",
    "glass-scorpion,mirage-adept": "Glass Illusionists",
    "mirage-adept,sunscar-raider": "Mirage Raiders",
    "glass-scorpion,mirage-adept,sunscar-raider": "Glass Caravan",
    "dune-stalker,sand-wraith": "Haunted Hunt",
    "dune-stalker,sand-wraith,sunscar-raider": "Ghost Raiders",
    "obsidian-juggernaut,sunscar-raider": "Sun Convoy",
    "mirage-adept,sand-wraith": "Mirage Host",
    "glass-scorpion,obsidian-juggernaut,sunscar-raider": "Glass Escort",
    "obsidian-juggernaut,sand-wraith": "Obsidian Haunt",
    "mirage-adept,obsidian-juggernaut,sand-wraith": "Sand Knives",
    "mirage-adept,obsidian-juggernaut": "Mirage Guard",
    "glass-scorpion,mirage-adept,obsidian-juggernaut": "Ember Guard",
    "devourer-herald,obsidian-juggernaut,sunscar-raider": "Brass Procession",
    "devourer-herald,mirage-adept": "Sun Worshippers",
    "glass-scorpion,obsidian-juggernaut": "Obsidian Fangs",
    "glass-scorpion,obsidian-juggernaut,sand-wraith": "Glass Phantoms",
    "devourer-herald,obsidian-juggernaut": "Noon Guard",
    "devourer-herald,sand-wraith": "Burning Choir",
    "devourer-herald,obsidian-juggernaut,sand-wraith": "Scouring Wind",
    "gilded-devourer,obsidian-juggernaut": "Temple Guard",
    "gilded-devourer,obsidian-juggernaut,sunscar-raider": "Temple Sentries",
    "gilded-devourer,sand-wraith": "Devourer’s Shades",
    "gilded-devourer,mirage-adept,sand-wraith": "Sand Ghosts",
    "devourer-herald,gilded-devourer": "Gilded Heralds",
    "devourer-herald,gilded-devourer,mirage-adept": "Last Mirage",
    "devourer-herald,gilded-devourer,mirage-adept,obsidian-juggernaut": "Sun Court",
    "gilded-devourer,glass-scorpion,obsidian-juggernaut": "Temple Fangs",
    "devourer-herald,gilded-devourer,glass-scorpion,obsidian-juggernaut": "Gilded Fangs",
    "devourer-herald,gilded-devourer,obsidian-juggernaut": "Crown Guard",
    "devourer-herald,gilded-devourer,obsidian-juggernaut,sand-wraith": "Devourer’s Host",
    "devourer-herald,gilded-devourer,sand-wraith": "Dust Devils",

    // astral-archive
    "footnote-shade": "Shade Host",
    "index-hound": "Hound Pack",
    "astral-curator": "Curator Council",
    "palimpsest-mimic": "Mimic Brood",
    "catalog-knight": "Catalog Patrol",
    "void-illuminator": "Void Choir",
    "theorem-serpent": "Serpent Coil",
    "censored-giant": "Censored Colossi",
    "royal-redactor": "Royal Bench",
    "footnote-shade,index-hound": "Margin Hunters",
    "astral-curator,index-hound": "Shelf Patrol",
    "astral-curator,footnote-shade": "Reading Circle",
    "astral-curator,footnote-shade,index-hound": "Index Keepers",
    "footnote-shade,palimpsest-mimic": "False Pages",
    "footnote-shade,index-hound,palimpsest-mimic": "Page Hunters",
    "astral-curator,catalog-knight": "Catalog Guard",
    "astral-curator,catalog-knight,footnote-shade": "Restricted Guard",
    "index-hound,palimpsest-mimic": "Mimic Hunters",
    "astral-curator,palimpsest-mimic": "False Curators",
    "catalog-knight,palimpsest-mimic": "Counterfeit Guard",
    "astral-curator,catalog-knight,palimpsest-mimic": "False Index",
    "catalog-knight,index-hound": "Index Patrol",
    "catalog-knight,index-hound,palimpsest-mimic": "Ink Hunters",
    "astral-curator,palimpsest-mimic,void-illuminator": "Margin Scribes",
    "palimpsest-mimic,theorem-serpent": "Coiled Copies",
    "astral-curator,palimpsest-mimic,theorem-serpent": "Coiled Script",
    "catalog-knight,void-illuminator": "Lantern Guard",
    "catalog-knight,theorem-serpent": "Binding Oath",
    "theorem-serpent,void-illuminator": "Dark Theorem",
    "palimpsest-mimic,void-illuminator": "False Lanterns",
    "palimpsest-mimic,theorem-serpent,void-illuminator": "Living Script",
    "catalog-knight,censored-giant": "Vault Guard",
    "astral-curator,catalog-knight,censored-giant": "Stack Wardens",
    "astral-curator,theorem-serpent": "Theorem Keepers",
    "astral-curator,theorem-serpent,void-illuminator": "Lost Proofs",
    "censored-giant,theorem-serpent": "Stone Coil",
    "censored-giant,theorem-serpent,void-illuminator": "Living Runes",
    "catalog-knight,censored-giant,theorem-serpent": "Seal Wardens",
    "catalog-knight,censored-giant,void-illuminator": "Ink Patrol",
    "astral-curator,royal-redactor": "Royal Editors",
    "astral-curator,catalog-knight,royal-redactor": "Royal Scribes",
    "censored-giant,palimpsest-mimic,theorem-serpent": "Erased Proofs",
    "censored-giant,royal-redactor": "Red Seal",
    "royal-redactor,theorem-serpent": "Last Proof",
    "censored-giant,royal-redactor,theorem-serpent": "Royal Censors",
    "catalog-knight,unwritten-king": "King’s Guard",
    "catalog-knight,censored-giant,unwritten-king": "Throne Guard",
    "catalog-knight,censored-giant,royal-redactor,unwritten-king": "Throne Watch",
    "theorem-serpent,unwritten-king": "King’s Serpent",
    "palimpsest-mimic,theorem-serpent,unwritten-king": "Stolen Words",
    "palimpsest-mimic,royal-redactor,theorem-serpent,unwritten-king": "Court of Lies",
    "unwritten-king,void-illuminator": "King’s Lamps",
    "royal-redactor,unwritten-king,void-illuminator": "Royal Lanterns",
    "censored-giant,unwritten-king": "King’s Giant",
    "censored-giant,theorem-serpent,unwritten-king": "Sealed Chapter",
    "catalog-knight,censored-giant,theorem-serpent,unwritten-king": "Last Chapter",
    "censored-giant,royal-redactor,unwritten-king": "Royal Decree",
    "royal-redactor,unwritten-king": "King’s Censors",
    "royal-redactor,theorem-serpent,unwritten-king": "Living Ink",
    "censored-giant,royal-redactor,theorem-serpent,unwritten-king": "Final Decree",
    "theorem-serpent,unwritten-king,void-illuminator": "Crown of Runes",
    "royal-redactor,theorem-serpent,unwritten-king,void-illuminator": "Final Argument",
  };

  global.FRONTIER_EXPANSION_CONTENT = {
    enemyPartyNames,
    enemyParties,
    affixes,
    abilities,
    achievements,
    boons,
    enemies,
    eliteTraits,
    events,
    specialistEvents,
    items,
    laws,
    quests,
    recipes,
    regions,
    sets,
  };
})(globalThis);
