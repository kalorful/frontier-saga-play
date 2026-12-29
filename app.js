const STORAGE_KEY = "dungeon-legends-vertical-slice";
const CORRUPT_SAVE_KEY = `${STORAGE_KEY}-corrupt-backup`;
const ONBOARDING_KEY = `${STORAGE_KEY}-onboarding-v2`;
const SAVE_SCHEMA_VERSION = 7;
const SAVE_EXPORT_FORMAT = "frontier-saga-save";
const MAX_SAVE_CHARACTERS = 2_000_000;
const MAX_INVENTORY_ITEMS = 200;
const MAX_PENDING_ITEMS = 50;
const MAX_LOG_ENTRY_LENGTH = 500;
const QUEST_ENERGY_CAP = 1000;
const QUEST_REGEN_MS = 18_000; // 200 points per hour, also while closed.
const ENTRY_FEES = { "verdant-woods": 25, "frostpeak-bastion": 35, "sunscar-wastes": 40, "astral-archive": 50 };
const STARTING_PARTY_SIZE = 1;
const FOUNDING_GOLD = 30;
const CONTRACT_PRICE = 30;
const MAX_PARTY_MEMBERS = 5;
const MAX_ENEMIES_PER_FIGHT = 10;
// Verdant Woods teaches squads. Two or more heroes meet at most two extra foes,
// so a prepared pair can win the first boss fight. Fallen heroes still count.
const VERDANT_EXTRA_FOES = 2;
const PATROL_RECOVERY_KITS = 2;
const supplyRules = { chance: 0.28, scouting: 0.25, barrier: 0.3, duration: 4, contact: 0.8 };
// Class meters use the existing 0–100 save slot. Enemy charge and Quest Energy are separate.
const HEAT_DAMAGE_PER_STACK = 0.06;
const restCosts = { short: 2, long: 10 };
const classResources = {
  vanguard: { name: "Fury" },
  warden: { name: "Resolve", rule: "Gain 16 on a basic and 6 when an enemy strike removes Guard from any hero." },
  arcanist: { name: "Mana", rule: "Only rests restore Mana. A short rest restores up to 18 Mana. After a spell lands, use Basic attack or take a long rest to clear spell recovery." },
  medic: { name: "Care", rule: "Gain 16 on a basic, plus 12 if anyone is hurt. Heal only HP lost this fight. Urgent healing costs 78 below 72% HP. Assist spends 100 on a wound of at least 15% max HP." },
  ranger: { name: "Aim", rule: "Gain 18 on a basic, plus 12 against a full-HP or Exposed target." },
  duelist: { name: "Momentum", rule: "Gain 18 on a basic, plus 18 on a critical hit or kill." },
  cantor: { name: "Harmony", rule: "Gain 12 on a basic and 10 whenever another hero uses a skill." },
  alchemist: { name: "Reagents", rule: "Gain 18 on a basic, plus 12 if a foe is Poisoned or Bleeding." },
};
const resourceName = hero => classResources[hero.id]?.name || "Energy";
function resourceRule(id, player) {
  if (id === "arcanist") {
    const equipped = heroBuild(id, player).skills;
    const costs = skillBook(id, player).filter(skill => equipped.includes(skill.id))
      .map(({ data }) => `${data[0]} ${data[1]} Mana`);
    return costs.length ? costs.join(" · ") + ". " + classResources[id].rule : "No spells equipped. Only rests restore Mana.";
  }
  if (id !== "vanguard") return classResources[id].rule;
  const base = getSpecialization(id, player).id === "fury" ? 30 : 24;
  const gain = base + (heroBuild(id, player).passive === 0 ? 6 : 0);
  return `Gain ${gain} Fury when a basic attack deals damage. Each enemy hit gives you another 6, even if Guard or Barrier absorbs it.`;
}
const campSkills = {
  vanguard: { short: "+12 Fury", long: "+30 Fury", name: "Find the seam", effect: "Sunder the most armored foe by 3 for 3 rounds." },
  warden: { short: "+3% Guard for everyone", long: `+25 Resolve. Warden’s Watch gives the party Barrier at the start of the next ${supplyRules.duration} fights.`, name: "Brace the line", effect: "After round 1, restore 50% Guard to survivors." },
  arcanist: { short: "+18 Mana", long: "Full Mana and ready to cast", name: "Unravel wards", effect: "Strip 60% of each foe’s current Shield." },
  medic: { short: "+2% HP for everyone", long: "+10% HP for everyone", name: "Field dressing", effect: "After round 1, heal this fight’s wounds by up to 20% HP." },
  ranger: { short: "+12 Aim and remove 1 Cold", long: "+30 Aim and clear Cold", name: "Lay a snare", effect: "Drain 35 Energy from every foe." },
  duelist: { short: "+15 to the lowest meter except Mana", long: "+35 to the lowest meter except Mana", name: "Call a challenge", effect: "Expose the strongest foe for 3 rounds." },
  cantor: { short: "+6 to all meters except Mana", long: "+12 to all meters except Mana", name: "Marching song", effect: "Grant 30 to all standing heroes’ meters except Mana." },
  alchemist: { short: "+15 Reagents and clear Frail", long: "+30 Reagents and revive at full HP", name: "Venom coating", effect: "Poison up to 3 strong foes for 2 rounds." },
};

const COMBAT_ENERGY_MAX = 100;
const ARMOR_CONSTANT = 8;
const COMBAT_ENERGY_GAIN = 24;
const BASE_GUARD_CHANCE = 80;
const CHARGED_STRIKE_BONUS = 32;
const DUNGEON_BOSS_FLOOR = 4;
const BOSS_CLEAR_GOLD_BONUS = 25;
const archiveBudget = 150;
const BOSS_KILL_XP = 20;
const depthXpRates = { "verdant-woods": 3, "frostpeak-bastion": 4, "sunscar-wastes": 8.5, "astral-archive": 10 };
const BOUNTY_PER_DEPTH = 0.10;

function regionalRewards(regionId) {
  const rate = depthXpRates[regionId] || 1;
  return `Depth XP ×${rate} · Boss +${BOSS_KILL_XP * rate} XP before power · Bounties +${BOUNTY_PER_DEPTH * 100}% per level below the first` +
    (regionId === "sunscar-wastes" ? " · Foes have at least 20% Armor penetration." : "");
}
const XP_PER_LEVEL = 100;
const LEVEL_VITALITY_GROWTH = 1;
const LEVEL_STRENGTH_GROWTH = 1;
const LEVEL_HP_GROWTH = 6;
const POWER_STRIKE_BONUS = 8;
const POTION_HEAL = 24;
const MAX_FOCUS = 3;
const POWER_STRIKE_COST = 3;
const BRACE_DAMAGE_REDUCTION = 0.52;
const ENEMY_GUARD_REDUCTION = 0.5;
const MAX_EQUIPPED_ABILITIES = 4;
const BASE_ELITE_CHANCE = 0.16;
const EXPEDITION_EVENT_CHANCE = 0.58;
const VULNERABLE_DAMAGE_MULTIPLIER = 1.25;
const FORTIFY_DAMAGE_REDUCTION = 0.28;
const RIPOSTE_DAMAGE_REDUCTION = 0.38;
const STATUS_LIMITS = {
  sundered: { turns: 12, potency: 3 },
  vulnerable: { turns: 12, potency: 1 },
  bleed: { turns: 12, potency: 60 },
  poison: { turns: 12, potency: 60 },
  weakened: { turns: 12, potency: 1 },
  fortify: { turns: 12, potency: 1 },
  riposte: { turns: 12, potency: 1 },
  frail: { turns: 12, potency: 6 },
};
const PLAYER_STATUS_IDS = new Set(["fortify", "riposte", "frail"]);
const ENEMY_STATUS_IDS = new Set(["sundered", "vulnerable", "bleed", "poison", "weakened"]);
const HOSTILE_PLAYER_STATUS_IDS = new Set(["frail"]);
const partyRoleTemplates = [
  {
    id: "vanguard",
    name: "Garran",
    role: "Vanguard",
    glyph: "V",
    hpScale: 1,
    shieldScale: 0.34,
    attackScale: 0.92,
    energyStart: 0,
    skill: "Breaker",
  },
  {
    id: "warden",
    name: "Mara",
    role: "Warden",
    glyph: "W",
    hpScale: 0.84,
    shieldScale: 0.58,
    attackScale: 0.66,
    energyStart: 58,
    skill: "Bulwark Pulse",
  },
  {
    id: "arcanist",
    name: "Ilyan",
    role: "Arcanist",
    glyph: "A",
    hpScale: 0.7,
    shieldScale: 0.4,
    attackScale: 0.8,
    energyStart: 100,
    skill: "Chain Spark",
  },
  {
    id: "medic",
    name: "Sable",
    role: "Field Medic",
    glyph: "+",
    hpScale: 0.76,
    shieldScale: 0.44,
    attackScale: 0.58,
    energyStart: 74,
    skill: "Field Mend",
  },
  {
    id: "ranger",
    name: "Rowan",
    role: "Ranger",
    glyph: "R",
    hpScale: 0.74,
    shieldScale: 0.38,
    attackScale: 0.81,
    energyStart: 78,
    skill: "Wayfinder’s Mark",
  },
  {
    id: "duelist",
    name: "Vey",
    role: "Duelist",
    glyph: "D",
    hpScale: 0.68,
    shieldScale: 0.3,
    attackScale: 0.91,
    energyStart: 54,
    skill: "Final Flourish",
  },
  {
    id: "cantor",
    name: "Orin",
    role: "Cantor",
    glyph: "C",
    hpScale: 0.82,
    shieldScale: 0.45,
    attackScale: 0.68,
    energyStart: 76,
    skill: "Dawn Chorus",
  },
  {
    id: "alchemist",
    name: "Nim",
    role: "Alchemist",
    glyph: "N",
    hpScale: 0.72,
    shieldScale: 0.4,
    attackScale: 0.66,
    energyStart: 65,
    skill: "Spore Bloom",
  },
];
const partyRoleById = new Map(partyRoleTemplates.map((role) => [role.id, role]));
// The first four share a portrait atlas regardless of the number deployed.
const founderIds = partyRoleTemplates.slice(0, 4).map((role) => role.id);
const defaultPartyIds = founderIds.slice(0, STARTING_PARTY_SIZE);
const defaultLeaderId = defaultPartyIds[0];
// The four founderIds also index the portrait atlas. Signing rules are separate.
const startingContracts = ["vanguard", "warden"];
const barracksContracts = [
  { ids: ["arcanist", "medic"], renown: 0 },
  { ids: ["ranger", "duelist"], renown: 2 },
  { ids: ["cantor", "alchemist"], renown: 4 },
];
const classLore = {
  vanguard: "The Vanguard fights on the front line. Land basic attacks or take hits to build Fury, then spend it on a powerful technique.",
  warden: "The Warden protects the whole squad. Build Resolve with basic attacks, then restore everyone’s Guard before the next volley.",
  arcanist: "The blue script calls down lightning. A spell can strike several foes, but only rest restores Mana.",
  medic: "At the river hospice, the worst wounds come first. Spend Care to treat injuries from this fight.",
  ranger: "A bent fern gives away a hiding place. Mark a foe to Expose it to the squad’s attacks.",
  duelist: "On the toll road, a duel ends the moment someone falters. Save Flourish for a wounded foe.",
  cantor: "The squad knows these marching songs by heart. When an ally uses a skill, you gain Harmony for the next Chorus.",
  alchemist: "The flooded gardens supply both poison and medicine. Spore Bloom hurts a foe and heals an ally.",
};
const standards = { Amber: "#ffbf69", Tide: "#62dadd", Rose: "#ff8498", Sage: "#a8d891", Iris: "#bdabff" };
function rosterName(id, player) {
  return normalizeHeroName(player.names?.[id] || (id === player.leaderId ? player.name : ""), id);
}
function rosterNames(player) {
  return Object.fromEntries(partyRoleTemplates.map(({id}) => [id, rosterName(id, player)]));
}
function bannerColor(id, player) {
  return standards[player.banners?.[id]] || standards.Amber;
}
function bannerPicker(id, player) {
  return `<div class="standards" aria-label="Field colors"><span>Banner</span>${Object.entries(standards).map(([key,color])=>
    `<button type="button" data-action="banner" data-choice-id="${key}" aria-label="${key}" title="${key}" aria-pressed="${bannerColor(id,player)===color}" style="--silk:${color}"></button>`).join("")}</div>`;
}

function heroClassName(id) {
  return partyRoleById.get(id).role;
}

// Only a new contract or an explicit rename supplies an appearance. Old saves
// without a name always fall back to the original class name.
function defaultHeroName(id, appearance) {
  if (id === "vanguard" && appearance === "female") return "Rhea";
  if (id === "warden" && appearance === "male") return "Bram";
  return partyRoleById.get(id).name;
}

function normalizeHeroName(value, leaderId, appearance) {
  const name = typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, 32).replace(/[\ud800-\udbff]$/, "")
    : "";
  return name || defaultHeroName(leaderId, appearance);
}
// The first look for each class is its original artwork, including for old saves.
const heroLooks = [{ id: "male", name: "Male" }, { id: "female", name: "Female" }];
const appearanceOptions = Object.fromEntries(partyRoleTemplates.map(({ id }) => [
  id, ["vanguard", "arcanist", "ranger", "cantor"].includes(id) ? heroLooks : [...heroLooks].reverse(),
]));
const fieldKitDefinitions = {
  vanguard: [
    { id: "breach-bar", name: "Breaching Bar", description: "At the Fallen Gate, strip enemy Armor and gain Fury or salvage Iron at the risk of a charged volley." },
    { id: "sword-knot", name: "Sword Knot", description: "Start each patrol with 12 extra Fury." },
  ],
  warden: [
    { id: "folding-barricade", name: "Folding Barricade", description: "Find cover to restore the party’s Guard." },
    { id: "pulse-coil", name: "Pulse Coil", description: "Bulwark Pulse restores 2 extra Guard per ally." },
  ],
  arcanist: [
    { id: "rune-prism", name: "Rune Prism", description: "Dispel enemy Shields before battle." },
    { id: "prism", name: "Storm Prism", description: "Chain Spark deals 12% more damage." },
  ],
  medic: [
    { id: "rescue-satchel", name: "Rescue Satchel", description: "Heal the weakest standing ally before battle." },
    { id: "mend-wrap", name: "Mender’s Wrap", description: "Field Mend restores 4 extra HP before regional effects." },
  ],
  ranger: [
    { id: "trail-lens", name: "Trail Lens", description: "Track a patrol and ambush it to drain enemy Energy." },
    { id: "dusk-lens", name: "Dusk Lens", description: "Wayfinder’s Mark drains 24 enemy Energy." },
  ],
  duelist: [
    { id: "challenge-token", name: "Challenge Token", description: "Wound the strongest foe before battle." },
    { id: "tempo-sash", name: "Tempo Sash", description: "Final Flourish refunds 24 Momentum on a kill." },
  ],
  cantor: [
    { id: "echo-pipe", name: "Echo Pipe", description: "Rally the squad for extra Energy before battle." },
    { id: "brass-reed", name: "Brass Reed", description: "Dawn Chorus grants 6 extra Energy per ally." },
  ],
  alchemist: [
    { id: "still-flask", name: "Still Flask", description: "Distill a spare Supply Kit on patrol." },
    { id: "bloom-vial", name: "Bloom Vial", description: "Spore Bloom restores 3 extra HP before regional effects." },
  ],
};
// Paths have stable save IDs. Renaming a path does not reset its combat rules or a player's choice.
const specializationDefinitions = {
  vanguard: [
    { id: "arms", name: "Ridgebreaker", style: "Line breaker", description: "Hit a foe at full HP for 15% more damage. The hit also lowers its Armor by 3 for two rounds." },
    { id: "fury", name: "Twinfang", style: "Technique specialist", description: "Strike twice at 55% power. The second hit can reach another foe. Mauls still swing once. A damaging basic builds 30 Fury. Keep 10 Fury after a technique." },
    { id: "protection", name: "Oathguard", style: "Bodyguard", description: "+2 Armor. Spend Guard to intercept 25% for allies, 40% below half HP. Guard skills restore 50% Guard to self, 24% to allies. Basics −15%." },
  ],
  warden: [
    { id: "bastion", name: "Bastion", style: "Party defense", description: "Bulwark Pulse restores 42% Guard to every standing hero, then hits one foe." },
    { id: "sentinel", name: "Sentinel", style: "Rescue", description: "Restore 75% Guard to yourself and the most injured ally, then strike." },
    { id: "tempest", name: "Tempest", style: "Counterattack", description: "Restore 25% Guard to standing allies and strike up to two foes." },
  ],
  arcanist: [
    { id: "storm", name: "Storm", style: "Crowd damage", description: "Chain Spark hits up to three foes at 105% power each." },
    { id: "ember", name: "Ember", style: "Single target", description: "Hit the strongest foe at 185% power, or 225% if it’s Exposed." },
    { id: "frost", name: "Frost", style: "Control", description: "Give each standing hero a Barrier worth 25% of their maximum Guard. Hit up to two foes at 85% power and Weaken them." },
  ],
  medic: [
    { id: "triage", name: "Triage", style: "Emergency care", description: "Mend restores 20% HP. Urgent treatment restores 28% HP and some Guard." },
    { id: "lifebloom", name: "Lifebloom", style: "Group care", description: "Mend restores 12% HP to each wounded hero, plus a quarter of the healing bonus. Guard stays unchanged." },
    { id: "surgeon", name: "Surgeon", style: "Battle support", description: "Mend restores 21% HP and gives the patient 32 Energy. A mage’s share goes to the standing ally with the lowest meter other than Mana. Guard stays unchanged." },
  ],
  ranger: [
    { id: "tracker", name: "Tracker", style: "Mark", description: "Mark hits the strongest foe at 112% and Exposes it for three rounds." },
    { id: "falconer", name: "Falconer", style: "Crowd control", description: "Hit up to two foes at 75% power and Expose them for two rounds." },
    { id: "stalker", name: "Stalker", style: "Pursuit", description: "Strike the foe with the most HP and Shield combined at 165% power. The hit causes three rounds of Bleed instead of Exposure." },
  ],
  duelist: [
    { id: "finisher", name: "Finisher", style: "Execute", description: "Flourish hits at 125% power. If the foe has half its HP or less, it hits at 215%." },
    { id: "fencer", name: "Fencer", style: "Disruption", description: "Strike the foe with the most Energy at 130% power and drain 45 Energy." },
    { id: "dancer", name: "Blade Dancer", style: "Cleave", description: "Flourish hits up to three foes at 85% each. A kill refunds 10 Momentum once per cast, plus 24 with Tempo Sash." },
  ],
  cantor: [
    { id: "herald", name: "Herald", style: "Tempo", description: "Chorus gives every other standing hero 24 Energy, then hits one foe. It won’t restore Mana." },
    { id: "skald", name: "Skald", style: "Soloist", description: "Chorus adds 45 to the lowest allied meter other than Mana, then hits one foe at 155% power." },
    { id: "hymnist", name: "Hymnist", style: "Sustain", description: "Give each standing ally 20% of maximum Guard as Barrier. Grant other heroes 12 Energy, then strike. Mana stays unchanged." },
  ],
  alchemist: [
    { id: "botanist", name: "Botanist", style: "Poison & aid", description: "Hit up to two foes at 70% power and Poison them for two rounds. Heal one hero for 10% HP." },
    { id: "venom", name: "Venomist", style: "Persistent damage", description: "Bloom hits the strongest foe at 110% power and inflicts double Poison for three rounds. It no longer heals." },
    { id: "apothecary", name: "Apothecary", style: "Restoration", description: "Bloom hits one foe at 90% and heals one hero for 22% instead of inflicting Poison." },
  ],
};

function getSpecialization(roleId, player = app.state.player) {
  const choices = specializationDefinitions[roleId];
  if(!pathsOpen(player)) {
    const base=partyRoleById.get(roleId);
    const description={
      vanguard:"Build Fury with basic hits. Spend 50 Fury on Berserk for 150% damage and +25 percentage points of critical chance.",
      warden:"Restore 34% Guard to the squad and strike once.",
      arcanist:"Chain Spark strikes up to two foes for 105% spell damage each.",
      medic:"Treat wounds from this fight. Mend costs 78 Care if the patient is below 72% HP and 100 otherwise.",
      ranger:"Strike and Expose one enemy for two rounds.",
      duelist:"Hit one foe for 125%, rising to 175% below half health.",
      cantor:"Give other standing allies 18 Energy and strike one foe. This won’t restore Mana.",
      alchemist:"Poison one foe and heal the most injured ally.",
    };
    return {id:"base",name:base.skill,style:heroClassName(roleId),description:description[roleId]};
  }
  return choices.find((spec) => spec.id === player.specializations?.[roleId]) || choices[0];
}

// Each row is in formation order. Unlisted kit choices use the companion's patrol kit.
const combatantFrames = {
  "alt:warden": [655, 17, 481, 579],
  "alt:medic": [688, 648, 470, 592],
  "alt:duelist": [647, 25, 465, 586],
  "alt:alchemist": [658, 627, 463, 616],
  "fighter:arms": [46, 8, 761, 875],
  "fighter:fury": [920, 25, 792, 856],
  "party:ranger": [56, 8, 470, 594],
  "party:cantor": [61, 633, 477, 601],
  ...heroArt.frames,
};
const partyPortraitSources = {
  vanguard: "assets/art/fighter.png",
  warden: "assets/art/mara.png",
  arcanist: "assets/art/ilyan.png",
  medic: "assets/art/sable.png",
  ranger: "assets/art/recruits.png",
  duelist: "assets/art/recruits.png",
  cantor: "assets/art/recruits.png",
  alchemist: "assets/art/recruits.png",
};
const expansionContent = globalThis.FRONTIER_EXPANSION_CONTENT || {
  affixes: [],
  abilities: [],
  achievements: [],
  boons: [],
  eliteTraits: [],
  events: [],
  laws: [],
  quests: [],
  regions: [],
  sets: [],
};
const affixDefinitions = expansionContent.affixes || [];
const abilityDefinitions = (expansionContent.abilities || []).map(a=>a.id==="whirlwind"?{...a,unlockLevel:2}:a);
// Training defines legal fighting styles. Personal equipment supplies quality, traits and sets.
const PATH_LEVEL = 5;
const pathsOpen = player => player.level >= PATH_LEVEL || player.legacyPaths === true;
const trainedRoles = {
  vanguard:  [14, ["greatsword","maul","blade"], ["mail","plate"]],
  warden:    [15, ["shield","maul"], ["mail","plate"]],
  arcanist:  [11, ["staff","wand","orb"], ["mail","silk"]],
  medic:     [10, ["staff","shield"], ["mail","silk"]],
  ranger:    [18, ["bow","blade"], ["mail","silk"]],
  duelist:   [17, ["blade","greatsword"], ["mail","silk"]],
  cantor:    [13, ["staff","shield","wand"], ["mail","silk"]],
  alchemist: [12, ["wand","bow"], ["mail","silk"]],
};
const armaments = {
  greatsword: ["Greatsword","Crit cleaves one other foe for 55% of the critical hit.",0],
  maul: ["Great maul","−2 initiative. Wind up on turn 1, strike one foe for 240% with +45 penetration on turn 2. Jab for 65% during one recovery turn.",-2],
  blade: ["Twin blades","+2 initiative, +8% crit. Basics deal 92%.",2],
  shield: ["Shield mace","−1 initiative, +15 percentage points to block. Basics deal 90% and repair 2 personal Guard.",-1],
  staff: ["Ash staff","75% basic damage. +20% skill power on scaling effects.",0],
  wand: ["Ridge wand","+1 initiative. Full-strength single-target basics and normal spell recovery.",1],
  orb: ["Watch orb","85% basic damage. Each basic grants you 15% of maximum Guard as Barrier.",0],
  bow: ["Longbow","Single target. Basics gain 10 penetration. Crossfire can hit four foes.",0],
  mail: ["Ridge mail","Medium armor weighs 3. It has no effect on Armor or initiative.",0],
  silk: ["Scout leathers","Light armor weighs 1. Lose 1 Armor, gain 3 initiative and evade 8% of ordinary strikes.",3],
  plate: ["Tower plate","Heavy armor weighs 6. Gain 2 Armor and lose 4 initiative. The plate gives no evasion.",-4],
  lockpicks: ["Lockpicks","A Ranger can open the goblins’ chest without setting off the trap.",0],
  clasp: ["March clasp","Standard issue. Gives no bonus.",0],
  feather: ["Kestrel pin","Gain 2 initiative.",2],
  lens: ["Amber lens","+5% critical chance on basic attacks.",0],
  seal: ["Vigil seal","Start each encounter with a Barrier worth 20% of maximum Guard.",0],
};
const passivePairs = {
  vanguard: [["Battle rhythm","+6 Fury on a damaging basic."],["Hold fast","+1 Armor and +5 percentage points to block."]],
  warden: [["Early watch","+3 initiative."],["Stonework","+12% maximum Guard."]],
  arcanist: [["Kindling","Fireball deals 300% instead of 260%."],["Spellweave","Star veil grants 55% of maximum Guard instead of 40%. Barrier still caps at 60%."]],
  medic: [["Steady hands","+4 percentage points of healing bonus."],["Rapid aid","+3 initiative."]],
  ranger: [["Hawk eye","+12 penetration."],["Trailblazer","+3 initiative."]],
  duelist: [["Fine edge","+8% critical chance."],["Footwork","+6% ordinary strike evasion."]],
  cantor: [["Overture","+3 initiative."],["Encore","+6 Harmony on a basic."]],
  alchemist: [["Catalyst","+6 Reagents on a basic."],["Field tonic","+4 percentage points of healing bonus."]],
};
// id, name, cost, cooldown (subsequent activations skipped), unlock level, effect
const techniques = {
  spin: ["Whirlwind",25,2,2,"Spin through every living foe for 100% weapon damage."],
  fire: ["Fireball",40,2,2,"Two turns. Blast all foes for 260% spell damage on the second."],
  barrier: ["Star veil",25,2,3,"Give all standing allies 40% of maximum Guard as a magical Barrier."],
  brace: ["Cover",40,1,2,"Repair 60% Guard for the ally with the least Guard remaining."],
  mend: ["First aid",40,1,2,"Heal the most injured ally for 14% HP plus healing bonuses."],
  drain: ["Disrupt",35,1,2,"Hit for 80% and drain 40 Energy from the most charged foe. Focus overrides."],
  pierce: ["Piercing strike",50,1,3,"Hit one foe for 150%, ignoring Armor and block."],
  fan: ["Crossfire",55,2,4,"Strike up to three foes for 90% each."],
  rallying: ["Cadence",50,2,3,"Give other standing allies 24 resource, excluding Mana."],
  venom: ["Nightshade",45,1,3,"Strike one foe for 80% and Poison it for three rounds."],
  weaken: ["Dampen",40,1,6,"Hit for 100% and Weaken the target for two attacks."],
  shelter: ["Sanctuary",60,2,6,"Restore 30% Guard to all standing allies."],
};
const skillSchools = {
  warden:["brace","pierce","fan","weaken"], arcanist:["fire","barrier","fan","weaken"],
  medic:["mend","rallying","venom","shelter"], ranger:["drain","pierce","fan","weaken"],
  duelist:["drain","pierce","fan","weaken"], cantor:["brace","rallying","mend","shelter"],
  alchemist:["mend","venom","fan","weaken"],
};
const schoolUnlockLevels = [2, 3, 4, 6];
function skillBook(id, player) {
  if (id==="vanguard") return abilityDefinitions.map(a=>a.id==="whirlwind"
    ? {id:a.id,data:techniques.spin}
    : {id:a.id,data:[a.name,a.furyCost ?? 100,0,a.unlockLevel,getAutomatedDoctrineDescription(a)]});
  const base=partyRoleById.get(id);
  const main=[base.skill,id==="arcanist"?25:100,0,1,getSpecialization(id,player).description];
  return [{id:"signature",data:main}, ...skillSchools[id].map((key,i)=>{
    const data=[...techniques[key]];
    data[3]=schoolUnlockLevels[i];
    if(id==="arcanist") {
      if(key==="fan" || key==="weaken") data[1]=20;
      if(key==="fire" && player.training?.[id]?.passive===0) data[4]=data[4].replace("260","300");
      if(key==="barrier" && player.training?.[id]?.passive===1) data[4]=data[4].replace("40","55");
    }
    if(key==="fan" && ["bow"].includes(player.training?.[id]?.weapon || trainedRoles[id][1][0]))data[4]="Strike up to four foes for 90% each.";
    return {id:key,data};
  })];
}
function accessoryChoices(id) {
  return id === "ranger" ? ["feather","lens","seal","lockpicks"] : ["feather","lens","seal"];
}
function heroBuild(id,player) {
  const [,weapons,armor]=trainedRoles[id];
  const raw=player.training?.[id] || {};
  const book=skillBook(id,player);
  const choices=book.filter(s=>s.data[3]<=player.level);
  const equipped=id==="vanguard"?player.equippedAbilities:raw.skills;
  const skills=Array.isArray(equipped)?[...new Set(equipped)].filter(k=>choices.some(s=>s.id===k)).slice(0,4):["signature"];
  return {
    weapon:weapons.includes(raw.weapon)?raw.weapon:weapons[0],
    armor:armor.includes(raw.armor)?raw.armor:armor[0],
    charm:player.level>=3 && accessoryChoices(id).includes(raw.charm)?raw.charm:"clasp",
    passive:player.level>=2 && [0,1].includes(raw.passive)?raw.passive:null,
    skills, assist:raw.assist===true,
  };
}
function trainMember(hero,player,saved) {
  const id=hero.id;
  const b=heroBuild(id,player);
  const has=(roles,n)=>roles.includes(id)&&b.passive===n;
  hero.initiative=trainedRoles[id][0]+[b.weapon,b.armor,b.charm].reduce((n,k)=>n+armaments[k][2],0)
    +(has(["warden","cantor"],0)||has(["ranger","medic"],1)?3:0);
  hero.weapon=b.weapon;
  hero.blockChance=Math.min(95,BASE_GUARD_CHANCE+(b.weapon==="shield"?15:0)+(has(["vanguard"],1)?5:0));
  hero.armor=Math.max(0,hero.armor+(b.armor==="plate"?2:b.armor==="silk"?-1:0)+(has(["vanguard"],1)?1:0));
  hero.evasion=(b.armor==="silk"?8:0)+(has(["duelist"],1)?6:0);
  hero.criticalChance=Math.min(.65,hero.criticalChance+(b.weapon==="blade"?.08:0)+(b.charm==="lens"?.05:0)+(has(["duelist"],0)?.08:0));
  hero.armorPenetration=Math.min(100,hero.armorPenetration+(has(["ranger"],0)?12:0));
  if(b.weapon==="staff") hero.skillPower*=1.20;
  if(has(["medic"],0)||has(["alchemist"],1)) hero.healingBonus+=.04;
  if(has(["warden"],1)) {
    hero.maxShield=Math.ceil(hero.maxShield*1.12);
    hero.shield=saved?clamp(toSafeInteger(saved.shield,0),0,hero.maxShield):hero.maxShield;
  }
  // Never expand the healable amount on a reload. Another healer may have passed the starting health,
  // so it can be lower than HP. A legacy fight starts tracking now.
  hero.entryHp=clamp(toSafeInteger(saved?.entryHp,hero.hp),0,hero.maxHp);
  hero.maxBarrier=Math.ceil(hero.maxShield*.6);
  hero.barrier=clamp(toSafeInteger(saved?.barrier,0),0,hero.maxBarrier);
  hero.cooldowns={};
  for(const key of [...b.skills,"basic"]) {
    const n=clamp(toSafeInteger(saved?.cooldowns?.[key],0),0,2);
    if(n) hero.cooldowns[key]=n;
  }
  hero.casting=(saved?.casting==="fire" && b.skills.includes("fire") || saved?.casting==="basic" && b.weapon==="maul")?saved.casting:null;
  hero.order=null;
  if(!hero.casting && (saved?.order==="basic" || availableSkill(hero,saved?.order,player,null))) hero.order=saved.order;
  return hero;
}
function initiativeOf(actor) {
  if(partyRoleById.has(actor.id) && !actor.combatId) return actor.initiative ?? 10;
  // Look up the authored base even for snapshots predating enemy initiative.
  const base = enemyById.get(actor.id)?.initiative ?? (actor.boss ? 12 : 9);
  return base + (actor.eliteTraitId ? 2 : 0);
}
const actorKey = actor => actor.combatId || actor.id;
function hasActed(run, actor) {
  return !!run.partialRound?.acted.includes(actorKey(actor));
}
function actionOrder(run) {
  // Stable ties favor heroes, then formation order. Never sort the live arrays.
  return [...run.party,...run.currentEnemies].filter(h=>h.hp>0 && !hasActed(run,h)).sort((a,b)=>initiativeOf(b)-initiativeOf(a));
}
function availableSkill(h,key,player=app.state.player,party=patrolAllies(app.state.run)) {
  if(!key || h.hp<=0 || h.casting || h.cooldowns?.[key] || (h.id==="arcanist" && h.spellRecovery)) return null;
  if(!heroBuild(h.id,player).skills.includes(key))return null;
  const data=skillBook(h.id,player).find(s=>s.id===key)?.data;
  if(h.id==="medic" && (key==="signature" || key==="mend")) {
    // Hydration validates the stored order before the other heroes are available.
    const treatment=party && medicTreatment(party);
    if(party && !treatment)return null;
    if(key==="signature")return h.energy>=(treatment?.cost ?? 78)?data:null;
  }
  return data && h.energy>=data[1]?data:null;
}
function openingBarrier(hero, player) {
  return heroBuild(hero.id, player).charm === "seal" ? Math.ceil(hero.maxShield * .2) : 0;
}
function resetEncounterOrders(run) {
  delete run.partialRound;
  delete run.focusEnemyId;
  delete run.focusBasics;
  for(const hero of run.party) {
    hero.casting=hero.order=null;
    hero.cooldowns={};
    hero.barrier=openingBarrier(hero, app.state.player);
  }
}
function giveBarrier(hero,fraction,report) {
  if(hero.barrier>=hero.maxBarrier)return;
  if(!report.hexBlocked && previousHex(app.state.run)===hero.id){
    report.hexBlocked=true;
    report.highlight="Glass Hex blocked "+hero.name+"’s Barrier";
    return;
  }
  hero.barrier=Math.min(hero.maxBarrier,hero.barrier+Math.ceil(hero.maxShield*fraction));
}


const achievementDefinitions = expansionContent.achievements || [];
const boonDefinitions = expansionContent.boons || [];
const eliteTraitDefinitions = expansionContent.eliteTraits || [];
const specialistEventDefinitions = expansionContent.specialistEvents || [];
const boardJobs = [
  { id: "courier", name: "Missing courier", target: "the courier", opening: "wall", foes: 2, escort: 2, gold: 75, supplies: 3,
    story: "A riderless mare came home carrying an empty mailbag." },
  { id: "convoy", name: "Night convoy", target: "the drivers", opening: "ambush", foes: 4, escort: 4, gold: 125, supplies: 5,
    story: "Two drivers took the night road. Their lanterns are still burning by the ditch." }
];
const boardTrail = {
  id: "cut-traces", name: "Cut traces", scheduled: true,
  text: "Someone cut the harness and dragged it off the road. A trail of brass buckles leads into an ambush.",
  choices: [
    { id: "follow", label: "Follow the trail", detail: "Fight head on. No cost.", effects: {} },
    { id: "trap", label: "Set a trap", detail: "Ambush the guards.", effects: {} },
    { id: "dress", label: "Bind wounds", detail: "Treat a standing hero before the fight.", effects: {} }
  ]
};
const mercenaryPost = {
  id: "mercenary-post", name: "Mercenary post", scheduled: true,
  text: "A sentry taps three gaps on the duty roster. “Three fights on this road and I can send my crew home.”",
  choices: [
    { id: "watch", label: "Stand watch", detail: "Take the pay in gold.", effects: {} },
    { id: "haul", label: "Guard the stores", detail: "Take a share of the cargo.", effects: {} },
    { id: "pass", label: "Pass through", detail: "Fight without a contract.", effects: {} }
  ]
};
const pilgrimCamp = {
  id: "pilgrim-camp", name: "Pilgrim camp", scheduled: true,
  text: "Six pilgrims share one lantern. The youngest has a splint on her leg and a stick in her fist.",
  choices: [
    { id: "shield", label: "Walk them out", detail: "Win two fights and keep the pilgrims alive.", effects: {} },
    { id: "pass", label: "Point them home", detail: "Fight without a contract.", effects: {} }
  ]
};
const bountyPost = {
  id: "bounty-post", name: "Bounty post", scheduled: true,
  text: "The wanted sheet is still wet. Whoever nailed it up left at a run.",
  choices: [
    { id: "bounty", label: "Take the bounty", detail: "Fight two elites now.", effects: {} },
    { id: "pass", label: "Leave the sheet", detail: "Fight without a contract.", effects: {} }
  ]
};
const supplyRelay = {
  id: "supply-relay", name: "Supply relay", scheduled: true,
  text: "A mule has gone lame under a load meant for the next camp down.",
  choices: [
    { id: "carry", label: "Take the satchel", detail: "Win one fight on a deeper level.", effects: {} },
    { id: "pass", label: "Leave the load", detail: "Fight without a contract.", effects: {} }
  ]
};
// Road stops take turns, so repeat patrols meet different work. A relay waits
// until its load is delivered. Every stop can be declined.
const roadStops = [mercenaryPost, pilgrimCamp, bountyPost, supplyRelay];

// D57. The six pilgrims travel as one unit beside the party. They live in run.post, never in run.party,
// so party power, group sizes, turn order and every "everyone standing" check keep ignoring them.
const PILGRIMS = "pilgrims";
const pilgrimRules = {
  health: { "verdant-woods": 60, "frostpeak-bastion": 60, "sunscar-wastes": 75, "astral-archive": 75 },
  guard: 0.25, untreated: 5 / 6, wins: 2, low: 0.35,
};
function createPilgrims(run, saved = null, treated = true) {
  const maxHp = pilgrimRules.health[run.regionId];
  const maxShield = Math.round(maxHp * pilgrimRules.guard);
  const maxBarrier = Math.ceil(maxShield * .6);
  const number = (key, fallback, low, high) => clamp(toSafeInteger(saved?.[key], fallback), low, high);
  const hp = saved ? number("hp", maxHp, 1, maxHp) : treated ? maxHp : Math.round(maxHp * pilgrimRules.untreated);
  return { id: PILGRIMS, name: "Pilgrims", hp, maxHp, shield: number("shield", maxShield, 0, maxShield), maxShield,
    barrier: number("barrier", 0, 0, maxBarrier), maxBarrier, entryHp: number("entryHp", hp, 0, maxHp),
    armor: 0, energy: 0, maxEnergy: 0, blockChance: BASE_GUARD_CHANCE };
}
function pilgrimJobOpen(run) { return run.post?.kind === "shield" && !run.post.done; }
// They walk with the squad between fights, but wait behind on the boss level and during a Scavenge.
function pilgrimsHere(run) {
  const unit = pilgrimJobOpen(run) ? run.post.pilgrims : null;
  return unit?.hp > 0 && !run.scavenging && run.floor < getRegionDepthCount(run.regionId) ? unit : null;
}
// Everyone a hero can protect or treat. Use run.party for anything that means heroes.
function patrolAllies(run) {
  const unit = pilgrimsHere(run);
  return unit ? [...run.party, unit] : run.party;
}
// The slowest foe that is not a boss goes for the pilgrims. Read from the state at the start of the round,
// which a half-finished round already stores, so a reload between moves cannot change it.
function pilgrimMark(run) {
  if (!pilgrimsHere(run)) return null;
  const caster = planEnemySkill(run)?.caster;
  const began = foe => run.partialRound?.opening.find(entry => entry.key === actorKey(foe))?.hp ?? foe.hp;
  return run.currentEnemies.filter(foe => !foe.boss && foe !== caster && began(foe) > 0)
    .reduce((slowest, foe) => !slowest || initiativeOf(foe) <= initiativeOf(slowest) ? foe : slowest, null);
}
// The marked foe while its blow is still to come.
function pilgrimThreat(run) {
  const mark = pilgrimMark(run);
  return mark?.hp > 0 && !hasActed(run, mark) ? mark : null;
}
const pilgrimHealth = unit => `${unit.hp}/${unit.maxHp}`;
const pilgrimTag = '<i class="pil-tag" aria-hidden="true">P</i>';
function squadBoon(ally, key) { return ally.id === PILGRIMS ? 0 : getRunBoonValue(key); }
// At zero health they die and the job ends unpaid. The fight goes on.
function settlePilgrims(run) {
  const { post } = run;
  if (!pilgrimJobOpen(run) || !post.pilgrims || post.pilgrims.hp > 0) return false;
  delete post.pilgrims;
  Object.assign(post, { done: "failed", fallen: true, doneAt: run.patrolWins });
  // The same step can also bring down the last foe or the last hero.
  const goesOn = run.party.some(hero => hero.hp > 0) && run.currentEnemies.some(foe => foe.hp > 0);
  autoNotice = "The pilgrims have died." + (goesOn ? " The fight goes on." : "");
  app.state.log.push(autoNotice);
  return true;
}
const expeditionEventDefinitions = [...(expansionContent.events || []), ...specialistEventDefinitions, boardTrail, ...roadStops];
const astralLawDefinitions = expansionContent.laws || [];
const regionalQuestDefinitions = expansionContent.quests || [];
const regionalEnemyDefinitions = expansionContent.enemies || [];
const regionalItemDefinitions = expansionContent.items || [];
const regionalRecipeDefinitions = expansionContent.recipes || [];
const regionDefinitions = expansionContent.regions || [];
const equipmentSetDefinitions = expansionContent.sets || [];
const SCENE_LOGICAL_HEIGHT = 360;
const sceneAssetSources = {
  camp: "assets/scenes/ridge-terraces.png",
  "floor-1": "assets/scenes/floor-1.png",
  "floor-2": "assets/scenes/floor-2.png",
  "floor-3": "assets/scenes/floor-3.png",
  "floor-4": "assets/scenes/floor-4.png",
  ...Object.fromEntries(
    regionDefinitions.flatMap((region) =>
      Object.entries(region.sceneByDepth || {}).map(([depth, source]) => [`${region.id}-${depth}`, source])
    )
  ),
};
const sceneAssets = new Map();
const combatantAssetSources = {
  ...Object.fromEntries(partyRoleTemplates.map(({ id }) => [
    `alt:${id}`, founderIds.includes(id) ? "assets/art/founders-alt.png" : "assets/art/recruits-alt.png",
  ])),
  fighter: "assets/art/fighter.png",
  "fighter:arms": "assets/art/fighter-builds.png",
  "fighter:fury": "assets/art/fighter-builds.png",
  ...Object.fromEntries(
    Object.entries(partyPortraitSources).map(([id, source]) => [`party:${id}`, source])
  ),
  // A small hooded sentry with a hooked iron pick. Shared by the cards, Codex and field.
  "Cave Goblin": "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="168" height="176" viewBox="0 0 42 44" shape-rendering="crispEdges">
    <path fill="#161622" d="M7 42v-4h3v-5H6v-7h3v-4h3v-3H8v-4H5V9l7 2V6h4V3h7V1h7v4h-3v4h3v3l8-3v6h-3v4h-5v5h3v8h-5v6h3v4h-9v-5h-5v5z"/>
    <path fill="#593049" d="M11 14V9h3V6h4V4h9l-3 3 5 6-9-2zM9 31l6-12h10l5 11-5 5-8-2-5 2z"/>
    <path fill="#a84239" d="M12 12l4-5 8-2-5 5zM13 24l9 2 6-5-2 6-8 1z"/>
    <path fill="#658744" d="M7 12l7 3 5-3 9 3 8-3-5 6-4-1-3 6h-9l-3-6zM8 27h5v4H8zM28 26h4v5h-4z"/>
    <path fill="#add364" d="M8 13l5 3-3-1zM14 15h8l-5 4h-5zM23 14l5 2-4 3-3-1zM8 27h4v2H8z"/>
    <path fill="#171427" d="M13 14l5 2-3 2-2-1zM20 16l6-2-2 4h-3zM15 20h9l-5 2z"/>
    <path fill="#ffdf87" d="M14 16h2v1h-2zM22 16h2v1h-2zM16 21v-2l2 2zM21 21l2-2v2zM17 29h4v3h-4z"/>
    <path fill="#352331" d="M11 29h6v3h-6zM21 29h6v3h-6zM9 40l7-5v5zM23 35l6 5h-6z"/>
    <path stroke="#231b2b" stroke-width="3" d="M11 37L4 20"/>
    <path stroke="#bd7041" d="M11 37L4 20"/>
    <path fill="#64819a" d="M0 25v-5l4-2 7 1 1 3H6l-4 5z"/><path fill="#c1e3e8" d="M0 22v-2l4-2 6 1-6 1z"/>
  </svg>`),
  "Moss Wolf": "assets/art/moss-wolf.png",
  "Bandit Scout": "assets/art/bandit-scout.png",
  "Crypt Spider": "assets/art/crypt-spider.png",
  "Ash Cultist": "assets/art/ash-cultist.png",
  "Gloom Knight": "assets/art/gloom-knight.png",
  "Wyvern Whelp": "assets/art/wyvern-whelp.png",
  "Wyvern Guardian": "assets/art/wyvern-guardian.png",
  ...Object.fromEntries(
    regionalEnemyDefinitions.filter((enemy) => enemy.artPath).map((enemy) => [enemy.name, enemy.artPath])
  ),
  ...heroArt.sources,
};
const combatantAssets = new Map();

// On raised blades, the original grip and hands stay in front of the equipped
// blade. Each outline follows the crossguard, in the same units as heroArt.
const bladeSockets = {
  "fighter:arms": { from: [10,34], to: [40,4], seam: [16,-1, 16,22, 14,26, 8,31, 10,32, 15.8,28.6, 13.1,34, 13,36, 15.6,37.7, 51,38] },
  "alt:arms": { from: [11,38], to: [39.5,5], seam: [16,-1, 15,28, 13,31, 8,35, 10,36, 16,32.5, 14,38, 16,39.5, 51,40] },
  "fighter:fury": { from: [29.4,35.7], to: [43.5,7], seam: [28,-1, 24,28, 28,32.3, 32,35, 51,35] },
  "alt:fury": { from: [31,30.3], to: [41,7.5], seam: [26,-1, 25,24, 28,27.5, 33,30, 51,30] },
  "alt:dancer": { from: [36,17.5], to: [28,1.8], seam: [22,-1, 29,13, 34,18, 39,16, 51,16] },
  "party:dancer": { from: [38,14.7], to: [30,1.8], seam: [24,-1, 30,13, 36,15, 40,13, 51,13] },
};
const bladeModels = new Map();

const enemyIntents = {
  quick: {
    label: "Quick Cut",
    icon: ">",
    tone: "quick",
    multiplier: 0.72,
    description: "A fast, lighter hit.",
  },
  strike: {
    label: "Measured Strike",
    icon: "!",
    tone: "strike",
    multiplier: 1,
    description: "A direct attack.",
  },
  heavy: {
    label: "Crushing Blow",
    icon: "!!",
    tone: "heavy",
    multiplier: 1.48,
    description: "High damage. Brace it.",
  },
  guard: {
    label: "Guarded Counter",
    icon: "[]",
    tone: "guard",
    multiplier: 0.64,
    description: "Halves Strike damage. Breaker pierces it.",
  },
  multi: {
    label: "Raking Flurry",
    icon: ">>",
    tone: "quick",
    type: "multi",
    hits: 2,
    multiplier: 0.58,
    description: "Two lighter hits. Armor reduces both hits.",
  },
  mend: {
    label: "Mend Wounds",
    icon: "+",
    tone: "guard",
    type: "heal",
    healPercent: 0.18,
    description: "Recovers health unless interrupted.",
  },
  enrage: {
    label: "Gather Fury",
    icon: "^",
    tone: "heavy",
    type: "buff",
    attackBuff: 0.18,
    description: "Sacrifices this attack to empower later blows.",
  },
  hex: {
    label: "Withering Hex",
    icon: "~",
    tone: "guard",
    type: "debuff",
    multiplier: 0.46,
    description: "Light damage and Frail for two turns.",
  },
};

const salvageValues = {
  Common: { gold: 8, materials: 1, ember: 0 },
  Uncommon: { gold: 15, materials: 2, ember: 0 },
  Rare: { gold: 28, materials: 3, ember: 1 },
  Epic: { gold: 45, materials: 4, ember: 2 },
};

const prologueChapters = [
  {
    "location": "The Frontier",
    "title": "Beyond the ridge",
    "text": "The Crown wants to extend the border beyond the ridge. The royal map shows a road through Verdant Woods. The last three grain wagons to take it turned back.",
    "note": "“Monsters on the road,” says the captain. “I can spare two guards. Any more and I leave the gate open. Can you get the grain through?”"
  },
  {
    "location": "Ridge Camp",
    "title": "Your royal warrant",
    "text": "At the hiring hall in Ridge Camp, a clerk opens a fresh page in the Company roll. You sign at the top. Every line below your name is blank.",
    "note": "The Crown gives you a royal warrant to hire adventurers, hunt monsters and protect the Frontier. You command the Company from camp."
  },
  {
    "location": "The Company roll",
    "title": "Gold and glory",
    "text": "The clerk hands you a magic tablet. “Send this with your patrol. It records each kill. After the fight, the treasury pays the bounty straight to camp.”",
    "note": "The Crown ranks Companies by glory, measured in total EXP. Every point counts, even after you gain a level."
  },
  {
    "location": "Verdant Woods",
    "title": "The first contract",
    "text": "The miller rolls a broken wagon wheel up to your desk. Three claw marks glow as you bring the tablet near. An old hunter recognizes the seal of the Wyvern’s Court, a council older than the Kingdom.",
    "note": "“I need the grain road open,” the miller says. “When can I send the next wagon?”"
  }
];

// The three border records open Astral. Older Companies keep every earned record.
const courtRecords = [
  {
    zone: "verdant-woods",
    title: "The grain road",
    consequence: "The first grain wagon reaches Ridge Camp. It carries enough to feed forty households.",
    story: "The first grain wagon reaches Ridge Camp before dawn. As the miller weighs out the last sack, a new line appears on your tablet, just below the bounty. “Road reopened. Witnesses, forty households.”"
  },
  {
    zone: "frostpeak-bastion",
    title: "The old oath",
    consequence: "The Castellan swore before the Court to guard the road from what sleeps below.",
    story: "The bolts on the inner gate slide home from the road side. Under the Castellan’s gauntlet you find an oath sworn before the Wyvern’s Court. “What sleeps below this mountain must never reach the road.”"
  },
  {
    zone: "sunscar-wastes",
    title: "Two signatures",
    consequence: "A treaty in glass binds humans and wyverns to protect every traveller on the road.",
    story: "A glassmaker holds a shard from the Devourer’s hoard to the sun. The words of a treaty fall across the workbench. “Whoever builds a road shall keep it safe for every traveller.” A thumbprint and a claw mark seal the glass."
  },
  {
    zone: "astral-archive",
    title: "The summons",
    consequence: "The Wyvern’s Court summons your Company to testify on the Crown’s border petition.",
    story: "You set the tablet on the Unwritten King’s desk beside the Crown’s petition for new borders. Three claw marks glow in the margin. Below them, a summons appears. “Let the Company that kept the road come forward and speak.”"
  }
];

const onboardingSteps = [
  {
    title: "Into the woods",
    text: "Defeat six foes across any number of patrols in Verdant Woods. Save 60 gold for a second bunk and 30 more for a new recruit.",
    points: [
      "Entry costs 25–50 Quest Energy. Each search or Hunt costs 1. Recover 200 per hour, even offline. Exit secures bonus XP.",
      "After a win, search for the way down or Hunt for extra materials. Every foe in a Hunt starts charged.",
      "Kills and Patrol Events earn XP. Exit keeps all bonus XP, Run keeps a quarter and defeat keeps only secure XP.",
    ],
  },
  {
    title: "Fight or run",
    text: "Fight next move plays one turn. Fight 1 round finishes the round. Heroes use Basic attack until you choose a skill or turn on Assist.",
    points: [
      "Armor reduces each hit. Barrier absorbs damage first. On a block, Guard absorbs what it can. Any damage left comes out of HP. A hero falls at zero HP.",
      "Focus directs single-target skills at one foe. Basic attacks follow for one round at no cost. Your orders and Focus survive a reload.",
      "Kill bounties go straight to camp. If you run, you keep 30% of each material and 30% of the coins you found. Defeat leaves you 10%. The game rounds each amount down separately.",
    ],
  },
  {
    title: "Prepare for the next patrol",
    text: "A short rest costs 2 Quest Energy. A long rest costs 10 and 1 Supply Kit. It revives fallen heroes. A deployed Warden adds four fights of Barrier. After a win, Scavenge for a chance to find another kit on this level.",
    points: [
      "Choose a passive at level 2, an accessory at level 3 and a class path at level 5. Field kits open new choices on patrol. Battle kits improve skills.",
      "Visit the Barracks to change your squad, the Training Hall to learn skills, the Market to trade and the Blacksmith to forge.",
      "Your squad’s power sets enemy strength when you enter a region. The deeper you go, the more likely you are to face two elites together.",
    ],
  },
];

const rarityOrder = ["Common", "Uncommon", "Rare", "Epic"];
const rarityColors = {
  Common: "rarity-common",
  Uncommon: "rarity-uncommon",
  Rare: "rarity-rare",
  Epic: "rarity-epic",
};

const equipmentSlots = ["weapon", "armor", "trinket"];
const gearStatLabels = { attack: "ATK", vitality: "VIT", agility: "AGI", intelligence: "INT", armorPenetration: "Armor Pen." };

const enemiesByFloor = [
  {
    floor: 1,
    enemies: [
      { id: "moss-wolf", name: "Moss Wolf", initiative: 16, hp: 30, attack: [5, 8], gold: [8, 12], materials: { hide: 1, iron: 0, fang: 0, ember: 0 }, color: "#95d5b2" },
      { id: "bandit-scout", name: "Bandit Scout", initiative: 16, hp: 34, attack: [6, 9], gold: [10, 14], materials: { hide: 0, iron: 1, fang: 0, ember: 0 }, color: "#ffbe0b" },
    ],
  },
  {
    floor: 2,
    enemies: [
      { id: "crypt-spider", name: "Crypt Spider", initiative: 9, hp: 40, attack: [7, 11], gold: [12, 18], materials: { hide: 1, iron: 1, fang: 0, ember: 0 }, color: "#90e0ef" },
      { id: "ash-cultist", name: "Ash Cultist", initiative: 9, hp: 44, attack: [8, 12], gold: [14, 19], materials: { hide: 0, iron: 2, fang: 0, ember: 0 }, color: "#ef476f" },
    ],
  },
  {
    floor: 3,
    enemies: [
      { id: "wyvern-whelp", name: "Wyvern Whelp", initiative: 9, hp: 56, attack: [10, 15], gold: [18, 26], materials: { hide: 1, iron: 2, fang: 1, ember: 0 }, color: "#74c69d" },
      { id: "gloom-knight", name: "Gloom Knight", initiative: 6, hp: 62, attack: [11, 16], gold: [20, 28], materials: { hide: 0, iron: 3, fang: 1, ember: 0 }, color: "#cdb4db" },
    ],
  },
  {
    floor: 4,
    enemies: [
      { id: "wyvern-guardian", name: "Wyvern Guardian", initiative: 12, hp: 94, attack: [14, 20], gold: [28, 38], materials: { hide: 0, iron: 3, fang: 2, ember: 1 }, color: "#ff7b00", boss: true,
        phase: { threshold: 0.5, name: "Broken Sky", attackMultiplier: 1.08, armor: 0 } },
    ],
  },
];

// These goblins guard the blocked cave and stay out of the regular patrol pool.
const caveGoblin = {
  id: "cave-goblin", name: "Cave Goblin", regionId: "verdant-woods", depths: [1, 2, 3],
  initiative: 13, hp: 22, attack: [4, 7], gold: [6, 10], materials: { iron: 1 }, color: "#9ac66d"
};
const caveGuard = { name: "Goblin sentries", roster: [caveGoblin.id, caveGoblin.id] };

const allEnemyDefinitions = [
  ...enemiesByFloor.flatMap((floor) => floor.enemies.map((enemy) => ({ ...enemy, regionId: "verdant-woods", depths: [floor.floor] }))),
  ...regionalEnemyDefinitions.map(enemy => ({ ...enemy })),
  caveGoblin,
];

const enemyParties = expansionContent.enemyParties;
// A fixed optional Hunt. Normal searches retain their depth-weighted pool.
const GLASS_WAGER_XP = 20;
const glassHunt = {
  name: "Glass Vow", opening: "wall", elite: true,
  roster: ["obsidian-juggernaut", "devourer-herald", "obsidian-juggernaut",
    "devourer-herald", "obsidian-juggernaut", "mirage-adept"],
};
function isGlassHuntFloor(run) {
  return run.regionId === "sunscar-wastes" && run.floor === 4;
}
const enemyById = new Map(allEnemyDefinitions.map(enemy => [enemy.id, enemy]));
// Include mixed patrols and boss escorts in the Codex and the save allowlist.
// Separate these from the native pools used for the boss and solo previews.
const formationPools = Object.fromEntries(Object.entries(enemyParties).map(([regionId, floors]) =>
  [regionId, floors.map((rows, index) => {
    const ids = new Set(rows.flatMap(row => row.roster));
    return [...ids].map(id => {
      const enemy = enemyById.get(id);
      if (!enemy || enemy.regionId !== regionId || enemy.boss) throw new Error("Invalid formation member " + id + " in " + regionId);
      enemy.depths = [...new Set([...enemy.depths, index + 1])].sort((a, b) => a - b);
      return enemy;
    });
  })]
));

// HP (current and maximum), spent Shields, downed status and temporary
// buffs never change power. Rate every equipped hero, including fallen allies.
function heroPower(hero) {
  const meanHit = (hero.attack[0] + hero.attack[1]) / 2;
  const offense = meanHit * (1 + hero.criticalChance * 0.5) * (1 + (hero.skillPower - 1) * 0.25) * (1 + (hero.armorPenetration || 0) / 1000);
  const defense = hero.maxShield + hero.armor * 4;
  return Math.round(Math.sqrt(offense * defense) * 10) / 10;
}

function partyPower(party) {
  // Preserve tenths so weapon penetration still contributes on a small squad.
  return Math.round(party.reduce((sum, hero) => sum + heroPower(hero), 0) * 10) / 10;
}

// The same squad earns the same power premium in every region. Applying it
// before rounding keeps small upgrades useful over a long patrol.
function powerReward(power = 0) {
  return 1 + power / (power + 204);
}

function bountyFactor(run) {
  return powerReward(run.partyPower) * (1 + BOUNTY_PER_DEPTH * (run.floor - 1));
}

// These reference parties match a starter squad and typical early regional gear.
// Sublinear scaling leaves most of each upgrade with the player.
// Director, 29 December 2026: late regions hit harder from level 3, bosses included.
const LATE_ATTACK = { regions: ["sunscar-wastes", "astral-archive"], floor: 3, scale: 1.15 };
const MAX_TEMPER = 10;
const regionPower = { "verdant-woods": 68, "frostpeak-bastion": 115, "sunscar-wastes": 165, "astral-archive": 225 };
function enemyStrength({ regionId, partyPower: power }) {
  const reference = regionPower[regionId] || regionPower["verdant-woods"];
  const ratio = (power || reference) / reference;
  // Blend with the regional base so even a solo upgrade moves the curve
  // smoothly. HP and Attack both grow more slowly than equipped power.
  const blended = (1 + ratio) / 2;
  return { hp: Math.sqrt(blended), attack: blended ** 0.32 };
}

function enemyStrengthText(regionId, power) {
  const stats = enemyStrength({ regionId, partyPower: power });
  return `Party power ${power} · Foes at ${Math.round(stats.hp * 100)}% base HP and ${Math.round(stats.attack * 100)}% Attack${LATE_ATTACK.regions.includes(regionId) ? `, +${Math.round((LATE_ATTACK.scale - 1) * 100)}% from Level ${LATE_ATTACK.floor}` : ""} · Kill and depth bonuses, bounties ×${powerReward(power).toFixed(2)}`;
}

function elitePairChance(floor) {
  return clamp((floor - 1) * 12, 0, 60);
}

// Some elite groups name their own traits and can hold a single elite, such as Royal guard.
function eliteGroupLabel(regionId, floor) {
  const fixed = enemyParties[regionId]?.[floor - 1]?.some(group => group.elite && group.traits?.length === 1);
  return fixed ? "elite group (one or two elites)" : "elite pair";
}

const formationTactics = {
  normal: () => "Watch the enemy Energy bars.",
  guard: blockingAdvice,
  rush: lead => `${lead.name} starts one strike from full charge.`,
  wall: (lead, run) => run.currentEnemies.some(foe => foe.eliteTraitId === "brutal")
    ? "Ironbound guards. Watch the Brutal attacker." : `${lead.name} is Ironbound. It has extra HP and Armor.`,
  ambush: () => "Brutal and Cunning start one hit from full charge.",
};

// Keep the original encounter name after casualties and on reload. The saved
// formation describes the opening, which can be shared by different rosters.
function enemyPartyName(run) {
  const foes = getActiveCombatEnemies(run);
  if (!foes.length) return "";
  if (foes.length === 1) return foes[0].name;
  if (run.enemyParty === glassHunt.name) return glassHunt.name;
  const key = lineupKey([...new Set(foes.map(foe => foe.id))]);
  return expansionContent.enemyPartyNames[key] || run.enemyParty || "Enemy Patrol";
}

function blockingAdvice(lead, run, player) {
  const warning = `${lead.name} blocks. Ordinary hits are halved.`;
  // Foes roll a new intent after acting. Only recommend a bypass that can land first.
  for (const hero of run.party) {
    if (hero.hp <= 0 || initiativeOf(hero) < initiativeOf(lead)) continue;
    const skills = hero.id === "vanguard" ? ["shield-bash", "sunder", "reckoning"] : ["pierce"];
    for (const key of skills) {
      if (key === "reckoning" && hero.hp > hero.maxHp * 0.3) continue;
      // First-round saves rebuild this advice before app has been initialized.
      const skill = availableSkill(hero, key, player, run.party);
      if (skill) return `${warning} ${skill[0]} can bypass the block.`;
    }
  }
  const alternative = getActiveCombatEnemies(run).some(foe =>
    foe !== lead && foe.hp > 0 && getEnemyIntent(foe).tone !== "guard");
  return warning + (alternative ? " Focus an unblocked foe." : " Check the forecast before attacking.");
}

function encounterTactic(run, player = app.state.player) {
  const group = enemyParties[run.regionId]?.[run.floor - 1]?.find(row => row.name === run.enemyParty);
  const title = (group?.elite && !group.traits ? "Elite pair · " : "") + enemyPartyName(run);
  // The law's name alone does not say that foes now hit harder.
  const law = run.turn === 1 && getActiveAstralLaw(run)?.note;
  const lawNote = law ? ` · ${law}` : "";
  if (run.huntMaterial) return title + lawNote + (run.enemyParty === glassHunt.name ? " · Glass Hex in round 2." : "") + " · All foes start charged.";
  if (!group || run.turn > 1) return title;
  const lead = getActiveCombatEnemies(run).find(foe => !foe.boss && foe.hp > 0);
  if (!lead || (group.opening === "guard" && getEnemyIntent(lead).tone !== "guard")) return title + lawNote;
  return title + lawNote + " · " + formationTactics[group.opening](lead, run, player);
}

function lineupKey(ids) {
  return [...ids].sort().join(",");
}

function formationMembers(group, count) {
  return Array.from({ length: count }, (_, i) => group.roster[i % group.roster.length]);
}

function chooseEnemyParty(run, count) {
  if (!count) return null;
  const formations = enemyParties[run.regionId][run.floor - 1];
  const chance = elitePairChance(run.floor);
  const elite = count >= 2 && chance > 0 && Math.random() * 100 < chance;
  const candidates = formations.filter(row => row.elite === elite);
  // Avoid repeats by actual species and counts, even when the order differs.
  // Do this after the danger roll so recent battles never change its odds.
  const history = app.state.world.recentParties[run.regionId] || [];
  let choices = candidates;
  for (const previous of history) {
    const remaining = choices.filter(row => lineupKey(formationMembers(row, count)) !== previous);
    if (remaining.length) choices = remaining;
  }
  const chosen = choices[randomBetween(0, choices.length - 1)];
  const ids = formationMembers(chosen, count);
  app.state.world.recentParties[run.regionId] = [lineupKey(ids), ...history.slice(0, 1)];
  return chosen;
}

function rollEnemyParty(run, count, bossFight, fixedGroup = null) {
  const slots = count - Number(bossFight);
  const group = fixedGroup || chooseEnemyParty(run, slots);
  if (fixedGroup) {
    const history = app.state.world.recentParties[run.regionId] || [];
    app.state.world.recentParties[run.regionId] = [lineupKey(group.roster), ...history.slice(0, 1)];
  }
  run.enemyParty = group?.name || null;
  const foes = bossFight ? [rollEnemy(run.floor, run)] : [];
  if (!group) return foes;
  const traits = group.traits || (group.opening === "wall" ? ["armored", "brutal"]
    : group.opening === "ambush" ? ["brutal", "cunning"] : []);
  // A guaranteed pair already satisfies a one-fight elite omen.
  if (group.elite) run.eliteChanceBonus = 0;
  for (const [i, id] of formationMembers(group, slots).entries()) {
    const template = enemyById.get(id);
    const allowRoll = !group.elite && (!bossFight || i < 2);
    const foe = createScaledEnemy(template, run.floor, run, traits[i], allowRoll);
    foe.intent = i === 0 && ["guard", "wall"].includes(group.opening)
      ? "guard" : rollEnemyIntent(foe, null, run.floor);
    if ((i === 0 && group.opening === "rush") || (i < 2 && group.opening === "ambush")) foe.energy = 82;
    foes.push(foe);
  }
  return foes;
}

const lootTable = [
  { id: "rustblade", name: "Rustblade", slot: "weapon", rarity: "Common", attack: 3, vitality: 0, agility: 0, intelligence: 0 },
  { id: "ironblade", name: "Ironblade", slot: "weapon", rarity: "Uncommon", attack: 5, vitality: 1, agility: 0, intelligence: 0 },
  { id: "wyvern-edge", name: "Wyvern Edge", slot: "weapon", rarity: "Rare", attack: 8, vitality: 1, agility: 1, intelligence: 0 },
  { id: "brigandine", name: "Brigandine", slot: "armor", rarity: "Common", attack: 0, vitality: 4, agility: 0, intelligence: 0 },
  { id: "wardplate", name: "Wardplate", slot: "armor", rarity: "Uncommon", attack: 0, vitality: 7, agility: 0, intelligence: 0 },
  { id: "guardian-mail", name: "Guardian Mail", slot: "armor", rarity: "Rare", attack: 1, vitality: 10, agility: 0, intelligence: 0 },
  { id: "lucky-charm", name: "Lucky Charm", slot: "trinket", rarity: "Common", attack: 1, vitality: 0, agility: 1, intelligence: 0 },
  { id: "war-band", name: "War Band", slot: "trinket", rarity: "Uncommon", attack: 2, vitality: 1, agility: 1, intelligence: 0 },
  { id: "hero-signet", name: "Hero Signet", slot: "trinket", rarity: "Rare", attack: 2, vitality: 2, agility: 2, intelligence: 0 },
  ...regionalItemDefinitions,
].map(item => ({
  ...item,
  armorPenetration: item.slot === "weapon" ? { Common: 0, Uncommon: 10, Rare: 20, Epic: 30 }[item.rarity] || 0 : 0,
}));

const regionalIngredients = {
  "verdant-woods": "ember", "frostpeak-bastion": "rime",
  "sunscar-wastes": "sunshard", "astral-archive": "voidink",
};

const craftingRecipes = [
  {
    id: "forge-ironblade",
    name: "Forge Ironblade",
    description: "Wrap the hilt in hide and fit an iron blade.",
    costGold: 45,
    materials: { iron: 3, hide: 1, fang: 0, ember: 0 },
    createItemId: "ironblade",
  },
  {
    id: "forge-wardplate",
    name: "Forge Wardplate",
    description: "Rivet iron plates to a double layer of hide.",
    costGold: 60,
    materials: { iron: 3, hide: 2, fang: 0, ember: 0 },
    createItemId: "wardplate",
  },
  {
    id: "forge-war-band",
    name: "Forge War Band",
    description: "Set a fang in a band of iron.",
    costGold: 40,
    materials: { iron: 2, hide: 0, fang: 1, ember: 0 },
    createItemId: "war-band",
  },
  ...regionalRecipeDefinitions,
];

// Keep authored costs. Supply a forge path for every other former drop.
for (const item of lootTable) {
  if (craftingRecipes.some(recipe => recipe.createItemId === item.id)) continue;
  const region = item.regionId || "verdant-woods";
  const rank = rarityOrder.indexOf(item.rarity);
  const ingredient = regionalIngredients[region];
  const materials = item.slot === "weapon" ? { iron: 2 + rank * 2 }
    : item.slot === "armor" ? { hide: 2 + rank, iron: 1 + rank }
    : { fang: 1 + rank };
  if (rank || item.regionId) materials[ingredient] = [1, 3, 5, 9][rank];
  craftingRecipes.push({
    id: `forge-${item.id}`, name: `Forge ${item.name}`, createItemId: item.id,
    description: `${item.rarity} ${item.slot} · Crafted at camp.`, materials,
    costGold: [25, 85, 145, 285][rank], unlockRegionId: region,
    unlockRenown: rank === 3 ? 15 : 0,
  });
}

const talentDefinitions = [
  {
    id: "brutality",
    name: "Brutality",
    maxRank: 2,
    description: "Practice cutting through a straw target in one stroke.",
    effect: "Gain +2 attack per rank.",
  },
  {
    id: "bulwark",
    name: "Bulwark",
    maxRank: 2,
    description: "Turn a shoulder so the blow glances off your armor.",
    effect: "Add 1 Armor before class modifiers per rank.",
  },
  {
    id: "scavenger",
    name: "Scavenger",
    maxRank: 2,
    description: "Check the lining of a purse and the stitching on a hide.",
    effect: "Gain +10% battle gold and +1 extra material on wins per rank.",
  },
  {
    id: "precision",
    name: "Precision",
    maxRank: 3,
    description: "Aim for the gap where two plates meet.",
    effect: "Gain +4% critical chance per rank.",
  },
  {
    id: "field-medicine",
    name: "Field Medicine",
    maxRank: 3,
    description: "Teach the squad to dress a wound on the march.",
    effect: "Medic skills heal +5% and rests restore an extra 0.5% HP (short) or 3% HP (long) per rank.",
  },
  {
    id: "adrenaline",
    name: "Adrenaline",
    maxRank: 2,
    description: "Warm up at camp so the squad can use skills sooner.",
    effect: "Start with +12 class resource per rank. Mana already starts full.",
  },
  {
    id: "executioner",
    name: "Executioner",
    maxRank: 2,
    description: "Watch for a wounded foe to drop its guard.",
    effect: "Deal +15% damage per rank below 35% enemy HP.",
  },
  {
    id: "pathfinder",
    name: "Pathfinder",
    maxRank: 2,
    description: "Follow cart tracks to caches off the main road.",
    effect: "Each rank gives you one extra material per cache and 15% more Event gold. It also raises the chance of bonus materials by 4 percentage points.",
  },
  {
    id: "warden",
    name: "Warden",
    maxRank: 2,
    description: "Drill the squad in locking shields and closing gaps.",
    effect: "Increase squad Guard and Guard recovery by 8% per rank.",
  },
];

const questTemplates = [
  {
    id: "kill-count",
    name: "Cull the Verge",
    description: "The millers need the grain road open. Defeat 6 enemies across any number of patrols. Ordinary kills count even if you run or fall.",
    type: "kills",
    target: 6,
    rewardGold: 35,
    rewardMaterials: { hide: 1, iron: 1, fang: 0, ember: 0 },
  },
  {
    id: "deep-delve",
    name: "Into the Dark",
    description: "Follow the trail to Dungeon Level 3 in a single patrol.",
    type: "floor",
    target: 3,
    rewardGold: 45,
    rewardMaterials: { hide: 0, iron: 2, fang: 1, ember: 0 },
  },
  {
    id: "forge-duty",
    name: "Forge Duty",
    description: "Forge 2 items at the Blacksmith in camp.",
    type: "crafts",
    target: 2,
    rewardGold: 30,
    rewardMaterials: { hide: 0, iron: 1, fang: 1, ember: 0 },
  },
  {
    id: "verdant-guardian",
    name: "Open the Grain Road",
    description: "Defeat the Wyvern Guardian and its escorts in Verdant Woods, then return victorious.",
    type: "clears",
    target: 1,
    regionId: "verdant-woods",
    rewardGold: 45,
    rewardMaterials: { hide: 0, iron: 3, fang: 1, ember: 0 },
  },
  ...regionalQuestDefinitions,
];

validateContentRegistries();

let startupSaveNotice = "";
let hasJourney = false;
let storyPage = 0;
let storyReplay = false;
let startingParty = null;
let storageUnavailable = false;
// undefined means the initial read failed. Never assume that slot is empty.
let lastStoredSave;
let protectedSave = null;
let recoveryCopy = null;
const sidebarPanelTitles = {
  patrol: "Patrol",
  fighter: "Squad",
  forge: "Camp",
  quests: "Journal",
  system: "Options",
};
let resetSaveArmed = false;
let salvageArmedItemId = null;
let inventorySlotFilter = "all";
let gearTarget = null;
let forgeList = null;
// Benching or swapping by hand means the player chose to patrol alone. Not saved.
let soloByChoice = false;
let formationSlot = 0;
// The drill lives outside the saved Company. Keep the controls available while the player reads.
const combatLessons = [
  ["Read the order", "#loanThreats .move-queue, #loanThreats .initiative-line", "Higher Initiative acts first, from left to right. Heroes win ties. Try Fight next move to watch one turn."],
  ["Pick a target", "#loanThreats .enemy-roster", "Select a foe to focus your attacks. The number beside a name tells identical enemies apart. A foe at zero HP loses its turn."],
  ["Read the bars", "#loanField .party-roster", "Striped sections show how much protection and HP you might lose. A critical hit, a dodge or a kill before the enemy acts can change that estimate."],
  ["Survive a hit", "#loanField .party-roster", "Armor reduces a hit. A magical Barrier absorbs damage first. Physical Guard can then block damage. If the block fails, the hit reaches HP. Penetration ignores some Armor."],
  ["Give an order", "#loanField .party-roster", "Select a hero to see their skills. Basic attack saves their resource. Choose an affordable skill yourself, or select Assist to let that hero spend their resource automatically."],
  ["Build a resource", "#loanField .party-roster", "The lowest bar tracks each hero’s resource. Garran builds Fury with damaging basic attacks and whenever an enemy hits him. Mara uses Resolve. A mage must rest to recover Mana."],
  ["Spend Fury", "#loanField .party-roster", "At 50 Fury, select Garran and choose Berserk. It deals 150% damage and adds 25 percentage points to his critical chance. Mara spends Resolve to restore the party’s Guard."],
  ["Watch for danger", "#loanThreats", "When a foe fills its Energy bar, expect a charged attack. Check the warning above the party before committing a turn. Focus a dangerous enemy before it acts, or protect the squad."],
  ["Finish a round", "footer", "Fight next move advances one turn. Fight 1 round plays everyone still waiting. A windup delays a skill’s effect. A cooldown tells you how many turns you must wait to use it again."],
  ["Read the result", "#loanField", "The results name the attacker, target and damage. On patrol, leave Battle log open to follow the fight. Full battle history stops Auto so you can inspect older rounds."],
  ["After a victory", "#loanField", "Monster kills and events give secure XP. Going deeper raises your bonus. Gold for kills goes straight to camp, but your materials travel with you. Exit Patrol banks the whole pack."],
  ["Rest between battles", "#loanField", "Short rests cost 2 Quest Energy. Long rests cost 10 and a supply kit. Check which resources your party needs before resting. A long rest can revive a fallen hero."],
  ["Lead a patrol", "footer", "Auto plays one fight and pauses at danger. Run ends the patrol with only part of your pack. After a win, you can rest, continue or exit safely. Your escorts return to duty after this free lesson."]
];
let lessonIndex = 0;
// Only the free practice checkpoint keeps these marks. Reading ahead is optional.
function practiceHint(step, trial) {
  if (!trial) return "";
  const {run, practice = {}} = trial;
  const garran = run.party.find(hero => hero.id === "vanguard");
  const fury = garran?.energy || 0;
  const fighting = run.status === "combat";
  if (step === 0 && practice.step) return "✓ One move played. The next portrait now leads the line.";
  if (step === 1 && practice.target) return "✓ Target chosen. Your escorts focus that foe while it stands.";
  if (step === 4 && practice.order) return "✓ Order chosen. Basic saves resources. Assist spends them when ready. A manual skill overrides either for one turn.";
  if (step === 6) {
    if (practice.berserk) return "✓ Berserk ordered. Garran spends 50 Fury when he strikes for 150% damage with 25 extra percentage points of critical chance.";
    if (!fighting || !garran?.hp) return "Garran needs 50 Fury for Berserk. His damaging basic attacks and hits he takes build Fury. Try it in another practice fight.";
    if (fury < 50) return `Garran has ${fury}/50 Fury. Play a round with Basic attack. He builds Fury by dealing damage with it and by taking hits. Then choose Berserk.`;
    if (hasActed(run,garran)) return "Garran has enough Fury but already acted. Finish the round, then choose him and order Berserk.";
    return `Garran has ${fury} Fury. Choose him and order Berserk for 50 Fury. It deals 150% damage with 25 extra percentage points of critical chance.`;
  }
  if (step === 8 && practice.round) return "✓ Round complete. Each remaining actor took a turn. A windup delays a skill’s effect. A cooldown delays its next use.";
  if (step === 11) return "On patrol, rest between fights. Short rests cost 2 Quest Energy. Long rests cost 10 and one kit, and can revive a fallen hero. Check the preview before spending.";
  return "";
}
function drawCombatLesson() {
  const panel = document.getElementById("combatLesson");
  const drill = document.getElementById("loanEncounter");
  if (!panel?.querySelector || !drill?.querySelector) return;
  drill.querySelector(".lesson-focus")?.classList.remove("lesson-focus");
  const current = combatLessons[lessonIndex];
  panel.hidden = !current;
  document.getElementById("lessonReplay").hidden = !!current;
  if (!current) return;
  const [title,selector,copy] = current;
  const focus = drill.querySelector(selector);
  focus?.classList.add("lesson-focus");
  document.getElementById("lessonTitle").textContent = `${lessonIndex + 1} / ${combatLessons.length}    ${title}`;
  document.getElementById("lessonText").textContent = practiceHint(lessonIndex, loanBattle) || copy;
  document.getElementById("lessonPrev").disabled = lessonIndex === 0;
  document.getElementById("lessonNext").textContent = lessonIndex + 1 < combatLessons.length ? "Next" : "Finish";
}
function setCombatLesson(step) {
  lessonIndex = step;
  drawCombatLesson();
  if (loanBattle) saveLoanCheckpoint(loanBattle);
  if (!combatLessons[step]) document.getElementById("lessonReplay").focus();
}

let loanBattle = null;
let loanTimer = null;
let lastSteppedReport = null;
let onboardingStepIndex = 0;
let onboardingReturnFocus = null;
let sidebarOpen = false;
let sidebarReturnFocus = null;
let activeSidebarPanel = "patrol";
const sidebarScrollPositions = new Map();
let sceneAnimationFrame = null;
let sceneEffects = [];
let sceneIsVisible = true;
let lastSceneDrawTime = -Infinity;
let sceneObserver = null;
const motionPreference = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
let reduceMotion = motionPreference?.matches ?? false;
const gameAudio = createAudioPlayer();
// Initialized before startup because Continue can restore an open fight.
const skillMarks = {
  signature:"★", whirlwind:"◎", fire:"✹", barrier:"◈", brace:"▣", mend:"+", drain:"↓",
  pierce:"➤", fan:"✦", rallying:"♫", venom:"♠", weaken:"▼", shelter:"⌂",
  berserk:"⚡", "shield-bash":"◆", rend:"∕", rally:"+", riposte:"↶", execute:"×", "war-cry":"!",
  aegis:"▣", "second-wind":"✚", hamstring:"∥", sunder:"◇", reckoning:"‼",
};

const forecastSamples = 60;
const forecastColumns = [];
let previewRoll = null;
let recordingHits = null;
// Selection is an uncommitted UI choice. Keep the object reference so a new
// encounter (even one with identical combat IDs) cannot inherit an order.
let focusTarget = null;
let focusBasics = false;
let trainingHero=null;
const tipEncounters = new WeakMap();
let hudEncounter = null;
let patrolHintAnchor = null;
let autoBattle = null;
let autoNotice = ""; // Transient feedback, never stored as an order or included in saves.
let reforgeSelection = null; // The item picked in Improve gear, kept only while the same hero is chosen.
let reforgeWearer = null;
let improveNotice = false;
let pinnedEnemy = null;
let foesStanding = 0;

// Barracks improvements belong to the camp. No individual hero owns these upgrades.
const campImprovements = {
  secondBunk: ["Second bunk", "Hire heroes for 30 gold each and take two on patrol.", 0, 60, null, 0],
  thirdBunk: ["Third bunk", "Take up to three hired heroes on patrol.", 0, 1500, null, 0],
  fourthBunk: ["Fourth bunk", "Take up to four hired heroes on patrol.", 2, 20000, "iron", 3],
  company: ["Fifth bunk", "Take up to five heroes on patrol. Enemy strength depends on the squad you send.", 18, 350000, "sunshard", 25],
  supplies: ["Pack frames", "Carry 3 Supply Kits instead of 2 and 50% more crafting materials in every region.", 2, 140, "hide", 6],
  reserve: ["Reserve cistern", "Raise the Quest Energy limit from 1,000 to 1,100.", 4, 450, "ember", 8],
  relay: ["Signal relay", "Recover 225 Quest Energy per hour instead of 200.", 10, 1000, "rime", 12],
};
const bunkOrder = ["secondBunk", "thirdBunk", "fourthBunk", "company"];
function partyCapacity(meta) {
  const next = bunkOrder.findIndex(key => !meta.upgrades[key]);
  return next < 0 ? MAX_PARTY_MEMBERS : STARTING_PARTY_SIZE + next;
}
function validPatrolParty(ids, player, meta) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= partyCapacity(meta) &&
    new Set(ids).size === ids.length && ids.every(id => partyRoleById.has(id) && player.ownedHeroIds.includes(id));
}

function setPatrolParty(ids) {
  const { player, meta, run } = app.state;
  if (run.status !== "camp" || !validPatrolParty(ids, player, meta)) return false;
  player.names = rosterNames(player);
  player.partyIds = [...ids];
  player.partySize = ids.length;
  player.leaderId = ids[0];
  player.name = player.names[player.leaderId];
  formationSlot = clamp(formationSlot, 0, ids.length - 1);
  if (!ids.includes(trainingHero)) trainingHero = null;
  saveAndRender();
  return true;
}

function contractRequirement(id, meta) {
  const tier = barracksContracts.find(row => row.ids.includes(id));
  if (!tier && !startingContracts.includes(id)) return "Unavailable";
  const needs = [];
  if (!meta.upgrades.secondBunk) needs.push("Second bunk");
  if (tier && meta.renown < tier.renown) needs.push(tier.renown + " Renown");
  return needs.join(" + ");
}

// With join set, a new hire takes an open bunk in the squad straight away.
function hireHero(id, join = false) {
  const { player, meta, run } = app.state;
  if (run.status !== "camp" || contractRequirement(id, meta) || !partyRoleById.has(id) ||
      player.ownedHeroIds.includes(id) || !(meta.totalGold >= CONTRACT_PRICE)) return false;
  meta.totalGold -= CONTRACT_PRICE;
  player.ownedHeroIds.push(id);
  if (meta.upgradeGoal?.kind === "hire" && meta.upgradeGoal.id === id) delete meta.upgradeGoal;
  const joins = join && player.partyIds.length < partyCapacity(meta);
  reportCampAction(heroClassName(id) + " hired for " + CONTRACT_PRICE + " gold. " + (joins ? "They joined your squad. You can bench them at any time." : player.partyIds.length < partyCapacity(meta) ? "Choose Deploy to add them to your squad." : "Choose Swap to add them to your squad."));
  if (joins) return setPatrolParty([...player.partyIds, id]);
  saveAndRender();
  return true;
}
function energyLimit(meta) { return QUEST_ENERGY_CAP + (meta.upgrades?.reserve ? 100 : 0); }
function regenInterval(meta) { return meta.upgrades?.relay ? 16000 : QUEST_REGEN_MS; }
function supplyLimit(meta) { return PATROL_RECOVERY_KITS + (meta.upgrades?.supplies ? 1 : 0); }
function materialCapacity(meta = app.state.meta, regionId = app.state.run.regionId) {
  const base = { "verdant-woods":160, "frostpeak-bastion":450, "sunscar-wastes":550, "astral-archive":600 };
  return (base[regionId] || 160) * (meta.upgrades?.supplies ? 1.5 : 1);
}
function materialLoad(materials) {
  return Object.values(materials).reduce((sum, count) => sum + Math.max(0, count), 0);
}
// Only newly collected materials compete for room. A loaded over-cap pack keeps its contents.
function fitMaterials(source, run = app.state.run) {
  const packed = {};
  let room = Math.max(0, materialCapacity() - materialLoad(run.pendingMaterials));
  for (const [key, amount] of Object.entries(source)) {
    packed[key] = Math.min(room, amount);
    room -= packed[key];
  }
  return packed;
}
function improvementReady(key) {
  if (!Object.hasOwn(campImprovements,key)) return false;
  const {run,meta,player}=app.state;
  const [,,rank,gold,material,count]=campImprovements[key];
  if (bunkOrder.includes(key) && partyCapacity(meta) !== STARTING_PARTY_SIZE + bunkOrder.indexOf(key)) return false;
  return run.status==="camp" && !meta.upgrades[key] && meta.renown>=rank &&
    meta.totalGold>=gold && (!material || player.stashMaterials[material]>=count);
}
function improveCamp(key) {
  if (!improvementReady(key)) return;
  const {meta,player}=app.state;
  const [name,,,cost,material,count]=campImprovements[key];
  refreshQuestEnergy(meta);
  const now=Date.now();
  if (meta.questEnergy===energyLimit(meta)) meta.questTick=now;
  else if (key==="relay" && now>meta.questTick) {
    meta.questTick=now-Math.floor((now-meta.questTick)*16000/QUEST_REGEN_MS);
  }
  meta.totalGold-=cost;
  if (material) player.stashMaterials[material]-=count;
  meta.upgrades[key]=true;
  if (meta.upgradeGoal?.kind === "bunk" && meta.upgradeGoal.id === key) delete meta.upgradeGoal;
  reportCampAction(name+" built at Ridge Camp.");
  saveAndRender();
}
const marketPrices={iron:[12,4],hide:[9,3],fang:[15,5]};
function tradeMaterial(key,side) {
  const {meta,player,run}=app.state;
  if(run.status!=="camp" || !Object.hasOwn(marketPrices,key) || !["buy","sell"].includes(side)) return;
  const [buy,sell]=marketPrices[key], stash=player.stashMaterials;
  if(side==="buy" ? meta.totalGold<buy : stash[key]<1) return;
  meta.totalGold+=side==="buy"?-buy:sell;
  stash[key]+=side==="buy"?1:-1;
  reportCampAction((side==="buy"?"Bought ":"Sold ")+sentenceCase(key)+" · "+meta.totalGold+" gold left.");
  saveAndRender();
}
function renderCampTrade() {
  const {meta,player,run}=app.state;
  const away=run.status!=="camp";
  const board=document.getElementById("tradeBoard");
  board.innerHTML=`<p class="micro-copy">${away?"Return to camp to trade.":"Trade one unit at a time."} You’ll find regional ingredients on patrol.</p>
    <p class="town-balance" aria-live="polite">${meta.totalGold} gold · Banked materials</p>`+
    Object.entries(marketPrices).map(([key,[buy,sell]])=>`<div class="trade-row">
    <strong>${sentenceCase(key)} × ${player.stashMaterials[key]}</strong>
    <button data-buy="${key}" ${away||meta.totalGold<buy?"disabled":""}>Buy · ${buy}g</button>
    <button data-sell="${key}" ${away||!player.stashMaterials[key]?"disabled":""}>Sell · ${sell}g</button></div>`).join("");
  board.querySelectorAll("[data-buy],[data-sell]").forEach(button=>button.onclick=()=>{
    const side=button.dataset.buy?"buy":"sell", key=button.dataset[side];
    tradeMaterial(key,side);
    board.querySelector(`[data-${side}="${key}"]`)?.focus({preventScroll:true});
  });
}
// Store intent only. Recompute the bill from current prices and the actual settlement preview.
function validUpgradeGoal(goal, state) {
  if (!goal || typeof goal.id !== "string") return null;
  const { kind, id, heroId } = goal;
  if (kind === "recipe") {
    const recipe = craftingRecipes.find(r => r.id === id);
    if (recipe && state.player.ownedHeroIds.includes(heroId) &&
        (!recipe.unlockRegionId || state.world.unlockedRegionIds.includes(recipe.unlockRegionId))) return { kind, id, heroId };
  }
  if (kind === "bunk" && bunkOrder.includes(id) && !state.meta.upgrades[id]) return { kind, id };
  if (kind === "hire" && partyRoleById.has(id) && !state.player.ownedHeroIds.includes(id)) return { kind, id };
  return null;
}

function upgradeGoalProgress(includeHaul = false) {
  const { meta, player, run } = app.state;
  const pin = validUpgradeGoal(meta.upgradeGoal, app.state);
  if (!pin) return null;
  const { kind, id, heroId } = pin;
  const haul = includeHaul && !["camp","dead"].includes(run.status) ? previewPatrolReturn("exit") : null;
  const clears = haul ? (run.pendingClears || 0) + Number(run.status === "complete") : 0;
  const tier = Math.max(1, regionDefinitions.findIndex(zone => zone.id === run.regionId) + 1);
  const needs = {};
  let label, next, blocker = "";
  if (kind === "recipe") {
    const recipe = craftingRecipes.find(r => r.id === id);
    const item = lootTable.find(t => t.id === recipe.createItemId);
    label = item.name + " for " + rosterName(heroId, player);
    Object.assign(needs, { gold:recipe.costGold, renown:recipe.unlockRenown || 0 }, recipe.materials);
    next = { tab:"forge", group:"forgeGroup", heroId, label:"Forge " + label, target:'[data-recipe-id="' + id + '"]' };
    if (!gearRecipients(player).includes(heroId)) {
      blocker = "Deploy " + rosterName(heroId, player);
      next = { tab:"fighter", group:"formationGroup", label:blocker, target:'[data-action="swapHero"][data-choice-id="' + heroId + '"]' };
    } else if (player.inventory.length + (haul?.items.length || 0) >= MAX_INVENTORY_ITEMS) {
      blocker = "Make room in inventory";
      next = { tab:"fighter", group:"gearGroup", label:blocker, target:'[data-action="previewGear"]' };
    }
  } else {
    const hire = kind === "hire";
    label = hire ? "Hire " + heroClassName(id) : campImprovements[id][0];
    const required = bunkOrder.slice(0, hire ? 1 : bunkOrder.indexOf(id) + 1).filter(key => !meta.upgrades[key]);
    needs.gold = hire ? CONTRACT_PRICE : 0;
    needs.renown = hire ? barracksContracts.find(t => t.ids.includes(id))?.renown || 0 : 0;
    for (const key of required) {
      const [,,rank,gold,material,count] = campImprovements[key];
      needs.gold += gold;
      needs.renown = Math.max(rank, needs.renown);
      if (material) needs[material] = (needs[material] || 0) + count;
    }
    next = required.length
      ? { tab:"fighter", group:"barracksGroup", label:"Build " + campImprovements[required[0]][0], target:'[data-improve="' + required[0] + '"]' }
      : { tab:"fighter", group:"formationGroup", label, target:'[data-action="hireHero"][data-choice-id="' + id + '"]' };
    if (required.length && (hire || required.length > 1)) label += required.length === 1 ? " + second bunk" : " + earlier bunks";
    next.available = !!required.length && improvementReady(required[0]);
  }
  const progress = [], missing = [];
  for (const [key, cost] of Object.entries(needs)) {
    if (!cost) continue;
    const have = key === "gold" ? meta.totalGold + (haul?.gold || 0) :
      key === "renown" ? meta.renown + clears * tier : (player.stashMaterials[key] || 0) + (haul?.materials[key] || 0);
    if (have < cost) missing.push((cost - have) + " " + sentenceCase(key));
    progress.push(Math.min(have, cost) + "/" + cost + " " + sentenceCase(key));
  }
  if (blocker) missing.push(blocker);
  const ready = !missing.length;
  return { label, ready, next, missing, progress:progress.join(" · "),
    text:label + " · " + (ready ? "Ready at camp" : progress.join(" · ") + (blocker ? " · " + blocker : "")) };
}

function goalButton(kind, id, name, heroId = "") {
  if (app.state.run.status !== "camp") return "";
  const goal = app.state.meta.upgradeGoal;
  const selected = goal?.kind === kind && goal.id === id && (goal.heroId || "") === heroId;
  const action = selected ? "Unpin" : "Pin";
  return `<button type="button" class="goal-toggle" data-pin="${kind}" data-goal="${id}" data-for="${heroId}"
    aria-pressed="${selected}" aria-label="${action} ${escapeHtml(name)}">${action}</button>`;
}

function bindGoalButtons(panel) {
  panel.querySelectorAll("[data-pin]").forEach(button => button.onclick = () => {
    const { pin:kind, goal:id, for:heroId } = button.dataset;
    const goal = validUpgradeGoal({ kind, id, heroId }, app.state);
    if (app.state.run.status !== "camp" || !goal) return;
    const remove = button.getAttribute("aria-pressed") === "true";
    if (remove) delete app.state.meta.upgradeGoal;
    else app.state.meta.upgradeGoal = goal;
    reportCampAction(remove ? "Upgrade unpinned." : "Pinned · " + upgradeGoalProgress().text);
    const top = app.elements.sidebarDrawerContent.scrollTop;
    saveAndRender();
    app.elements.sidebarDrawerContent.scrollTop = top;
    panel.querySelector('[data-pin="' + kind + '"][data-goal="' + id + '"]')?.focus({preventScroll:true});
  });
}

function renderImprovements() {
  const {player,meta,run}=app.state;
  const panel=document.getElementById("facilities");
  panel.innerHTML=`<p class="town-balance">${meta.totalGold} gold · ${meta.renown} Renown · ${player.partySize}/${partyCapacity(meta)} deployed</p>`+
    Object.entries(campImprovements).map(([key,[name,desc,rank,gold,item,n]])=>{
      const owned=meta.upgrades[key];
      const previous = bunkOrder[bunkOrder.indexOf(key) - 1];
      const prerequisite = previous && !meta.upgrades[previous] ? campImprovements[previous][0] : "";
      const price = [prerequisite && "Requires " + prerequisite, rank && rank+" Renown", (owned || gold < 1000 ? gold : `${meta.totalGold.toLocaleString("en-US")}/${gold.toLocaleString("en-US")}`)+" gold",
        item && sentenceCase(item)+" "+player.stashMaterials[item]+"/"+n].filter(Boolean).join(" · ");
      return `<article class="improvement"><strong>${name}</strong><p>${desc}</p>
        ${owned?"":`<small>${price}</small>`}
        <button data-improve="${key}" ${improvementReady(key)?"":"disabled"}>${owned?"Built":prerequisite||meta.renown<rank?"Locked":"Build · "+gold+"g"}</button>
        ${!owned && bunkOrder.includes(key) ? goalButton("bunk", key, name) : ""}
        </article>`;
    }).join("");
  bindGoalButtons(panel);
  panel.querySelectorAll("[data-improve]").forEach(b=>b.onclick=()=>improveCamp(b.dataset.improve));
}
function enterBuilding(launcher) {
  if (app.state.run.status!=="camp") return;
  const routes={
    barracks:["fighter","formationGroup","barracksGroup"],training:["fighter","talentsGroup","techniqueGroup"],
    smith:["forge","forgeGroup"],market:["forge","marketGroup"],equipment:["fighter","gearGroup"],
    journal:["quests","questGroup"],report:["patrol","packGroup"],options:["system"]
  };
  document.getElementById("campGuide").hidden = true;
  const [tab,...groups]=routes[launcher.dataset.building];
  activateProgressionTab(tab,launcher,true);
  const panel=document.getElementById("panel-"+tab);
  panel.querySelectorAll("details.drawer-group").forEach(group=>group.open=groups.includes(group.id));
  if(launcher.dataset.building==="training")groups.reverse();
  app.elements.sidebarDrawerTitle.textContent=launcher.querySelector("b")?.textContent || "Equipment";
  if (!groups.length) { app.elements.sidebarDrawerContent.scrollTop = 0; return; }
  const group=document.getElementById(groups[0]);
  group.open=true;
  group.scrollIntoView?.({block:"start"});
  group.querySelector("summary")?.focus({preventScroll:true});
}

// The current receipt can point to a first clear. Only regionClears earns a record.
function firstClearRecord({run, meta, campReport}) {
  if (run.status !== "camp" || !campReport || !run.courtRecordId) return null;
  return courtRecords.find(({zone}) => zone === run.courtRecordId && meta.regionClears[zone] > 0 &&
    meta.regionClears[zone] === (run.courtRecordGroups || 1));
}

function campaignObjective({meta, world, quests}) {
  const target = regionDefinitions.find(zone => !meta.regionClears[zone.id]);
  if (!target) {
    const score = meta.totalXp.toLocaleString("en-US");
    return meta.testimonyRead
      ? `4/4 records · Pursue glory · ${score} EXP earned so far · Archive hunt · ${archiveBudget} QE`
      : `4/4 records · Testify in Journal · Glory ${score} EXP · Hunt stronger foes`;
  }
  const contract = quests.find(q => q.id === "kill-count");
  if (target.id === "verdant-woods" && contract && !contract.completed) {
    return `Campaign · ${target.name} · Cull the Verge · ${contract.progress}/${contract.target} foes`;
  }
  const goal = world.unlockedRegionIds.includes(target.id)
    ? `Defeat ${target.boss}`
    : `${meta.renown}/${target.unlockRenown} Renown`;
  return `Campaign · ${target.name} · ${goal}`;
}

function renderTown() {
  const {run,world,player,meta}=app.state;
  const camp=run.status==="camp";
  document.getElementById("campMap").hidden=!camp;
  document.getElementById("campDispatch").hidden=!camp;
  document.getElementById("campDestinations").hidden = !camp;
  app.elements.fieldManualNav.hidden = false;
  if (!camp) document.getElementById("campGuide").hidden = true;
  renderRoundLog(run);
  app.elements.gameLayout.dataset.squad=String(player.partySize);
  const record = firstClearRecord(app.state);
  const consequence = document.getElementById("campConsequence");
  consequence.hidden = !record;
  consequence.textContent = record?.zone === "astral-archive" && meta.testimonyRead
    ? "The Court has heard your testimony. The petition remains open."
    : record?.consequence || "";
  document.getElementById("readCourtRecord").hidden = !record;
  if(!camp)return;
  refreshWorldUnlocks();
  const selected = getRegionDefinition(world.selectedRegionId);
  const localGoal = meta.regionClears[selected.id] ? `Hunt ${selected.boss} again` : `Boss on Level ${getRegionDepthCount(selected.id)}`;
  document.getElementById("selectedPatrol").textContent = `Selected patrol · ${selected.name} · ${localGoal}`;
  const tracked = upgradeGoalProgress();
  document.getElementById("campObjective").textContent = tracked ? "Pinned · " + tracked.text : campaignObjective(app.state);
  // Brief the squad once a patrol has come within a level of an unbeaten boss.
  const bossTip = document.getElementById("bossTip");
  bossTip.hidden = Boolean(meta.regionClears[selected.id]) || (meta.regionBestDepths[selected.id] || 0) < getRegionDepthCount(selected.id) - 1;
  bossTip.textContent = bossTip.hidden ? "" : bossBriefing(selected, player);
  bossTip.hidden ||= !bossTip.textContent;
  // The briefing names the same boss, so it stands in for the plain objective.
  document.getElementById("campObjective").hidden = !bossTip.hidden && !tracked && campaignObjective(app.state).endsWith("Defeat " + selected.boss);
  const zones=document.getElementById("zoneChoices");
  zones.innerHTML=regionDefinitions.map(zone=>{
    const available=world.unlockedRegionIds.includes(zone.id)&&isRegionPlayable(zone.id);
    const selected=zone.id===world.selectedRegionId;
    return `<button type="button" data-zone="${zone.id}" aria-pressed="${selected}" ${available?"":"disabled"}>
      <strong>${zone.name}</strong><small>${available&&meta.newRegions?.includes(zone.id)?"New · ":""}${available?(selected?"✓ ":"")+entrySummary(zone.id):regionRequirement(zone, meta)}</small></button>`;
  }).join("");
  zones.querySelectorAll("[data-zone]").forEach(b=>b.onclick=()=>{
    selectRegion(b.dataset.zone);
    zones.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  });
}

const app = {
  state: loadState(),
  canvas: document.getElementById("sceneCanvas"),
  elements: {
    opening: document.getElementById("opening"),
    titleScreen: document.getElementById("titleScreen"),
    journeySummary: document.getElementById("journeySummary"),
    journeyButton: document.getElementById("journeyButton"),
    newJourneyButton: document.getElementById("newJourneyButton"),
    replayButton: document.getElementById("replayButton"),
    openingWarning: document.getElementById("openingWarning"),
    recoveryButton: document.getElementById("recoveryButton"),
    recoveryDialog: document.getElementById("recoveryDialog"),
    recoveryData: document.getElementById("recoveryData"),
    replaceInfo: document.getElementById("replaceInfo"),
    titleButton: document.getElementById("titleButton"),
    prologue: document.getElementById("prologue"),
    chapterNumber: document.getElementById("chapterNumber"),
    chapterTitle: document.getElementById("chapterTitle"),
    chapterCopy: document.getElementById("chapterCopy"),
    chapterNote: document.getElementById("chapterNote"),
    storyBack: document.getElementById("storyBack"),
    storySkip: document.getElementById("storySkip"),
    storyNext: document.getElementById("storyNext"),
    partyPicker: document.getElementById("partyPicker"),
    pickerHeading: document.getElementById("pickerHeading"),
    leaderSummary: document.getElementById("leaderSummary"),
    techniqueHint: document.getElementById("techniqueHint"),
    pickerHint: document.getElementById("pickerHint"),
    startingRoster: document.getElementById("startingRoster"),
    heroProfile: document.getElementById("heroProfile"),
    previewSprite: document.getElementById("previewSprite"),
    pickerBack: document.getElementById("pickerBack"),
    enterCamp: document.getElementById("enterCamp"),
    replaceJourney: document.getElementById("replaceJourney"),
    replaceError: document.getElementById("replaceError"),
    confirmJourney: document.getElementById("confirmJourney"),
    appShell: document.getElementById("appShell"),
    appHeader: document.getElementById("appHeader"),
    adventureColumn: document.getElementById("adventureColumn"),
    fieldManualNav: document.getElementById("fieldManualNav"),
    gameLayout: document.getElementById("gameLayout"),
    missionEventLabel: document.getElementById("missionEventLabel"),
    floorLabel: document.getElementById("floorLabel"),
    regionTitle: document.getElementById("regionTitle"),
    routeProgress: document.getElementById("routeProgress"),
    encounterText: document.getElementById("encounterText"),
    combatTip: document.getElementById("combatTip"),
    patrolHud: document.getElementById("patrolHud"),
    campSquad: document.getElementById("campSquad"),
    campTraining: document.getElementById("campTraining"),
    orderTip: document.getElementById("orderTip"),
    formationPanel: document.getElementById("formationPanel"),
    formationGroup: document.getElementById("formationGroup"),
    formationStatus: document.getElementById("formationStatus"),
    trailMeter: document.getElementById("trailMeter"),
    enemyStatusDock: document.getElementById("enemyStatusDock"),
    descentChanceBar: document.getElementById("descentChanceBar"),
    descentChanceLabel: document.getElementById("descentChanceLabel"),
    patrolWinsLabel: document.getElementById("patrolWinsLabel"),
    recoveryLabel: document.getElementById("recoveryLabel"),
    patrolPartyStrip: document.getElementById("patrolPartyStrip"),
    combatHud: document.getElementById("combatHud"),
    partyRoster: document.getElementById("partyRoster"),
    partyCombatDock: document.getElementById("partyCombatDock"),
    threatLook: document.getElementById("threatLook"),
    enemyRoster: document.getElementById("enemyRoster"),
    bossWarning: document.getElementById("bossWarning"),
    partyCountLabel: document.getElementById("partyCountLabel"),
    enemyCountLabel: document.getElementById("enemyCountLabel"),
    skillWarning: document.getElementById("skillWarning"),
    roundLabel: document.getElementById("roundLabel"),
    roundSummary: document.getElementById("roundSummary"),
    renewFocus: document.getElementById("renewFocus"),
    lootReveal: document.getElementById("lootReveal"),
    lootTitle: document.getElementById("lootTitle"),
    lootSubtitle: document.getElementById("lootSubtitle"),
    lootCards: document.getElementById("lootCards"),
    lootPackValue: document.getElementById("lootPackValue"),
    abilityActionBar: document.getElementById("abilityActionBar"),
    actionButtons: document.getElementById("actionButtons"),
    playerStats: document.getElementById("playerStats"),
    equipmentPanel: document.getElementById("equipmentPanel"),
    armory: document.getElementById("armory"),
    armoryModel: document.getElementById("armoryModel"),
    armoryName: document.getElementById("armoryName"),
    armoryChoices: document.getElementById("armoryChoices"),
    armorySet: document.getElementById("armorySet"),
    restMenu: document.getElementById("restMenu"),
    gearPreview: document.getElementById("gearPreview"),
    gearHero: document.getElementById("gearHero"),
    comparePaths: document.getElementById("comparePaths"),
    pathPreview: document.getElementById("pathPreview"),
    pathTitle: document.getElementById("pathTitle"),
    pathHint: document.getElementById("pathHint"),
    pathOptions: document.getElementById("pathOptions"),
    wornLabel: document.getElementById("wornLabel"),
    trialLabel: document.getElementById("trialLabel"),
    wornModel: document.getElementById("wornModel"),
    trialModel: document.getElementById("trialModel"),
    gearStats: document.getElementById("gearStats"),
    confirmEquip: document.getElementById("confirmEquip"),
    talentPanel: document.getElementById("talentPanel"),
    abilityPanel: document.getElementById("abilityPanel"),
    abilityMeta: document.getElementById("abilityMeta"),
    inventoryPanel: document.getElementById("inventoryPanel"),
    reforgePanel: document.getElementById("reforgePanel"),
    craftingPanel: document.getElementById("craftingPanel"),
    logPanel: document.getElementById("logPanel"),
    questPanel: document.getElementById("questPanel"),
    regionPanel: document.getElementById("regionPanel"),
    achievementPanel: document.getElementById("achievementPanel"),
    achievementMeta: document.getElementById("achievementMeta"),
    codexMeta: document.getElementById("codexMeta"),
    bestiaryMeta: document.getElementById("bestiaryMeta"),
    bestiaryPanel: document.getElementById("bestiaryPanel"),
    armoryMeta: document.getElementById("armoryMeta"),
    armoryPanel: document.getElementById("armoryPanel"),
    loreMeta: document.getElementById("loreMeta"),
    lorePanel: document.getElementById("lorePanel"),
    renownLabel: document.getElementById("renownLabel"),
    resourceLabel: document.getElementById("resourceLabel"),
    runSummary: document.getElementById("runSummary"),
    patrolDetails: document.getElementById("patrolDetails"),
    roundDetails: document.getElementById("roundDetails"),
    packGroup: document.getElementById("packGroup"),
    packLabel: document.getElementById("packLabel"),
    campLinks: document.getElementById("campLinks"),
    campNext: document.getElementById("campNext"),
    reportButton: document.getElementById("reportButton"),
    lastReport: document.getElementById("lastReport"),
    enemyForceLabel: document.getElementById("enemyForceLabel"),
    turnStrip: document.getElementById("turnStrip"),
    turnChips: document.getElementById("turnChips"),
    nextActor: document.getElementById("nextActor"),
    allFoes: document.getElementById("allFoes"),
    skillSummary: document.getElementById("skillSummary"),
    runSummaryKicker: document.getElementById("runSummaryKicker"),
    runSummaryTitle: document.getElementById("runSummaryTitle"),
    runSummaryHint: document.getElementById("runSummaryHint"),
    runBoonList: document.getElementById("runBoonList"),
    runStateLabel: document.getElementById("runStateLabel"),
    gearScoreLabel: document.getElementById("gearScoreLabel"),
    inventoryMeta: document.getElementById("inventoryMeta"),
    talentPointLabel: document.getElementById("talentPointLabel"),
    questMeta: document.getElementById("questMeta"),
    forgeAvailability: document.getElementById("forgeAvailability"),
    setupButton: document.getElementById("setupButton"),
    packReadout: document.getElementById("packReadout"),
    packTotals: document.getElementById("packTotals"),
    entryLabel: document.getElementById("entryLabel"),
    playerLevelLabel: document.getElementById("playerLevelLabel"),
    xpBar: document.getElementById("xpBar"),
    xpLabel: document.getElementById("xpLabel"),
    headerRenown: document.getElementById("headerRenown"),
    saveWarning: document.getElementById("saveWarning"),
    saveDataField: document.getElementById("saveDataField"),
    saveStatus: document.getElementById("saveStatus"),
    exportSaveButton: document.getElementById("exportSaveButton"),
    importSaveButton: document.getElementById("importSaveButton"),
    resetSaveButton: document.getElementById("resetSaveButton"),
    schemaLabel: document.getElementById("schemaLabel"),
    helpButton: document.getElementById("helpButton"),
    onboardingOverlay: document.getElementById("onboardingOverlay"),
    onboardingStepLabel: document.getElementById("onboardingStepLabel"),
    onboardingTitle: document.getElementById("onboardingTitle"),
    onboardingText: document.getElementById("onboardingText"),
    onboardingPoints: document.getElementById("onboardingPoints"),
    onboardingDots: document.getElementById("onboardingDots"),
    onboardingBackButton: document.getElementById("onboardingBackButton"),
    onboardingSkipButton: document.getElementById("onboardingSkipButton"),
    onboardingNextButton: document.getElementById("onboardingNextButton"),
    closeOnboardingButton: document.getElementById("closeOnboardingButton"),
    sidebarDrawer: document.getElementById("sidebarDrawer"),
    sidebarDrawerTitle: document.getElementById("sidebarDrawerTitle"),
    sidebarDrawerContent: document.getElementById("sidebarDrawerContent"),
    drawerFeedback: document.getElementById("drawerFeedback"),
    sidebarCloseButton: document.getElementById("sidebarCloseButton"),
    sidebarScrim: document.getElementById("sidebarScrim"),
  },
};

// Extra-long warnings may still overflow at high text zoom. The squad
// stays in view and the arrow points to the rest of the forecast.
if (typeof ResizeObserver === "function") {
  const field = app.canvas.closest(".scene-frame");
  const dock = document.getElementById("partyCombatDock");
  const updateScrollHint = () => {
    const below = field.scrollHeight - field.clientHeight - field.scrollTop > 2;
    dock.dataset.scroll = below ? "down" : field.scrollTop > 2 ? "up" : "";
  };
  const fieldSize = new ResizeObserver(updateScrollHint);
  for (const node of [field, dock, app.elements.enemyStatusDock, field.querySelector(".round-banner")]) fieldSize.observe(node);
  field.addEventListener("scroll", updateScrollHint, { passive: true });
}

for (const button of [app.elements.packReadout, app.elements.trailMeter, app.elements.reportButton, app.elements.enemyForceLabel, app.elements.bossWarning, app.elements.skillWarning, app.elements.allFoes, app.elements.turnStrip]) {
  button.addEventListener("click", () => {
    app.elements.packGroup.open = true;
    const showList = button === app.elements.allFoes;
    const showTurns = button === app.elements.turnStrip;
    app.elements.roundDetails.open = showTurns || showList || button === app.elements.enemyForceLabel || button === app.elements.bossWarning || button === app.elements.skillWarning;
    activateProgressionTab("patrol", button, true);
    app.elements.sidebarDrawerContent.scrollTop = 0;
    const inspect = button === app.elements.skillWarning ? "[data-caster]" :
      button === app.elements.bossWarning ? "[data-boss-detail]" : showTurns ? ".initiative-line" : "";
    if (showList || inspect) {
      const list = app.elements.roundDetails.querySelector(inspect || ".forecast-list");
      list?.focus({ preventScroll: true });
      list?.scrollIntoView({ block: "start" });
    }
    if (button === app.elements.trailMeter) {
      const trail = app.elements.patrolDetails.querySelector(".trail-breakdown");
      if (trail) {
        trail.open = true;
        trail.querySelector("summary").focus({ preventScroll: true });
        trail.scrollIntoView({ block: "nearest" });
      }
    }
  });
}


app.elements.armorySet.addEventListener("click", () => {
  const { armorySet } = app.elements;
  armorySet.setAttribute("aria-pressed", String(armorySet.getAttribute("aria-pressed") !== "true"));
  drawArmory();
});
document.getElementById("dismissOrderTip").addEventListener("click", () => {
  if (app.elements.orderTip.hidden) return;
  app.elements.orderTip.hidden = true;
  app.state.meta.orderTipDismissed = true;
  persistProgress();
  app.elements.partyRoster.querySelector("[data-actor]")?.focus({ preventScroll: true });
});
for (const id of ["smithSelect", "wearerSelect"]) {
  document.getElementById(id).addEventListener("change", event => {
    gearTarget = event.currentTarget.value;
    if (id === "smithSelect") renderCrafting();
    else { renderEquipment(); renderInventory(); }
  });
}
app.elements.gearHero.addEventListener("change", renderGearComparison);
app.elements.confirmEquip.addEventListener("click", () => {
  const { gearPreview, confirmEquip, inventoryPanel } = app.elements;
  if (!gearPreview.open || app.state.run.status !== "camp") return;
  gearPreview.close();
  gearTarget = app.elements.gearHero.value;
  equipItem(confirmEquip.dataset.itemId, gearTarget);
  restoreActionFocus(inventoryPanel, { action: "previewGear" });
});

document.getElementById("readCourtRecord").addEventListener("click", (event) => {
  const record = firstClearRecord(app.state);
  if (!record) return;
  activateProgressionTab("quests", event.currentTarget, true);
  document.getElementById("questGroup").open = true;
  document.getElementById("royalWarrant").open = true;
  const entry = document.getElementById(`court-${record.zone}`);
  entry.focus({ preventScroll: true });
  entry.scrollIntoView({ block: "start" });
});

document.getElementById("clearGoal").addEventListener("click", () => {
  if (app.state.run.status !== "camp") return;
  delete app.state.meta.upgradeGoal;
  saveAndRender();
});
app.elements.campNext.addEventListener("click", () => {
  const next = getCampOpportunity();
  if (!next) return;
  if (next.choice) return openTrainingChoice(next.choice, app.elements.campNext);
  if (next.opened) {
    selectRegion(next.opened);
    app.elements.actionButtons.querySelector('[data-action="descend"]')?.focus();
    return;
  }
  if (next.heroId) gearTarget = next.heroId;
  if (next.tab === "forge") {
    document.getElementById("recipeSlot").value = "all";
    document.getElementById("readyRecipes").checked = false;
    forgeList = null;
  }
  const group = document.getElementById(next.group);
  if (next.group === "gearGroup") inventorySlotFilter = "all";
  group.open = true;
  if (next.openBoard) document.getElementById("questBoard").open = true;
  activateProgressionTab(next.tab, app.elements.campNext, true);
  const target = next.target && group.querySelector(next.target) || group.querySelector("summary");
  const row = target?.closest(".list-item, .improvement, .contract-row");
  const focus = target?.disabled ? row?.querySelector("[data-pin]") : target;
  focus?.focus({ preventScroll: true });
  (row || target || group).scrollIntoView?.({ block: "center" });
  if (next.previewId) previewGear(next.previewId);
});

document.querySelectorAll("[data-jump]").forEach(button=>button.addEventListener("click",()=>{
  const group=document.getElementById(button.dataset.jump);
  group.open=true;
  group.querySelector("summary").focus({preventScroll:true});
  group.scrollIntoView({block:"start"});
}));
document.querySelectorAll("[data-building]").forEach(b=>b.addEventListener("click",()=>enterBuilding(b)));
document.getElementById("improveGear")?.addEventListener("click",()=>openGearUpgrade());
for (const id of ["recipeSlot", "readyRecipes"]) document.getElementById(id).addEventListener("change", () => {
  forgeList = null;
  renderCrafting();
});
document.getElementById("forgeGroup").addEventListener("toggle", event => {
  if (!event.currentTarget.open) forgeList = null;
  else renderCrafting();
});
app.elements.setupButton.addEventListener("click", () => {
  document.getElementById("patrolSetup").open = true;
  activateProgressionTab("forge", app.elements.setupButton, true);
  app.elements.sidebarDrawerContent.scrollTop = 0;
});
document.getElementById("lessonPrev").addEventListener("click", () => setCombatLesson(Math.max(0,lessonIndex-1)));
document.getElementById("lessonNext").addEventListener("click", () => setCombatLesson(lessonIndex+1));
document.getElementById("lessonSkip").addEventListener("click", () => setCombatLesson(combatLessons.length));
document.getElementById("lessonReplay").addEventListener("click", () => { setCombatLesson(0); document.getElementById("lessonNext").focus(); });
document.getElementById("lossReport").addEventListener("cancel", e=>e.preventDefault());
document.addEventListener("pointerdown", e=>{ if(!e.target.closest?.(".hint-trigger, #patrolHint")) hidePatrolHint(); });
document.getElementById("patrolHint").addEventListener("click", hidePatrolHint);
// Touch browsers can redirect a tap inside a help button to a larger nearby
// action. Inspect the original contact before the browser moves the click.
// Wait for release so dragging to scroll remains possible.
let redirectedHelp = null;
app.elements.actionButtons.addEventListener("touchstart", event => {
  redirectedHelp = null;
  if (event.touches.length !== 1) return;
  const {clientX, clientY} = event.touches[0];
  const info = document.elementFromPoint(clientX, clientY)?.closest(".hint-trigger");
  if (info && !info.contains(event.target)) redirectedHelp = info;
}, {passive:true});
app.elements.actionButtons.addEventListener("touchcancel", () => { redirectedHelp = null; });
app.elements.actionButtons.addEventListener("touchend", event => {
  const info = redirectedHelp;
  redirectedHelp = null;
  if (!info) return;
  event.preventDefault();
  const {clientX, clientY} = event.changedTouches[0];
  if (info.contains(document.elementFromPoint(clientX, clientY))) info.click();
}, {passive:false});
// Tabbing to off-screen help scrolls the page after focus. Keep the tip by its trigger.
document.addEventListener("scroll", () => {
  if (patrolHintAnchor?.matches(":focus-visible")) positionPatrolHint();
  else if (patrolHintAnchor) hidePatrolHint();
}, true);
document.getElementById("dismissCampGuide").addEventListener("click", () => {
  document.getElementById("campGuide").hidden = true;
  document.getElementById("tab-quests")?.focus();
});
document.getElementById("guideJournal").addEventListener("click", () => {
  document.getElementById("campGuide").hidden = true;
  document.getElementById("tab-quests")?.click();
});
document.getElementById("ledgerOpen").addEventListener("click",openBattleLedger);
document.getElementById("clearLogButton").addEventListener("click", () => {
  app.state.battleHistory=[];
  app.state.log = [];
  saveAndRender();
});
app.elements.exportSaveButton.addEventListener("click", exportSaveData);
app.elements.importSaveButton.addEventListener("click", importSaveData);
app.elements.resetSaveButton.addEventListener("click", resetSaveData);
app.elements.helpButton.addEventListener("click", openOnboarding);
app.elements.closeOnboardingButton.addEventListener("click", () => closeOnboarding(true));
app.elements.onboardingSkipButton.addEventListener("click", () => closeOnboarding(true));
app.elements.onboardingBackButton.addEventListener("click", previousOnboardingStep);
app.elements.onboardingNextButton.addEventListener("click", nextOnboardingStep);
app.elements.sidebarCloseButton.addEventListener("click", () => closeSidebarDrawer(true));
app.elements.sidebarScrim.addEventListener("click", () => closeSidebarDrawer(true));
document.querySelectorAll(".progression-tab").forEach((button) => {
  button.addEventListener("click", () => {
    if (sidebarOpen && activeSidebarPanel === button.dataset.tab) {
      closeSidebarDrawer(true);
    } else {
      activateProgressionTab(button.dataset.tab, button, true);
    }
  });
});
document.addEventListener("keydown", handleGlobalKeydown);
globalThis.addEventListener?.("resize", handleSidebarViewportChange);

render();
initializeOpening();
initializeSceneAnimationControls();
startSceneAnimation();
globalThis.setInterval?.(updateQuestClock, 1000);
document.addEventListener("visibilitychange", updateQuestClock);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { stopAutoBattle(true, "Auto paused · Page hidden"); stopLoanAuto(); }
});
globalThis.addEventListener?.("pagehide", () => stopAutoBattle(true, "Auto paused · Page hidden"));

// Saved Companies begin immediately after signing their first contract.
function createDefaultState(founder = defaultLeaderId) {
  if (!partyRoleById.has(founder)) throw new Error("Unknown first hire");
  const baseWeapon = createItem("rustblade");
  const baseArmor = createItem("brigandine");
  const baseTrinket = createItem("lucky-charm");
  const fresh = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    meta: {
      totalGold: FOUNDING_GOLD - CONTRACT_PRICE,
      upgrades: { secondBunk: false, thirdBunk: false, fourthBunk: false },
      questEnergy: QUEST_ENERGY_CAP,
      questTick: Date.now(),
      totalXp: 0,
      bestFloor: 0,
      runs: 0,
      extractions: 0,
      retreats: 0,
      victories: 0,
      deaths: 0,
      renown: 0,
      elitesDefeated: 0,
      eventsResolved: 0,
      itemsCrafted: 0,
      regionClears: {},
      regionBestDepths: {},
      ascensionUnlocked: 0,
      highestAscensionClear: 0,
    },
    player: {
      names: {}, banners: {},
      leaderId: founder,
      name: partyRoleById.get(founder).name,
      level: 1,
      xp: 0,
      talentPoints: 0,
      talents: Object.fromEntries(talentDefinitions.map((talent) => [talent.id, 0])),
      baseStats: {
        strength: 9,
        vitality: 8,
        agility: 4,
        intelligence: 2,
      },
      hp: 66,
      maxHp: 66,
      potions: 2,
      partySize: STARTING_PARTY_SIZE,
      partyIds: [founder],
      ownedHeroIds: [founder],
      appearances: normalizeRoleSelections(null, appearanceOptions),
      fieldKits: normalizeFieldKits(),
      specializations: normalizeSpecializations(),
      equippedAbilities: ["berserk"],
      training: {}, legacyPaths: false,
      equipment: {
        weapon: baseWeapon,
        armor: baseArmor,
        trinket: baseTrinket,
      },
      inventory: [],
      stashMaterials: {
        hide: 2,
        iron: 2,
        fang: 0,
        ember: 0,
        rime: 0,
        sunshard: 0,
        voidink: 0,
      },
    },
    world: createWorldState(),
    run: createCampState(),
    quests: createQuestState(),
    achievements: createAchievementState(),
    campReport: "",
    campHeadline: "",
    log: [
      "Your first hire is ready at the gate.",
      "Use Exit Patrol between fights to bring home your pack and keep your bonus XP.",
    ],
  };
  personalGear(fresh.player);
  return fresh;
}

function createCampState() {
  return {
    status: "camp",
    floor: 0,
    regionId: "verdant-woods",
    partyPower: 0,
    enemyParty: null,
    tabletGold: 0,
    pendingGold: 0,
    pendingMaterials: { hide: 0, iron: 0, fang: 0, ember: 0, rime: 0, sunshard: 0, voidink: 0 },
    pendingItems: [],
    currentEnemy: null,
    currentEnemies: [],
    party: [],
    patrolSteps: 0,
    patrolWins: 0,
    scavenging: false,
    wellRested: 0,
    xpEvents: 0,
    depthXp: 0,
    floorPatrols: 0,
    floorVictories: 0,
    floorScavenges: 0,
    huntMaterial: null,
    glassWager: null,
    stepsSinceEncounter: 0,
    restSpent: 0,
    preparation: null,
    openingAid: null,
    recoveryKits: PATROL_RECOVERY_KITS,
    lastLoot: null,
    lastCombatReport: null,
    bossDefeated: false,
    focus: 1,
    braceActive: false,
    turn: 1,
    doctrineIndex: 0,
    bossRewardGranted: false,
    pendingClears: 0,
    kills: 0,
    boons: [],
    playerStatuses: [],
    currentEvent: null,
    eliteChanceBonus: 0,
    damageTaken: 0,
    flawlessBoss: true,
    eventsResolved: [],
    regionalState: {},
    lastPlayerAction: null,
    lastDamageSource: null,
    lastOutcome: "Your squad is at camp.",
  };
}

function normalizePartyIds(ids, leaderId = defaultLeaderId, capacity = STARTING_PARTY_SIZE) {
  const party = new Set([partyRoleById.has(leaderId) ? leaderId : defaultLeaderId]);
  if (Array.isArray(ids)) {
    for (const id of ids) {
      if (party.size >= capacity) break;
      if (partyRoleById.has(id)) party.add(id);
    }
  }
  // Keep a complete formation even when an older save deploys fewer members.
  for (const id of partyRoleById.keys()) {
    if (party.size === capacity) break;
    party.add(id);
  }
  return [...party];
}

function normalizeRoleSelections(saved, catalog) {
  return Object.fromEntries(Object.entries(catalog).map(([roleId, options]) => {
    const selected = options.find((option) => option.id === saved?.[roleId]);
    return [roleId, (selected || options[0]).id];
  }));
}

function normalizeFieldKits(kits) {
  return normalizeRoleSelections(kits, fieldKitDefinitions);
}

function normalizeSpecializations(specializations) {
  return normalizeRoleSelections(specializations, specializationDefinitions);
}

function hasCombatKit(roleId) {
  const combatKit = fieldKitDefinitions[roleId]?.[1];
  return Boolean(combatKit && app.state.player.fieldKits?.[roleId] === combatKit.id);
}

// Schema 7 extension. Keep the original three instances (including any paid
// reforge) with their first owner. Changing leader never transfers equipment.
// Legacy and prepared inputs split on load or the first equipment edit.
function equipmentForHero(player, id = player.leaderId) {
  return player.equipmentByHero?.[id] ?? player.equipment;
}

function personalGear(player) {
  const owner = player.equipmentOwnerId ?? player.leaderId;
  if (!partyRoleById.has(owner)) throw new Error("The save lists an unknown owner for this gear.");
  const saved = player.equipmentByHero;
  const legacy = !saved && !player.equipmentOwnerId;
  const existing = new Set([...player.partyIds, player.benchedFifth]);
  if (!legacy && (!saved || !player.equipmentOwnerId || Object.keys(saved).some(id => !partyRoleById.has(id) || id === owner))) {
    throw new Error("This gear belongs to another hero. Keep a copy of the original save.");
  }
  const starter = { weapon:"rustblade", armor:"brigandine", trinket:"lucky-charm" };
  const sets = {};
  for (const id of partyRoleById.keys()) {
    const slots = id === owner ? player.equipment : (sets[id] = {});
    for (const slot of equipmentSlots) {
      let item = slots[slot];
      if (id !== owner) {
        if (legacy) {
          const original = player.equipment[slot];
          // Inherited quality retains traits and set thresholds. It creates
          // no second salvage payout or duplicate paid reforge choice.
          item = existing.has(id)
            ? buildItemInstance(lootTable.find(t => t.id === original.id),
                "legacy-" + id + "-" + slot, original.affixIds, original.itemLevel)
            : createItem(starter[slot]);
          item.inherited = true;
        } else {
          item = normalizeItem(saved?.[id]?.[slot], slot);
        }
      }
      if (!item || (item.ownerId && item.ownerId !== id)) throw new Error("This hero’s equipment doesn’t match the save.");
      item.ownerId = id;
      slots[slot] = item;
    }
  }
  player.equipmentOwnerId = owner;
  player.equipmentByHero = sets;
}

function gearRecipients(player = app.state.player) {
  return player.partyIds.slice(0, player.partySize).filter(id => partyRoleById.has(id));
}

function canWear(item, id, player = app.state.player) {
  return !!item && gearRecipients(player).includes(id) && (!item.ownerId || item.ownerId === id)
    && lootTable.some(t => t.id === item.id && t.slot === item.slot);
}

function selectedWearer(player = app.state.player) {
  return gearRecipients(player).includes(gearTarget) ? gearTarget : player.leaderId;
}

function wearerOptions(ids, player) {
  return ids.map(id =>
    `<option value="${id}">${escapeHtml(rosterName(id, player))} · ${heroClassName(id)}</option>`).join("");
}

function renderWearerSelect(element, player) {
  const control = document.getElementById(element);
  control.innerHTML = wearerOptions(gearRecipients(player), player);
  control.value = selectedWearer(player);
  return selectedWearer(player);
}

function previewEquipment(player, id, equipment) {
  return { ...player, equipmentByHero: { ...player.equipmentByHero, [id]: equipment } };
}

function withGear(player, id, item) {
  return previewEquipment(player, id, { ...equipmentForHero(player, id), [item.slot]: item });
}

function checkItemOwners(state) {
  const {player, run} = state;
  const seen = new Set();
  const check = (item, id) => {
    if (!item || seen.has(item.instanceId) || (item.ownerId && (!partyRoleById.has(item.ownerId) ||
        (id && item.ownerId !== id)))) throw new Error("An item appears twice or has the wrong owner. The original save is unchanged.");
    seen.add(item.instanceId);
  };
  for (const slot of equipmentSlots) check(player.equipment[slot], player.equipmentOwnerId);
  for (const [id, slots] of Object.entries(player.equipmentByHero || {})) {
    for (const slot of equipmentSlots) check(slots[slot], id);
  }
  for (const item of [...player.inventory, ...run.pendingItems]) check(item);
}

function createPatrolParty(player = app.state.player, savedParty = null) {
  const savedById = new Map();
  for (const saved of Array.isArray(savedParty) ? savedParty : []) {
    if (partyRoleById.has(saved?.id) && !savedById.has(saved.id)) savedById.set(saved.id, saved);
  }
  const activeSize = clamp(toSafeInteger(player.partySize, STARTING_PARTY_SIZE), 1, MAX_PARTY_MEMBERS);
  return normalizePartyIds(player.partyIds, player.leaderId, activeSize).map((id, index) => {
    const template = partyRoleById.get(id);
    const saved = savedById.get(id);
    const derived = calculateDerivedStats(player, id);
    const setBonuses = getEquipmentSetBonuses(player, id);
    const maxHp = Math.max(18, Math.round(derived.maxHp * template.hpScale));
    const shieldTalentMultiplier = 1 + (player.talents.warden || 0) * 0.08;
    const maxShield = Math.max(8, Math.round((derived.vitality * 1.35 + player.level * 2 + 8) * template.shieldScale * shieldTalentMultiplier));
    const savedHpRatio = saved
      ? clamp(toSafeInteger(saved.hp, maxHp) / Math.max(1, toSafeInteger(saved.maxHp, maxHp)), 0, 1)
      : index === 0
        ? clamp(player.hp / Math.max(1, player.maxHp), 0, 1)
        : 1;
    const attackMin = Math.max(2, Math.round(derived.attackMin * template.attackScale));
    const attackMax = Math.max(attackMin + 1, Math.round(derived.attackMax * template.attackScale));
    return trainMember({
      id: template.id,
      name: rosterName(id, player),
      role: template.role,
      glyph: template.glyph,
      skill: template.skill,
      hp: Math.round(maxHp * savedHpRatio),
      maxHp,
      shield: saved ? clamp(toSafeInteger(saved.shield, maxShield), 0, maxShield) : maxShield,
      maxShield,
      energy: saved
        ? clamp(toSafeInteger(saved.energy, template.energyStart), 0, COMBAT_ENERGY_MAX)
        : clamp(template.energyStart + (id==="vanguard" && player.fieldKits?.vanguard==="sword-knot" ? 12 : 0) + (player.talents.adrenaline || 0) * 12, 0, COMBAT_ENERGY_MAX),
      maxEnergy: COMBAT_ENERGY_MAX,
      spellRecovery: id === "arcanist" && saved?.spellRecovery === true,
      attack: [attackMin, attackMax],
      armorPenetration: derived.armorPenetration + (id === "ranger" ? 15 : 0),
      armor: Math.max(0, Math.round(derived.armor * (template.id === "warden" ? 1.35 : 0.78))),
      criticalChance: clamp(derived.criticalChance + (template.id === "arcanist" ? 0.05 : 0), 0, 0.6),
      healingBonus: (player.talents["field-medicine"] || 0) * 0.05 + (setBonuses.potionHeal || 0) / 100 + derived.intelligence * 0.01,
      shieldBonus: (player.talents.warden || 0) * 0.08,
      skillPower: 1 + derived.intelligence * 0.015,
    },player,saved);
  });
}

function normalizePatrolEnemies(value, floor, run) {
  if (!Array.isArray(value)) {
    return [];
  }
  const bossFloor = getRegionDepthCount(run.regionId);
  const allowedTemplates = [
    ...(run.regionId === caveGoblin.regionId && caveGoblin.depths.includes(floor) &&
        run.eventsResolved?.includes("boulder-cave") ? [caveGoblin] : []),
    ...getEnemyTemplatesForDepth(run.regionId, floor),
    ...(formationPools[run.regionId]?.[floor - 1] || []),
    ...(floor === bossFloor
      ? getEnemyTemplatesForDepth(run.regionId, Math.max(1, floor - 1)).filter((template) => !template.boss)
      : []),
  ];
  let bossSeen = false;
  return value.slice(0, MAX_ENEMIES_PER_FIGHT).map((entry, index) => {
    const template = allowedTemplates.find((candidate) => candidate.id === entry?.id);
    if (!template || (template.boss && bossSeen)) {
      return null;
    }
    bossSeen ||= Boolean(template.boss);
    const validTraitId = eliteTraitDefinitions.some((trait) => trait.id === entry.eliteTraitId) ? entry.eliteTraitId : null;
    const enemy = createScaledEnemy(template, floor, run, validTraitId, false);
    const savedMaxHp = Math.max(1, toSafeInteger(entry.maxHp, enemy.maxHp));
    const savedHp = clamp(toSafeInteger(entry.hp, savedMaxHp), 0, savedMaxHp);
    enemy.hp = savedHp ? Math.max(1, Math.round(enemy.maxHp * savedHp / savedMaxHp)) : 0;
    enemy.intent = normalizeEnemyIntent(entry.intent) || enemy.intent;
    enemy.statuses = normalizeStatuses(entry.statuses, ENEMY_STATUS_IDS);
    // Derive Armor again after a phase change. Sunder lives in the saved statuses.
    const patrolAttackScale = clamp(Number(entry.patrolAttackScale) || 1, 0.5, 1);
    enemy.attack = enemy.attack.map((amount) => Math.max(1, Math.round(amount * patrolAttackScale)));
    if (enemy.boss && (entry.phaseTriggered === true || enemy.hp <= enemy.maxHp * (enemy.phase?.threshold || .5))) {
      maybeTriggerBossPhase(enemy, true, true);
    }
    if (enemy.boss) enemy.patternStep = entry.patternStep === 1 ? 1 : 0;
    const maxShield = Math.max(0, Math.round(enemy.maxHp * (enemy.boss ? 0.24 : enemy.eliteTraitId ? 0.16 : 0.08)));
    return {
      ...enemy,
      combatId: `${enemy.id}-${index + 1}`,
      patrolAttackScale,
      shield: clamp(toSafeInteger(entry?.shield, maxShield), 0, maxShield),
      maxShield,
      energy: clamp(toSafeInteger(entry?.energy, randomBetween(8, 42)), 0, COMBAT_ENERGY_MAX),
      maxEnergy: COMBAT_ENERGY_MAX,
    };
  }).filter(Boolean);
}

function createWorldState() {
  return {
    recentParties: {},
    selectedRegionId: "verdant-woods",
    unlockedRegionIds: ["verdant-woods"],
    discoveredEnemyIds: [],
    discoveredItemIds: ["rustblade", "brigandine", "lucky-charm"],
    bankedItemIds: ["rustblade", "brigandine", "lucky-charm"],
    discoveredEventIds: [],
    masteredLawIds: [],
  };
}

function createAchievementState() {
  return Object.fromEntries(
    achievementDefinitions.map((achievement) => [achievement.id, {
      progress: 0,
      completed: false,
      claimed: false,
    }])
  );
}

function reconcileDerivedAchievementState(state) {
  const derivedProgress = {
    arsenal: state.world.bankedItemIds.length,
    wayfarer: state.world.discoveredEventIds.length,
    "six-impossible-laws": state.world.masteredLawIds.length,
  };
  let migratedRenown = 0;
  Object.entries(derivedProgress).forEach(([achievementId, value]) => {
    const definition = achievementDefinitions.find((achievement) => achievement.id === achievementId);
    const progress = state.achievements[achievementId];
    if (!definition || !progress) {
      return;
    }
    const target = Math.max(1, definition.target || 1);
    const wasCompleted = progress.completed || progress.claimed;
    progress.progress = clamp(value, 0, target);
    const qualifies = progress.progress >= target;
    if (qualifies && !wasCompleted) {
      migratedRenown += Math.max(0, toSafeInteger(definition.rewardRenown, 0));
    }
    progress.completed = qualifies;
    progress.claimed = progress.completed;
  });
  if (migratedRenown > 0) {
    state.meta.renown += migratedRenown;
    state.world.unlockedRegionIds = regionDefinitions
      .filter((region) => regionEarned(region, state.meta))
      .map((region) => region.id);
    normalizeWorldSelections(state);
    const notice = `Verified Codex milestones granted ${migratedRenown} missing Renown.`;
    startupSaveNotice = startupSaveNotice ? `${startupSaveNotice} ${notice}` : notice;
  }
}

function getRegionDepthCount(regionId) {
  const region = getRegionDefinition(regionId);
  return Math.max(1, toSafeInteger(region?.depthCount || region?.floors, DUNGEON_BOSS_FLOOR));
}

function getMaxRegionDepth() {
  return Math.max(DUNGEON_BOSS_FLOOR, ...regionDefinitions.map((region) => getRegionDepthCount(region.id)));
}

function createRegionalState(regionId) {
  if (regionId === "frostpeak-bastion") {
    return { cold: 0 };
  }
  if (regionId === "sunscar-wastes") {
    return { heat: 0 };
  }
  if (regionId === "astral-archive") {
    return { lawId: astralLawDefinitions[0]?.id || null };
  }
  return {};
}

function normalizeRegionalState(value, regionId) {
  const fallback = createRegionalState(regionId);
  if (regionId === "frostpeak-bastion") {
    return { cold: clamp(toSafeInteger(value?.cold, fallback.cold), 0, 4) };
  }
  if (regionId === "sunscar-wastes") {
    return { heat: clamp(toSafeInteger(value?.heat, fallback.heat), 0, 5) };
  }
  if (regionId === "astral-archive") {
    const lawId = astralLawDefinitions.some((law) => law.id === value?.lawId)
      ? value.lawId
      : fallback.lawId;
    return { lawId };
  }
  return fallback;
}

function createQuestState() {
  return questTemplates.map((quest) => ({
    ...quest,
    progress: 0,
    completed: false,
    claimed: false,
  }));
}

function protectOriginal(raw, reason) {
  protectedSave = raw;
  storageUnavailable = true;
  let verified = false;
  try {
    // A previous recovery copy may be the only surviving copy of another Company.
    if (localStorage.getItem(CORRUPT_SAVE_KEY) === null) localStorage.setItem(CORRUPT_SAVE_KEY, raw);
    verified = localStorage.getItem(CORRUPT_SAVE_KEY) === raw;
    if (verified) recoveryCopy = raw;
  } catch {
    // The original remains available for manual recovery even with a full quota.
  }
  startupSaveNotice = reason + (verified
    ? " Backup verified. Copy the original before replacing it."
    : " No verified backup. Copy the original before replacing it.");
}

function loadState() {
  hasJourney = storageUnavailable = false;
  startupSaveNotice = "";
  protectedSave = recoveryCopy = null;
  focusTarget = null;
  focusBasics = false;
  pinnedEnemy = null;
  try {
    lastStoredSave = localStorage.getItem(STORAGE_KEY);
  } catch {
    lastStoredSave = undefined;
    storageUnavailable = true;
    startupSaveNotice = "Browser storage is unavailable. Export your progress in Options before leaving.";
    return createDefaultState();
  }
  try { recoveryCopy = localStorage.getItem(CORRUPT_SAVE_KEY); } catch { /* Optional secondary slot. */ }
  const raw = lastStoredSave;
  if (raw === null) return createDefaultState();
  let reason = "This save could not be read.";
  try {
    if (raw.length > MAX_SAVE_CHARACTERS) {
      reason = "This save exceeds the limit of 2,000,000 characters.";
      throw new Error(reason);
    }
    const data = JSON.parse(raw);
    if (data?.schemaVersion > SAVE_SCHEMA_VERSION) {
      reason = "This save needs a newer game version.";
      throw new Error(reason);
    }
    // Older builds could omit some sections. Never accept an unrelated JSON object.
    if (!["player", "run", "meta", "world"].some(key => data?.[key] && typeof data[key] === "object" &&
        !Array.isArray(data[key]) && Object.keys(data[key]).length)) {
      throw new Error("Incomplete save.");
    }
    if (data.schemaVersion >= 6) {
      try {
        validateImportedSaveShape(data);
      } catch {
        // Salvage readable history in memory, but never offer Continue on a
        // reconstructed Company or commit its defaults over the original.
        const partial = migrateState(data);
        protectOriginal(raw, "This save is incomplete.");
        return partial;
      }
    }
    const state = migrateState(data);
    restoreFocus(state.run);
    hasJourney = true;
    startupSaveNotice ||= "Save loaded and verified.";
    return state;
  } catch {
    protectOriginal(raw, reason);
    return createDefaultState();
  }
}

function migrateState(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Save data must be an object.");
  }
  const state = input;
  const sourceVersion = state.schemaVersion === undefined ? 1 : state.schemaVersion;
  if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 1) throw new Error("Invalid save schema.");
  if (sourceVersion > SAVE_SCHEMA_VERSION) {
    throw new Error(`This save requires schema ${sourceVersion}; this build supports schema ${SAVE_SCHEMA_VERSION}.`);
  }
  if (sourceVersion < 2) {
    migrateLegacyProgression(state);
  }
  if (sourceVersion < SAVE_SCHEMA_VERSION) {
    startupSaveNotice = `Save upgraded from schema ${sourceVersion} to ${SAVE_SCHEMA_VERSION}.`;
  }
  state.schemaVersion = SAVE_SCHEMA_VERSION;
  return hydrateState(state, sourceVersion);
}

function migrateLegacyProgression(state) {
  const player = state.player;
  if (!player || !player.baseStats) {
    return;
  }
  const earnedLevels = Math.max(0, toSafeInteger(player.level, 1) - 1);
  player.baseStats.strength = Math.max(1, toSafeInteger(player.baseStats.strength, 9) - earnedLevels);
  player.baseStats.vitality = Math.max(1, toSafeInteger(player.baseStats.vitality, 8) - earnedLevels);
}

function hydrateState(state, sourceVersion = SAVE_SCHEMA_VERSION) {
  const fallback = createDefaultState();
  const questFallbacks = createQuestState();
  state.schemaVersion = SAVE_SCHEMA_VERSION;
  state.battleHistory=cleanBattleHistory(state.battleHistory);
  const legacyScore = state.meta?.totalXp == null;
  // Inspect the raw save before the current starter flags are merged.
  const upgrades = state.meta?.upgrades ?? {};
  // Pre-contract Companies could freely recruit all eight roles. Recognize them
  // only when both contract-era fields are absent.
  const oldRoster = !Object.hasOwn(upgrades, "secondBunk") && !Object.hasOwn(state.player || {}, "ownedHeroIds") &&
    (sourceVersion < 7 || state.player?.partySize !== 1);
  const owned = oldRoster ? [...partyRoleById.keys()] : state.player?.ownedHeroIds;
  if (!Array.isArray(owned) || !owned.length || owned.length !== new Set(owned).size ||
      !owned.every(id => partyRoleById.has(id))) throw new Error("Invalid or missing hired heroes");
  const oldBarracks = !Object.hasOwn(upgrades, "thirdBunk") && !Object.hasOwn(upgrades, "fourthBunk") &&
    (sourceVersion < 7 || [4,5].includes(state.player?.partySize));
  state.meta = { ...fallback.meta, ...(state.meta || {}) };
  state.meta.upgrades=Object.fromEntries(Object.keys(campImprovements).map(k=>[k,upgrades[k]===true]));
  state.meta.upgrades.secondBunk = oldRoster || upgrades.secondBunk === true;
  state.meta.upgrades.thirdBunk = state.meta.upgrades.secondBunk && ((oldRoster && oldBarracks) || upgrades.thirdBunk === true);
  state.meta.upgrades.fourthBunk = state.meta.upgrades.thirdBunk && (oldBarracks || upgrades.fourthBunk === true);
  state.meta.upgrades.company &&= state.meta.upgrades.fourthBunk;
  state.meta.questEnergy = clamp(toSafeInteger(state.meta.questEnergy, QUEST_ENERGY_CAP), 0, energyLimit(state.meta));
  state.meta.questTick = Math.max(0, toSafeInteger(state.meta.questTick, Date.now()));
  // A save from a different clock must not freeze recovery for days. Keep
  // small live clock reversals from paying the same interval twice.
  const rechargeWindow = energyLimit(state.meta) * regenInterval(state.meta);
  if (state.meta.questTick > Date.now() + rechargeWindow) state.meta.questTick = Date.now();
  refreshQuestEnergy(state.meta);
  state.meta.totalGold = Math.max(0, toSafeInteger(state.meta.totalGold, fallback.meta.totalGold));
  state.meta.bestFloor = clamp(toSafeInteger(state.meta.bestFloor, 0), 0, getMaxRegionDepth());
  ["runs", "extractions", "retreats", "victories", "deaths", "renown", "elitesDefeated", "eventsResolved", "itemsCrafted"].forEach((key) => {
    state.meta[key] = Math.max(0, toSafeInteger(state.meta[key], 0));
  });
  state.meta.ascensionUnlocked = clamp(toSafeInteger(state.meta.ascensionUnlocked, 0), 0, 10);
  state.meta.highestAscensionClear = clamp(toSafeInteger(state.meta.highestAscensionClear, 0), 0, 10);
  state.meta.regionClears = Object.fromEntries(
    regionDefinitions.map((region) => [region.id, Math.max(0, toSafeInteger(state.meta.regionClears?.[region.id], 0))])
  );
  if (state.meta.testimonyRead !== true || !courtRecords.every(({zone}) => state.meta.regionClears[zone])) {
    delete state.meta.testimonyRead;
  }
  const best = state.meta.archiveBest;
  if (!state.meta.testimonyRead || !validHuntScore(best)) delete state.meta.archiveBest;
  else state.meta.archiveBest = {groups:best.groups, xp:best.xp, spent:best.spent};
  const last = state.meta.lastPatrol;
  if (last && regionDefinitions.some(r=>r.id===last.regionId) &&
      ["Exit","Victory","Run","Defeat"].includes(last.result) &&
      [last.wins,last.depth,last.size,last.spent,last.xp].every(n=>Number.isSafeInteger(n) && n>=0) &&
      last.size>=1 && last.size<=MAX_PARTY_MEMBERS && last.depth>=1 && last.depth<=getRegionDepthCount(last.regionId)) {
    const {regionId,result,wins,depth,size,spent,xp}=last;
    state.meta.lastPatrol={regionId,result,wins,depth,size,spent,xp};
  } else delete state.meta.lastPatrol;
  state.meta.regionBestDepths = Object.fromEntries(
    regionDefinitions.map((region) => [region.id, clamp(toSafeInteger(state.meta.regionBestDepths?.[region.id], 0), 0, getRegionDepthCount(region.id))])
  );
  const savedName = state.player?.name;
  const legacyPaths = sourceVersion < 7 && !!state.player?.specializations;
  // Hydrate personal equipment only from the incoming save. Legacy shared gear
  // must not inherit a newly created Company's defaults before conversion.
  delete fallback.player.equipmentByHero;
  delete fallback.player.equipmentOwnerId;
  state.player = { ...fallback.player, ...(state.player || {}) };
  state.player.baseStats = { ...fallback.player.baseStats, ...(state.player.baseStats || {}) };
  state.player.talents = { ...fallback.player.talents, ...(state.player.talents || {}) };
  state.player.equipment = { ...fallback.player.equipment, ...(state.player.equipment || {}) };
  state.player.inventory = Array.isArray(state.player.inventory) ? state.player.inventory : [];
  state.player.stashMaterials = normalizeMaterialMap(state.player.stashMaterials, fallback.player.stashMaterials);
  state.player.level = clamp(toSafeInteger(state.player.level, 1), 1, 99);
  if (!partyRoleById.has(state.player.leaderId)) state.player.leaderId = defaultLeaderId;
  state.player.name = normalizeHeroName(savedName, state.player.leaderId);
  state.player.names = rosterNames(state.player);
  state.player.name = state.player.names[state.player.leaderId];
  state.player.banners = Object.fromEntries(partyRoleTemplates.map(({id}) => {
    const color = state.player.banners?.[id];
    return [id, typeof color === "string" && Object.hasOwn(standards, color) ? color : "Amber"];
  }));
  state.player.xp = clamp(toSafeInteger(state.player.xp, 0), 0, levelCost(state.player) - 1);
  state.meta.totalXp = legacyScore ? (state.player.level - 1) * XP_PER_LEVEL + state.player.xp
    : Math.max(0, toSafeInteger(state.meta.totalXp, 0));
  state.player.talentPoints = Math.max(0, toSafeInteger(state.player.talentPoints, 0));
  Object.keys(fallback.player.baseStats).forEach((key) => {
    state.player.baseStats[key] = Math.max(1, toSafeInteger(state.player.baseStats[key], fallback.player.baseStats[key]));
  });
  talentDefinitions.forEach((talent) => {
    state.player.talents[talent.id] = clamp(toSafeInteger(state.player.talents[talent.id], 0), 0, talent.maxRank);
  });
  equipmentSlots.forEach((slot) => {
    const item = normalizeItem(state.player.equipment[slot], slot);
    if (!item && state.player.equipmentOwnerId) throw new Error("The game couldn’t read this hero’s equipment.");
    state.player.equipment[slot] = item || fallback.player.equipment[slot];
  });
  state.player.inventory = state.player.inventory
    .slice(0, MAX_INVENTORY_ITEMS)
    .map((item) => normalizeItem(item))
    .filter(Boolean);
  state.player.potions = clamp(toSafeInteger(state.player.potions, 2), 0, 2);
  const capacity = partyCapacity(state.meta);
  const p = state.player;
  p.ownedHeroIds = [...owned];
  if (capacity === 1 && p.ownedHeroIds.length !== 1) throw new Error("Invalid solo contracts");
  if (oldRoster) {
    p.partySize = capacity === 5 && p.partySize === 4 ? 4 : capacity;
    p.partyIds = normalizePartyIds(p.partyIds, p.leaderId, p.partySize);
  } else if (!validPatrolParty(p.partyIds, p, state.meta) || p.partySize !== p.partyIds.length || p.leaderId !== p.partyIds[0]) {
    throw new Error("Invalid patrol formation");
  }
  personalGear(p);
  delete p.benchedFifth;
  state.player.appearances = normalizeRoleSelections(state.player.appearances, appearanceOptions);
  state.player.fieldKits = normalizeFieldKits(state.player.fieldKits);
  state.player.specializations = normalizeSpecializations(state.player.specializations);
  state.player.legacyPaths = legacyPaths || state.player.legacyPaths===true;
  state.player.training = Object.fromEntries(partyRoleTemplates.map(({id})=>[id,heroBuild(id,state.player)]));
  const savedTechniques = Array.isArray(state.player.equippedAbilities)
    ? state.player.equippedAbilities : fallback.player.equippedAbilities;
  state.player.equippedAbilities = [...new Set(savedTechniques)]
    .filter((id) => {
      const ability = abilityDefinitions.find((entry) => entry.id === id);
      return ability && state.player.level >= (ability.unlockLevel || 1);
    })
    .slice(0, MAX_EQUIPPED_ABILITIES);
  // Unequipping every technique selects Breaker. Only repair a list that lost all its entries.
  if (savedTechniques.length && !state.player.equippedAbilities.length) {
    state.player.equippedAbilities = [...fallback.player.equippedAbilities];
  }
  state.world = { ...fallback.world, ...(state.world || {}) };
  const validRegionIds = new Set(regionDefinitions.map((region) => region.id));
  const validEnemyIds = new Set(allEnemyDefinitions.map((enemy) => enemy.id));
  const validItemIds = new Set(lootTable.map((item) => item.id));
  const validEventIds = new Set(expeditionEventDefinitions.map((event) => event.id));
  state.world.selectedRegionId = validRegionIds.has(state.world.selectedRegionId)
    ? state.world.selectedRegionId
    : fallback.world.selectedRegionId;
  delete state.world.selectedDifficultyId;
  const recent = state.world.recentParties;
  state.world.recentParties = {};
  for (const id of validRegionIds) {
    if (Array.isArray(recent?.[id])) state.world.recentParties[id] = recent[id].slice(0, 2)
      .filter(key => typeof key === "string" && key.length <= 300 && key.split(",").every(foe => enemyById.get(foe)?.regionId === id));
  }
  state.world.unlockedRegionIds = Array.isArray(state.world.unlockedRegionIds)
    ? [...new Set(state.world.unlockedRegionIds)].filter((id) => {
        const region = getRegionDefinition(id);
        return validRegionIds.has(id) && regionEarned(region, state.meta);
      })
    : [...fallback.world.unlockedRegionIds];
  const freshRegions = Array.isArray(state.meta.newRegions) ? state.meta.newRegions.filter(id => state.world.unlockedRegionIds.includes(id)) : [];
  if (freshRegions.length) state.meta.newRegions = [...new Set(freshRegions)];
  else delete state.meta.newRegions;
  if (!state.world.unlockedRegionIds.includes("verdant-woods")) {
    state.world.unlockedRegionIds.unshift("verdant-woods");
  }
  normalizeWorldSelections(state);
  state.world.discoveredEnemyIds = normalizeStringIdList(state.world.discoveredEnemyIds, validEnemyIds.size)
    .filter((id) => validEnemyIds.has(id));
  state.world.discoveredItemIds = normalizeStringIdList(state.world.discoveredItemIds, validItemIds.size)
    .filter((id) => validItemIds.has(id));
  state.world.bankedItemIds = normalizeStringIdList(state.world.bankedItemIds, validItemIds.size)
    .filter((id) => validItemIds.has(id));
  const campItemIds = [
    ...[...partyRoleById.keys()].flatMap(id => equipmentSlots.map(slot => equipmentForHero(state.player, id)[slot].id)),
    ...state.player.inventory.map((item) => item.id),
  ].filter((id) => validItemIds.has(id));
  state.world.bankedItemIds = [...new Set([...state.world.bankedItemIds, ...campItemIds])];
  state.world.discoveredItemIds = [...new Set([...state.world.discoveredItemIds, ...state.world.bankedItemIds])];
  state.world.discoveredEventIds = normalizeStringIdList(state.world.discoveredEventIds, validEventIds.size)
    .filter((id) => validEventIds.has(id));
  state.world.masteredLawIds = normalizeStringIdList(state.world.masteredLawIds, astralLawDefinitions.length)
    .filter((id) => astralLawDefinitions.some((law) => law.id === id));
  const achievementFallbacks = createAchievementState();
  state.achievements = Object.fromEntries(
    achievementDefinitions.map((achievement) => {
      const saved = state.achievements?.[achievement.id] || {};
      const progress = Math.max(0, toSafeInteger(saved.progress, 0));
      return [achievement.id, {
        progress,
        completed: Boolean(saved.completed) || Boolean(saved.claimed),
        claimed: Boolean(saved.claimed),
      }];
    })
  );
  if (achievementDefinitions.length === 0) {
    state.achievements = achievementFallbacks;
  }
  reconcileDerivedAchievementState(state);
  const oldPatrol = state.run?.xpEvents == null;
  state.run = { ...createCampState(), ...(state.run || {}) };
  state.run.depthXp = Math.max(0, toSafeInteger(state.run.depthXp, 0));
  const savedRunStatus = state.run.status;
  const savedRunFloor = toSafeInteger(state.run.floor, 0);
  const validRunStatuses = ["camp", "patrol", "loot", "event", "encounter", "combat", "victory", "complete", "dead"];
  if (!validRunStatuses.includes(state.run.status)) {
    state.run = createCampState();
  }
  state.run.pendingMaterials = normalizeMaterialMap(state.run.pendingMaterials, createCampState().pendingMaterials);
  state.run.floor = clamp(toSafeInteger(state.run.floor, 0), 0, getMaxRegionDepth());
  state.run.pendingGold = Math.max(0, toSafeInteger(state.run.pendingGold, 0));
  // Receipt metadata never grants rewards. Only restore known sources.
  const sources = state.run.renownSources;
  state.run.renownSources = {};
  for (const { id } of [...achievementDefinitions, ...expeditionEventDefinitions]) {
    const amount = clamp(toSafeInteger(sources?.[id], 0), 0, 9999);
    if (amount) state.run.renownSources[id] = amount;
  }
  // Keep historical account records, but never carry a retired tier into combat.
  delete state.world.selectedAscensionLevel;
  delete state.run.ascensionLevel;
  state.run.tabletGold = Math.max(0, toSafeInteger(state.run.tabletGold, 0));
  state.run.pendingItems = Array.isArray(state.run.pendingItems)
    ? state.run.pendingItems.slice(0, MAX_PENDING_ITEMS).map((item) => normalizeItem(item)).filter(Boolean)
    : [];
  checkItemOwners(state);
  state.run.kills = Math.max(0, toSafeInteger(state.run.kills, 0));
  state.run.patrolSteps = Math.max(0, toSafeInteger(state.run.patrolSteps, 0));
  state.run.floorPatrols = Math.max(0, toSafeInteger(state.run.floorPatrols, 0));
  state.run.floorVictories = Math.max(0, toSafeInteger(state.run.floorVictories, 0));
  state.run.floorScavenges = clamp(toSafeInteger(state.run.floorScavenges, 0), 0, state.run.floorVictories);
  state.run.patrolWins = Math.max(state.run.floorVictories, toSafeInteger(state.run.patrolWins, 0));
  if (state.run.status === "dead" && state.run.lossRecord && typeof state.run.lossRecord === "object") {
    const record = state.run.lossRecord;
    state.run.lossRecord = Object.fromEntries([
      ...["cause","saved","lost"].map(key=>[key,typeof record[key]==="string" ? record[key].slice(0,600) : "Unknown"]),
      ...["xp","slain","fights","bonus","evidence"].map(key=>[key,Math.max(0,toSafeInteger(record[key],0))]),
      ...(typeof record.pilgrims==="string" ? [["pilgrims",record.pilgrims.slice(0,60)]] : [])
    ]);
  } else delete state.run.lossRecord;
  state.run.wellRested = clamp(toSafeInteger(state.run.wellRested, 0), 0, supplyRules.duration);
  state.run.scavenging = state.run.scavenging === true && state.run.floor < getRegionDepthCount(state.run.regionId)
    && (state.run.status === "combat" || (state.run.status === "event" && state.run.currentEvent?.id === "scout-tracks"));
  state.run.stepsSinceEncounter = Math.max(0, toSafeInteger(state.run.stepsSinceEncounter, 0));
  state.run.recoveryKits = clamp(toSafeInteger(state.run.recoveryKits, supplyLimit(state.meta)), 0, supplyLimit(state.meta));
  state.run.focus = clamp(toSafeInteger(state.run.focus, 1), 0, MAX_FOCUS);
  state.run.regionId = validRegionIds.has(state.run.regionId) ? state.run.regionId : state.world.selectedRegionId;
  delete state.run.difficultyId;
  state.run.regionalState = normalizeRegionalState(state.run.regionalState, state.run.regionId);
  state.run.boons = Array.isArray(state.run.boons)
    ? [...new Set(state.run.boons)].filter((id) => boonDefinitions.some((boon) => boon.id === id)).slice(0, 12)
    : [];
  state.run.playerStatuses = normalizeStatuses(state.run.playerStatuses, PLAYER_STATUS_IDS);
  state.run.eventsResolved = normalizeStringIdList(state.run.eventsResolved, validEventIds.size)
    .filter((id) => validEventIds.has(id));
  state.run.xpEvents = oldPatrol ? state.run.eventsResolved.length : Math.max(0, toSafeInteger(state.run.xpEvents, 0));
  state.run.eliteChanceBonus = clamp(Number(state.run.eliteChanceBonus) || 0, 0, 0.5);
  state.run.damageTaken = Math.max(0, toSafeInteger(state.run.damageTaken, 0));
  state.run.flawlessBoss = Boolean(state.run.flawlessBoss);
  if (
    sourceVersion < 4 &&
    state.run.floor === DUNGEON_BOSS_FLOOR &&
    ["encounter", "combat"].includes(state.run.status)
  ) {
    state.run.flawlessBoss = false;
  }
  state.run.lastPlayerAction = typeof state.run.lastPlayerAction === "string" ? state.run.lastPlayerAction.slice(0, 40) : null;
  state.run.lastDamageSource = typeof state.run.lastDamageSource === "string" ? state.run.lastDamageSource.slice(0, 40) : null;
  state.run.braceActive = false;
  state.run.turn = Math.max(1, toSafeInteger(state.run.turn, 1));
  state.run.doctrineIndex = clamp(
    toSafeInteger(state.run.doctrineIndex, 0), 0, Math.max(0, state.player.equippedAbilities.length - 1)
  );
  state.run.bossRewardGranted = Boolean(state.run.bossRewardGranted);
  state.run.bossDefeated = Boolean(state.run.bossDefeated);
  // A completed encounter is counted separately until the player chooses to stay.
  state.run.pendingClears = state.run.floor >= getRegionDepthCount(state.run.regionId) - 1 &&
    !["dead", "camp"].includes(state.run.status)
    ? clamp(toSafeInteger(state.run.pendingClears, 0), 0, Math.min(state.run.patrolWins, state.run.kills))
    : 0;
  state.run.party = createPatrolParty(state.player, state.run.party);
  state.run.peakLevel = clamp(toSafeInteger(state.run.peakLevel, state.run.floor), state.run.floor, getRegionDepthCount(state.run.regionId));
  if (state.run.pendingClears) state.run.peakLevel = getRegionDepthCount(state.run.regionId);
  state.run.archiveAttempt = state.run.archiveAttempt === true && state.meta.testimonyRead === true &&
    state.run.regionId === "astral-archive" && state.run.status !== "camp";
  state.run.restSpent = Math.max(0, toSafeInteger(state.run.restSpent, 0));
  const validPreparation = p => p?.kind === "long" &&
    state.run.party.some(h => h.id === p.role) ? { kind: p.kind, role: p.role } : null;
  state.run.preparation = ["patrol","victory","loot","event"].includes(state.run.status) ? validPreparation(state.run.preparation) : null;
  state.run.openingAid = state.run.status === "combat" && state.run.turn === 1 &&
    ["warden","medic"].includes(state.run.openingAid?.role) ? validPreparation(state.run.openingAid) : null;
  state.run.partyPower = state.run.status === "camp" ? 0 : partyPower(state.run.party);
  const formations = enemyParties[state.run.regionId]?.[state.run.floor - 1];
  const glass = isGlassHuntFloor(state.run) && state.run.enemyParty === glassHunt.name && state.run.huntMaterial === "sunshard";
  const cave = state.run.enemyParty === caveGuard.name && state.run.eventsResolved.includes("boulder-cave");
  if (state.run.status !== "combat" || (!glass && !cave && !formations?.some(row => row.name === state.run.enemyParty))) {
    state.run.enemyParty = null;
  }
  restoreMissions(state);
  state.run.currentEvent = normalizeExpeditionEvent(state.run.currentEvent, state.run, state.player, state.meta);
  state.run.currentEnemies = normalizePatrolEnemies(state.run.currentEnemies, state.run.floor, state.run);
  // Only the current offer can resolve. Translate pre-tablet Hunts already in combat.
  const hunt = huntForLevel(state.run);
  const activeHunt = hunt && state.run.status === "combat" && state.run.currentEnemies.length === hunt.count;
  const oldHunt = state.run.huntItemId && lootTable.some(item => item.id === state.run.huntItemId);
  state.run.huntMaterial = activeHunt && (oldHunt || state.run.huntMaterial === hunt.key) ? hunt.key : null;
  const wager = state.run.glassWager;
  const won = wager === "won" && state.run.regionId === "sunscar-wastes" &&
    (state.run.floor > 4 || (state.run.floor === 4 && (state.run.floorVictories >= 2 || state.run.pendingClears)));
  state.run.glassWager = won ? "won" : glass && activeHunt && ["open", "failed"].includes(wager) ? wager : null;
  // Refresh first contact text from older saves without losing a specialist or Hunt outcome.
  if (state.run.enemyParty && state.run.turn === 1 &&
      [state.run.enemyParty, enemyPartyName(state.run)].some(name =>
        name && String(state.run.lastOutcome).replace(/^Elite pair · /, "").startsWith(name + " · "))) {
    state.run.lastOutcome = encounterTactic(state.run, state.player);
  }
  delete state.run.huntItemId;
  delete state.run.starterHunt;

  state.run.lastLoot = normalizeLootReveal(state.run.lastLoot);
  state.run.lastCombatReport = normalizeCombatReport(state.run.lastCombatReport);
  const legacyBossClear =
    sourceVersion < 6 &&
    state.run.regionId === "verdant-woods" &&
    validRunStatuses.includes(savedRunStatus) &&
    savedRunStatus !== "camp" &&
    savedRunStatus !== "dead" &&
    (savedRunFloor > DUNGEON_BOSS_FLOOR ||
      (savedRunFloor === DUNGEON_BOSS_FLOOR && savedRunStatus === "victory"));
  if (legacyBossClear) {
    state.run.floor = DUNGEON_BOSS_FLOOR;
    state.run.currentEnemy = null;
    state.run.currentEnemies = [];
    state.run.status = "complete";
    if (!state.run.bossRewardGranted) {
      state.run.pendingGold += BOSS_CLEAR_GOLD_BONUS;
      state.run.bossRewardGranted = true;
    }
    state.run.lastOutcome = "Dungeon conquered. Return to camp with your haul.";
  } else if (!validRunStatuses.includes(savedRunStatus) || !isRunStateConsistent(state.run, savedRunFloor, state)) {
    state.run = createCampState();
    const repairNotice = "An inconsistent expedition state was safely returned to camp.";
    startupSaveNotice = startupSaveNotice
      ? `${startupSaveNotice} ${repairNotice}`
      : repairNotice;
  } else if (state.run.status === "combat" && state.run.currentEnemies.length > 0) {
    state.run.currentEnemy = state.run.currentEnemies.find((enemy) => enemy.hp > 0) || state.run.currentEnemies[0] || null;
  } else if (state.run.status === "encounter" || state.run.status === "combat") {
    state.run.currentEnemy = normalizeEnemy(state.run.currentEnemy, state.run.floor, state.run) || rollEnemy(state.run.floor, state.run);
    if (state.run.status === "combat") {
      state.run.currentEnemies = normalizePatrolEnemies([state.run.currentEnemy], state.run.floor, state.run);
      state.run.currentEnemy = state.run.currentEnemies[0] || state.run.currentEnemy;
    }
  } else if (state.run.status === "event") {
    state.run.currentEnemy = null;
    state.run.currentEnemies = [];
  } else if (["patrol", "loot", "complete"].includes(state.run.status)) {
    state.run.currentEnemy = null;
    state.run.currentEnemies = [];
  } else {
    state.run.currentEnemy = null;
    state.run.currentEnemies = [];
  }
  const savedQuests = Array.isArray(state.quests) ? state.quests : [];
  state.quests = questFallbacks.map((quest) => {
    const oldId = { "bastion-clears": "veteran-campaign", "archive-clears": "mythic-campaign" }[quest.id];
    const savedQuest = savedQuests.find(entry => entry?.id === quest.id)
      || (oldId && savedQuests.find(entry => entry?.id === oldId)) || {};
    const lifetimeProgress = quest.id === "elite-contract" ? state.meta.elitesDefeated
      : quest.id === "verdant-guardian" ? toSafeInteger(state.meta.regionClears?.["verdant-woods"], 0) : 0;
    const progress = clamp(Math.max(toSafeInteger(savedQuest.progress, 0), lifetimeProgress), 0, quest.target);
    const completed = Boolean(savedQuest.completed) || Boolean(savedQuest.claimed) || progress >= quest.target;
    return {
      ...quest,
      progress,
      completed,
      claimed: Boolean(savedQuest.claimed) && completed,
    };
  });
  state.log = Array.isArray(state.log) ? boundedLog(state.log) : fallback.log;
  normalizeFocus(state.run);
  restorePartialRound(state);
  state.campReport = typeof state.campReport === "string" ? state.campReport.slice(0, MAX_LOG_ENTRY_LENGTH) : "";
  const goal = validUpgradeGoal(state.meta.upgradeGoal, state);
  if (goal) state.meta.upgradeGoal = goal;
  else delete state.meta.upgradeGoal;
  state.campHeadline = typeof state.campHeadline === "string" ? state.campHeadline.slice(0, 220) : "";
  if (!firstClearRecord(state)) {
    delete state.run.courtRecordId;
    delete state.run.courtRecordGroups;
  }
  syncPlayerState(state);
  return state;
}

function isRunStateConsistent(run, savedFloor, state) {
  const bossFloor = getRegionDepthCount(run.regionId);
  const region = getRegionDefinition(run.regionId);
  if (
    !region?.playable ||
    // A pre-gate Astral patrol can finish. A new dispatch always checks the records.
    (!state.world.unlockedRegionIds.includes(run.regionId) && run.regionId !== "astral-archive") ||
    state.meta.renown < (region.unlockRenown || 0)
  ) {
    return false;
  }
  if (savedFloor !== run.floor) {
    return false;
  }
  if (run.status === "camp") {
    const hasPendingMaterials = Object.values(run.pendingMaterials).some((amount) => amount > 0);
    return (
      run.floor === 0 &&
      run.pendingGold === 0 &&
      run.pendingItems.length === 0 &&
      !hasPendingMaterials &&
      !run.currentEnemy
    );
  }
  if (run.status === "encounter" || run.status === "combat" || run.status === "dead") {
    return (
      run.floor >= 1 &&
      run.floor <= bossFloor &&
      (run.status === "dead" || getEnemyTemplatesForDepth(run.regionId, run.floor).length > 0)
    );
  }
  if (run.status === "patrol" || run.status === "loot") {
    return (
      run.floor >= 1 &&
      run.floor <= bossFloor &&
      Array.isArray(run.party) &&
      run.party.length >= 1 &&
      run.party.length <= partyCapacity(state.meta) &&
      (!Array.isArray(run.currentEnemies) || run.currentEnemies.length === 0) &&
      (run.status !== "loot" || Boolean(run.lastLoot))
    );
  }
  if (run.status === "event") {
    return run.floor >= 1 && run.floor < bossFloor && Boolean(run.currentEvent) && run.currentEnemies.length === 0;
  }
  if (run.status === "victory") {
    return run.floor >= 1 && run.floor < bossFloor;
  }
  return run.status === "complete" && run.floor === bossFloor && run.bossRewardGranted && !run.currentEnemy;
}

function boundedLog(entries) {
  return entries.slice(-100).filter(entry => typeof entry === "string").map(entry => entry.slice(0, MAX_LOG_ENTRY_LENGTH));
}

// Check the actual compact export as well as its stored payload. A save that
// just fits in storage must still be transferable through the import reader.
function serializeSave(state, exporting = false) {
  if (state.schemaVersion !== SAVE_SCHEMA_VERSION) throw new Error("Unexpected save schema.");
  validateImportedSaveShape(state);
  checkItemOwners(state);
  state.log = boundedLog(state.log);
  state.battleHistory = cleanBattleHistory(state.battleHistory);
  if (state === app.state && focusTarget && state.run.currentEnemies?.includes(focusTarget)) {
    state.run.focusEnemyId = focusTarget.combatId;
    state.run.focusBasics = focusBasics;
  }
  normalizeFocus(state.run);
  const exported = JSON.stringify({
    format: SAVE_EXPORT_FORMAT, schemaVersion: SAVE_SCHEMA_VERSION, exportedAt: new Date().toISOString(), state,
  });
  if (exported.length > MAX_SAVE_CHARACTERS) throw new Error("Save exceeds the 2,000,000 character limit.");
  return exporting ? exported : JSON.stringify(state);
}

function writeSave(raw, replace = false) {
  if (protectedSave !== null && !replace) throw new Error("Your original save is protected. Choose Copy original save on the title screen.");
  const previous = localStorage.getItem(STORAGE_KEY);
  if (previous !== (lastStoredSave ?? null)) {
    throw new Error("The browser save changed. Export your current progress, then reload before continuing.");
  }
  const write = value => {
    if (value === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, value);
    if (localStorage.getItem(STORAGE_KEY) !== value) throw new Error("Could not verify the browser save.");
  };
  try {
    write(raw);
  } catch (error) {
    // Quota errors normally leave the slot untouched. Also handle interrupted
    // writes and adapters that return success without storing the exact text.
    try {
      if (localStorage.getItem(STORAGE_KEY) !== previous) write(previous);
    } catch {
      if (previous === null) throw new Error("Could not verify the new browser save. Reload before trying again.");
      protectOriginal(previous, "Could not verify restoration of the original.");
      throw new Error("Recovery couldn’t be verified. Copy the original save from the title screen before leaving.");
    }
    throw error;
  }
  lastStoredSave = raw;
  protectedSave = null;
  storageUnavailable = false;
}

function persistProgress() {
  const resuming = storageUnavailable;
  try {
    writeSave(serializeSave(app.state));
    hasJourney = true;
    if (resuming) setSaveStatus("Browser saving resumed.", "success");
  } catch (error) {
    storageUnavailable = true;
    setSaveStatus("Not saved. " + error.message, "error");
  }
  renderSaveWarning();
}

function saveAndRender() {
  refreshQuestEnergy(app.state.meta);
  persistProgress();
  render();
}

function exportSaveData() {
  refreshQuestEnergy(app.state.meta);
  resetSaveArmed = false;
  try {
    const text = serializeSave(app.state, true);
    // Hydration can expand a compact camp snapshot. Check the same post-load
    // size as Import before offering a copy, without changing play or notices.
    const notice = startupSaveNotice;
    const previousRoll = previewRoll;
    try {
      previewRoll = () => 0.5;
      serializeSave(migrateState(JSON.parse(text).state), true);
    } finally {
      previewRoll = previousRoll;
      startupSaveNotice = notice;
    }
    app.elements.saveDataField.value = text;
    app.elements.saveDataField.focus();
    app.elements.saveDataField.select();
    setSaveStatus("Export ready. Copy all the text into a file and save it.", "success");
  } catch (error) {
    setSaveStatus("Export failed. " + error.message, "error");
  }
  renderSaveTools();
}

function importSaveData() {
  cancelSaveReset();
  const raw = app.elements.saveDataField.value;
  if (!raw.trim()) {
    setSaveStatus("Paste an exported Frontier Saga save before importing.", "error");
    return;
  }
  if (raw.length > MAX_SAVE_CHARACTERS) {
    setSaveStatus("Import failed. The save exceeds the limit of 2,000,000 characters.", "error");
    return;
  }
  const previousState = app.state;
  const previousNotice = startupSaveNotice;
  const previousFocus = { target: focusTarget, basics: focusBasics, pinned: pinnedEnemy };
  try {
    if (protectedSave !== null) throw new Error("Copy the protected save from the title screen before replacing it.");
    const parsed = JSON.parse(raw);
    const payload = parsed && parsed.format === SAVE_EXPORT_FORMAT ? parsed.state : parsed;
    if (parsed?.schemaVersion > SAVE_SCHEMA_VERSION) throw new Error("This save needs a newer game version.");
    if (parsed?.format !== undefined && (parsed.format !== SAVE_EXPORT_FORMAT || parsed.schemaVersion !== payload?.schemaVersion)) {
      throw new Error("The save’s contents don’t match its format or version.");
    }
    validateImportedSaveShape(payload);
    const importedState = migrateState(payload);
    app.state = importedState;
    restoreFocus(importedState.run);
    render();
    writeSave(serializeSave(importedState));
    salvageArmedItemId = null;
    hasJourney = true;
    setSaveStatus(`Save imported and verified as schema ${SAVE_SCHEMA_VERSION}.`, "success");
    renderSaveWarning();
  } catch (error) {
    const needsRepaint = app.state !== previousState;
    app.state = previousState;
    if (protectedSave === null) startupSaveNotice = previousNotice;
    focusTarget = previousFocus.target;
    focusBasics = previousFocus.basics;
    pinnedEnemy = previousFocus.pinned;
    if (needsRepaint) {
      try {
        render();
      } catch {
        // A persistent render failure must not hide the original import error.
      }
    }
    setSaveStatus(`Import failed: ${error.message}`, "error");
  }
}

function validateImportedSaveShape(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Imported save state must be an object.");
  }
  const requiredObjects = ["meta", "player", "run"];
  const missing = requiredObjects.filter(
    (key) => !payload[key] || typeof payload[key] !== "object" || Array.isArray(payload[key]) || !Object.keys(payload[key]).length
  );
  if (missing.length > 0) {
    throw new Error(`Imported save is incomplete: missing ${missing.join(", ")}.`);
  }
}

function resetSaveData() {
  if (!resetSaveArmed) {
    resetSaveArmed = true;
    setSaveStatus("Choose Confirm Reset to erase this browser save permanently.", "warning");
    renderSaveTools();
    return;
  }
  try {
    writeSave(null);
  } catch (error) {
    resetSaveArmed = false;
    setSaveStatus("Could not clear the browser save. " + error.message, "error");
    renderSaveTools();
    return;
  }
  app.state = createDefaultState();
  hasJourney = false;
  startupSaveNotice = "";
  app.elements.saveDataField.value = "";
  resetSaveArmed = false;
  salvageArmedItemId = null;
  setSaveStatus("Save reset. Start a new journey to hire your first hero.", "success");
  showTitle();
}

function cancelSaveReset() {
  if (!resetSaveArmed) return;
  resetSaveArmed = false;
  setSaveStatus("Reset cancelled.", "neutral");
  renderSaveTools();
}

function renderSaveTools() {
  if (!app.elements.saveStatus.textContent && startupSaveNotice) {
    setSaveStatus(startupSaveNotice, "neutral");
  }
  app.elements.resetSaveButton.textContent = resetSaveArmed ? "Confirm Reset" : "Reset";
  app.elements.resetSaveButton.classList.toggle("alert", resetSaveArmed);
  app.elements.resetSaveButton.classList.toggle("alert-outline", !resetSaveArmed);
}

function setSaveStatus(message, tone) {
  app.elements.saveStatus.textContent = message;
  app.elements.saveStatus.dataset.tone = tone;
}

function initializeOpening() {
  const ui = app.elements;
  ui.onboardingOverlay.hidden = true;
  for (const start of [ui.journeyButton, ui.newJourneyButton, ui.replayButton]) {
    start.addEventListener("click", gameAudio.play);
  }
  ui.journeyButton.addEventListener("click", () => hasJourney ? enterGame() : startPrologue(false));
  ui.recoveryButton.addEventListener("click", () => {
    ui.recoveryData.value = protectedSave ?? recoveryCopy ?? "";
    ui.recoveryDialog.showModal();
    ui.recoveryData.focus();
    ui.recoveryData.select();
  });
  ui.newJourneyButton.addEventListener("click", () => startPrologue(false));
  ui.replayButton.addEventListener("click", () => startPrologue(true));
  ui.titleButton.addEventListener("click", showTitle);
  ui.storyBack.addEventListener("click", openingBack);
  ui.storySkip.addEventListener("click", finishPrologue);
  ui.storyNext.addEventListener("click", () => {
    if (storyPage === prologueChapters.length - 1) finishPrologue();
    else showChapter(storyPage + 1);
  });
  ui.pickerBack.addEventListener("click", openingBack);
  document.getElementById("loanBack").addEventListener("click", openingBack);
  document.getElementById("loanFight").addEventListener("click", () => fightLoanRound());
  document.getElementById("loanNext").addEventListener("click", () => fightLoanRound(true));
  document.getElementById("practiceAgain").addEventListener("click", () => {
    stopLoanAuto();
    beginLoanBattle(createLoanBattle());
    document.getElementById("loanEncounter").scrollTop = 0;
  });
  document.getElementById("loanAuto").addEventListener("click", toggleLoanAuto);
  ui.enterCamp.addEventListener("click", () => {
    if (!startingContracts.includes(startingParty?.selected)) return;
    if (hasJourney || protectedSave !== null) {
      ui.replaceInfo.textContent = protectedSave !== null
        ? startupSaveNotice + " Replace save will overwrite the original with this new Company."
        : "Signing this contract replaces your saved journey. To back it up first, return to the title screen, choose Continue and open Options. Choose Export and save the text in a file.";
      ui.replaceError.hidden = true;
      ui.replaceJourney.showModal();
    } else {
      commitStartingParty();
    }
  });
  ui.confirmJourney.addEventListener("click", commitStartingParty);
  showTitle();
  const practice=readLoanCheckpoint();
  if (practice) beginLoanBattle(practice);
}

function showOpeningPage(page) {
  const ui = app.elements;
  ui.appShell.hidden = true;
  ui.opening.hidden = false;
  ui.titleScreen.hidden = page !== ui.titleScreen;
  ui.prologue.hidden = page !== ui.prologue;
  ui.partyPicker.hidden = page !== ui.partyPicker;
  refreshSceneAnimation();
  globalThis.scrollTo?.(0, 0);
}

function clearPartyDraft() {
  stopLoanAuto();
  loanBattle = null;
  startingParty = null;
  app.elements.startingRoster.innerHTML = "";
  app.elements.heroProfile.innerHTML = "";
}

function showTitle() {
  stopAutoBattle();
  gameAudio.setScene(null);
  closeSidebarDrawer(false);
  clearPartyDraft();
  const ui = app.elements;
  const { player, run } = app.state;
  const location = run.status === "camp" ? "Ridge Camp" : `${getRegionDefinition(run.regionId)?.name || "Patrol"} · Level ${run.floor}`;
  const heroClass = heroClassName(player.leaderId);
  const identity = player.name === heroClass ? player.name : `${player.name} · ${heroClass}`;
  ui.journeySummary.textContent = hasJourney
    ? `${identity} Lv. ${player.level}  ·  ${location}`
    : "The grain wagons need an escort through Verdant Woods.";
  ui.journeyButton.textContent = hasJourney ? "Continue" : "New Journey";
  ui.newJourneyButton.hidden = !hasJourney;
  ui.replayButton.hidden = !hasJourney;
  ui.recoveryButton.hidden = protectedSave === null && recoveryCopy === null;
  ui.recoveryButton.textContent = protectedSave !== null ? "Copy original save" : "Copy recovery backup";
  ui.openingWarning.hidden = !storageUnavailable && (hasJourney || !startupSaveNotice);
  ui.openingWarning.textContent = storageUnavailable && protectedSave === null
    ? "Browser saving is unavailable. Export your progress in Options before leaving."
    : startupSaveNotice;
  showOpeningPage(ui.titleScreen);
  ui.journeyButton.focus({ preventScroll: true });
}

function startPrologue(replay) {
  storyReplay = replay;
  showChapter(0);
}

function showChapter(index) {
  const ui = app.elements;
  storyPage = index;
  const chapter = prologueChapters[index];
  const last = index === prologueChapters.length - 1;
  ui.prologue.dataset.page = String(index);
  ui.chapterNumber.textContent = `${chapter.location}  ·  ${index + 1} / ${prologueChapters.length}`;
  ui.chapterTitle.textContent = chapter.title;
  ui.chapterCopy.textContent = chapter.text;
  ui.chapterNote.textContent = chapter.note;
  ui.storyNext.textContent = !last ? "Next" : storyReplay ? "Title Screen" : "Fight on the road";
  ui.storySkip.hidden = last;
  ui.storySkip.textContent = storyReplay ? "Title Screen" : "Skip story";
  showOpeningPage(ui.prologue);
  ui.storyNext.focus({ preventScroll: true });
}

function openingBack() {
  stopLoanAuto();
  saveLoanCheckpoint(null);
  if (!app.elements.partyPicker.hidden) showChapter(storyPage);
  else if (storyPage > 0) showChapter(storyPage - 1);
  else showTitle();
}

function finishPrologue() {
  if (storyReplay) {
    showTitle();
    return;
  }
  beginLoanBattle(createLoanBattle());
}

function beginLoanBattle(trial) {
  const ui = app.elements;
  showOpeningPage(ui.partyPicker);
  if (startingParty) return openContractDesk();
  lessonIndex = trial.lessonIndex ?? 0;
  loanBattle = trial;
  document.getElementById("contractDesk").hidden = true;
  document.getElementById("loanEncounter").hidden = false;
  renderLoanBattle();
  refreshSceneAnimation();
  document.getElementById("loanFight").focus({ preventScroll: true });
}

// A reload can resume practice in this tab. Never store it under the Company
// key or carry rewards, names, equipment or training into the signed contract.
function loanCheckpointKey() {
  return STORAGE_KEY+"-practice-v1-"+globalThis.location?.pathname;
}

function saveLoanCheckpoint(trial) {
  try {
    if (!trial) return globalThis.sessionStorage?.removeItem(loanCheckpointKey());
    const {run,player,battleHistory}=trial;
    globalThis.sessionStorage?.setItem(loanCheckpointKey(),JSON.stringify({
      party:run.party,foes:run.currentEnemies,target:run.currentEnemy?.combatId,
      lessonIndex, practice:trial.practice,
      assists:run.party.filter(h=>heroBuild(h.id,player).assist).map(h=>h.id),
      turn:run.turn,partial:run.partialRound,report:run.lastCombatReport,battleHistory
    }));
  } catch { /* Practice remains playable with tab storage disabled. */ }
}

function readLoanCheckpoint() {
  try {
    if (globalThis.performance?.getEntriesByType?.("navigation")?.[0]?.type!=="reload") return null;
    const raw=globalThis.sessionStorage?.getItem(loanCheckpointKey());
    if (!raw || raw.length>64000) return null;
    const saved=JSON.parse(raw),trial=createLoanBattle(),{run,player}=trial;
    trial.lessonIndex=clamp(toSafeInteger(saved.lessonIndex,0),0,combatLessons.length);
    for (const key of Object.keys(trial.practice)) trial.practice[key] = saved.practice?.[key] === true;
    if (!Array.isArray(saved.foes) || saved.foes.length!==2 ||
        !run.currentEnemies.every((e,i)=>e.id===saved.foes[i]?.id)) return null;
    for (const h of run.party) if (saved.assists?.includes(h.id)) selectCombatOrder(player,h,"assist");
    run.party=createPatrolParty(player,saved.party);
    run.currentEnemies=normalizePatrolEnemies(saved.foes.map(e=>({...e,patrolAttackScale:.8})),1,run);
    run.currentEnemy=run.currentEnemies.find(e=>e.hp>0 && e.combatId===saved.target) || run.currentEnemies.find(e=>e.hp>0);
    run.turn=clamp(toSafeInteger(saved.turn,1),1,99999);
    run.lastCombatReport=normalizeCombatReport(saved.report);
    run.partialRound=saved.partial;
    trial.battleHistory=cleanBattleHistory(saved.battleHistory).slice(-1);
    restorePartialRound(trial);
    if (!run.currentEnemy) run.status="won";
    else if (!run.party.some(h=>h.hp>0)) run.status="lost";
    run.lastOutcome=run.lastCombatReport?.summary || "";
    return trial;
  } catch { return null; }
}

// Resolve the same initiative and attacks as a patrol on a disposable snapshot.
// Never dispatch, settle, render the live journey or write a save during the lesson.
function createLoanBattle() {
  const trial = createDefaultState();
  trial.practice = {step:false, target:false, order:false, berserk:false, round:false};
  const { player, run } = trial;
  Object.assign(player, { partyIds: ["vanguard", "warden"], partySize: 2 });
  run.party = createPatrolParty(player);
  run.partyPower = partyPower(run.party);
  run.floor = run.turn = 1;
  run.status = "combat";
  run.lastOutcome = "";
  run.regionalState = createRegionalState(run.regionId);
  run.currentEnemies = normalizePatrolEnemies(["moss-wolf","bandit-scout"].map(id =>
    ({ id, intent: "attack", energy: 10, patrolAttackScale: 0.8 })), 1, run);
  run.currentEnemy = run.currentEnemies[0];
  return trial;
}

// Borrow the foreground only for synchronous combat helpers. The previous
// Company's orders, target and pending redirect survive backing out of practice.
function inLoanBattle(trial, visit) {
  const live = app.state, target = focusTarget, basics = focusBasics;
  try {
    app.state = trial;
    focusTarget = trial.run.currentEnemy || null;
    focusBasics = !!focusTarget;
    return visit();
  } finally {
    app.state = live;
    focusTarget = target;
    focusBasics = basics;
  }
}

function playLoanRound(trial, target, single = false) {
  const { run } = trial;
  if (run.status !== "combat" || !run.currentEnemies.includes(target) || target.hp <= 0) return;
  inLoanBattle(trial, () => {
    const report = run.partialRound ? run.lastCombatReport : { outgoing: {}, incoming: {}, skills: [] };
    const rows = run.partialRound ? trial.battleHistory[0].rows : [];
    const animate = reduceMotion ? (_, resolve) => resolve() : fieldMotion.beginRound(run, report);
    const finished=resolvePatrolExchange(run, report, ledgerRecorder(run, report, animate, rows), target, single);
    if (single) trial.practice.step = true;
    if (finished) trial.practice.round = true;
    if (finished) tickPlayerStatusesAfterEnemyTurn(run);
    run.lastCombatReport = report;
    run.currentEnemy = !finished && target.hp>0 ? target : run.currentEnemies.find(e => e.hp > 0);
    if (!run.currentEnemy) run.status = "won";
    else if (!run.party.some(h => h.hp > 0)) run.status = "lost";
    const total = bucket => Object.values(bucket).reduce((sum,n) => sum + n, 0);
    report.summary = `${total(report.outgoing)} dealt · ${total(report.incoming)} taken`;
    run.lastOutcome = `Round ${run.turn} · ${single ? moveReceipt(rows) : report.summary}`;
    trial.battleHistory = [{turn:run.turn, summary:report.summary, rows}];
    if (finished) run.turn++;
  });
}

function stopLoanAuto() {
  if (!loanTimer) return;
  globalThis.clearTimeout?.(loanTimer);
  loanTimer=null;
  document.getElementById("loanAuto").textContent="Auto";
}

function toggleLoanAuto() {
  if (loanTimer) return stopLoanAuto();
  const trial=loanBattle;
  const advance=()=>{
    if (trial!==loanBattle || document.hidden || app.elements.partyPicker.hidden || trial.run.status!=="combat") return stopLoanAuto();
    fightLoanRound(false,true);
    if (trial.run.status!=="combat") return stopLoanAuto();
    document.getElementById("loanAuto").textContent="Pause";
    loanTimer=globalThis.setTimeout(advance,1400);
  };
  advance();
}

function fightLoanRound(single=false, automatic=false) {
  if (!automatic) stopLoanAuto();
  if (!loanBattle || app.elements.partyPicker.hidden) return;
  const { run } = loanBattle;
  if (run.status === "won") return openContractDesk();
  if (run.status === "lost") loanBattle = createLoanBattle();
  else playLoanRound(loanBattle, run.currentEnemy, single);
  renderLoanBattle();
  highlightRound(loanBattle.run);
}

function drawLoanField(timestamp = performance.now()) {
  if (!loanBattle || startingParty || app.elements.partyPicker.hidden) return;
  inLoanBattle(loanBattle, () => drawScene(timestamp, document.getElementById("loanScene")));
}

function renderLoanBattle() {
  const { run, player } = loanBattle;
  const field = document.getElementById("loanEncounter");
  const fighting = run.status === "combat";
  const rows = loanBattle.battleHistory?.[0]?.rows;
  inLoanBattle(loanBattle, () => {
    const losses = fighting ? estimateRoundDamage(run.party, run.currentEnemies) : new Map();
    const forecast = fighting ? getRoundOutlook(run).enemies : [];
    const queue = initiativeChips(actionOrder(run),run);
    const enemies = run.currentEnemies.map(foe => combatantCardMarkup(foe, "enemy", run.lastCombatReport,
      forecast.find(hit => hit.id === foe.combatId), fighting, null, losses.get(foe))).join("");
    const heroes = run.party.map(hero => combatantCardMarkup(hero, "party", run.lastCombatReport,
      null, false, null, losses.get(hero))).join("");
    document.getElementById("loanThreats").innerHTML = `
      ${fighting ? '<div class="initiative-line move-queue" aria-label="Initiative order">' + queue + '</div>' : ""}
      <div class="combat-roster enemy-roster">${enemies}</div>`;
    document.getElementById("loanField").innerHTML = `
      <strong role="status">${escapeHtml(run.lastOutcome || "One move plays a turn. One round plays everyone.")}</strong>
      <div class="force-heading"><span>Vanguard &amp; Warden</span><span class="loss-key">Expected damage</span></div>
      <div class="combat-roster party-roster">${heroes}</div>
      <p>${fighting ? "Choose a foe. Tap a hero for skills or Assist." :
        run.status === "won" ? "The escorts got you to Ridge Camp. The grain road is still blocked. Hire your first hero." : "The escorts fell. Retry for free."}</p>
      ${rows ? '<div class="loan-results"><ol>' + roundLines(rows) + '</ol></div>' : ""}`;
    drawHeroPortraits(field, player);
    drawLoanField();
  });
  field.querySelectorAll("[data-focus-foe]").forEach(button => {
    const foe = run.currentEnemies.find(e => e.combatId === button.dataset.focusFoe);
    button.setAttribute("aria-label", "Choose target · " + combatantLabel(foe, run));
    button.title = "Choose the escorts’ target";
    button.onclick = () => {
      stopLoanAuto();
      run.currentEnemy = foe;
      loanBattle.practice.target = true;
      renderLoanBattle();
      field.querySelector('[data-focus-foe][aria-pressed="true"]')?.focus({preventScroll:true});
    };
  });
  field.querySelectorAll("[data-actor]").forEach(button => {
    if (!fighting) { button.disabled = true; return; }
    button.onclick = () => inLoanBattle(loanBattle, () =>
      showOrders(run.party.find(hero => hero.id === button.dataset.actor), loanBattle));
  });
  drawCombatLesson();
  document.getElementById("loanNext").hidden=!fighting;
  document.getElementById("practiceAgain").hidden=run.status!=="won";
  document.getElementById("loanAuto").hidden=!fighting;
  document.getElementById("loanFight").textContent = run.status === "won" ? "Enter Ridge Camp" :
    run.status === "lost" ? "Retry" : "Fight 1 round";
  if (!fighting) document.getElementById("loanFight").focus({preventScroll:true});
  saveLoanCheckpoint(loanBattle);
}

function openContractDesk() {
  if (loanBattle?.run.status !== "won") return;
  saveLoanCheckpoint(null);
  startingParty ??= {
    selected: defaultLeaderId, names: {},
    specializations: normalizeSpecializations(),
    appearances: normalizeRoleSelections(null, appearanceOptions),
  };
  document.getElementById("loanEncounter").hidden = true;
  document.getElementById("contractDesk").hidden = false;
  renderStartingParty();
  app.elements.pickerHeading.focus({ preventScroll: true });
  globalThis.scrollTo?.(0, 0);
}

function isAlternateLook(id, player = app.state.player) {
  const alternate = appearanceOptions[id]?.[1];
  return Boolean(alternate && player.appearances?.[id] === alternate.id);
}

function portraitCanvas(id, player = app.state.player) {
  return `<canvas class="hero-portrait" data-role="${id}" data-sprite="${heroSpriteKey(id, player)}" width="192" height="192" aria-hidden="true"></canvas>`;
}

function heroPortrait(id, player = app.state.player) {
  return `<span class="patrol-member-portrait" data-member="${id}" data-look="${isAlternateLook(id, player) ? "alt" : "original"}" style="--silk:${bannerColor(id,player)}" aria-hidden="true">${portraitCanvas(id, player)}</span>`;
}

// Frame the face and shoulders of the actual equipped sprite, including when the
// appearance buttons show two different looks of the currently selected path.
function drawHeroPortraits(container, player = app.state.player) {
  container.querySelectorAll("canvas.hero-portrait").forEach((canvas) => {
    const { sprite, role } = canvas.dataset;
    const [faceX, faceY] = heroArt.faces?.[sprite] || [7, 10];
    const unit = canvas.width / 29;
    const layout = getRasterCombatantLayout(sprite, canvas.width * 0.56 - faceX * unit,
      canvas.height * 0.39 + (100 - faceY) * unit, { maxWidth: Infinity, maxHeight: unit * 100 });
    if (!layout) return;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    if (drawHero(context, layout, role, player)) canvas.classList.add("is-ready");
  });
}

function refreshHeroPortraits() {
  const ui = app.elements;
  if (startingParty && !ui.partyPicker.hidden) {
    drawHeroPortraits(ui.partyPicker, startingParty);
  } else if (loanBattle && !ui.partyPicker.hidden) {
    drawHeroPortraits(ui.partyPicker, loanBattle.player);
  } else if (!ui.appShell.hidden) {
    if (!ui.campSquad.hidden) drawHeroPortraits(ui.campSquad);
    if (!ui.patrolHud.hidden) drawHeroPortraits(ui.patrolPartyStrip);
    if (!ui.combatHud.hidden) { drawHeroPortraits(ui.partyRoster); drawHeroPortraits(ui.turnChips); }
    if (sidebarOpen && activeSidebarPanel === "fighter") drawHeroPortraits(ui.formationPanel);
  }
}

function appearanceControls(id, player) {
  return `<div class="look-choices" role="group" aria-label="Appearance">
    ${heroLooks.map((look) => `
      <button type="button" data-action="appearance" data-choice-id="${look.id}" aria-pressed="${player.appearances[id] === look.id}">
        ${heroPortrait(id, { ...player, appearances: { [id]: look.id } })}${look.name}
      </button>`).join("")}
  </div>`;
}

// Promoting a companion trades places with the leader. A reserve takes only slot one.
function dossierIcon(kind) {
  const paths = {
    attack: "M4 20l5-5m-4-3 7 7m-5-5 10-11 4-1-1 5-10 10",
    hp: "M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5Z",
    guard: "M12 2 3 5v6q1 7 9 11 8-4 9-11V5Z M12 6v11",
    armor: "M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z M8 15h8",
    pierce: "M3 18 21 6l-8-1m8 1-3 8M8 4v6m0 7v4m5-7v6",
    power: "M13 2 4 14h7l-1 8 10-13h-8Z",
    speed: "M2 9h7m-7 6h7m-1 5 8-8-8-8m7 0 7 8-7 8",
    block: "M12 2 3 5v6q1 7 9 11 8-4 9-11V5Z M8 11l3 3 5-6",
    crit: "M12 2v6m0 8v6M2 12h6m8 0h6M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0",
    evade: "M3 18Q4 8 18 8l-4-4m4 4-4 5M9 20q2-4 8-4h4",
    barrier: "M3 19V9l9-7 9 7v10M7 19v-8l5-4 5 4v8Z",
    star: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z",
    breaker: "M10 3 3 6v6q0 5 7 9l-2-7 5-4-5-1ZM15 3l6 3v6q0 5-7 9l-1-5 5-7-5-2Z",
    camp: "M2 20 14 3M22 20 10 3M2 20h20M9 20l3-6 3 6",
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[kind]}"/></svg>`;
}

function skillPowerTip(hero, equipped, book) {
  const damage = [];
  const guard = [];
  for (const key of equipped) {
    const name = book.find(skill => skill.id === key).data[0];
    if (hero.id === "vanguard") {
      if (["riposte", "aegis"].includes(key)) guard.push(name);
      else if (["berserk", "shield-bash", "rend", "execute", "war-cry", "hamstring", "sunder", "reckoning"].includes(key)) damage.push(name);
    } else if (key === "signature" && hero.id === "warden") {
      guard.push(name);
    } else if (key === "fire" || (key === "signature" && ["arcanist", "ranger", "duelist", "alchemist"].includes(hero.id))) {
      damage.push(name);
    }
  }
  if (!damage.length && !guard.length) return "No equipped skill uses Skill power.";
  const list = new Intl.ListFormat("en-GB");
  const tips = [];
  if (damage.length) tips.push(`Direct hits from ${list.format(damage)} deal ${Math.round(hero.skillPower * 100)}% of their base damage.`);
  if (guard.length) {
    const bonus = Number(((hero.skillPower - 1) * 50).toFixed(2));
    tips.push(`For ${list.format(guard)}, Skill power adds ${bonus}% of each target’s maximum Guard before rounding.`);
  }
  return tips.join(" ");
}

function heroDossier(current, hero, player, run, expanded = false) {
  const id = current.id;
  const path = getSpecialization(id, player);
  const resource = resourceName(hero);
  const armor = getPatrolArmor(hero, run, player);
  const book = skillBook(id, player);
  const equipped = heroBuild(id, player).skills;
  const rest = campSkills[id];
  const attack = hero.attack.join("–");
  const critical = Math.round(hero.criticalChance * 100) + "%";
  const power = Math.round(hero.skillPower * 100) + "%";
  const stats = [
    ["attack", "Attack", attack, `A basic attack starts with a roll of ${attack} damage. Weapons, bonuses and enemy defenses can change the result.`],
    ["hp", "HP", hero.hp + " / " + hero.maxHp, `This hero has ${hero.hp} of ${hero.maxHp} health points left. At 0 HP, they fall and stop acting.`],
    ["guard", "Guard", hero.shield + " / " + hero.maxShield, `On a block, Guard takes the damage left after Armor and Barrier. At full strength it can absorb ${hero.maxShield} damage.`],
    ["armor", "Armor", armor, `${armor} Armor reduces damage from enemy strikes by ${armorPercent(armor)} before penetration.`],
    ["pierce", "Penetration", hero.armorPenetration + "%", `This hero ignores ${hero.armorPenetration}% of the enemy Armor left after Sunder.`],
    ["power", resource, hero.energy + " / " + hero.maxEnergy, `Spend ${resource} to use skills. This hero has ${hero.energy} ${resource} and can hold up to ${hero.maxEnergy}.`],
    ["speed", "Initiative", hero.initiative, `At ${hero.initiative} Initiative, this hero acts before anyone with a lower number. Heroes win ties against enemies.`],
    ["block", "Block chance", hero.blockChance + "%", `With Guard left, the chance to block after Barrier is ${hero.blockChance}%. If the block fails, HP takes the remaining damage.`],
    ["crit", "Critical chance", critical, `Basic attacks have a base ${critical} chance to deal 50% more damage before defenses.` +
      (equipped.includes("berserk") ? " Berserk’s chance is 25 percentage points higher." : "")],
    ["evade", "Evasion", hero.evasion + "%", `The chance to dodge an ordinary enemy attack is ${hero.evasion}%. Evasion does not work against skills or charged attacks.`],
    ["star", "Skill power", power, skillPowerTip(hero, equipped, book)],
    ["barrier", "Barrier", hero.barrier + " / " + hero.maxBarrier, `Each point absorbs 1 damage before Guard or HP, even without a block. This hero can hold up to ${hero.maxBarrier} Barrier.`],
  ];
  const help = (label, text) => `<button type="button" class="hint-trigger" aria-label="About ${label}" aria-description="${escapeHtml(text)}" aria-controls="patrolHint">i</button>`;
  const sunder = id === "vanguard" ? help("Sunder", "Sunder lowers a foe’s Armor for the whole squad. Find the seam removes up to 3 Armor for 3 rounds.") : "";
  const ability = (icon, name, text, cost = "") => `<div class="dossier-ability">
    <span class="dossier-mark" aria-hidden="true">${icon}</span>
    <div><div class="dossier-title"><strong>${name}</strong>${cost ? `<span>${cost}</span>` : ""}</div>
    <p>${text}</p></div></div>`;
  const techniques = equipped.map(key => {
    const [name, cost, cooldown, , text] = book.find(skill => skill.id === key).data;
    return ability(skillMarks[key] || dossierIcon("star"), name,
      text + (cooldown ? ` Cooldown of ${cooldown} ${cooldown === 1 ? "round" : "rounds"}.` : ""), cost + " " + resource);
  }).join("");
  return `<details class="stat-dossier hero-dossier"${expanded ? " open" : ""}>
    <summary>Stats &amp; abilities</summary>
    ${id === "vanguard" ? ability(dossierIcon("breaker"), current.skill, pathsOpen(player) ? path.description : resourceRule(id, player), pathsOpen(player) ? path.name : "Class trait") : ""}
    ${techniques || "<p>Only basic attacks are equipped.</p>"}
    ${id !== "vanguard" || pathsOpen(player) ? `<p class="dossier-rule"><strong>Building ${resource}</strong> ${resourceRule(id, player)}</p>` : ""}
    <h4>${run.status === "camp" ? "Patrol starting stats" : "Current stats"}</h4>
    <dl class="dossier-stats">${stats.map(([key, label, value, tip]) =>
      `<div><dt>${dossierIcon(key)}${label}${help(label, tip)}</dt><dd>${value}</dd></div>`).join("")}</dl>
    <p>Armor reduces damage by ${armorPercent(armor)} before penetration. Barrier absorbs hits first. On a block, Guard takes the remaining damage before HP.</p>
    ${ability(dossierIcon("camp"), rest.name + sunder, rest.effect)}
    <p><strong>Short rest</strong> ${rest.short}</p><p><strong>Long rest</strong> ${rest.long}</p>
  </details>`;
}

function draftHeroName(id) {
  return normalizeHeroName(startingParty.names[id], id, startingParty.appearances[id]);
}

function renderStartingParty(focus) {
  const { startingRoster, heroProfile } = app.elements;
  const { selected } = startingParty;
  startingParty.partyIds = [selected];
  const heroLabel = (member) => {
    const name = escapeHtml(draftHeroName(member.id));
    return `<strong dir="auto" data-hero-name="${member.id}" title="${name}">${name}</strong>`;
  };
  const hero = partyRoleById.get(selected);

  const kit = fieldKitDefinitions[selected][0];
  const preview=createDefaultState(selected);
  Object.assign(preview.player,startingParty,{leaderId:selected,partyIds:[selected],partySize:1});
  const heroStats=createPatrolParty(preview.player)[0];
  const cards = startingContracts.map((id) => {
    const member = partyRoleById.get(id);
    return `<button type="button" class="recruit-card" data-action="inspect" data-choice-id="${id}" aria-pressed="${id === selected}">
      ${heroPortrait(id, startingParty)}
      ${heroLabel(member)}<small>${member.role}</small>
      <span class="recruit-build">${id === "vanguard" ? "Offense" : "Defense"}</span></button>`;
  }).join("");
  startingRoster.innerHTML = `
    <div class="recruit-row">${cards}</div>
    <div class="recruit-tiers">
      <h4>Later at the Barracks</h4>
      <p>Build a second bunk for ${campImprovements.secondBunk[3]} gold. Each new hire costs ${CONTRACT_PRICE} gold.</p>
      <dl>${barracksContracts.map(({ ids, renown }) => `<div>
        <dt>${renown ? renown + " Renown" : "Second bunk"}</dt>
        <dd>${ids.map(heroClassName).join(" &amp; ")}</dd></div>`).join("")}</dl>
    </div>`;
  heroProfile.innerHTML = `
    <div class="hero-intro">
      <h3>${heroLabel(hero)} <span>${hero.role}</span></h3>
      <p class="role-story">${classLore[selected]}</p>
    </div>
    <div class="picker-looks"><h4>Appearance</h4>${appearanceControls(selected, startingParty)}</div>
    <label class="picker-name" for="heroName">Hero name
      <input id="heroName" type="text" maxlength="32" autocomplete="off" spellcheck="false" dir="auto">
    </label>
    <div class="picker-kit">
      <h4>Patrol opportunity · ${kit.name}</h4>
      <p>${kit.description}</p>
    </div>
    ${heroDossier(hero, heroStats, preview.player, preview.run, heroProfile.querySelector(".stat-dossier")?.open)}`;
  bindDossierHints(heroProfile);
  const input = heroProfile.querySelector("#heroName");
  input.placeholder = defaultHeroName(selected, startingParty.appearances[selected]);
  input.value = startingParty.names[selected] || "";
  input.addEventListener("input", () => {
    // Leave the input, selection and any in-progress composition alone.
    startingParty.names[selected] = input.value;
    const name = draftHeroName(selected);
    app.elements.partyPicker.querySelectorAll(`[data-hero-name="${selected}"]`).forEach(label => {
      label.textContent = name;
      label.title = name;
    });
    // Wrapped names can push the field behind the sticky signing bar.
    input.scrollIntoView?.({ block: "nearest" });
  });
  app.elements.pickerHint.textContent = `${FOUNDING_GOLD} gold available · ${FOUNDING_GOLD - CONTRACT_PRICE} after signing`;
  app.elements.enterCamp.textContent = `Hire ${heroClassName(selected)} · ${CONTRACT_PRICE}g`;
  drawStartingHero();
  drawHeroPortraits(app.elements.partyPicker, startingParty);
  for (const section of [startingRoster, heroProfile]) {
    section.querySelectorAll("button[data-action]").forEach((button) => {
      button.addEventListener("click", () => handlePickerAction(button.dataset));
      if (focus && button.dataset.action === focus.action && button.dataset.choiceId === focus.choiceId) {
        button.focus();
      }
    });
  }
}

function handlePickerAction({ action, choiceId }) {
  if (!startingParty) return;
  const { selected, appearances } = startingParty;
  if (action === "inspect" && startingContracts.includes(choiceId)) {
    startingParty.selected = choiceId;
  } else if (action === "appearance" && appearanceOptions[selected].some(({ id }) => id === choiceId)) {
    appearances[selected] = choiceId;
  } else {
    return;
  }
  renderStartingParty({ action, choiceId });
}

function heroSpriteKey(id, player = app.state.player) {
  const alternate = isAlternateLook(id, player);
  const spec = player.specializations?.[id] || specializationDefinitions[id][0].id;
  if (id === "vanguard") {
    if (spec !== "protection") return `${alternate ? "alt" : "fighter"}:${spec}`;
  } else if (spec !== specializationDefinitions[id][0].id) {
    return `${alternate ? "alt" : "party"}:${spec}`;
  }
  return `${alternate ? "alt" : "party"}:${id}`;
}

function drawStartingHero(timestamp = performance.now()) {
  if (loanBattle && !startingParty) return drawLoanField(timestamp);
  if (!startingParty || app.elements.partyPicker.hidden) return;
  const pose = reduceMotion ? null : fieldMotion.poseFor(startingParty.selected, 0, timestamp);
  drawHeroPreview(app.elements.previewSprite, startingParty.selected, startingParty, pose);
}

function drawHeroPreview(canvas, id, player, pose = null) {
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  const { width, height } = canvas;
  const layout = getRasterCombatantLayout(heroSpriteKey(id, player), width / 2, height * 0.94,
    { maxWidth: width * 0.9, maxHeight: height * 0.88 });
  context.clearRect(0, 0, width, height);
  if (layout) drawHero(context, layout, id, player, false, pose);
}

function drawPathOptions() {
  const { pathPreview, pathOptions } = app.elements;
  if (!pathPreview.open) return;
  const player = startingParty || app.state.player;
  const id = startingParty ? startingParty.selected : player.partyIds[formationSlot];
  pathOptions.querySelectorAll("canvas").forEach((canvas) => {
    drawHeroPreview(canvas, id, { ...player, specializations: { [id]: canvas.dataset.path } });
  });
}

function comparePaths() {
  if(startingParty || !pathsOpen(app.state.player))return;
  const { pathPreview, pathTitle, pathHint, pathOptions, formationPanel } = app.elements;
  const player = startingParty || app.state.player;
  const id = startingParty ? startingParty.selected : player.partyIds[formationSlot];
  const editable = Boolean(startingParty) || app.state.run.status === "camp";
  const current = getSpecialization(id, player);
  pathTitle.textContent = `${heroClassName(id)} paths`;
  pathHint.textContent = editable ? "Choose a path. You can switch at camp." : "Return to camp to switch paths.";
  pathOptions.innerHTML = specializationDefinitions[id].map((path) => `
    <button type="button" data-action="pickPath" data-choice-id="${path.id}"
      aria-pressed="${path.id === current.id}" ${editable ? "" : "disabled"}>
      <canvas width="520" height="550" data-path="${path.id}" aria-hidden="true"></canvas>
      <span><strong>${path.name}</strong>
        <small>${path.style}</small>${path.description}</span>
    </button>`).join("");
  pathOptions.querySelectorAll("button[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!editable) return;
      const { choiceId } = button.dataset;
      pathPreview.close();
      if (startingParty) {
        handlePickerAction({ action: "build", choiceId });
      } else {
        handleFormationAction({ action: "specialize", choiceId });
        restoreActionFocus(formationPanel, { action: "comparePaths" });
      }
    });
  });
  pathPreview.showModal();
  drawPathOptions();
}

function commitStartingParty() {
  const ui = app.elements;
  const replacing = hasJourney || protectedSave !== null;
  if (!startingContracts.includes(startingParty?.selected) || loanBattle?.run.status !== "won" || (replacing && !ui.replaceJourney.open)) return;
  const next = createDefaultState(startingParty.selected);
  next.player.names = Object.fromEntries(partyRoleTemplates.map(({id}) => [id, draftHeroName(id)]));
  next.player.name = next.player.names[next.player.leaderId];
  next.player.specializations = normalizeSpecializations(startingParty.specializations);
  next.player.appearances = normalizeRoleSelections(startingParty.appearances, appearanceOptions);
  // Keep the old journey live until its replacement has been written successfully.
  try {
    writeSave(serializeSave(next), replacing);
  } catch (error) {
    if (replacing) {
      ui.replaceError.textContent = "Saving failed. " + error.message;
      ui.replaceError.hidden = false;
      return;
    }
    storageUnavailable = true;
  }
  if (ui.replaceJourney.open) ui.replaceJourney.close();
  app.state = next;
  restoreFocus(next.run);
  trainingHero = null;
  gearTarget = null;
  forgeList = null;
  startupSaveNotice = "";
  hasJourney = true;
  formationSlot = 0;
  salvageArmedItemId = null;
  inventorySlotFilter = "all";
  ui.saveDataField.value = "";
  setSaveStatus(storageUnavailable ? "Export your progress before leaving." : "Journey saved.", storageUnavailable ? "error" : "success");
  enterGame();
  // Only the founder sees this invitation. Continue and imports never trigger it.
  document.getElementById("campGuide").hidden = false;
  document.getElementById("guideJournal").focus({ preventScroll: true });
}

function enterGame() {
  document.getElementById("campGuide").hidden = true;
  const ui = app.elements;
  clearPartyDraft();
  ui.opening.hidden = true;
  ui.appShell.hidden = false;
  render();
  refreshSceneAnimation();
  globalThis.scrollTo?.(0, 0);
  const command = [...ui.actionButtons.querySelectorAll("button[data-action]")].find((button) => !button.disabled);
  if (!focusPatrolReport()) command?.focus({ preventScroll: true });
  // Continue can land between fights, with Exit one row below the focused button.
  if (isCompactSidebar() && ["patrol", "loot", "victory"].includes(app.state.run.status)) {
    ui.actionButtons.scrollIntoView?.({ block: "nearest" });
  }
}

function openOnboarding() {
  stopAutoBattle(true, "Auto paused · Guide opened");
  const activeElement = document.activeElement;
  const canRestoreActiveElement =
    activeElement &&
    activeElement !== document.body &&
    activeElement !== document.documentElement &&
    activeElement.isConnected !== false &&
    activeElement.tabIndex >= 0 &&
    typeof activeElement.focus === "function";
  onboardingReturnFocus = canRestoreActiveElement
    ? activeElement
    : [...app.elements.actionButtons.querySelectorAll("button[data-action]")].find((button) => !button.disabled) || app.elements.helpButton;
  suspendSidebarForOnboarding(true);
  updateOnboardingModality(true);
  onboardingStepIndex = 0;
  renderOnboarding();
  app.elements.onboardingOverlay.hidden = false;
  app.elements.closeOnboardingButton.focus();
}

function closeOnboarding(markSeen) {
  app.elements.onboardingOverlay.hidden = true;
  if (markSeen) {
    try {
      localStorage.setItem(ONBOARDING_KEY, "seen");
    } catch (error) {
      // The guide can still be dismissed for this page session.
    }
  }
  const returnTarget = onboardingReturnFocus;
  updateOnboardingModality(false);
  suspendSidebarForOnboarding(false);
  const compactDrawerOwnsFocus = sidebarOpen && isCompactSidebar();
  const safeReturnTarget = compactDrawerOwnsFocus && !app.elements.sidebarDrawer.contains(returnTarget)
    ? app.elements.sidebarCloseButton
    : returnTarget;
  safeReturnTarget?.focus?.();
  onboardingReturnFocus = null;
}

function suspendSidebarForOnboarding(suspended) {
  if (!sidebarOpen) return;
  app.elements.sidebarDrawer.inert = suspended;
  if (suspended) {
    app.elements.sidebarDrawer.setAttribute("aria-hidden", "true");
    app.elements.sidebarDrawer.removeAttribute?.("aria-modal");
  } else {
    app.elements.sidebarDrawer.removeAttribute?.("aria-hidden");
    updateSidebarModality(true);
  }
}

function updateOnboardingModality(open) {
  app.elements.appShell.inert = open;
  if (open) {
    app.elements.appShell.setAttribute("aria-hidden", "true");
  } else {
    app.elements.appShell.removeAttribute?.("aria-hidden");
  }
}

function previousOnboardingStep() {
  onboardingStepIndex = Math.max(0, onboardingStepIndex - 1);
  renderOnboarding();
}

function nextOnboardingStep() {
  if (onboardingStepIndex >= onboardingSteps.length - 1) {
    closeOnboarding(true);
    return;
  }
  onboardingStepIndex += 1;
  renderOnboarding();
}

function renderOnboarding() {
  const step = onboardingSteps[onboardingStepIndex];
  app.elements.onboardingStepLabel.textContent = `Step ${onboardingStepIndex + 1} of ${onboardingSteps.length}`;
  app.elements.onboardingTitle.textContent = step.title;
  app.elements.onboardingText.textContent = step.text;
  app.elements.onboardingPoints.innerHTML = step.points.map((point) => `<li>${point}</li>`).join("");
  app.elements.onboardingDots.innerHTML = onboardingSteps
    .map((_, index) => `<span class="onboarding-dot ${index === onboardingStepIndex ? "is-active" : ""}"></span>`)
    .join("");
  app.elements.onboardingBackButton.disabled = onboardingStepIndex === 0;
  app.elements.onboardingNextButton.textContent =
    onboardingStepIndex === onboardingSteps.length - 1 ? "Got it" : "Next";
}

function activateProgressionTab(tabName, launcher = null, moveFocus = false) {
  const targetPanel = document.querySelector(`.progression-section[data-panel="${tabName}"]`);
  if (!targetPanel) {
    return;
  }
  const switchingPanel = targetPanel.hidden;
  if (switchingPanel) forgeList = null;
  if (switchingPanel && sidebarOpen) {
    cancelSaveReset();
    sidebarScrollPositions.set(activeSidebarPanel, app.elements.sidebarDrawerContent.scrollTop);
  }
  app.elements.drawerFeedback.hidden = true;
  activeSidebarPanel = tabName;
  document.querySelectorAll(".progression-tab").forEach((button) => {
    const isActive = button.dataset.tab === tabName;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-expanded", String(isActive));
  });
  document.querySelectorAll(".progression-section").forEach((panel) => {
    const isActive = panel.dataset.panel === tabName;
    panel.classList.toggle("is-active", isActive);
    panel.hidden = !isActive;
  });
  app.elements.sidebarDrawerTitle.textContent = sidebarPanelTitles[tabName] || "Field Manual";
  renderSidebarPanel(tabName);
  openSidebarDrawer(launcher || document.querySelector(`.progression-tab[data-tab="${tabName}"]`), moveFocus);
  // Hidden drawers have no scrollable box. Restore only after showing the new content.
  if (tabName === "quests" && document.getElementById("tab-quests").dataset.count) {
    document.getElementById("questGroup").open = true;
    app.elements.sidebarDrawerContent.scrollTop = 0;
  } else {
    app.elements.sidebarDrawerContent.scrollTop = sidebarScrollPositions.get(tabName) || 0;
  }
}

function openSidebarDrawer(launcher, moveFocus = true) {
  stopAutoBattle(true, "Auto paused · Panel opened");
  sidebarOpen = true;
  // A shortcut inside the drawer disappears when it closes. Keep its camp launcher.
  if (launcher && !app.elements.sidebarDrawer.contains(launcher)) sidebarReturnFocus = launcher;
  app.elements.sidebarDrawer.hidden = false;
  app.elements.sidebarScrim.hidden = false;
  document.body.classList.add("sidebar-open");
  updateSidebarModality(true);
  if (moveFocus) {
    app.elements.sidebarCloseButton.focus();
  }
}

function closeSidebarDrawer(restoreFocus = true) {
  forgeList = null;
  if (!sidebarOpen) {
    return;
  }
  sidebarOpen = false;
  sidebarScrollPositions.set(activeSidebarPanel, app.elements.sidebarDrawerContent.scrollTop);
  salvageArmedItemId = null;
  cancelSaveReset();
  app.elements.sidebarDrawer.hidden = true;
  app.elements.sidebarScrim.hidden = true;
  document.body.classList.remove("sidebar-open");
  updateSidebarModality(false);
  document.querySelectorAll(".progression-tab").forEach((button) => {
    button.classList.remove("is-active");
    button.setAttribute("aria-expanded", "false");
  });
  const returnTarget = sidebarReturnFocus;
  sidebarReturnFocus = null;
  if (restoreFocus && returnTarget?.isConnected !== false && typeof returnTarget?.focus === "function") {
    returnTarget.focus();
  }
}

function isCompactSidebar() {
  return app.state.run.status === "camp" || (globalThis.matchMedia?.("(max-width: 1050px)")?.matches ?? false);
}

function updateSidebarModality(open) {
  const modal = open && isCompactSidebar();
  app.elements.sidebarDrawer.setAttribute("role", modal ? "dialog" : "region");
  if (modal) {
    app.elements.sidebarDrawer.setAttribute("aria-modal", "true");
  } else {
    app.elements.sidebarDrawer.removeAttribute?.("aria-modal");
  }
  [app.elements.appHeader, app.elements.adventureColumn, app.elements.fieldManualNav].forEach((surface) => {
    if (!surface) return;
    surface.inert = modal;
    if (modal) {
      surface.setAttribute("aria-hidden", "true");
    } else {
      surface.removeAttribute?.("aria-hidden");
    }
  });
}

function handleSidebarViewportChange() {
  if (!sidebarOpen || !app.elements.onboardingOverlay.hidden) return;
  const wasModal = app.elements.sidebarDrawer.getAttribute("aria-modal") === "true";
  updateSidebarModality(true);
  const isModal = app.elements.sidebarDrawer.getAttribute("aria-modal") === "true";
  if (!wasModal && isModal && !app.elements.sidebarDrawer.contains(document.activeElement)) {
    app.elements.sidebarCloseButton.focus();
  }
}

function handleGlobalKeydown(event) {
  if (event.key === "Escape" && patrolHintAnchor) {
    const dossier = patrolHintAnchor.closest(".hero-dossier");
    hidePatrolHint();
    if (dossier) {
      event.preventDefault();
      return;
    }
  }
  if (document.getElementById("orderMenu").open || document.getElementById("battleLedger").open || app.elements.restMenu.open || app.elements.gearPreview.open || app.elements.pathPreview.open || app.elements.armory.open) return;
  if (!app.elements.opening.hidden && app.elements.onboardingOverlay.hidden && !sidebarOpen) {
    if (app.elements.replaceJourney.open || app.elements.recoveryDialog.open) return;
    if (event.key === "Escape" && app.elements.titleScreen.hidden) {
      event.preventDefault();
      openingBack();
    }
    return;
  }
  if (!app.elements.onboardingOverlay.hidden) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeOnboarding(false);
      return;
    }
    if (event.key === "Tab") {
      trapKeyboardFocus(event, app.elements.onboardingOverlay);
    }
    return;
  }
  if (!sidebarOpen) {
    return;
  }
  if (event.key === "Tab" && isCompactSidebar()) {
    trapKeyboardFocus(event, app.elements.sidebarDrawer);
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    closeSidebarDrawer(true);
    return;
  }
}

function trapKeyboardFocus(event, container) {
  const focusable = [...container.querySelectorAll("button:not(:disabled), summary, textarea, input:not(:disabled), select:not(:disabled), [href], [tabindex]:not([tabindex='-1'])")]
    .filter((element) => !element.closest?.("[hidden]") && (typeof element.getClientRects !== "function" || element.getClientRects().length > 0));
  if (!focusable.length) {
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!container.contains(document.activeElement)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function render() {
  const { run } = app.state;
  if (autoBattle) {
    if (run !== autoBattle.run || run.status !== "combat" || run.currentEnemies !== autoBattle.enemies) {
      stopAutoBattle(false, run.status === "loot" ? "Auto finished this fight." : "");
    } else {
      const reason = autoBattleInterruption(run, autoBattle);
      if (reason) stopAutoBattle(false, "Auto paused · " + reason);
    }
  }
  refreshQuestEnergy(app.state.meta);
  gameAudio.setScene(app.state.run);
  syncDerivedStats();
  renderLabels();
  renderTown();
  renderRouteProgress();
  renderPatrolHud();
  const preview = renderCombatHud();
  renderLootReveal();
  renderAbilityActionBar();
  renderActions();
  if (app.state.run.status === "camp") {
    fieldMotion.clear();
    sceneEffects = [];
    renderAllSidebarPanels();
  } else if (sidebarOpen) {
    renderSidebarPanel(activeSidebarPanel, preview);
  }
  drawScene();
}

function renderAllSidebarPanels() {
  for (const panel of ["patrol", "fighter", "forge", "quests", "system"]) renderSidebarPanel(panel);
}

function renderSidebarPanel(panelName, preview) {
  if (panelName === "patrol") {
    renderRoundDetails(preview);
    renderSummary();
    renderRunBoons();
    renderLog();
  } else if (panelName === "fighter") {
    renderFormation();
    renderImprovements();
    renderStats();
    renderEquipment();
    renderTalents();
    renderAbilities();
    renderInventory();
  } else if (panelName === "forge") {
    renderCrafting();
    renderCampTrade();
    renderWorld();
  } else if (panelName === "quests") {
    renderQuests();
    renderAchievements();
    renderCodex();
  } else if (panelName === "system") {
    renderSaveTools();
  }
}

function describePack(loot, emptyLabel = "Empty") {
  const materials = Object.values(loot.materials).reduce((total, count) => total + count, 0);
  const parts = [];
  if (loot.gold) parts.push(`${loot.gold} gold`);
  if (materials) parts.push(`${materials} material${materials === 1 ? "" : "s"}`);
  if (loot.items.length) parts.push(`${loot.items.length} gear`);
  return parts.join(" · ") || emptyLabel;
}

// Kill bounties go straight to camp, so the pack alone understates a patrol.
function bountyReceipt(run) {
  return run.tabletGold ? ` · +${run.tabletGold.toLocaleString("en-US")} bounty gold` : "";
}

function setDockCount(tab, count, description) {
  const button = document.getElementById(`tab-${tab}`);
  button.setAttribute("aria-label", sidebarPanelTitles[tab] + (count ? `, ${count} ${description}` : ""));
  button.dataset.count = count ? String(count) : "";
}

// Surface a concrete stat or set improvement for an actual wearer. A higher
// item score alone is not sufficient when replacing a set piece.
function gearUpgrade(item, player, forging = false) {
  for (const id of gearRecipients(player)) {
    if (!canWear(item, id, player) || compareToEquipped(item, id) <= 0) continue;
    if (forging && player.inventory.some(i => i.id === item.id && canWear(i, id, player))) continue;
    const trial = withGear(player, id, item);
    const before = getEquipmentSetBonuses(player, id);
    const after = getEquipmentSetBonuses(trial, id);
    if (Object.keys(before).some(k => (after[k] || 0) < before[k])) continue;
    const stats = trainingStats(id, player);
    const delta = changedStats(stats, trainingStats(id, trial));
    if (delta || Object.keys(after).some(k => after[k] > (before[k] || 0))) return id;
  }
  return null;
}

function forgeOpportunity(pending = {}) {
  const { world, meta, player } = app.state;
  if (player.inventory.length >= MAX_INVENTORY_ITEMS) return null;
  for (const recipe of craftingRecipes) {
    if ((recipe.unlockRegionId && !world.unlockedRegionIds.includes(recipe.unlockRegionId)) ||
        meta.renown < (recipe.unlockRenown || 0) || meta.totalGold < recipe.costGold ||
        !Object.entries(recipe.materials).every(([id,n]) =>
          (player.stashMaterials[id] || 0) + (pending[id] || 0) >= n)) continue;
    const item = lootTable.find(entry => entry.id === recipe.createItemId);
    const heroId = gearUpgrade(item, player, true);
    if (heroId) return { recipe, heroId, label: item.name + " for " + rosterName(heroId, player) };
  }
  return null;
}

// Skills that apply an effect the first boss is weak to. Read by the camp briefing.
function bossAnswers(player) {
  const answers = { vanguard: ["shield-bash", "war-cry", "sunder", "hamstring"] };
  return player.partyIds.flatMap(id => {
    const ids = [...(answers[id] || []), "weaken",
      ...(id === "ranger" && getSpecialization(id, player).id !== "stalker" ? ["signature"] : [])];
    const equipped = heroBuild(id, player).skills;
    return skillBook(id, player).filter(skill => ids.includes(skill.id) && skill.data[3] <= player.level)
      .map(skill => ({ hero: rosterName(id, player), skill: skill.data[0], ready: equipped.includes(skill.id) }));
  });
}

function bossBriefing(region, player) {
  const pattern = bossPatterns[region.boss.toLowerCase().replace(/^the /, "").replaceAll(" ", "-")];
  if (!pattern) return "";
  const text = `${region.boss} · ${pattern.counter}.`;
  if (region.id !== "verdant-woods") return text;
  const answers = bossAnswers(player);
  const ready = answers.filter(answer => answer.ready);
  if (ready.length) return `${text} Ready: ${ready.map(a => a.hero + "’s " + a.skill).join(", ")}.`;
  if (answers.length) return `${text} Equip ${answers[0].hero}’s ${answers[0].skill} in the Training Hall.`;
  const ranger = contractRequirement("ranger", app.state.meta);
  return `${text} You can win without it, but hits land in full. A Vanguard’s Shield Bash or a Ranger’s mark${ranger ? " (" + ranger + ")" : ""} can Expose it.`;
}

function winText(count) { return `${count} ${count === 1 ? "win" : "wins"}`; }

function getCampOpportunity() {
  const { player, run, quests, meta } = app.state;
  if (run.status !== "camp") return null;
  const cull = quests.find(q => q.id === "kill-count");
  if (cull?.completed && !cull.claimed) {
    return { tab: "quests", group: "questGroup", label: `Journal · ${cull.name} · Claim ${cull.rewardGold}g`,
      target: '[data-action="claimQuest"][data-quest-id="kill-count"]' };
  }
  const opened = meta.newRegions?.at(-1);
  if (opened) return { tab: "forge", group: "patrolSetup", label: `New region · Select ${getRegionDefinition(opened).name}`, opened,
    target: `[data-action="selectRegion"][data-region-id="${opened}"]` };
  // A founder alone beside an open bunk usually means the new hire was overlooked.
  const reserve = player.ownedHeroIds.find(id => !player.partyIds.includes(id));
  if (reserve && !soloByChoice && player.partyIds.length === 1 && partyCapacity(meta) > 1) {
    return { tab: "fighter", group: "formationGroup", label: `Deploy ${rosterName(reserve, player)} · Bunk open`,
      target: `[data-action="deployHero"][data-choice-id="${reserve}"]` };
  }
  if (meta.boardJob?.ready) {
    return { tab: "quests", group: "questGroup", label: "Journal · Claim " + boardTerms(meta.boardJob).name,
      openBoard:true, target: '[data-action="claimJob"]' };
  }
  const tracked = upgradeGoalProgress();
  if (tracked && (tracked.ready || tracked.next.available)) return tracked.next;
  const reward = quests.find(q => isQuestUnlocked(q) && q.completed && !q.claimed);
  if (reward) return { tab:"quests", group:"questGroup", label:"Claim " + reward.name,
    target:'[data-action="claimQuest"][data-quest-id="' + reward.id + '"]' };
  if (tracked) {
    const action = { forgeGroup:"Review recipe", formationGroup:"View roster", barracksGroup:"View bunk costs", gearGroup:"Manage inventory" };
    return { ...tracked.next, label:action[tracked.next.group] };
  }
  if (player.talentPoints > 0 && talentDefinitions.some((talent) => (player.talents[talent.id] || 0) < talent.maxRank)) {
    return { tab: "fighter", group: "talentsGroup", label: "Spend a talent point", target:'[data-action="talent"]:enabled' };
  }
  for (const item of player.inventory) {
    const heroId = gearUpgrade(item, player);
    if (heroId) return { tab: "fighter", group: "gearGroup", heroId,
      label: `Compare ${item.name} for ${rosterName(heroId,player)}`,
      target: '[data-action="previewGear"]', previewId: item.instanceId };
  }

  if (player.ownedHeroIds.length < partyCapacity(meta) && meta.totalGold >= CONTRACT_PRICE &&
      partyRoleTemplates.some(hero => !player.ownedHeroIds.includes(hero.id) && !contractRequirement(hero.id,meta))) {
    return { tab: "fighter", group: "formationGroup", label: "Hire a hero", target: '[data-action="hireHero"]:enabled' };
  }
  const bunk = bunkOrder.find(key => improvementReady(key));
  if (bunk) return { tab: "fighter", group: "barracksGroup", label: "Build the " + campImprovements[bunk][0].toLowerCase(), target:'[data-improve="' + bunk + '"]' };
  const opportunity = forgeOpportunity();
  if (opportunity) return { tab: "forge", group: "forgeGroup", heroId: opportunity.heroId,
    label: "Forge " + opportunity.label, target: `[data-recipe-id="${opportunity.recipe.id}"]` };
  const choice = campTrainingChoices(player)[0];
  if (choice) return { choice, label: "Choose " + choice.label.toLowerCase() + " for " + rosterName(choice.heroes[0], player) };
  return null;
}

// Persist the encounter slot, never the enemy object or its display name.
// Old saves have no plan. A lone survivor no longer needs redirection.
function normalizeFocus(run) {
  if (run.status === "combat" && typeof run.focusEnemyId === "string") {
    const standing = run.currentEnemies.filter(enemy => enemy.hp > 0);
    const target = standing.find(enemy => enemy.combatId === run.focusEnemyId);
    if (target && standing.length > 1) {
      run.focusBasics = run.focusBasics === true;
      return target;
    }
  }
  delete run.focusEnemyId;
  delete run.focusBasics;
  return null;
}

function restoreFocus(run) {
  focusTarget = normalizeFocus(run);
  focusBasics = Boolean(focusTarget && run.focusBasics);
  pinnedEnemy = focusTarget;
}

function applyFocusOrder(target, fromForecast, renew = false) {
  const run = app.state.run;
  const standing = getActiveCombatEnemies(run).filter(enemy => enemy.hp > 0);
  if (run.status !== "combat" || standing.length < 2 || !standing.includes(target)) return;
  stopAutoBattle(true, "Auto paused · Target changed");
  const cancel = !renew && target === focusTarget;
  run.focusEnemyId = cancel ? null : target.combatId;
  run.focusBasics = !cancel;
  focusTarget = normalizeFocus(run);
  focusBasics = Boolean(focusTarget);
  // Keep the current layout through cancellation. Only a forecast selection
  // may bring a different card to the front before the next action.
  if (fromForecast && focusTarget) pinnedEnemy = focusTarget;
  persistProgress();
  if (fromForecast) closeSidebarDrawer(false);
  const preview = renderCombatHud();
  updateFieldObjective(run);
  if (sidebarOpen && activeSidebarPanel === "patrol") renderRoundDetails(preview);
  drawScene();
  const buttons = app.elements.enemyRoster.querySelectorAll("[data-focus-foe]");
  const next = [...buttons].find(candidate => candidate.dataset.focusFoe === target.combatId);
  if (next?.offsetWidth) next.focus({ preventScroll: true });
  else app.elements.enemyForceLabel.focus();
}

app.elements.renewFocus.addEventListener("click", () => {
  if (focusTarget && !focusBasics) applyFocusOrder(focusTarget, false, true);
});

function bindFocusOrders(container) {
  for (const button of container.querySelectorAll("[data-focus-foe]")) {
    button.addEventListener("click", () => {
      const target = app.state.run.currentEnemies.find(enemy => enemy.combatId === button.dataset.focusFoe);
      applyFocusOrder(target, container === app.elements.roundDetails);
    });
  }
}

// Use the original formation, including casualties. The HUD sorts threats separately.
function combatantLabel(actor, run = app.state.run) {
  if (!actor.combatId) return actor.name;
  const slot = run.currentEnemies.indexOf(actor) + 1;
  return formatEnemyName(actor) + (slot ? " #" + slot : "");
}

function bossForecastMarkup(enemy, forecast) {
  const { move, hits, next, phase, hint } = forecast.boss;
  const line = hits.map(hit => `<span>${escapeHtml(hit.name)} <b>${hit.min}–${hit.max}</b></span>`).join("");
  const second = enemy.phase;
  const change = `+${Math.round((second.attackMultiplier - 1) * 100)}% attack${second.armor ? ` · +${second.armor} Armor` : ""}`;
  const opener = bossPatterns[enemy.id].moves[1][0].name;
  return `<div class="boss-forecast" data-boss="${enemy.id}">
    <strong>${escapeHtml(combatantLabel(enemy))} · ${move.name}${forecast.charged ? " · Charged ×1.55" : ""}</strong>
    <p>Targets ${bossTargetLabels[move.aim]} at the start of the round. Ties follow formation order.</p>
    <div>${line}</div>
    <p>${hint}.${move.siphon ? " The boss can steal up to 4% of its maximum HP." : ""}${move.drain === 12 ? " Each hero without Guard loses up to 12 Energy." : ""}</p>
    <p>${phase ? `${second.name} · ${change}. Next comes ${next.name}.` :
      `Next comes ${next.name}. If ${escapeHtml(combatantLabel(enemy))} survives at ${Math.floor(enemy.maxHp * second.threshold)} HP or less, ${second.name} begins (${change}). ${opener} replaces the following move.`}</p>
    <details><summary>Both phases and counters</summary>${bossPatternNotes(enemy)}</details>
  </div>`;
}

// Borrow the HUD's result only within this render. A drawer opened on its own
// must sample the current plan, even when the round number has not changed.
function renderRoundDetails(preview) {
  const { run, campReport } = app.state;
  const { lastReport, roundDetails } = app.elements;
  lastReport.hidden = run.status !== "camp" || !campReport;
  lastReport.textContent = [firstClearRecord(app.state)?.consequence, campReport].filter(Boolean).join(" ");
  const outlook = preview?.outlook ?? getRoundOutlook(run);
  roundDetails.hidden = !outlook.enemies.length;
  if (roundDetails.hidden) {
    roundDetails.open = false;
    return;
  }
  const enemies = getActiveCombatEnemies(run);
  const losses = preview?.losses ?? estimateRoundDamage(run.party, enemies);
  const special = outlook.enemies.find(foe => foe.boss);
  const caster = outlook.enemies.find(foe => foe.skill);
  const skill = caster?.skill;
  const turns = actionOrder(run);
  const firstHero = turns.findIndex(actor => !actor.combatId);
  const casterIndex = turns.findIndex(actor => actor.combatId === caster?.id);
  const canInterrupt = firstHero >= 0 && firstHero < casterIndex;
  const rows = outlook.enemies.map((foe) => {
    const actor = enemies.find((enemy) => (enemy.combatId || enemy.id) === foe.id);
    const effects = actor.statuses.map(({id, turns, potency}) => `${id === "vulnerable" ? "Exposed" : id === "sundered" ? "Sundered −" + potency + " Armor" : sentenceCase(id)} ×${turns}`).join(" · ");
    const guarding = getEnemyIntent(actor).tone === "guard";
    const label = combatantLabel(actor, run);
    const order = outlook.enemies.length > 1 && actor.combatId ? `<button type="button" data-focus-foe="${escapeHtml(foe.id)}"
      aria-label="Focus ${escapeHtml(label)}" aria-pressed="${actor === focusTarget}">${actor === focusTarget ? "Cancel" : "Focus"}</button>` : "";
    const link = foe.skill ? 'data-caster' : foe.boss ? 'data-boss-detail' : '';
    return `<li><div class="forecast-foe" ${link} tabindex="-1" data-inspect="${escapeHtml(foe.id)}">${foe.skill ? "<b>Caster · </b>" : ""}${escapeHtml(label)}${foe.skill ? " · " + foe.skill.name : ""}${foe.charged ? " · Charged" : ""}
      ${foe.skill ? `<small>→ ${escapeHtml(foe.skill.aim)} · ${escapeHtml(foe.skill.effect)}</small>` : ""}
      ${foe.pilgrims ? `<small>${pilgrimTag} Marked strike → Pilgrims ${foe.min}–${foe.max} before protection. Defeat or weaken this foe before it acts. Guard, Barrier and healing protect the pilgrims.</small>` : ""}
      <small>${initiativeOf(actor)} Init · ${actor.energy} Energy</small>
      <div class="forecast-bars">${combatLifeBars(actor, label, losses.get(actor))}</div>
      ${guarding ? "<small>Blocking · ordinary hits halved</small>" : ""}
      <small>Armor ${armorAfterReduction(actor)} · ${armorPercent(armorAfterReduction(actor))} reduction · ${enemyPenetration(actor, run)}% Armor Pen.</small>
      ${effects ? `<small>${escapeHtml(effects)}</small>` : ""}</div>
      <strong>${foe.acted ? "Acted" : foe.min === foe.max ? foe.max : foe.min + "–" + foe.max}</strong>${order}</li>`;
  });
  roundDetails.innerHTML = `<summary>Enemy forecast · Round ${run.turn}</summary>
    <p><b>${escapeHtml(encounterTactic(run))}</b></p>
    <ol class="initiative-line" tabindex="-1" aria-label="Initiative order">${initiativeQueueMarkup(run)}</ol>
    <p>Stripes show expected damage. Ranges assume the foe survives to act.</p>
    ${skill ? `<div class="skill-forecast">
      <strong>${skill.name} · ${escapeHtml(skill.source)} → ${escapeHtml(skill.aim)}</strong>
      <p>${skill.effect}. ${canInterrupt ? "Only heroes ahead of the caster can interrupt this turn." : "The caster acts before your heroes."}</p>
      <button type="button" data-focus-foe="${escapeHtml(caster.id)}" aria-pressed="${focusTarget?.combatId === caster.id}">${focusTarget?.combatId === caster.id ? "Cancel focus" : "Focus " + escapeHtml(skill.source)}</button>
    </div>` : ""}
    ${special ? bossForecastMarkup(enemies.find(enemy => enemy.boss), special) : ""}
    <ul class="forecast-list" tabindex="-1" aria-label="Standing enemies in formation order">${rows.join("")}</ul>
    <p>Up to ${outlook.maxIncoming} total strike damage if all attack. Your skills can prevent hits.${outlook.scorch ? ` Scorch can add ${outlook.scorch} damage per surviving hero.` : ""}</p>
    <p>Highest initiative acts first. Ties favor heroes, then formation order. ${skill ? "Unmarked strikes target a random hero." : special ? "Only escorts pick random targets. The boss range above totals its marked hits." : "Surviving foes pick random targets."} Hit ranges include Armor, regional effects and possible boss phases.</p>
    ${outlook.enemies.length > 1 ? `<p>Focus directs single-target skills until the foe falls or you cancel. Basics follow for one round. Use Renew basics to repeat the order. Focus costs no Energy. Healing and group skills choose their own targets.</p>` : ""}
    <p>Armor reduces damage before Barrier. Each hero then rolls to block with Guard. A missed block hits HP directly. Sunder lowers Armor for the squad. Armor Pen. ignores a share of what remains.</p>
    <p>Hero resources carry between fights. Tap a hero to check costs and give an order. Quest Energy pays for travel and rest.</p>
    ${run.party.map(h => `<p><b>${escapeHtml(h.role)} · ${resourceName(h)} ${h.energy}/100</b> · ${resourceRule(h.id, app.state.player)}</p>`).join("")}`;
  bindFocusOrders(roundDetails);
}

function regionCue(run) {
  if (run.regionId === "frostpeak-bastion") return `Cold ${run.regionalState.cold}/4`;
  if (run.regionId === "sunscar-wastes") return `Heat ${run.regionalState.heat}/5`;
  if (run.regionId === "astral-archive") return getActiveAstralLaw(run)?.name || "";
  return "";
}

function renderSaveWarning() {
  app.elements.saveWarning.hidden = !storageUnavailable;
  if (storageUnavailable) {
    app.elements.saveWarning.textContent = protectedSave !== null
      ? "Saving paused. Copy your original save from the title screen before leaving."
      : "Progress could not be saved. Open Options and export your save before leaving.";
  }
}

function renderLabels() {
  const { run, meta, player } = app.state;
  renderSaveWarning();
  const packSummary = describePack(captureRunLoot());
  const viewMode = getViewMode(run.status);
  const modeLabel = viewMode === "discovery" ? "Patrol Event" : sentenceCase(viewMode);
  if (document.body?.dataset) {
    document.body.dataset.gameMode = viewMode;
  }
  if (app.elements.gameLayout?.dataset) {
    app.elements.gameLayout.dataset.mode = viewMode;
    app.elements.gameLayout.dataset.founding = String(viewMode === "camp" && app.state.meta.runs === 0);
  }
  app.elements.missionEventLabel.textContent = {
    camp: "Camp Briefing",
    patrol: "Patrol Report",
    discovery: modeLabel,
    combat: run.partialRound ? "This round" : "Next Round",
    loot: "After Battle",
    complete: "Boss group defeated",
    dead: "Patrol Lost",
  }[viewMode] || "Current Event";
  const activeRegion = getRegionDefinition(run.status === "camp" ? app.state.world.selectedRegionId : run.regionId);
  app.elements.regionTitle.textContent = viewMode==="camp" ? "Ridge Camp" : activeRegion?.name || "Verdant Woods";
  if (viewMode === "patrol") {
    app.elements.missionEventLabel.textContent = run.floor === 1 ? activeRegion.name : activeRegion?.depthNames?.[run.floor - 1] || "Patrol Report";
  }
  const inCamp = viewMode === "camp";
  app.elements.floorLabel.textContent = inCamp ? "Safe zone" : `Level ${run.floor}`;
  app.elements.runStateLabel.textContent = inCamp ? "" : ` · ${regionCue(run) || modeLabel}`;
  app.elements.setupButton.hidden = !inCamp;
  app.elements.entryLabel.textContent = inCamp ? activeRegion.name : "Entry " + areaEntryFee(activeRegion.id);

  app.elements.packReadout.hidden = inCamp || viewMode === "dead";
  app.elements.packLabel.textContent = viewMode === "complete" ? "To bank" : "At risk";
  app.elements.packReadout.title = "Inspect the patrol pack and return options";
  app.elements.packTotals.textContent = describePack(captureRunLoot()).replace(/(\d+) materials?/, "$1/" + materialCapacity() + " mats");
  app.elements.playerLevelLabel.textContent = `Level ${player.level}`;
  app.elements.xpLabel.textContent = player.level === 99 ? "Max level" : `${player.xp} / ${levelCost(player)} XP`;
  app.elements.xpBar.style.width = player.level === 99 ? "100%" : `${clamp(player.xp / levelCost(player) * 100, 0, 100)}%`;
  app.elements.resourceLabel.textContent = `${meta.totalGold} Gold`;
  app.elements.headerRenown.textContent = `${meta.renown} Renown`;
  const gearScore = calculateGearScore(equipmentForHero(player));
  app.elements.gearScoreLabel.textContent = `Gear Score ${gearScore}`;
  app.elements.gearScoreLabel.setAttribute("aria-label", `Gear Score ${gearScore}`);
  app.elements.inventoryMeta.textContent = run.status === "camp"
    ? `Stored ${player.inventory.length}`
    : `${packSummary} · Stored ${player.inventory.length}`;
  app.elements.talentPointLabel.textContent = `${player.talentPoints} ${player.talentPoints === 1 ? "point" : "points"}`;
  const readyQuests = app.state.quests.filter((quest) => isQuestUnlocked(quest) && quest.completed && !quest.claimed).length
    + Number(Boolean(app.state.meta.boardJob?.ready));
  setDockCount("quests", readyQuests, readyQuests === 1 ? "quest reward available at camp" : "quest rewards available at camp");
  setDockCount("fighter", player.talentPoints, player.talentPoints === 1 ? "unspent talent point" : "unspent talent points");
  app.elements.questMeta.textContent = `${readyQuests} ready`;
  app.elements.forgeAvailability.textContent = run.status === "camp" ? "Available" : "Camp only";
  app.elements.forgeAvailability.classList.toggle("emerald", run.status === "camp");
  app.elements.forgeAvailability.classList.toggle("red", run.status !== "camp");
  app.elements.schemaLabel.textContent = `Schema ${SAVE_SCHEMA_VERSION}`;
  const opportunity = getCampOpportunity();
  app.elements.campLinks.hidden = !inCamp || !app.state.campReport;
  document.getElementById("clearGoal").hidden = !inCamp || !app.state.meta.upgradeGoal;
  const progress = document.getElementById("patrolGoal");
  const goal = !["camp","dead","combat","encounter"].includes(run.status) && upgradeGoalProgress(true);
  progress.hidden = !goal;
  progress.textContent = !goal ? "" : !goal.ready ? "On safe return · " + goal.text
    : upgradeGoalProgress().ready ? "Ready at camp · " + goal.label : "Safe return unlocks " + goal.label;
  app.elements.campNext.hidden = !opportunity;
  app.elements.campNext.textContent = opportunity ? `${opportunity.label} ›` : "";
  app.elements.reportButton.hidden = !app.state.campReport;
  if (inCamp && app.state.campReport) app.elements.missionEventLabel.textContent = "Patrol result";
  app.elements.encounterText.textContent = buildEncounterText();
  updateFieldObjective(run);
  const atGate = run.status === "event" && run.currentEvent?.id === "fallen-gate" && !!getCurrentEventDefinition();
  document.getElementById("gateScene").hidden = !atGate;
  if (atGate) document.getElementById("gateStory").textContent = getCurrentEventDefinition().text + " Either choice will draw the sentries into a fight. You can still leave safely.";
  app.canvas.setAttribute("aria-label", buildCanvasLabel());
}

function getViewMode(status) {
  if (status === "event") return "discovery";
  if (["encounter", "combat"].includes(status)) return "combat";
  if (["loot", "victory"].includes(status)) return "loot";
  if (["camp", "patrol", "complete", "dead"].includes(status)) return status;
  return "patrol";
}

function renderRouteProgress() {
  const { run, meta } = app.state;
  const regionId = run.status === "camp" ? app.state.world.selectedRegionId : run.regionId;
  const bossFloor = getRegionDepthCount(regionId);
  const numerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
  const route = [
    { floor: 0, label: "Camp" },
    ...Array.from({ length: bossFloor }, (_, index) => ({
      floor: index + 1,
      label: index + 1 === bossFloor ? "Boss" : numerals[index] || `${index + 1}`,
      boss: index + 1 === bossFloor,
    })),
  ];
  app.elements.routeProgress.style.gridTemplateColumns = `repeat(${route.length}, minmax(0, 1fr))`;
  app.elements.routeProgress.innerHTML = route
    .map((node) => {
      const active = run.status === "camp" ? node.floor === 0 : node.floor === run.floor;
      const cleared = node.floor > 0 && (node.floor < run.floor || (run.status === "complete" && node.floor <= run.floor));
      const historical = run.status === "camp" && node.floor > 0 && node.floor <= (meta.regionBestDepths?.[regionId] || 0);
      const classes = [
        "route-node",
        node.boss ? "is-boss" : "",
        active ? "is-active" : "",
        cleared || historical ? "is-cleared" : "",
      ].filter(Boolean).join(" ");
      const stateLabel = active ? "current" : cleared || historical ? "cleared" : "unreached";
      const location = getRegionDefinition(regionId)?.depthNames?.[node.floor - 1];
      const description = location ? `${node.label} · ${location}, ${stateLabel}` : `${node.label}, ${stateLabel}`;
      return `<span class="${classes}" title="${escapeHtml(description)}" aria-label="${escapeHtml(description)}"${active ? ' aria-current="step"' : ""}>${node.label}</span>`;
    })
    .join("");
}

function entrySummary(regionId) {
  const fee = areaEntryFee(regionId);
  return `Entry ${fee} QE · First search 1 QE · Minimum ${fee + 1} QE`;
}

function areaEntryFee(regionId) {
  return ENTRY_FEES[regionId] ?? 25;
}

// The anchor is the last completed tick. Preserve elapsed fractions below the cap.
// Waiting at full cannot stockpile credit. A backwards clock cannot grant a tick.
function refreshQuestEnergy(meta, now = Date.now()) {
  if (meta.questEnergy === energyLimit(meta)) return;
  const ticks = Math.floor((now - meta.questTick) / regenInterval(meta));
  if (ticks < 1) return;
  meta.questEnergy = Math.min(energyLimit(meta), meta.questEnergy + ticks);
  meta.questTick += ticks * regenInterval(meta);
}

function spendQuestEnergy(amount, minimum = amount) {
  const meta = app.state.meta;
  const now = Date.now();
  refreshQuestEnergy(meta, now);
  if (meta.questEnergy < minimum) return false;
  if (meta.questEnergy === energyLimit(meta)) meta.questTick = now;
  meta.questEnergy -= amount;
  return true;
}

function questCountdown(meta) {
  if (meta.questEnergy >= energyLimit(meta)) return "Full";
  const now = Date.now();
  if (meta.questTick > now) return "Clock paused";
  return "+1 in " + Math.max(1, Math.ceil((meta.questTick + regenInterval(meta) - now) / 1000)) + "s";
}

function updateQuestClock() {
  if (document.hidden) return;
  const {meta, run} = app.state;
  const before = meta.questEnergy;
  refreshQuestEnergy(meta);
  if (before !== meta.questEnergy) {
    if (app.elements.restMenu.open) app.elements.restMenu.refreshBalance();
    renderTrailMeter(run);
    const needed = run.status === "camp" ? areaEntryFee(app.state.world.selectedRegionId) + 1 : 1;
    const restUnlocked = ["patrol", "loot", "victory"].includes(run.status) &&
      [restCosts.short, restCosts.long].some(cost => before < cost && meta.questEnergy >= cost);
    if ((before < needed && meta.questEnergy >= needed) || restUnlocked) {
      renderActions();
      if (run.status === "loot") app.elements.encounterText.textContent = buildEncounterText();
    }
  }
  document.querySelectorAll("[data-quest-clock]").forEach(node => { node.textContent = questCountdown(meta); });
  document.querySelectorAll("[data-quest-points]").forEach(node => { node.textContent = meta.questEnergy; });
}

// Entry is paid once. Only paid searches change the encounter modifiers.
function trailPace(run, ahead = 0) {
  const steps = Math.max(0, run.patrolSteps || 0) + ahead;
  const extra = Math.max(0, steps - 1);
  return {
    spent: areaEntryFee(run.regionId) + steps + (run.restSpent || 0),
    capacity: energyLimit(app.state.meta), remaining: Math.max(0, app.state.meta.questEnergy - ahead),
    gold: Math.min(240, extra * 6), drops: Math.min(20, extra * 2), danger: Math.min(55, extra),
  };
}

function awardPatrolRenown(id, amount) {
  if (!amount) return;
  const { run, meta } = app.state;
  meta.renown += amount;
  if (run.status === "camp") return;
  run.renownSources ??= {};
  run.renownSources[id] = (run.renownSources[id] || 0) + amount;
}

function renownReceipt(run, clear = 0) {
  const parts = clear ? ["Clear +" + clear] : [];
  let total = clear;
  for (const [id, amount] of Object.entries(run.renownSources || {})) {
    const source = achievementDefinitions.find(entry => entry.id === id)
      || expeditionEventDefinitions.find(entry => entry.id === id);
    if (!source) continue;
    total += amount;
    parts.push(source.name + " +" + amount);
  }
  return total ? " · +" + total + " Renown (" + parts.join(", ") + ")" : "";
}

// One dispatch, one fixed allowance. Waiting for regen never erases energy spent.
function validHuntScore(score) {
  return score && [score.groups,score.xp,score.spent].every(Number.isSafeInteger) &&
    score.xp>0 && score.groups>0 && score.spent<=archiveBudget &&
    score.spent>=areaEntryFee("astral-archive")+score.groups;
}

function huntStanding(meta) {
  const best = meta.archiveBest;
  return best ? `Best · ${pendingClearLabel(best.groups)} · ${best.xp} EXP · ${best.spent} QE` : "No safe clear yet";
}

function archiveRace(run) {
  if (!run.archiveAttempt) return "";
  const spent=trailPace(run).spent;
  return spent>archiveBudget ? "Archive hunt · over budget. Normal rewards still apply."
    : `Archive hunt · ${spent}/${archiveBudget} QE spent · ${pendingClearLabel((run.pendingClears||0)+Number(run.status==="complete"))}`;
}

function journalPatrolMarkup() {
  const {meta,run}=app.state, last=meta.lastPatrol;
  const receipt=last ? `<h4>Last patrol · ${getRegionDefinition(last.regionId).name}</h4>
    <p>${last.result} · ${last.size} ${last.size===1?"hero":"heroes"} · ${winText(last.wins)} · deepest level ${last.depth}
    <br>${last.xp} EXP for ${last.spent} Quest Energy</p>` : "";
  const challenge=meta.testimonyRead ? `<h4>Archive hunt · ${archiveBudget} Quest Energy</h4>
    <p>Take one patrol into the Astral Archive. Return safely with as many boss groups defeated as you can. More patrol EXP breaks a tie. Entry, searches and rests count. You can keep going over budget for ordinary rewards.</p>
    <p><b>${huntStanding(meta)}</b>${run.archiveAttempt?"<br>"+archiveRace(run):""}</p>` : "";
  return receipt+challenge;
}

function recordPatrol(run, xp, result, groups=0) {
  const {meta}=app.state;
  const {spent}=trailPace(run);
  const depth=Math.max(run.floor,run.peakLevel||1);
  meta.lastPatrol={regionId:run.regionId,result,wins:run.patrolWins,depth,size:run.party.length,spent,xp};
  let note=` ${winText(run.patrolWins)} · deepest level ${depth}.`;
  if (!run.archiveAttempt || !meta.testimonyRead || run.regionId!=="astral-archive") return note;
  const score={groups,xp,spent}, best=meta.archiveBest;
  if (spent>archiveBudget) return note+" Archive hunt over budget.";
  if (result!=="Victory" || !validHuntScore(score)) return note+" Archive hunt needs a safe boss clear.";
  if (!best || groups>best.groups || (groups===best.groups && xp>best.xp)) {
    meta.archiveBest=score;
    note+=" New personal best!";
  }
  return note+" "+huntStanding(meta)+".";
}

function trailReceipt(run, xp) {
  const { spent } = trailPace(run);
  return ` Magic tablet paid ${run.tabletGold || 0} gold. ${spent} Quest Energy spent · ${(xp / spent).toFixed(2)} XP per energy.`;
}

function renderTrailMeter(run) {
  const meter = app.elements.trailMeter;
  meter.hidden = !["patrol", "loot", "victory"].includes(run.status);
  if (meter.hidden) return;
  const { remaining, capacity } = trailPace(run);
  const pace = trailPace(run, 1);
  meter.classList.toggle("overdrawn", !remaining);
  meter.title = "See search bonuses and XP per Quest Energy";
  meter.innerHTML = `
    <span class="trail-reserve">Quest Energy <strong>${remaining}/${capacity}</strong>
      <span data-quest-clock>${questCountdown(app.state.meta)}</span>
      <i aria-hidden="true" style="--reserve:${remaining / capacity * 100}%"></i></span>
    <strong>Next search</strong>
    ${pace.gold ? `<span class="trail-yield">+${pace.gold}% gold</span><span class="trail-danger">+${pace.danger}% foe damage</span>`
      : '<span class="trail-yield">Base rewards &amp; danger</span>'}`;
}

// The base path is active automatically. Only ask for a review of an
// unconfirmed default, never overwrite a migrated or hand-picked build.
function campTrainingChoices(player) {
  const active = player.partyIds.slice(0, player.partySize);
  const choices = [
    ["passive", "Passive", 2, id => heroBuild(id, player).passive === null],
    ["charm", "Accessory", 3, id => heroBuild(id, player).charm === "clasp"],
    ["path", "Class path", PATH_LEVEL, id => !player.legacyPaths &&
      getSpecialization(id, player).id === specializationDefinitions[id][0].id &&
      !(Array.isArray(player.reviewedPaths) && player.reviewedPaths.includes(id))],
  ];
  return choices.filter(([, , level]) => player.level >= level)
    .map(([key, label, level, pending]) => ({ key, label, level, heroes: active.filter(pending) }))
    .filter(choice => choice.heroes.length);
}

function openTrainingChoice(choice, launcher) {
  const { player, run } = app.state;
  if (run.status !== "camp") return;
  const id = choice.heroes[0];
  const path = choice.key === "path";
  formationSlot = player.partyIds.indexOf(id);
  trainingHero = id;
  activateProgressionTab("fighter", launcher, true);
  const group = document.getElementById(path ? "formationGroup" : "techniqueGroup");
  group.open = true;
  const target = group.querySelector(path ? '[data-action="specialize"]' : `[data-train="${choice.key}"]`);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "center" });
}

function renderCampTraining(player, inCamp) {
  const panel = app.elements.campTraining;
  const choices = inCamp ? campTrainingChoices(player) : [];
  panel.hidden = !choices.length;
  panel.innerHTML = choices.map(({ key, label, level, heroes }) =>
    `<button type="button" data-choice="${key}" aria-label="Level ${level} · ${label} for ${heroes.length} · Start with ${escapeHtml(rosterName(heroes[0], player))}">
       <small>Lv ${level} · ${heroes.length} left</small> <strong>${label} ›</strong>
     </button>`).join("");
  panel.querySelectorAll("[data-choice]").forEach((button, i) => {
    button.addEventListener("click", () => openTrainingChoice(choices[i], button));
  });
  if (sidebarReturnFocus?.dataset?.choice) {
    sidebarReturnFocus = panel.querySelector(`[data-choice="${sidebarReturnFocus.dataset.choice}"]`) ||
      panel.querySelector("button") || document.querySelector('#campMap [data-building="training"]');
  }
}

function renderPatrolHud() {
  const { run } = app.state;
  renderTrailMeter(run);
  const inCamp = run.status === "camp";
  app.elements.campSquad.hidden = true;
  renderCampTraining(app.state.player, inCamp);
  if (inCamp) {
    const { player } = app.state;
    const firstSkill = abilityDefinitions.find((ability) => ability.id === player.equippedAbilities[0]);
    app.elements.campSquad.innerHTML = createPatrolParty(player).map((member, slot) => {
      const skill = member.id === "vanguard" && firstSkill ? firstSkill.name : member.skill;
      const spec = getSpecialization(member.id);
      return `<button type="button" class="camp-member" data-slot="${slot}" aria-controls="formationPanel"
        aria-label="Edit ${escapeHtml(member.name)}, ${member.role}, ${spec.name}" title="Edit ${escapeHtml(member.name)} · ${spec.name} · ${escapeHtml(skill)}">
        ${heroPortrait(member.id)}
        <div><strong>${escapeHtml(member.name)}</strong><span>${escapeHtml(member.role)}</span>
          <small>${spec.name} <span aria-hidden="true">›</span></small>
        </div>
      </button>`;
    }).join("");
    drawHeroPortraits(app.elements.campSquad);
    app.elements.campSquad.querySelectorAll(".camp-member").forEach((button) => {
      button.addEventListener("click", () => {
        formationSlot = Number(button.dataset.slot);
        app.elements.formationGroup.open = true;
        activateProgressionTab("fighter", button, true);
        app.elements.sidebarDrawerContent.scrollTop = 0;
      });
    });
    if (sidebarReturnFocus?.classList?.contains("camp-member")) {
      sidebarReturnFocus = app.elements.campSquad.querySelector(`[data-slot="${sidebarReturnFocus.dataset.slot}"]`);
    }
  }
  const isPatrolling = ["patrol", "event", "loot", "victory", "complete"].includes(run.status) && run.party.length > 0;
  app.elements.patrolHud.hidden = !isPatrolling;
  if (!isPatrolling) {
    return;
  }
  const chance = getPatrolDescentChance(run);
  app.elements.descentChanceBar.style.width = `${Math.round(chance * 100)}%`;
  app.elements.descentChanceLabel.textContent = nextJobStop(run)?.name || (run.floor >= getRegionDepthCount(run.regionId)
    ? "Boss level"
    : chance ? `${Math.round(chance * 100)}% descent chance` : "Win to descend");
  const progress = run.party.length < 2 ? winText(run.patrolWins) :
    run.patrolWins < 50 ? `${winText(run.patrolWins)} · goal 50` : `${run.patrolWins} wins ✓`;
  app.elements.patrolWinsLabel.textContent = `${progress} · ${run.recoveryKits}/${supplyLimit(app.state.meta)} kits`;
  app.elements.recoveryLabel.textContent = run.wellRested ? `Barrier ×${run.wellRested}` : "";
  const nextFoes = nextLevelFoes(run);
  const descentWarning = document.getElementById("descentWarning");
  descentWarning.hidden = !(chance > 0 && run.status !== "event" && (nextFoes.boss || run.floor === 1 && app.state.meta.runs <= 5));
  descentWarning.textContent = nextFoes.boss
    ? `Continue may lead to the boss level. You can still rest or leave there before facing up to ${nextFoes.most} foes.${pilgrimJobOpen(run) ? " The pilgrims will wait behind." : ""}`
    : `Continue may take you deeper, against up to ${nextFoes.most} foes. Check your heroes’ health first.`;
  app.elements.patrolPartyStrip.innerHTML = run.party.map((member) => {
    const health = Math.round(member.hp / Math.max(1, member.maxHp) * 100);
    const shield = Math.round(member.shield / Math.max(1, member.maxShield) * 100);
    const maxEnergy = Math.max(1, member.maxEnergy || COMBAT_ENERGY_MAX);
    const energy = Math.round((member.energy || 0) / maxEnergy * 100);
    return `
      <span class="patrol-member ${member.hp <= 0 ? "is-downed" : ""}" role="group" aria-label="${escapeHtml(`${member.name}, ${member.shield} of ${member.maxShield} Guard, ${member.hp} of ${member.maxHp} HP, ${member.energy || 0} of ${maxEnergy} ${resourceName(member)}`)}" title="${escapeHtml(`${member.name}: ${member.shield}/${member.maxShield} Guard, ${member.hp}/${member.maxHp} HP, ${member.energy || 0}/${maxEnergy} ${resourceName(member)}`)}">
        ${heroPortrait(member.id)}
        <i class="patrol-member-condition" aria-hidden="true"><em style="width:${shield}%"></em><em style="width:${health}%"></em><em style="width:${energy}%"></em></i>
        <small>${escapeHtml(member.name)}</small><b class="hp-value">${member.hp ? `${member.hp}/${member.maxHp}` : "Down"}</b>
      </span>`;
  }).join("");
  drawHeroPortraits(app.elements.patrolPartyStrip);
  const line = document.getElementById("patrolPilgrims"), unit = pilgrimJobOpen(run) ? run.post.pilgrims : null;
  line.hidden = !unit;
  line.innerHTML = unit ? `${pilgrimTag}<strong>Pilgrims</strong><span class="pil-bar" aria-hidden="true"><i style="width:${unit.hp / unit.maxHp * 100}%"></i></span>
    <span>${pilgrimHealth(unit)} HP</span><span class="long">Guard ${unit.shield}</span><span class="short">G${unit.shield}</span><span class="long">${run.post.wins}/${run.post.need} wins</span>` : "";
  if (unit) line.setAttribute("aria-label", `Pilgrims, ${unit.shield} of ${unit.maxShield} Guard, ${unit.hp} of ${unit.maxHp} HP, ${run.post.wins} of ${run.post.need} wins`);
}

// A prepared later Company can join the same comparison with ?orderTip=on.
// No random draw, tutorial gate or saved experiment assignment.
function showOrderTip(state, search = globalThis.location?.search || "") {
  const { meta, run } = state;
  const trial = search.match(/(?:^|[?&])orderTip=(on|off)(?:&|$)/)?.[1];
  return trial !== "off" && meta.orderTipDismissed !== true && (trial === "on" || meta.runs === 1 && !run.kills) &&
    run.turn === 1 && !run.partialRound && ["encounter", "combat"].includes(run.status) &&
    !run.party.some(hero => hero.order || hero.casting);
}

// The full initiative forecast is separate from each portrait action.
// Loan battles reuse the artwork but keep their own tutorial controls.
function initiativeChips(order, run, interactive = false) {
  const mark = interactive ? pilgrimThreat(run) : null;
  return order.map(actor => {
    const foe = !!actor.combatId;
    const name = escapeHtml(combatantLabel(actor, run));
    const src = foe && getCombatantPortraitSource(actor, "enemy");
    const portrait = foe ? src ? '<img alt="" src="'+escapeHtml(src)+'">' : "◆" : portraitCanvas(actor.id);
    const key = escapeHtml(actorKey(actor));
    const slot = foe ? run.currentEnemies.indexOf(actor) + 1 : 0;
    const marked = interactive && actor === mark;
    const label = name + ", " + initiativeOf(actor) + " initiative" + (marked ? ", attacks the pilgrims" : "");
    return `<span class="${foe ? "foe-turn" : "ally-turn"}${marked ? " hits-pilgrims" : ""}" data-source="${key}" title="${label}">
      ${portrait}<b>${name}${marked ? " " + pilgrimTag : ""}</b>${slot && interactive ? `<em>#${slot}${marked ? " " + pilgrimTag : ""}</em>` : ""}<small>${initiativeOf(actor)}</small>
      ${interactive ? `<button type="button" data-inspect-turn="${key}" aria-label="${foe ? "Reveal" : "Inspect orders for"} ${label}" ${foe ? 'aria-controls="roundDetails"' : 'aria-haspopup="dialog"'}></button>` : ""}</span>`;
  }).join("");
}

function renderTurnStrip(order, run) {
  const { turnStrip, turnChips, roundDetails } = app.elements;
  const labels = order.map(actor => `${combatantLabel(actor, run)}, ${initiativeOf(actor)} initiative`);
  turnStrip.setAttribute("aria-label", "Inspect initiative. Next in order, " + labels.join(". "));
  const left = turnChips.scrollLeft;
  turnChips.innerHTML = initiativeChips(order, run, true);
  turnChips.scrollLeft = left;
  drawHeroPortraits(turnChips);
  turnChips.querySelectorAll("[data-inspect-turn]").forEach(button => {
    button.onclick = () => {
      const actor = order.find(a => actorKey(a) === button.dataset.inspectTurn);
      if (!actor || actor.hp <= 0 || run !== app.state.run) return;
      if (!actor.combatId) return showOrders(actor);
      // The field can be shorter than one enemy card with the inline log open.
      // Reveal the matching forecast without changing focus orders or the battlefield.
      roundDetails.open = true;
      activateProgressionTab("patrol", button, true);
      const card = Array.from(roundDetails.querySelectorAll("[data-inspect]"))
        .find(node => node.dataset.inspect === actor.combatId);
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: "center", behavior: "instant" });
    };
  });
}

// Mark targets by stable ID, including a non-damaging Hex and multiple simultaneous threats.
function renderTargetLinks(outlook, party) {
  const alerts = new Map();
  for (const { boss, skill } of outlook.enemies) {
    const move = boss?.move || skill;
    if (!move) continue;
    const hits = boss?.hits || skill.hits;
    const targets = hits.length ? hits : skill?.hexTarget ? [{ id: skill.hexTarget }] : [];
    for (const hit of targets) {
      const hero = party.find(member => member.id === hit.id && member.hp > 0);
      if (hero && !alerts.has(hero)) alerts.set(hero, move.name);
    }
  }
  showThreatChoices(outlook, party);
  return alerts;
}

// The expanded forecast uses the field's space. The row below always opens orders.
function showThreatChoices(outlook, party) {
  const { run } = app.state;
  const panel = document.getElementById("threatDetail");
  const toggle = document.getElementById("readThreat");
  const link = app.elements.threatLook;
  // The pilgrim line already gives the marked foe's number, damage and response.
  const entries = outlook.enemies.filter(foe => !foe.pilgrims && (foe.boss || foe.skill || foe.charged));
  const queue = actionOrder(run);
  const index = foe => queue.findIndex(actor => actorKey(actor) === foe.id);
  entries.sort((a,b) => index(a) - index(b));
  toggle.hidden = !entries.length;
  link.hidden = true;
  if (!entries.length) {
    panel.hidden = true;
    delete panel.dataset.selected;
    toggle.setAttribute("aria-expanded","false");
    return;
  }
  // The boss rule must be readable at once. Next leads on to the other threats.
  let selected = entries.find(foe => foe.id === panel.dataset.selected) || entries.find(foe => foe.boss) ||
    entries.find(foe => foe.skill?.hits.length || foe.skill?.hexTarget) || entries[0];
  function choose(foe) {
    selected = foe;
    const { boss, skill } = foe;
    const actor = queue[index(foe)];
    const portrait = getCombatantPortraitSource(actor, "enemy");
    const source = actor ? combatantLabel(actor,run) : foe.name;
    const name = boss?.move.name || skill?.name || "Charged strike";
    const hits = boss?.hits || skill?.hits || [];
    const targets = hits.map(hit => ({ ...hit, hero:party.find(member => member.id === hit.id) }))
      .filter(row => row.hero?.hp > 0);
    const first = targets[0]?.hero || party.find(member => member.id === skill?.hexTarget && member.hp > 0);
    const range = targets[0] || foe;
    const spread = range.min + "–" + range.max;
    const aim = first ? first.name + (targets.length > 1 ? " +" + (targets.length - 1) : "") : skill?.aim || "Random hero";
    const move = (foe.charged && (skill || boss) ? "Charged · " : "") + name;
    const response = boss?.hint || skill?.counter || "Defeat the attacker before its turn or protect the squad.";
    const damage = targets.length ? targets.map(hit => hit.hero.name + " " + hit.min + "–" + hit.max).join(" · ")
      : (skill ? aim + " · " : "") + "Random strike " + spread;
    toggle.textContent = (panel.hidden ? "▸ " : "▾ ") + move + (first ? "" : " · " + spread);
    // The full counter can sit below the fold on very short phones, so the button repeats it there.
    const cue = boss?.cue;
    if (cue) toggle.insertAdjacentHTML?.("beforeend", `<small class="boss-cue">${escapeHtml(cue)}</small>`);
    toggle.setAttribute("aria-label", move + " · " + source + ". " + damage + (panel.hidden ? ". Show response" : ". Close response"));
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    link.hidden = !first;
    if (first) {
      const target = (skill?.hexTarget ? "Hex" : spread) + " → " + aim;
      link.textContent = target + " ›";
      link.setAttribute("aria-label", move + ". " + target + ". Open " + first.name + "’s orders.");
      link.onclick = () => showOrders(first);
    }
    if (panel.hidden) return;
    panel.dataset.selected = foe.id;
    const early = queue.slice(0, Math.max(0,index(foe))).filter(h => !h.combatId && !h.casting);
    panel.innerHTML = `<div class="threat-head">${portrait ? '<img src="' + escapeHtml(portrait) + '" alt="">' : ""}<strong>${escapeHtml(source)} · ${escapeHtml(move)}</strong>
        ${entries.length > 1 ? '<button type="button" data-next-threat>Next ' + (entries.indexOf(foe)+1) + '/' + entries.length + ' ›</button>' : ""}</div>
      <p>${escapeHtml(damage)} before protection${skill ? " · " + escapeHtml(skill.effect) : ""}</p>
      <p class="counter-hint">${escapeHtml(response)}</p>
      <div class="responders">${early.length ? "Order before this hit" : "No free turn before this hit."}
        ${early.map(h => '<button type="button" data-respond="' + h.id + '">' + escapeHtml(h.name) + ' ›</button>').join("")}</div>`;
    const cycle = panel.querySelector("[data-next-threat]");
    if (cycle) cycle.onclick = () => {
      choose(entries[(entries.indexOf(foe)+1)%entries.length]);
      panel.scrollTop = 0;
      panel.querySelector("[data-next-threat]")?.focus({preventScroll:true});
    };
    panel.querySelectorAll("[data-respond]").forEach(button => {
      button.onclick = () => showOrders(early.find(h => h.id === button.dataset.respond));
    });
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    choose(selected);
    if (!panel.hidden) { panel.scrollTop = 0; panel.focus({preventScroll:true}); }
  };
  choose(selected);
}


function meterStatus(hero, skills) {
  if (hero.hp <= 0) return "Down";
  if (hasActed(app.state.run, hero)) return "Acted";
  if (hero.casting) return "Casting";
  if (hero.order) return "Ordered";
  if (hero.spellRecovery) return "Basic first";
  const ready = skills.filter(skill => !skill.why).length;
  return skills.length ? ready + " ready" : "Basic";
}

function renderCombatHud() {
  const { run } = app.state;
  if (run.focusEnemyId && !run.currentEnemies.includes(focusTarget)) restoreFocus(run);
  const enemies = getActiveCombatEnemies(run);
  const party = run.party.length ? run.party : createPatrolParty(app.state.player);
  const inCombat = ["encounter", "combat"].includes(run.status) && enemies.length > 0;
  if (!inCombat || !enemies.includes(focusTarget) || !focusTarget?.hp || enemies.filter(foe => foe.hp > 0).length < 2) {
    normalizeFocus(run);
    focusTarget = null;
    focusBasics = false;
    if (!inCombat || !enemies.includes(pinnedEnemy) || !pinnedEnemy?.hp) pinnedEnemy = null;
  }
  app.elements.combatHud.hidden = !inCombat;
  app.elements.partyCombatDock.hidden = !inCombat;
  app.elements.turnStrip.hidden = !inCombat;
  const field = app.elements.enemyStatusDock.closest(".scene-frame");
  const viewTop = inCombat && hudEncounter === run.currentEnemies ? field?.scrollTop : 0;
  const firstContact = tipEncounters.get(app.state);
  app.elements.orderTip.hidden = !inCombat || !showOrderTip(app.state) ||
    (firstContact !== undefined && firstContact !== run.currentEnemies);
  if (!app.elements.orderTip.hidden) tipEncounters.set(app.state, run.currentEnemies);
  app.elements.bossWarning.hidden = true;
  app.elements.combatTip.hidden = !inCombat;
  app.canvas.setAttribute("aria-describedby", inCombat ? "encounterText combatTip" : "encounterText");
  if (!inCombat) {
    app.elements.combatTip.textContent = "";
    hudEncounter = null;
    document.getElementById("threatDetail").hidden = true;
    document.getElementById("pilgrimLine").hidden = true;
    return;
  }
  // Only a new encounter starts at the first card. A step, order or log refresh
  // must not reset the player's manual scan of the battle.
  if (hudEncounter !== run.currentEnemies) {
    hudEncounter = run.currentEnemies;
    document.getElementById("threatDetail").hidden = true;
    delete document.getElementById("threatDetail").dataset.selected;
    app.elements.turnChips.scrollLeft = 0;
    app.elements.enemyRoster.scrollLeft = 0;
  }
  const livingParty = party.filter((member) => member.hp > 0).length;
  const livingEnemies = enemies.filter((enemy) => enemy.hp > 0).length;
  // When a foe falls the cards reorder, so return to the most urgent living one.
  if (livingEnemies < foesStanding) app.elements.enemyRoster.scrollLeft = 0;
  foesStanding = livingEnemies;
  app.elements.partyCountLabel.textContent = `${livingParty} of ${party.length} standing`;
  const outlook = getRoundOutlook(run);
  app.elements.enemyCountLabel.textContent = `${livingEnemies} of ${enemies.length}` + (outlook.charged ? ` · ${outlook.charged} charged` : " active");
  const order = actionOrder(run);
  renderTurnStrip(order, run);
  const next = order[0];
  app.elements.nextActor.textContent = next ? `Next · ${combatantLabel(next, run)} · ${initiativeOf(next)} Init` : "";
  app.elements.allFoes.textContent = livingEnemies === 1 ? "Foe details ›" : `All ${livingEnemies} foes ›`;
  const forecast = outlook.enemies.find(foe => foe.boss);
  if (forecast) {
    const { phase, move, hits, hint, id } = forecast.boss;
    const banner = app.elements.bossWarning;
    const targets = move.aim === "everyone" ? "Whole squad" : hits.map(hit => hit.name).join(" + ");
    const boss = enemies.find(enemy => enemy.boss);
    const phaseText = phase ? boss.phase.name : "Phase I";
    const action = `#${enemies.indexOf(boss) + 1} · ${move.name}${forecast.charged ? " ×1.55" : ""}`;
    banner.hidden = false;
    banner.dataset.boss = id;
    banner.setAttribute("aria-label", `${combatantLabel(boss)}. ${phaseText}. ${action} targets ${targets}. ${hint}. Open boss forecast.`);
    banner.innerHTML = `<span class="boss-phase">${phase ? "II" : "I"}<span>${phase ? phaseText : "Opening"}</span></span>
      <strong>${action}</strong><span class="boss-aim">→ ${escapeHtml(targets)}</span>
      <span class="boss-counter">${hint}</span><b aria-hidden="true">›</b>`;
  }
  const losses = estimateRoundDamage(party, enemies);
  const alerts = renderTargetLinks(outlook, party);
  app.elements.partyRoster.innerHTML = party.map(member => combatantCardMarkup(member, "party", run.lastCombatReport,
    null, false, forecast?.boss.hits.find(hit => hit.id === member.id), losses.get(member), alerts.get(member))).join("");
  drawHeroPortraits(app.elements.partyRoster);
  app.elements.partyRoster.querySelectorAll("[data-actor]").forEach(button=>{
    button.addEventListener("click",()=>showOrders(party.find(h=>h.id===button.dataset.actor)));
  });
  // Prioritize danger in the single visible row without changing turn order.
  const threats = enemies.map((enemy) => ({
    enemy, hit: outlook.enemies.find((foe) => foe.id === (enemy.combatId || enemy.id)),
  })).sort((a, b) => Number(b.enemy.hp > 0) - Number(a.enemy.hp > 0)
    || Number(b.enemy === pinnedEnemy) - Number(a.enemy === pinnedEnemy)
    || Number(!!b.hit?.boss) - Number(!!a.hit?.boss) || Number(!!b.hit?.skill) - Number(!!a.hit?.skill)
    || Number(!!b.hit?.charged) - Number(!!a.hit?.charged) || (b.hit?.max || 0) - (a.hit?.max || 0));
  // The foe going for the pilgrims stays among the two cards a narrow screen shows.
  const mark = pilgrimThreat(run);
  const markIndex = threats.findIndex(({ enemy }) => enemy === mark);
  if (markIndex > 0) threats.splice(pinnedEnemy?.hp > 0 && pinnedEnemy !== mark ? 1 : 0, 0, ...threats.splice(markIndex, 1));
  // The narrowest HUD shows two cards. Keep the pinned or most dangerous
  // target first, but never push the fastest standing foe off the row.
  const fastest = order.find(actor => actor.combatId);
  const fastIndex = threats.findIndex(({ enemy }) => enemy === fastest);
  const seat = mark && pinnedEnemy?.hp > 0 && pinnedEnemy !== mark && fastest !== mark ? 2 : 1;
  if (fastIndex > seat) {
    const [fastThreat] = threats.splice(fastIndex, 1);
    threats.splice(seat, 0, fastThreat);
  }
  const scanned = app.elements.enemyRoster.scrollLeft;
  app.elements.enemyRoster.innerHTML = threats.map(({ enemy, hit }) =>
    combatantCardMarkup(enemy, "enemy", run.lastCombatReport, hit, livingEnemies > 1, null, losses.get(enemy))).join("");
  app.elements.enemyRoster.scrollLeft = scanned;
  bindFocusOrders(app.elements.enemyRoster);
  renderPilgrimLine(run, outlook, losses);
  const partyName = enemyPartyName(run);
  app.elements.enemyForceLabel.textContent = `${partyName} ›`;
  app.elements.enemyForceLabel.setAttribute("aria-label", `${partyName} · Enemy forecast for ${livingEnemies} standing ${livingEnemies === 1 ? "foe" : "foes"}`);
  const report = run.lastCombatReport;
  const move = outlook.enemies.find(foe => foe.skill)?.skill;
  const warning = app.elements.skillWarning;
  warning.hidden = !move;
  app.elements.roundLabel.hidden = Boolean(move);
  if (move) {
    warning.textContent = move.name + " ›";
    warning.setAttribute("aria-label", `${move.name} · Inspect ${move.source}, targeting ${move.aim}`);
  }
  app.elements.roundLabel.textContent = run.partialRound ? "Round " + run.turn : focusTarget ? "Focus" : report ? `Round ${Math.max(1, run.turn - 1)}` : "Contact";
  // Focusing another target must not erase the caster or the threatened hero.
  const warningText = move ? `${move.source} → ${move.aim} · ${move.effect}` : "";
  app.elements.skillSummary.hidden = !(move && focusTarget);
  app.elements.skillSummary.textContent = focusTarget ? warningText : "";
  // A law that strengthens foes has its own line beside the heroes, where no warning or short screen can cover it.
  const law = run.turn === 1 ? getActiveAstralLaw(run) : null;
  const lawNote = document.getElementById("lawNote");
  lawNote.hidden = !law?.note;
  lawNote.textContent = law?.note ? `${law.note} · ${law.name}` : "";
  const opening = run.turn === 1 && typeof run.lastOutcome === "string" ? run.lastOutcome.slice(0, 180) : "";
  const contact = law?.note ? opening.replace(` · ${law.note}`, "") : opening;
  app.elements.renewFocus.hidden = !focusTarget || focusBasics;
  app.elements.roundSummary.textContent = focusTarget
    ? `${combatantLabel(focusTarget, run)} · ${focusTarget.shield} Shield + ${focusTarget.hp} HP · ${focusBasics ? "Skills, plus basics this round" : "Skills only now · Renew to add basics"} · Tap to cancel.`
    : move ? warningText
    : run.partialRound || (report && report===lastSteppedReport) ? moveReceipt(app.state.battleHistory.at(-1).rows)
    : report?.summary || contact || (livingEnemies > 1 ? "Tap a foe to focus skills and this round’s basics." : "Tap a hero to see initiative and plan an action.");
  const retreat = previewPatrolReturn("retreat");
  const haul = describePack(retreat);
  app.elements.combatTip.textContent = haul === "Empty" && !retreat.xp
    ? "Run would bring nothing home."
    : `Run keeps ${haul === "Empty" ? "" : haul + " · "}${retreat.xp} XP`;
  if (field) field.scrollTop = viewTop;
  return { outlook, losses };
}

function combatantCardMarkup(actor, side, report, forecast = null, canFocus = false, threat = null, loss = null, alert = "") {
  const actorId = side === "enemy" ? actor.combatId || actor.id : actor.id;
  const damage = side === "enemy" ? report?.outgoing?.[actorId] : report?.incoming?.[actorId];
  const skill = report?.skills?.find((entry) => entry.actorId === actorId);
  const title = combatantLabel(actor);
  const slot = side === "enemy" ? app.state.run.currentEnemies.indexOf(actor) + 1 : 0;
  // The elite trait leads the second line, so long names keep their identity on phones.
  const trait = side === "enemy" && getEliteTrait(actor);
  const heading = slot ? `<span>${escapeHtml(actor.name)}</span> #${slot}` : escapeHtml(title);
  const baseSubtitle = side === "enemy" ? (actor.boss ? "Boss" : actor.eliteTraitId ? "Elite" : "Hostile") : actor.role;
  const conditions = side === "enemy"
    ? [getEnemyIntent(actor).tone === "guard" ? "Blocking" : "", getStatus(actor.statuses, "vulnerable") ? "Exposed" : "", getStatus(actor.statuses, "bleed") ? "Bleed" : "",
       getStatus(actor.statuses, "sundered") ? "Sundered" : "", getStatus(actor.statuses, "poison") ? "Poison" : "", getStatus(actor.statuses, "weakened") ? "Weak" : ""].filter(Boolean)
    : [previousHex(app.state.run) === actor.id ? "Hexed" : "",
       actor.id === app.state.player.leaderId && getStatus(app.state.run.playerStatuses, "frail") ? "Frail" : ""].filter(Boolean);
  const strike = threat ? `◆ ${threat.min}–${threat.max}${threat.counter ? " · Reduced" : ""}`
    : forecast?.acted ? "Acted" : forecast?.skill ? `${forecast.charged ? "Charged · " : ""}${forecast.skill.name} ${forecast.min}–${forecast.max}`
    : forecast ? `${forecast.charged ? "Charged" : "Hit"} ${forecast.min}–${forecast.max}` : "";
  const subtitle = actor.hp <= 0 ? "Down" : [strike, ...conditions].filter(Boolean).join(" · ") || baseSubtitle;
  const command = side === "party" && actor.hp > 0 ? heroCommand(actor) : null;
  const detail = actor.hp <= 0 ? "Down" : hasActed(app.state.run,actor) ? "Acted" : command
    ? [...(command.state === "manual" ? [command.label, command.action] : [command.action, command.label]), strike, ...conditions].filter(Boolean).join(" · ")
    : strike ? subtitle : skill?.label || subtitle;
  const summary = forecast?.pilgrims
    ? `${pilgrimTag} Pilgrims ${forecast.min}–${forecast.max}<span class="pil-more">${[forecast.charged ? "Charged" : "", trait?.name, ...conditions].filter(Boolean).map(s => " · " + escapeHtml(s)).join("")}</span>`
    : !hasActed(app.state.run,actor) && command?.action && command.state !== "manual"
    ? `<span class="planned-skill">${escapeHtml(command.action)}</span><span class="plan-status">${command.label}</span>${escapeHtml([strike, ...conditions].filter(Boolean).map(s => " · " + s).join(""))}`
    : (trait ? `<b class="foe-trait">${escapeHtml(trait.name)}</b> · ` : "") + (side === "enemy" ? escapeHtml(detail).replace(/^Hit /, '<span class="hit-word">Hit </span>') : escapeHtml(detail)) + (command ? " ›" : "");
  const skills = command ? orderSkills(actor, app.state.run) : [];
  const readiness = skills.map(s => s.name + " · " + s.cost + " " + resourceName(actor) + " · " + (s.why || "Ready")).join(". ");
  const last = side === "party" && report && app.state.battleHistory?.at(-1);
  const acted = last && last.rows.find(row => row.sourceId === actor.id);
  const dealt = acted && roundDamage(last.rows, actor.id);
  const maxEnergy = Math.max(1, actor.maxEnergy || COMBAT_ENERGY_MAX);
  const portraitSource = side === "enemy" ? getCombatantPortraitSource(actor, side) : "";
  const portrait = side === "party" ? portraitCanvas(actor.id)
    : `<span class="unit-glyph">${actor.boss ? "◆" : "◇"}</span>
      ${portraitSource ? `<img class="unit-portrait-image" src="${escapeHtml(portraitSource)}" alt="" decoding="async" onerror="this.hidden=true">` : ""}`;
  return `
    <article class="unit-card ${side}-unit ${actor.hp <= 0 ? "is-downed" : threat || alert ? "is-marked" : forecast?.pilgrims ? "hits-pilgrims" : forecast?.charged ? "is-charged" : ""}" data-member="${escapeHtml(actorId)}" data-look="${side === "party" && isAlternateLook(actorId) ? "alt" : "original"}" aria-label="${escapeHtml(title)}, initiative ${initiativeOf(actor)}, ${actor.barrier||0} Barrier, ${Math.max(0, actor.shield || 0)} ${side==="party"?"Guard":"Shield"}, ${Math.max(0, actor.hp)} HP, ${Math.max(0, actor.energy || 0)} ${resourceName(actor)}${threat ? `, boss target, ${threat.min} to ${threat.max} incoming` : forecast?.pilgrims ? `. Marked. This foe attacks the pilgrims this round, ${forecast.min} to ${forecast.max}` : strike ? ", " + strike : ""}">
      ${command ? `<button type="button" data-actor="${actor.id}" class="give-order" aria-haspopup="dialog" aria-label="${actor.casting || hasActed(app.state.run,actor) ? "Inspect" : "Choose"} action for ${escapeHtml(title)}. ${alert ? escapeHtml(alert) + " target. " : ""}${escapeHtml(detail)}. Initiative ${initiativeOf(actor)}. ${escapeHtml(readiness)}" title="${escapeHtml(detail)} · Initiative ${initiativeOf(actor)}. ${escapeHtml(readiness)}"></button>` : ""}
      <span class="speed-tag" title="Initiative">${initiativeOf(actor)}</span>
      ${canFocus && actor.combatId && actor.hp > 0 ? `<button type="button" class="focus-order" aria-pressed="${actor === focusTarget}"
        data-focus-foe="${escapeHtml(actorId)}" aria-label="${actor === focusTarget ? "Cancel focus on" : "Focus"} ${escapeHtml(title)}, ${strike}. No Energy cost."
        title="Focus single-target skills and one round of basics · Free">◎</button>` : ""}
      ${damage ? `<span class="damage-number ${side === "enemy" ? "outgoing-damage" : "incoming-damage"}" aria-hidden="true">-${damage}</span>` : ""}
      <span class="unit-portrait-frame" aria-hidden="true">${portrait}</span>
      <div class="unit-readout">
        <div class="unit-heading">
          <span><strong title="${escapeHtml(title)}">${heading}</strong><small class="${command ? "command-state " + command.state : skill && !strike ? "skill-flash" : ""}" title="${escapeHtml(detail)}">${summary}</small></span>
        </div>
        ${combatLifeBars(actor, title, loss)}
        ${combatResourceBarMarkup(side === "party" ? resourceName(actor) : "Energy", actor.energy || 0, maxEnergy, "energy", title)}
        ${command ? skillIndicators(skills, actor) : ""}
        ${side === "party" ? `<span class="meter-state${!actor.order && !hasActed(app.state.run, actor) && skills.some(s => !s.why) ? " has-ready" : ""}">${meterStatus(actor, skills)}</span>` : ""}
        ${acted ? `<span class="dealt-total" aria-label="${escapeHtml(acted.action)} · ${dealt} damage dealt">${dealt} dealt</span>` : ""}
      </div>
    </article>`;
}

function getCombatantPortraitSource(actor, side) {
  if (side === "party") {
    return combatantAssetSources[heroSpriteKey(actor.id)];
  }
  return combatantAssetSources[actor?.name] || actor?.artPath || "";
}

function combatLifeBars(actor, title, loss) {
  return (actor.barrier ? combatResourceBarMarkup("Barrier",actor.barrier,actor.maxBarrier,"barrier",title,loss?.barrier) : "")
    + combatResourceBarMarkup(partyRoleById.has(actor.id) || actor.id === PILGRIMS ? "Guard" : "Shield", actor.shield || 0, actor.maxShield, "shield", title, loss?.shield)
    + combatResourceBarMarkup("HP", actor.hp, actor.maxHp, "hp", title, loss?.hp);
}

function combatResourceBarMarkup(label, value, max, tone, owner = "Combatant", expected = 0) {
  const safeMax = Math.max(1, toSafeInteger(max, 1));
  const safeValue = clamp(toSafeInteger(value, 0), 0, safeMax);
  const percent = safeValue / safeMax * 100;
  const loss = clamp(expected, 0, safeValue);
  const estimate = loss > 0 ? ` · ${app.state.run.partialRound ? "Expected remaining loss" : "Expected loss next round"} · ${loss < 1 ? "under 1" : "about " + Math.round(loss)} ${label}` : "";
  const overlay = loss > 0
    ? `<span class="damage-preview" aria-hidden="true" style="width:${(100 * loss / safeValue).toFixed(3)}%"></span>`
    : "";
  return `
    <div class="unit-resource ${tone}" title="${escapeHtml(label)} · ${safeValue}/${safeMax}${estimate}">
      <span>${label === "HP" ? label : label.charAt(0)}</span>
      <div class="unit-track" role="progressbar" aria-label="${escapeHtml(`${owner} ${label}`)}" aria-valuemin="0" aria-valuemax="${safeMax}" aria-valuenow="${safeValue}" aria-valuetext="${safeValue} of ${safeMax}${estimate}"><i style="width:${+percent.toFixed(3)}%">${overlay}</i></div>
      <b>${safeValue}</b>
    </div>`;
}

function glassWagerReceipt(result) {
  if (!result) return "";
  return result === "won" ? `Wager won · +${GLASS_WAGER_XP} bonus XP and 4 extra Sunshard`
    : "Wager lost · regular rewards only";
}

function renderLootReveal() {
  const { run } = app.state;
  const loot = run.lastLoot;
  const visible = Boolean(loot) && ["loot", "complete"].includes(run.status);
  app.elements.lootReveal.hidden = !visible;
  if (!visible) {
    app.elements.lootCards.innerHTML = "";
    return;
  }
  app.elements.lootTitle.textContent = loot.boss ? "Boss defeated" : `${loot.defeatedCount} Hostile${loot.defeatedCount === 1 ? "" : "s"} Defeated`;
  const round = app.state.battleHistory?.at(-1);
  const finishers = (run.lastCombatReport?.skills || [])
    .filter(skill => skill.label !== "Critical" && run.party.some(member => member.id === skill.actorId))
    .map(skill => {
      const hit = round?.rows.find(row => row.sourceId === skill.actorId && row.enemyTarget && row.action.startsWith(skill.label));
      return hit ? hit.source + " · " + skill.label + " · " + roundDamage(round.rows, hit.sourceId) + " damage" : skill.label;
    });
  const extra = (loot.foundKit && `Supply cache · +1 kit · ${run.recoveryKits}/${supplyLimit(app.state.meta)}`) ||
    glassWagerReceipt(loot.wagerResult) || run.lastCombatReport?.highlight;
  app.elements.lootSubtitle.textContent = [extra, finishers.length && "Final round · " + finishers.join(" / ")]
    .filter(Boolean).join(" · ") || (run.status === "complete"
      ? "Return Victorious to keep the evidence, materials and bonus XP."
      : "Exit Patrol to keep all materials and bonus XP.");
  const materialCards = Object.entries(loot.materials || {})
    .filter(([, amount]) => amount > 0)
    .map(([material, amount]) => `<span class="loot-card material-loot"><strong>+${amount} ${sentenceCase(material)}</strong><small>Crafting material</small></span>`);
  const itemCards = (loot.items || []).map((item) => `
    <span class="loot-card gear-loot ${rarityColors[item.rarity] || "rarity-common"}">
      <small>${escapeHtml(item.rarity)} ${escapeHtml(sentenceCase(item.slot))}</small>
      <strong>${escapeHtml(item.name)}</strong>
      <em>${formatItemComparison(item)}</em>
    </span>`);
  app.elements.lootCards.innerHTML = [
    `<span class="loot-card gold-loot"><strong>+${loot.gold} Gold</strong><small>${loot.tabletPaid ? "Paid to camp" : "In pack"}</small></span>`,
    ...materialCards,
    ...itemCards,
  ].join("");
  const overflow = run.pendingItems.length + app.state.player.inventory.length - MAX_INVENTORY_ITEMS;
  app.elements.lootPackValue.hidden = overflow <= 0 && !loot.leftBehind;
  app.elements.lootPackValue.textContent = [
    loot.leftBehind ? `Pack full · ${loot.leftBehind} materials left behind.` : "",
    overflow > 0 ? `${overflow} excess gear will be salvaged on return.` : "",
  ].filter(Boolean).join(" ");
}

function renderFormation() {
  const { player, run } = app.state;
  const panel = app.elements.formationPanel;
  const editable = run.status === "camp";
  const party = player.partyIds.slice(0, editable ? player.partyIds.length : player.partySize);
  formationSlot = clamp(formationSlot, 0, party.length - 1);
  const current = partyRoleById.get(party[formationSlot]);
  const heroStats = (!editable && run.party[formationSlot]) || createPatrolParty({ ...player, partySize: party.length })[formationSlot];
  const active = getSpecialization(current.id);
  const choices = specializationDefinitions[current.id];
  const kits = fieldKitDefinitions[current.id];
  const reserve = partyRoleTemplates.filter(hero => player.ownedHeroIds.includes(hero.id) && !party.includes(hero.id));
  const unsigned = partyRoleTemplates.filter(hero => !player.ownedHeroIds.includes(hero.id));
  const capacity = partyCapacity(app.state.meta);
  const portrait = (hero) => heroPortrait(hero.id);
  const equipped = (selected) => `aria-pressed="${selected}" ${editable ? "" : "disabled"}`;
  const slots = party.map((id, slot) => {
    const hero = partyRoleById.get(id);
    return `<button type="button" data-action="selectSlot" data-slot="${slot}" aria-pressed="${slot === formationSlot}">
      ${portrait(hero)}<strong>${escapeHtml(rosterName(id,player))}</strong><small>${getSpecialization(id).name}</small></button>`;
  }).join("");
  const reorder = editable ? `<div class="turn-order">
    <button type="button" class="browse-reserves" aria-controls="reserveList">Roster</button>
    <button type="button" data-action="moveHero" data-slot="-1" aria-label="Move toward front" ${formationSlot === 0 ? "disabled" : ""}>‹<span> Front</span></button>
    <button type="button" data-action="moveHero" data-slot="1" aria-label="Move toward rear" ${formationSlot >= party.length - 1 ? "disabled" : ""}><span>Rear </span>›</button>
  </div>` : "";
  const reserves = editable ? `
    <section id="reserveList">
      <h4>Formation · ${party.length}/${capacity} deployed</h4>
      <p class="formation-hint">The first hero leads the patrol. You can swap heroes freely at camp.</p>
      ${party.length > 1 ? `<button type="button" data-action="benchHero" data-choice-id="${current.id}">Bench ${escapeHtml(rosterName(current.id,player))}</button>` : ""}
      ${reserve.length ? `<h4>Reserves · swap with ${escapeHtml(rosterName(current.id,player))} or deploy</h4>
        ${reserve.map(hero => `<div class="contract-row">
          ${portrait(hero)}<strong>${escapeHtml(rosterName(hero.id,player))}</strong>
          <button type="button" data-action="swapHero" data-choice-id="${hero.id}" aria-label="Swap ${escapeHtml(rosterName(current.id,player))} for ${escapeHtml(rosterName(hero.id,player))}">Swap</button>
          <button type="button" data-action="deployHero" data-choice-id="${hero.id}" aria-label="Deploy ${escapeHtml(rosterName(hero.id,player))}" ${party.length >= capacity ? "disabled" : ""}>Deploy</button>
        </div>`).join("")}` : ""}
      ${unsigned.length ? `<h4>Contracts · ${app.state.meta.totalGold} gold</h4>
        <p class="formation-hint">${capacity === 1 ? "Build the second bunk to unlock hiring." : "New hires join your squad when a bunk is open. You can bench them at any time."}</p>
        ${unsigned.map(hero => {
          const need = contractRequirement(hero.id, app.state.meta);
          return `<div class="contract-row">
            ${portrait(hero)}<span><strong>${heroClassName(hero.id)}</strong><small>${hero.skill}</small>
              ${need ? `<small class="contract-need">Requires ${need}</small>` : ""}</span>
            <button type="button" data-action="hireHero" data-choice-id="${hero.id}" aria-label="Hire ${heroClassName(hero.id)} for ${CONTRACT_PRICE} gold${need ? ". Requires " + need : ""}" ${need || app.state.meta.totalGold < CONTRACT_PRICE ? "disabled" : ""}>${need ? "Locked" : "Hire"} · ${CONTRACT_PRICE}g</button>
            ${goalButton("hire", hero.id, "Hire " + heroClassName(hero.id))}
          </div>`;
        }).join("")}` : ""}
    </section>` : "";
  const builds = choices.map((spec) => `
    <button type="button" data-action="specialize" data-choice-id="${spec.id}" ${equipped(active.id === spec.id)}>
      <span><strong>${spec.name}</strong><small>${spec.style}</small></span>
      <span>${spec.description}</span>
    </button>`).join("");
  const gear = kits ? `
    <h4>Personal kit <small>Choose one</small></h4>
    <div class="kit-list">${kits.map((kit, index) => `
      <button type="button" data-action="selectKit" data-choice-id="${kit.id}" ${equipped(player.fieldKits[current.id] === kit.id)}>
        <small>${index ? "Battle bonus" : "Patrol opportunity"}</small><strong>${gearIcon(kit.id)}${kit.name}</strong>${kit.description}
      </button>`).join("")}</div>` : "";
  app.elements.formationStatus.textContent = editable ? "Edit squad" : "Locked on patrol";
  panel.innerHTML = `
    <p class="formation-hint">${editable
      ? "Heroes with higher initiative act sooner. Select a hero to change gear or swap places."
      : "Select a hero to inspect their skills. Return to camp to make changes."}</p>
    <div class="formation-slots">${slots}</div>
    <div class="hero-detail">
      <canvas class="squad-model" width="320" height="340" aria-hidden="true"></canvas>
      <div><h3>${current.role}</h3><small>${armaments[heroStats.weapon][0]} · ${heroStats.initiative} Initiative</small>
        <p>${classLore[current.id]}</p>${reorder}
      </div>
    </div>
    ${heroDossier(current, heroStats, player, run, panel.querySelector(".stat-dossier")?.open)}
    ${editable ? `<div class="rename-row"><label>Hero name<input type="text" maxlength="32" autocomplete="off" data-name-input value="${escapeHtml(rosterName(current.id,player))}"></label><button type="button" data-action="renameHero">Rename</button></div>
    ${bannerPicker(current.id,player)}<div class="camp-looks"><h4>Appearance</h4>${appearanceControls(current.id, player)}</div>` : ""}
    <button type="button" class="camp-jump ghost-button" data-train-current>Skills &amp; gear ›</button>
    ${pathsOpen(player)?`<h4>Class path · ${escapeHtml(rosterName(current.id, player))} <button type="button" data-action="comparePaths" aria-haspopup="dialog">Compare paths ⤢</button></h4>
    ${editable && campTrainingChoices(player).some(c => c.key === "path" && c.heroes.includes(current.id)) ? `<p class="formation-hint">Choose ${active.name} to keep this path, or pick another. You can switch freely at camp.</p>` : ""}
    <div class="spec-list">${builds}</div>`:"<p class=formation-hint>Class paths open at level 5.</p>"}${gear}${reserves}`;
  bindDossierHints(panel);
  bindActionButtons(panel);
  panel.querySelector("[data-train-current]")?.addEventListener("click",()=>{
    trainingHero=current.id;
    renderAbilities();
    const group=document.getElementById("techniqueGroup");
    group.open=true;
    group.scrollIntoView({block:"start"});
  });
  bindGoalButtons(panel);
  drawSquadModel(panel, current.id);
  if (activeSidebarPanel === "fighter") drawHeroPortraits(panel);
  panel.querySelectorAll(".browse-reserves").forEach((button) => {
    button.addEventListener("click", () => {
      const list = panel.querySelector("#reserveList");
      list.querySelector("button:enabled")?.focus({ preventScroll: true });
      list.scrollIntoView({ block: "center" });
    });
  });
}

function handleFormationAction({ action, choiceId, slot }) {
  const { player, run } = app.state;
  const party = player.partyIds;
  const roleId = party[formationSlot];
  if (!pathsOpen(player) && action === "specialize") return;
  if (action === "selectSlot") {
    if (!Number.isInteger(Number(slot)) || !party[Number(slot)]) return;
    formationSlot = Number(slot);
    renderFormation();
    return;
  }
  if (run.status !== "camp") return;
  if (action === "renameHero") {
    const input=app.elements.formationPanel.querySelector("[data-name-input]");
    if (!input) return;
    player.names[roleId]=normalizeHeroName(input.value,roleId,player.appearances[roleId]);
    player.name=rosterName(player.leaderId,player);
    saveAndRender();
    return;
  }
  if (action === "banner" && Object.hasOwn(standards, choiceId)) {
    player.banners[roleId]=choiceId;
    saveAndRender();
    return;
  }
  if (action === "appearance" && appearanceOptions[roleId].some(({ id }) => id === choiceId)) {
    player.appearances[roleId] = choiceId;
    saveAndRender();
    return;
  }
  if (action === "hireHero") return hireHero(choiceId, !soloByChoice);
  // Only a squad deliberately left with one hero keeps later hires in reserve.
  const arrange = ids => {
    const before = soloByChoice;
    soloByChoice = action !== "deployHero" && ids.length === 1;
    return setPatrolParty(ids) || (soloByChoice = before, false);
  };
  if (action === "deployHero") return arrange([...party, choiceId]);
  if (action === "benchHero" && party.includes(choiceId)) return arrange(party.filter(id => id !== choiceId));
  if (action === "swapHero" && !party.includes(choiceId)) {
    return arrange(party.map((id,i) => i === formationSlot ? choiceId : id));
  } else if (action === "moveHero" && Math.abs(Number(slot)) === 1) {
    const next = formationSlot + Number(slot);
    if (next < 0 || next >= party.length) return;
    [party[formationSlot], party[next]] = [party[next], party[formationSlot]];
    formationSlot = next;
  } else if (action === "specialize" && specializationDefinitions[roleId].some((spec) => spec.id === choiceId)) {
    player.specializations[roleId] = choiceId;
    confirmPaths(player, [roleId]);
  } else if (action === "selectKit" && fieldKitDefinitions[roleId]?.some((kit) => kit.id === choiceId)) {
    player.fieldKits[roleId] = choiceId;
  } else {
    return;
  }
  player.names = rosterNames(player);
  player.leaderId = player.partyIds[0];
  player.name = player.names[player.leaderId];
  player.partySize = player.partyIds.length;
  saveAndRender();
}

function confirmPaths(player, roles) {
  const prior = Array.isArray(player.reviewedPaths) ? player.reviewedPaths : [];
  player.reviewedPaths = [...partyRoleById.keys()].filter(id => prior.includes(id) || roles.includes(id));
}

function renderStats() {
  const { player, run } = app.state;
  const derived = getDerivedStats();
  const leader = (run.status !== "camp" && run.party[0]) || createPatrolParty(player)[0];
  app.elements.leaderSummary.textContent = `${leader.name} · ${leader.role} · ${getSpecialization(leader.id).name}`;
  const attackBonus = Math.max(0, toSafeInteger(getRunBoonValue("attack"), 0));
  const crit = Math.min(0.65, leader.criticalChance + getRunBoonValue("criticalChance"));
  const recoveryKits = run.status === "camp" ? supplyLimit(app.state.meta) : run.recoveryKits;
  const entries = [
    ["HP", `${leader.hp}/${leader.maxHp}`, "Yellow bar", true],
    ["Attack", leader.attack.map((amount) => amount + attackBonus).join("-"), `${Math.round(crit * 100)}% critical`, true],
    ["Armor", `${getPatrolArmor(leader)}`, armorPercent(getPatrolArmor(leader)) + " reduction before penetration", true],
    ["Guard", `${leader.shield}/${leader.maxShield}`, `${leader.blockChance}% chance to absorb a hit after Barrier and before HP`, false],
    ["Armor Pen.", leader.armorPenetration + "%", "Share ignored after Sunder", false],
    ["Supply Kits", `${recoveryKits}`, "Long rests, traps and trades", true],
    ["Level", `${player.level}`, `${player.xp}/${levelCost(player)} XP`, false],
    ["Strength", `${derived.strength}`, "Raises weapon damage", false],
    ["Vitality", `${derived.vitality}`, "Raises HP and Armor", false],
    ["Agility", `${derived.agility}`, "Raises critical chance", false],
    ["Insight", `${derived.intelligence}`, "Improves techniques and recovery", false],
  ];
  app.elements.playerStats.innerHTML = entries
    .map(([label, value, subtext, primary]) => `
      <div class="stat-tile ${primary ? "is-primary" : ""}">
        <dt>${label}</dt>
        <dd>${value}<span class="stat-subtext">${subtext}</span></dd>
      </div>
    `)
    .join("");
}

function drawSquadModel(panel, id) {
  if (activeSidebarPanel !== "fighter") return;
  panel.querySelectorAll(".squad-model").forEach((canvas) => drawHeroPreview(canvas, id, app.state.player));
}

function redrawSquadPreviews() {
  const ui = app.elements;
  const { player } = app.state;
  if (sidebarOpen && activeSidebarPanel === "fighter") {
    if (ui.armory.open) drawArmory();
    drawSquadModel(ui.formationPanel, player.partyIds[formationSlot]);
    drawSquadModel(ui.equipmentPanel, selectedWearer(player));
  }
  if (!ui.gearPreview.open) return;
  const item = player.inventory.find(({ instanceId }) => instanceId === ui.confirmEquip.dataset.itemId);
  if (!item) return;
  const hero = ui.gearHero.value;
  if (!canWear(item, hero, player)) return;
  drawHeroPreview(ui.wornModel, hero, player);
  drawHeroPreview(ui.trialModel, hero, withGear(player, hero, item));
}

// Project the same hero at patrol start, including set thresholds, training
// and path Armor. Neither the equipment nor the live patrol changes.
function trainingStats(id, player) {
  const [hero] = createPatrolParty({ ...player, leaderId: id, partyIds: [id], partySize: 1 });
  const armor = getPatrolArmor(hero, { boons: [], playerStatuses: [] }, player);
  const percent = value => Number((value * 100).toFixed(1)) + "%";
  return {
    Initiative: hero.initiative, Armor: armor, Guard: hero.maxShield, Block: hero.blockChance,
    "Opening Barrier": openingBarrier(hero, player), "Barrier cap": hero.maxBarrier,
    Attack: hero.attack.join("–"), HP: hero.maxHp, Evade: hero.evasion + "%",
    Crit: percent(hero.criticalChance), Penetration: hero.armorPenetration + "%",
    "Skill power": percent(hero.skillPower), "Healing bonus": percent(hero.healingBonus),
  };
}

function changedStats(before, after) {
  return Object.keys(before).filter(key => before[key] !== after[key])
    .map(key => `${key} ${before[key]} → ${after[key]}`).join(" · ");
}

function renderGearComparison() {
  const ui = app.elements;
  const { player } = app.state;
  const item = player.inventory.find(entry => entry.instanceId === ui.confirmEquip.dataset.itemId);
  if (!item) return;
  const id = ui.gearHero.value;
  ui.confirmEquip.disabled = app.state.run.status !== "camp" || !canWear(item, id, player);
  if (!canWear(item, id, player)) { ui.gearStats.textContent = "Choose a compatible hero."; return; }
  const worn = equipmentForHero(player, id)[item.slot];
  ui.wornLabel.innerHTML = gearIcon(worn.id) + escapeHtml(worn.name);
  ui.confirmEquip.textContent = app.state.run.status === "camp" ? "Equip for " + rosterName(id, player) : "Equip at camp";
  const trial = withGear(player, id, item);
  const before = trainingStats(id, player);
  const after = trainingStats(id, trial);
  const delta = changedStats(before, after);
  const barrier = after["Opening Barrier"] && after["Opening Barrier"] === before["Opening Barrier"]
    ? ` · Barrier ${after["Opening Barrier"]}/${after["Barrier cap"]}` : "";
  ui.gearStats.innerHTML = gearComparisonMarkup(item, getActiveEquipmentSets(player,id), id) +
    `<p class="hero-delta"><b>${escapeHtml(rosterName(id, player))} · patrol start${barrier}</b>
      ${delta || "No change to starting stats."} · Barrier cap ${after["Barrier cap"]}</p>` +
    starVeilComparison(trial, id).note;
  redrawSquadPreviews();
}

function previewGear(instanceId) {
  const ui = app.elements;
  const { player, run } = app.state;
  const item = player.inventory.find((entry) => entry.instanceId === instanceId);
  if (!item) return;
  const ids = gearRecipients(player).filter(id => canWear(item, id, player));
  if (!ids.length) return;
  ui.trialLabel.innerHTML = gearIcon(item.id) + escapeHtml(item.name);
  ui.gearHero.innerHTML = wearerOptions(ids, player);
  ui.gearHero.value = ids.includes(selectedWearer(player)) ? selectedWearer(player) : ids[0];
  ui.confirmEquip.dataset.itemId = item.instanceId;
  ui.gearPreview.showModal();
  renderGearComparison();
  ui.gearPreview.scrollTop = 0;
}

// Try on templates without instantiating loot, rolling affixes or mutating
// the player. The normal inventory comparison remains the only way to equip.
function drawArmory() {
  const { armory, armoryName, armoryModel, armorySet, armoryChoices } = app.elements;
  const { player } = app.state;
  const id = armory.dataset.armor;
  const wearer = selectedWearer(player);
  const worn = equipmentForHero(player, wearer);
  const current = worn.armor.id === id;
  const armor = current ? worn.armor : lootTable.find(item => item.id === id);
  const equipment = { ...worn, armor };
  const set = getEquipmentSetForItem(armor);
  const matching = !!set && armorySet.getAttribute("aria-pressed") === "true";
  if (matching) {
    for (const itemId of set.itemIds) {
      const item = lootTable.find(entry => entry.id === itemId);
      if (equipment[item.slot].id !== itemId) equipment[item.slot] = item;
    }
  }
  const region = regionDefinitions.find(entry => entry.id === (armor.regionId || "verdant-woods"));
  armoryName.innerHTML = `<h3>${escapeHtml(armor.baseName || armor.name)}</h3>
    <small class="${rarityColors[armor.rarity]}">${armor.rarity}</small> · ${escapeHtml(region.name)}${current ? " · Worn" : ""}`;
  armorySet.disabled = !set;
  armorySet.setAttribute("aria-pressed", String(matching));
  armorySet.textContent = !set ? "Standalone armor" : matching ? "Show armor only" : `Try full set · ${set.name}`;
  armoryChoices.querySelectorAll("button").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.armor === id)));
  drawHeroPreview(armoryModel, wearer, previewEquipment(player, wearer, equipment));
}

function openArmory() {
  const { armory, armoryChoices, armorySet } = app.elements;
  const { player } = app.state;
  armory.dataset.armor = equipmentForHero(player, selectedWearer(player)).armor.id;
  armorySet.setAttribute("aria-pressed", "false");
  const key = heroSpriteKey(selectedWearer(player), player);
  const atlas = heroArt.sources[bodyArmor.sheetKey(key)];
  armoryChoices.innerHTML = lootTable.filter(item => item.slot === "armor").map(item => {
    const { column, row } = heroArt.tiles.get(item.id);
    return `<button type="button" title="${escapeHtml(item.name)}" aria-label="${escapeHtml(item.name)}" data-armor="${item.id}">
      <span class="gear-icon" style="background-image:url('${atlas}');background-position:${column * 100 / 3}% ${row * 100 / 3}%"></span></button>`;
  }).join("");
  armoryChoices.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      armory.dataset.armor = button.dataset.armor;
      drawArmory();
    });
  });
  armory.showModal();
  drawArmory();
}

function renderEquipment() {
  const { player } = app.state;
  const leaderId = renderWearerSelect("wearerSelect", player);
  const equipment = equipmentForHero(player, leaderId);
  const name = rosterName(leaderId, player);
  const activeSets = getActiveEquipmentSets(player, leaderId);
  const setProgress = activeSets.filter((set) => set.pieces > 0);
  const improvable = reforgeItems();
  const setOverview = `
    <div class="list-item set-overview">
      <div class="item-meta ability-heading"><strong>Equipment Sets</strong><span>${setProgress.filter((set) => set.activeBonuses.length > 0).length} active</span></div>
      ${setProgress.length
        ? setProgress.map((set) => `
            <div class="set-progress-row">
              <span><strong>${set.name}</strong> ${set.pieces}/${set.itemIds.length}</span>
              <small>${set.bonuses.map((bonus) => `<span class="${set.pieces >= bonus.pieces ? "set-bonus-active" : "set-bonus-locked"}">${bonus.pieces}-piece ${escapeHtml(normalizeUiCopy(getAutomatedSetBonusDescription(set, bonus)))}</span>`).join("")}</small>
            </div>`).join("")
        : "<p>Equip two pieces from the same set to gain its first bonus.</p>"}
    </div>`;
  const model = `<div class="hero-detail">
    <canvas class="squad-model" width="320" height="340" aria-hidden="true"></canvas>
    <div><h3 dir="auto">${escapeHtml(name)}</h3><small>${partyRoleById.get(leaderId).role} · ${getSpecialization(leaderId).name}</small>
    <p>Personal quality · ${armaments[heroBuild(leaderId,player).weapon][0]} · ${armaments[heroBuild(leaderId,player).armor][0]}. Change fighting style in Training.</p>
    <button type="button" data-action="openArmory" aria-haspopup="dialog">Try on armor ⤢</button></div></div>`;
  app.elements.equipmentPanel.innerHTML = model + equipmentSlots
    .map((slot) => {
      const item = equipment[slot];
      const itemSet = getEquipmentSetForItem(item);
      const setState = itemSet ? activeSets.find((set) => set.id === itemSet.id) : null;
      return `
        <div class="list-item gear-row">
          ${gearIcon(item.id)}<div>
          <strong class="${rarityColors[item.rarity]}">${escapeHtml(item.name)}</strong>
          <div class="item-meta">
            <span>${item.rarity} ${sentenceCase(slot)}</span>
            <span>${formatBonuses(item)}</span>
          </div>
          ${itemSet ? `<small class="set-copy">${itemSet.name} &middot; ${setState.pieces}/${itemSet.itemIds.length} equipped</small>` : ""}
          ${app.state.run.status === "camp" && improvable.includes(item) ? `<button type="button" class="ghost-button" data-action="improveGear" data-item-id="${escapeHtml(item.instanceId)}" aria-label="Improve ${escapeHtml(item.name)}">Improve ›</button>` : ""}
          </div>
        </div>
      `;
    })
    .join("") + setOverview;
  bindActionButtons(app.elements.equipmentPanel);
  drawSquadModel(app.elements.equipmentPanel, leaderId);
}

function renderTalents() {
  const inCamp = app.state.run.status === "camp";
  app.elements.talentPanel.innerHTML = talentDefinitions
    .map((talent) => {
      const rank = app.state.player.talents[talent.id] || 0;
      const canUpgrade = inCamp && app.state.player.talentPoints > 0 && rank < talent.maxRank;
      const availability = rank >= talent.maxRank
        ? "Maximum rank reached."
        : !inCamp
          ? "Available at Camp."
          : app.state.player.talentPoints <= 0
            ? "No talent points available."
            : "Spend 1 talent point.";
      return `
        <div class="list-item">
          <div class="item-meta ability-heading"><strong>${talent.name}</strong><span>Rank ${rank} of ${talent.maxRank}</span></div>
          <p>${escapeHtml(normalizeUiCopy(talent.description))}</p>
          <div class="tag-row"><span>${escapeHtml(normalizeUiCopy(talent.effect))}</span></div>
          <small class="availability-copy">${availability}</small>
          <button class="action-button ${canUpgrade ? "primary" : "secondary"}" data-action="talent" data-talent-id="${talent.id}" ${canUpgrade ? "" : "disabled"}>
            ${rank >= talent.maxRank ? "Max Rank" : "Upgrade"}
          </button>
        </div>
      `;
    })
    .join("");
  bindActionButtons(app.elements.talentPanel);
}

function getAutomatedSetBonusDescription(set, bonus) {
  if (set.id === "white-siege" && bonus.pieces === 2) {
    return "+3 Armor and +8% automatic healing.";
  }
  if (set.id === "white-siege" && bonus.pieces === 3) {
    return "Guard techniques grant +12 squad Energy, excluding Mana.";
  }
  if (set.id === "living-index" && bonus.pieces === 2) {
    return "+4 Insight and +10% automatic healing.";
  }
  return bonus.description;
}


// A snapshot before earlier turns change the party. Round and cap the
// grant per recipient, just as giveBarrier does.
function starVeilPreview(party, spellweave, hexTarget = null) {
  const totals = { gain: 0, overflow: 0, blocked: 0 };
  for (const hero of party) {
    if (hero.hp <= 0) continue;
    const grant = Math.ceil(hero.maxShield * (spellweave ? .55 : .4));
    const room = Math.max(0, hero.maxBarrier - hero.barrier);
    if (room && hero.id === hexTarget) {
      totals.blocked += grant;
    } else {
      const gain = Math.min(room, grant);
      totals.gain += gain;
      totals.overflow += grant - gain;
    }
  }
  return totals;
}

function starVeilText(preview) {
  return `+${preview.gain} Barrier · ${preview.overflow} overflow` + (preview.blocked ? ` · ${preview.blocked} blocked by Hex` : "");
}

function starVeilComparison(player, id) {
  if (player.level < 3 || !player.partyIds.includes("arcanist")) {
    const note = id === "arcanist" && player.level >= 3 ? "<p>Deploy the Arcanist to compare Star veil for this squad.</p>" : "";
    return { note, summary: "" };
  }
  const party = createPatrolParty(player);
  const mage = heroBuild("arcanist", player);
  const sealed = party.map(hero => ({ ...hero, barrier: openingBarrier(hero, player) }));
  const full = party.map(hero => ({ ...hero, barrier: hero.maxBarrier }));
  const row = (label, heroes) => `<tr><th scope="row">${label}</th>${[false, true].map(passive => {
    const { gain, overflow } = starVeilPreview(heroes, passive);
    return `<td class="${(mage.passive === 1) === passive ? "equipped-grant" : ""}">+${gain} / ${overflow}</td>`;
  }).join("")}</tr>`;
  const equipped = mage.skills.includes("barrier");
  const summary = equipped
    ? `<span>Star veil if cast · ${starVeilText(starVeilPreview(sealed, mage.passive === 1))}</span>`
    : "<span>Star veil · not equipped</span>";
  const note = `<div class="veil-comparison">
    <strong>Star veil · ${equipped ? "equipped" : "not equipped"}</strong>
    <p>Squad gain / overflow. Each cap is 60% of max Guard, rounded up.</p>
    <table><thead><tr><th>Barrier</th><th>Base</th><th>Spellweave</th></tr></thead><tbody>
      ${row("Opening", sealed)}${row("Full", full)}${row("Depleted", party)}</tbody></table>
    <p>Opening includes Vigil seals. Overflow is lost.</p></div>`;
  return { summary, note };
}

function updateBuild(id,group,key){
  const {player,run}=app.state;
  if(run.status!=="camp" || !partyRoleById.has(id))return;
  const b=heroBuild(id,player);
  if(group==="skills"){
    if(!skillBook(id,player).some(s=>s.id===key && s.data[3]<=player.level))return;
    if(b.skills.includes(key)) b.skills=b.skills.filter(k=>k!==key);
    else if(b.skills.length<4)b.skills.push(key);
    if(id==="vanguard")player.equippedAbilities=[...b.skills];
  } else if(group==="assist") b.assist=!b.assist;
  else if(group==="passive" && player.level>=2 && ["0","1"].includes(key)) b.passive=Number(key);
  else if (group === "weapon" && trainedRoles[id][1].includes(key)) b.weapon = key;
  else if (group === "armor" && trainedRoles[id][2].includes(key)) b.armor = key;
  else if (group === "charm" && player.level >= 3 && accessoryChoices(id).includes(key)) b.charm = key;
  else return;
  player.training[id]=b;
  player.training[id]=heroBuild(id,player);
  saveAndRender();
}
function renderAbilities(){
  const {player,run}=app.state;
  const id=trainingHero || player.leaderId || defaultLeaderId;
  const h=partyRoleById.get(id);
  const b=heroBuild(id,player);
  const stats=trainingStats(id, player);
  const veil=starVeilComparison(player,id);
  const [,weapons,cuts]=trainedRoles[id];
  const view=app.elements.abilityPanel;
  const option=(group,key,name,desc,selected,lock="",delta="")=>
    '<button type="button" data-train="'+group+'" data-pick="'+key+'" aria-pressed="'+selected+'" '+(lock || group!=="hero" && run.status!=="camp"?"disabled":"")+'><b>'+escapeHtml(name)+'</b>'+(lock?'<em>'+lock+'</em>':'')+(desc?'<small>'+escapeHtml(desc)+'</small>':'')+
    (delta?'<span class="stat-delta">'+escapeHtml(delta)+'</span>':'')+'</button>';
  const alternative = (group, key, name, text, lock = "") => {
    const selected = b[group] === key;
    const trial = { ...player, training: { ...player.training, [id]: { ...b, [group]: key } } };
    const delta = selected || lock ? "" : changedStats(stats, trainingStats(id, trial));
    return option(group, key, (selected ? "✓ " : "") + name, text, selected, lock, delta);
  };
  const gear=(group,keys)=>keys.map(k=>alternative(group,k,armaments[k][0],armaments[k][1])).join("");
  const book=skillBook(id,player).sort((a,b)=>a.data[3]-b.data[3]);
  const cards=book.map(({id:key,data:[name,cost,cd,unlock,text]})=>{
    const on=b.skills.includes(key);
    const lock=player.level<unlock?"Level "+unlock:!on && b.skills.length>=4?"Slots full":"";
    const tags=id==="vanguard"?'<div class="tactic-tags">'+getAutomatedDoctrineTags(abilityDefinitions.find(a=>a.id===key)).map(t=>'<span>'+escapeHtml(t)+'</span>').join("")+'</div>':"";
    return option("skills",key,(on?"✓ ":"")+name+" · "+cost+" "+resourceName(h),text+(cd?" Cooldown "+cd+".":""),on,lock)+tags;
  });
  const firstLocked=book.findIndex(s=>s.data[3]>player.level);
  const skills=firstLocked<0?cards.join(""):cards.slice(0,firstLocked).join("")+
    '<details class="later-skills"><summary>Future skills · '+(cards.length-firstLocked)+'</summary>'+cards.slice(firstLocked).join("")+'</details>';
  app.elements.abilityMeta.textContent=b.skills.length+" of 4";
  app.elements.techniqueHint.textContent="Change a hero’s fighting style here. Their forged gear keeps its quality.";
  view.innerHTML='<div class="school"><div class="trainees">'+partyRoleTemplates.map(t=>option("hero",t.id,heroClassName(t.id),"",id===t.id)).join("")+'</div>'+
    `<div class="training-summary" aria-live="polite">
      <strong>${escapeHtml(rosterName(id,player))} · ${heroClassName(id)}</strong>
      <span>Initiative ${stats.Initiative} · ${stats.Armor} Armor (${armorPercent(stats.Armor)}) · ${stats.Evade} evade</span>
      <span>${stats.Guard} Guard · ${stats.Block}% block · Opening Barrier ${stats["Opening Barrier"]}/${stats["Barrier cap"]}</span>
      ${veil.summary}
    </div>`+
    '<h4>Equipped skills · '+b.skills.length+'/4</h4><p>Select a skill to equip or remove it. In combat, choose a skill before you press Fight.</p>'+skills+
    option("assist","assist",b.assist?"Assist on":"Assist off",id==="vanguard"?"Use the next equipped technique when affordable, skipping Whirlwind. Off defaults to Basic attack.":"Use the equipped class signature when ready. Off saves resources for your orders.",b.assist)+
    '<h4>Passive · choose one</h4>'+passivePairs[id].map(([name,text],i)=>alternative("passive",i,name,text,player.level<2?"Level 2":"")).join("")+
    (id==="arcanist"?veil.note:"")+
    '<h4>Weapon · basic attack</h4>'+gear("weapon",weapons)+'<h4>Armor</h4>'+gear("armor",cuts)+
    '<h4>Accessory</h4>'+(player.level<3?"Opens at level 3.":gear("charm",accessoryChoices(id)))+
    (id!=="arcanist"?veil.note:"")+'</div>';
  view.querySelectorAll("[data-train]").forEach(button=>button.addEventListener("click",()=>{
    const {train,pick}=button.dataset;
    if(train==="hero"){trainingHero=pick;renderAbilities();}
    else updateBuild(id,train,pick);
    Array.from(view.querySelectorAll("[data-train]")).find(el=>el.dataset.train===train && el.dataset.pick===pick)?.focus({preventScroll:true});
  }));
}
function heroCommand(hero, player = app.state.player) {
  if (hero.casting) return { state: "committed", label: "Committed", action: hero.casting === "fire" ? "Fireball" : "Maul" };
  if (hero.order) {
    const action = hero.order === "basic" ? "Basic attack" : skillBook(hero.id, player).find(s => s.id === hero.order)?.data[0];
    return { state: "ordered", label: "Ordered", action };
  }
  return heroBuild(hero.id, player).assist
    ? { state: "assist", label: "Assist" }
    : { state: "manual", label: "Basic attack" };
}
function initiativeQueueMarkup(run, hero) {
  return actionOrder(run).map(actor => {
    const side = actor.combatId ? "hostile" : actor === hero ? "current" : "";
    return `<li class="${side}"><b>${initiativeOf(actor)}</b> ${escapeHtml(combatantLabel(actor, run))}</li>`;
  }).join("");
}
// Use the same price and lock reason in the compact strip and the order dialog.
function orderSkills(hero, run) {
  const player = app.state.player;
  const book = skillBook(hero.id, player);
  return heroBuild(hero.id, player).skills.map(key => {
    const [name, nominal, cd, , text] = book.find(s => s.id === key).data;
    const healing = hero.id === "medic" && (key === "signature" || key === "mend");
    const treatment = healing && medicTreatment(patrolAllies(run));
    const cost = key === "signature" && treatment ? treatment.cost : nominal;
    const why = hero.casting ? "Committed" : hero.cooldowns[key] ? "Ready in " + hero.cooldowns[key] + " round(s)"
      : hero.spellRecovery ? "Basic needed" : healing && !treatment ? "No wounds this fight" : hero.energy < cost ? "Need " + (cost - hero.energy) + " " + resourceName(hero)
      : !availableSkill(hero, key, player) ? "Unavailable" : "";
    return {key, name, cost, cd, text, why, healing};
  });
}

function skillIndicators(skills, hero) {
  const solo = skills.length === 1;
  const icons = skills.map(({key, name, why, cost}) => {
    const status = !why ? "ready" : hero.energy < cost ? "short" : "locked";
    const selected = hero.order === key || hero.casting === key;
    const availability = hasActed(app.state.run,hero) ? "Acted" : selected ? (hero.casting ? "Committed" : "Ordered") : why || "Ready";
    const text = name + " · " + cost + " " + resourceName(hero) + " · " + availability;
    return `<span class="${hasActed(app.state.run,hero) ? "spent" : status}${selected ? " picked" : ""}" title="${escapeHtml(text)}">${skillMarks[key] || "✦"}${solo ? " " + escapeHtml(name + " · " + cost) : ""}</span>`;
  });
  return `<span class="skill-strip${solo ? " solo-skills" : ""}" aria-hidden="true">${icons.join("")}</span>`;
}

function assistDescription(hero, run, build) {
  const lead = "Until changed. ";
  if (hero.id === "vanguard") {
    const cycle = build.skills.filter(key => key !== "whirlwind");
    if (cycle.length || !build.skills.length) {
      const next = cycle[run.doctrineIndex % cycle.length];
      const ability = abilityDefinitions.find(a => a.id === next);
      return lead + `Use ${ability?.name || hero.skill} for ${ability?.furyCost ?? 100} Fury when ready. Otherwise attack. Earlier hits can build Fury.`;
    }
  } else if (build.skills.includes("signature")) {
    if (hero.id === "medic") return lead + "Spend 100 Care to treat a fresh wound or 78 for urgent care. Otherwise attack.";
    return lead + `Use ${hero.skill} when ready for ${hero.id === "arcanist" ? 25 : 100} ${resourceName(hero)}. Otherwise attack.`;
  }
  return lead + "Use basic attacks. Your equipped techniques need manual orders.";
}

function selectCombatOrder(player,hero,key) {
  if (key === "assist" || key === "basic") {
    player.training[hero.id] = {...heroBuild(hero.id,player),assist:key==="assist"};
    hero.order=null;
  } else hero.order=key || null;
}
// One row under the heroes. 02's order of removal lives in the stylesheet.
function renderPilgrimLine(run, outlook, losses) {
  const line = document.getElementById("pilgrimLine");
  const unit = pilgrimsHere(run);
  const died = run.post?.fallen && run.post.doneAt === run.patrolWins;
  line.hidden = !unit && !died;
  if (line.hidden) return;
  line.disabled = !unit;
  if (!unit) {
    line.dataset.state = "dead";
    delete line.dataset.charged;
    line.innerHTML = `${pilgrimTag}<span>The pilgrims have died.</span>`;
    line.setAttribute("aria-label", "The pilgrims have died.");
    return;
  }
  const mark = pilgrimThreat(run), aimed = mark && outlook.enemies.find(foe => foe.pilgrims);
  const danger = Boolean(aimed) && aimed.max >= unit.hp + unit.barrier;
  const foe = mark ? combatantLabel(mark, run) : "";
  const loss = clamp(losses?.get(unit)?.hp || 0, 0, unit.hp);
  line.dataset.state = danger ? "danger" : aimed ? "" : "safe";
  if (aimed?.charged) line.dataset.charged = ""; else delete line.dataset.charged;
  const blow = aimed && `${aimed.min}–${aimed.max}`;
  line.innerHTML = `${pilgrimTag}<strong>Pilgrims</strong><span class="pil-bar" aria-hidden="true"><i style="width:${unit.hp / unit.maxHp * 100}%">${loss ? `<span class="damage-preview" style="width:${(100 * loss / unit.hp).toFixed(1)}%"></span>` : ""}</i></span>
    <span>${pilgrimHealth(unit)}<span class="long"> HP</span></span><span class="pil-guard"><span class="long">Guard ${unit.shield}</span><span class="short">G${unit.shield}</span></span>
    ${unit.barrier ? `<span class="pil-barrier"><span class="long">Barrier ${unit.barrier}</span><span class="short">B${unit.barrier}</span></span>` : ""}
    <span class="pil-hit">${!aimed ? "Safe this round" : `<span class="long">${escapeHtml(foe)} attacks them · ${aimed.charged ? "Charged " : ""}${blow}</span><span class="short">#${run.currentEnemies.indexOf(mark) + 1} · ${aimed.charged && !danger ? "Charged " : ""}${blow}</span>${danger ? " <b>Could die</b>" : ""}`}</span><b aria-hidden="true">›</b>`;
  line.setAttribute("aria-label", `Pilgrims. ${unit.hp} of ${unit.maxHp} HP. Guard ${unit.shield}.${unit.barrier ? ` Barrier ${unit.barrier}.` : ""} ${
    aimed ? `${foe} will attack them for ${aimed.min} to ${aimed.max}.${aimed.charged ? " Charged." : ""}${danger ? " They could die this round." : ""}` : "Safe this round."} Open details.`);
  line.onclick = showPilgrims;
}

// What the squad has ready that reaches the pilgrims. Only equipped skills of standing heroes.
function pilgrimHelp(run) {
  const player = app.state.player, help = { guard: [], barrier: [], heal: [], weaken: false };
  for (const hero of run.party.filter(h => h.hp > 0)) {
    const path = getSpecialization(hero.id, player).id;
    for (const key of heroBuild(hero.id, player).skills) {
      const name = `${heroClassName(hero.id)} · ${skillBook(hero.id, player).find(s => s.id === key).data[0]}`;
      const ability = hero.id === "vanguard" ? abilityDefinitions.find(a => a.id === key) : null, tags = ability?.tags || [];
      const own = key === "signature" ? `${hero.id}:${path}` : key;
      const heals = tags.includes("heal") || ability?.kind === "support" && tags.includes("fortify");
      if (["brace", "shelter"].includes(own) || own.startsWith("warden:") || ability && !heals && (tags.includes("mitigation") || tags.includes("brace") || ability.kind === "stance")) help.guard.push(name);
      if (own === "barrier" || ["arcanist:frost", "cantor:hymnist"].includes(own)) help.barrier.push(name);
      if (heals || own === "mend" || own.startsWith("medic:") || ["alchemist:base", "alchemist:botanist", "alchemist:apothecary"].includes(own)) help.heal.push(name);
      help.weaken ||= ["weaken", "hamstring", "arcanist:frost"].includes(own);
    }
  }
  return help;
}

function showPilgrims() {
  const { run } = app.state;
  const unit = pilgrimsHere(run);
  if (!unit || !["combat", "encounter"].includes(run.status)) return;
  stopAutoBattle(true, "Auto paused · Pilgrims opened");
  const menu = document.getElementById("orderMenu"), line = document.getElementById("pilgrimLine");
  const mark = pilgrimThreat(run), aimed = mark && getRoundOutlook(run).enemies.find(foe => foe.pilgrims);
  const foe = mark ? escapeHtml(combatantLabel(mark, run)) : "";
  const order = actionOrder(run), first = order.slice(0, Math.max(0, order.indexOf(mark))).filter(h => !h.combatId && !h.casting).length;
  const help = pilgrimHelp(run), pay = postPay(run, "shield"), left = run.post.need - run.post.wins;
  const focused = mark === focusTarget;
  const canFocus = mark && run.currentEnemies.filter(enemy => enemy.hp > 0).length > 1;
  menu.innerHTML = `<div class="order-head"><div><small>ROUND ${run.turn} · ${run.post.wins}/${run.post.need} WINS</small><h2 id="ordersTitle">Pilgrims</h2></div><button type="button" data-close>Close</button></div>
    <div class="pil-panel"><div class="order-overview"><span class="pil-tag" aria-hidden="true">P</span><div>${combatLifeBars(unit, "Pilgrims", estimateRoundDamage(run.party, getActiveCombatEnemies(run)).get(unit))}</div><strong>${pilgrimHealth(unit)} HP</strong></div>
    <h3>This round</h3><p>${aimed ? `<b>${foe}</b> attacks the pilgrims for ${aimed.min}–${aimed.max}. Barrier absorbs it first. Guard then has an ${unit.blockChance}% chance to block.` : "No foe will attack the pilgrims for the rest of this round."}</p>
    ${canFocus ? `<button type="button" class="pil-focus" data-pilgrim-focus><b>◎ ${focused ? "Cancel focus on" : "Focus"} ${foe}</b><em>Free</em></button>` : ""}
    <h3>What helps</h3><ul>
      ${mark ? `<li>${first ? `Defeat it before it acts. ${first} ${first === 1 ? "hero acts" : "heroes act"} first.` : "No free turn before this hit."}</li>` : ""}
      ${mark && help.weaken ? "<li>Weaken it to make the hit smaller.</li>" : ""}
      ${help.guard.map(name => `<li>${escapeHtml(name)} restores their Guard.</li>`).join("")}
      ${help.barrier.map(name => `<li>${escapeHtml(name)} gives them Barrier.</li>`).join("")}
      ${help.heal.map(name => `<li>${escapeHtml(name)} can heal ${name.startsWith(heroClassName("medic")) ? "HP lost in this fight" : "them"}.</li>`).join("")}
    </ul>
    <h3>The job</h3><p>Win ${left} more ${left === 1 ? "fight" : "fights"} with the pilgrims alive to earn ${run.recoveryKits >= supplyLimit(app.state.meta) ? pay.gold + "g" : pay.label}. Fallen heroes do not matter. The pilgrims do not attack and take no orders.</p></div>`;
  const close = () => { menu.close(); line.focus?.({ preventScroll: true }); };
  menu.querySelector("[data-close]").onclick = close;
  const focus = menu.querySelector("[data-pilgrim-focus]");
  if (focus) focus.onclick = () => { if (run === app.state.run && mark.hp > 0) applyFocusOrder(mark, false); close(); };
  menu.showModal();
}

function orderOverview(hero) {
  return `<div class="order-overview">${portraitCanvas(hero.id)}
    <div>${combatLifeBars(hero, hero.name)}${combatResourceBarMarkup(resourceName(hero), hero.energy, hero.maxEnergy, "energy", hero.name)}</div>
    <strong>${hero.hp}/${hero.maxHp} HP</strong></div>`;
}

function showOrders(hero, trial = null){
  const {player,run}=app.state;
  if(!run.party.includes(hero) || hero.hp<=0 || !["combat","encounter"].includes(run.status)) return;
  stopAutoBattle(true, "Auto paused · Orders opened");
  if (trial) stopLoanAuto();
  const menu=document.getElementById("orderMenu");
  const b=heroBuild(hero.id,player);
  const queue=initiativeQueueMarkup(run, hero);
  const command = heroCommand(hero, player);
  const selected = hero.order || (b.assist ? "assist" : "basic");
  const button=(key,name,desc,why="")=>'<button type="button" data-order="'+key+'" aria-pressed="'+(selected===key)+'" '+(why?"disabled":"")+'><b>'+(skillMarks[key]?'<span aria-hidden="true">'+skillMarks[key]+' </span>':'')+escapeHtml(name)+'</b><em>'+escapeHtml(why||(selected===key?(hero.order?"Ordered":"Default"):key?"Ready":""))+'</em><small>'+escapeHtml(desc)+'</small></button>';
  const options=orderSkills(hero, run).map(({key,name,cost,cd,text,why,healing})=>{
    const description = key === "shield-bash" ? "Bypass block and Expose a surviving foe."
      : key === "fire"
      ? `Wind up now. Hit all foes for ${b.passive === 0 ? 300 : 260}% spell damage in round ${run.turn + 1}. If combat ends early, the Mana is spent.`
      : key === "barrier" ? text + ` Right now, ${starVeilText(starVeilPreview(patrolAllies(run), b.passive === 1, previousHex(run)))}. Earlier hits can change this.` : text;
    return button(key,name+" · "+cost+" "+resourceName(hero),description+(healing?" Cannot heal past the start of this fight.":"")+(cd?" Cooldown "+cd+(cd===1?" round.":" rounds."):""),why);
  }).join("");
  menu.innerHTML='<div class="order-head"><div><small>ROUND '+run.turn+' · '+hero.energy+' '+resourceName(hero)+' · '+command.label+'</small><h2 id="ordersTitle">'+escapeHtml(hero.name)+'</h2></div><button type="button" data-close>Close</button></div>'+
    (trial ? "" : orderOverview(hero) + '<details class="order-timing"><summary>Initiative &amp; Guard · ' + hero.blockChance + '% block</summary>') +
    '<ol class="initiative-line" aria-label="Initiative order">'+queue+'</ol><p>Highest initiative acts first. Ties favor heroes, then formation order. '+escapeHtml(hero.name)+' blocks with Guard on '+hero.blockChance+'% of hits after Barrier.</p>'+
    (trial ? "" : "</details>") +
    (hero.id === "arcanist" && hero.spellRecovery ? '<p class="order-rule"><strong>Spell recovery</strong> · Use Basic attack to clear it, even with enough Mana. A short rest restores up to 18 Mana but leaves recovery in place. A long rest refills Mana and clears recovery.</p>' : "")+
    (hasActed(run,hero)?'<h3>Already acted</h3><p>Choose an action next round.</p>':hero.casting?'<h3>'+command.action+' · lands this round</h3><p>Committed. This hero and at least one foe must still be standing when the hero acts. You cannot change this order.</p>':
    '<p class="order-rule">Choose Basic attack or Assist as your default. A skill overrides it for one turn. Windups commit the next turn.</p>'+
    '<div class="school">'+options+button("basic","Basic attack · 0 "+resourceName(hero),
      "Until changed. Keep your "+resourceName(hero)+". "+(hero.id==="arcanist"?"Clears spell recovery. Only rests restore Mana. ":"")+armaments[b.weapon][1]+(hero.id==="vanguard"?" "+resourceRule(hero.id,player):""))+
    button("assist","Assist · Automatic",assistDescription(hero,run,b))+'</div><p>Gold marks ready skills. A dashed border means unavailable. Windups spend their cost immediately.</p>');
  menu.querySelector("[data-close]").onclick=()=>menu.close();
  menu.querySelectorAll("[data-order]").forEach(el=>el.onclick=()=>{
    if (trial) {
      if (trial !== loanBattle || run.status !== "combat") return;
      selectCombatOrder(player,hero,el.dataset.order);
      trial.practice.order = true;
      if (hero.id === "vanguard" && el.dataset.order === "berserk") trial.practice.berserk = true;
      menu.close();
      renderLoanBattle();
      document.getElementById("loanField").querySelector('[data-actor="'+hero.id+'"]')?.focus({preventScroll:true});
      return;
    }
    if(run!==app.state.run || !run.party.includes(hero))return;
    selectCombatOrder(player,hero,el.dataset.order);
    // Selecting a default or a one-turn order dismisses the first-contact cue.
    if (!app.elements.orderTip.hidden) tipEncounters.set(app.state, null);
    menu.close();
    saveAndRender();
    app.elements.partyRoster.querySelector('[data-actor="'+hero.id+'"]')?.focus({preventScroll:true});
  });
  menu.showModal();
  if (!trial) { drawHeroPortraits(menu); menu.scrollTop = 0; }
}


function getAutomatedDoctrineDescription(ability) {
  return {
    berserk: ability.description,
    "shield-bash": "Bypass a block and Expose the target. Armor still applies.",
    rend: "A light cut that leaves a damaging Bleed for three rounds.",
    rally: "Restores HP and Guard to the most injured ally.",
    riposte: "Restores Guard across the standing squad.",
    execute: "A crushing hit that surges against targets below 35% HP.",
    "war-cry": "Strikes, Exposes the hostile force, and accelerates squad Energy.",
    whirlwind: "Spin through every living foe for 100% weapon damage.",
    aegis: "Restores Guard across the standing squad.",
    "second-wind": "Restores HP and Guard to the most injured ally.",
    hamstring: "Drains hostile Energy and Weakens its next two attacks.",
    sunder: "Bypass a block. Expose the target and reduce its Armor by 3 for 3 rounds. Refreshes on repeat.",
    reckoning: "A desperate strike that grows stronger as the Vanguard loses HP.",
  }[ability.id] || ability.description;
}

function getAutomatedDoctrineTags(ability) {
  return {
    berserk: ["150% damage", "+25 points crit"],
    "shield-bash": ["Bypass block", "Expose"],
    rend: ["Bleed"],
    rally: ["Healing", "Guard"],
    riposte: ["Squad Guard"],
    execute: ["Finisher"],
    "war-cry": ["Expose Force", "Energy"],
    whirlwind: ["All enemies"],
    aegis: ["Squad Guard"],
    "second-wind": ["Healing", "Guard"],
    hamstring: ["Weaken", "Energy Drain"],
    sunder: ["Bypass block", "Armor reduction", "Expose"],
    reckoning: ["Missing HP", "Finisher"],
  }[ability.id] || ability.tags.map((tag) => sentenceCase(tag));
}

function renderInventory() {
  const { inventory, stashMaterials } = app.state.player;
  const { run } = app.state;
  const inCamp = run.status === "camp";
  const wearer = selectedWearer();
  const showFilters = inventory.length > equipmentSlots.length;
  if (!showFilters) inventorySlotFilter = "all";
  const visibleGear = inventory
    .filter((item) => inventorySlotFilter === "all" || item.slot === inventorySlotFilter)
    .map(item => ({ item, id: item.ownerId || wearer, difference: compareToEquipped(item, item.ownerId || wearer) }))
    .sort((a, b) => b.difference - a.difference);
  const filters = showFilters ? `
    <div class="inventory-filters" role="group" aria-label="Filter stored gear by slot">
      ${["all", ...equipmentSlots].map((slot) => `
        <button type="button" class="ghost-button" data-action="filterGear" data-slot="${slot}" aria-pressed="${slot === inventorySlotFilter}">${sentenceCase(slot)}</button>
      `).join("")}
    </div>
    <small class="micro-copy" role="status">${visibleGear.length} of ${inventory.length} shown · Highest Gear Score change first</small>
  ` : "";
  const materialSummary = Object.entries(stashMaterials)
    .map(([key, value]) => `${sentenceCase(key)} ×${value}`)
    .join(" · ");
  const itemsMarkup = visibleGear.length
    ? visibleGear
        .map(({ item, id, difference }) => {
          const eligible = canWear(item, id);
          const owner = escapeHtml(rosterName(id, app.state.player));
          const activeSets = getActiveEquipmentSets(app.state.player, id);
          const salvageReward = getSalvageReward(item);
          const salvageArmed = salvageArmedItemId === item.instanceId;
          return `
            <div class="list-item">
              <strong class="inventory-name ${rarityColors[item.rarity]}">${gearIcon(item.id)}${escapeHtml(item.name)}</strong>
              <small>${item.ownerId ? "For " : "Compare for "}${owner}${eligible ? "" : " · Deploy to equip"}${item.inherited ? " · Inherited, no salvage value" : ""}</small>
              ${gearComparisonMarkup(item, activeSets, id)}
              <div class="item-meta inventory-status"><span>${inCamp ? "Ready to manage" : "Available at Camp"}</span><span>Salvage: ${formatSalvageReward(salvageReward)}</span></div>
              <div class="item-actions stored-gear">
                <button class="action-button secondary" data-action="previewGear" data-item-id="${item.instanceId}" aria-label="Preview ${escapeHtml(item.name)}" ${eligible ? "" : "disabled"}>Preview</button>
                <button class="action-button ${difference > 0 && inCamp ? "safe" : "secondary"}" data-action="equip" data-item-id="${item.instanceId}" data-wearer="${id}" aria-label="Equip ${escapeHtml(item.name)} for ${owner}" ${inCamp && eligible ? "" : "disabled"}>
                  Equip for ${owner}
                </button>
                <button class="action-button ${salvageArmed ? "alert" : "secondary"}" data-action="salvage" data-item-id="${item.instanceId}" aria-label="${salvageArmed ? "Confirm Salvage" : "Salvage"} ${escapeHtml(item.name)}" ${inCamp ? "" : "disabled"}>
                  ${salvageArmed ? `Confirm Salvage${item.temper ? ` · Lose +${item.temper}` : ""}` : "Salvage"}
                </button>
              </div>
            </div>
          `;
        })
        .join("")
    : inventory.length
      ? `<div class="empty-state">No stored gear in this slot. Choose All to see your other gear.</div>`
      : `<div class="empty-state">Bring materials back to camp and pay the Blacksmith to forge new gear.</div>`;
  const pendingMarkup =
    run.status === "camp"
      ? ""
      : `
        <div class="list-item pending-loot">
          <strong>Crafting materials at risk · ${materialLoad(run.pendingMaterials)}/${materialCapacity()}</strong>
          <p>${escapeHtml(formatRunMaterials(run.pendingMaterials))}</p>
          <p>The tablet has already sent ${run.tabletGold} gold to camp.</p>

          <div class="item-meta">
            <span>${run.status === "complete" ? "Choose Return Victorious to bring everything home." : "Choose Exit Patrol to bring everything home."}</span>
            <span>Run saves 30% of materials · Defeat saves 10%</span>
          </div>
        </div>
      `;
  app.elements.inventoryPanel.innerHTML = `
    <div class="list-item">
      <strong>Materials</strong>
      <p>${materialSummary}</p>
      <div class="item-meta">
        <span>Inventory ${inventory.length} of ${MAX_INVENTORY_ITEMS}</span>
        <span>Overflow auto-salvages</span>
      </div>
    </div>
    ${pendingMarkup}
    ${filters}
    ${itemsMarkup}
  `;
  bindActionButtons(app.elements.inventoryPanel);
}

function reforgeCost(item) {
  if (!item?.affixIds?.length || !["Rare", "Epic"].includes(item.rarity)) return null;
  const key = regionalIngredients[item.regionId || "verdant-woods"];
  const epic = item.rarity === "Epic";
  return { key, gold: epic ? 240 : 120, amount: epic ? 12 : 6 };
}

// Tempering is the repeatable late purchase. Each level adds one point and costs 60% more than the last.
function temperStat(item) {
  return item.slot === "weapon" ? "attack" : "vitality";
}

function temperCost(item) {
  if (!item || !["Rare", "Epic"].includes(item.rarity) || (item.temper || 0) >= MAX_TEMPER) return null;
  const level = item.temper || 0;
  const epic = item.rarity === "Epic";
  return { key: regionalIngredients[item.regionId || "verdant-woods"],
    gold: Math.round((epic ? 1000 : 300) * 1.6 ** level / 10) * 10, amount: (epic ? 6 : 3) + 2 * level };
}

function temperItem({ itemId }) {
  if (app.state.run.status !== "camp") return;
  if (!app.state.player.equipmentByHero) personalGear(app.state.player);
  const { meta, player } = app.state;
  const item = reforgeItems().find(entry => entry.instanceId === itemId);
  const cost = temperCost(item);
  if (!cost || item.reforge || meta.totalGold < cost.gold || !(player.stashMaterials[cost.key] >= cost.amount)) return;
  meta.totalGold -= cost.gold;
  player.stashMaterials[cost.key] -= cost.amount;
  const template = lootTable.find(entry => entry.id === item.id);
  Object.assign(item, buildItemInstance(template, item.instanceId, item.affixIds, item.itemLevel, (item.temper || 0) + 1));
  syncDerivedStats({ preserveHealthRatio: true });
  reportCampAction(`Tempered ${item.name}. ${gearStatLabels[temperStat(item)]} +1 for ${cost.gold} gold and ${formatRunMaterials({ [cost.key]: cost.amount })}.`);
  selectReforge(itemId);
  saveAndRender();
}

function selectReforge(itemId) {
  reforgeSelection = itemId || null;
  reforgeWearer = selectedWearer(app.state.player);
}

function reforgeItems() {
  const player = app.state.player;
  const worn = player.equipmentByHero ? [...partyRoleById.keys()].flatMap(id =>
    Object.values(equipmentForHero(player, id))) : Object.values(player.equipment);
  return [...worn, ...player.inventory].filter(item => reforgeCost(item) || temperCost(item) || item.temper);
}

function eligibleReforgeTraits(item) {
  return affixDefinitions.filter(trait=>!item.affixIds.includes(trait.id));
}

// Equipment and Forge both lead here, so players need not scroll past every recipe.
function openGearUpgrade(itemId) {
  if (app.state.run.status !== "camp") return;
  selectReforge(itemId);
  improveNotice = !reforgeItems().length;
  renderReforge();
  const panel = app.elements.reforgePanel;
  const launcher = document.querySelector('[data-building="smith"]');
  if (itemId && launcher) enterBuilding(launcher);
  panel.scrollIntoView?.({ block: "start" });
  panel.querySelector("select")?.focus({ preventScroll: true });
}

// What one more level does for the hero wearing the item. Empty for gear in the bag.
function temperPreview(item) {
  const { player } = app.state;
  const id = player.ownedHeroIds.find(hero => Object.values(equipmentForHero(player, hero)).includes(item));
  if (!id) return "";
  const template = lootTable.find(entry => entry.id === item.id);
  const next = { ...item, ...buildItemInstance(template, item.instanceId, item.affixIds, item.itemLevel, (item.temper || 0) + 1) };
  const change = changedStats(trainingStats(id, player), trainingStats(id, withGear(player, id, next)));
  return change ? `${rosterName(id, player)} · ${change}` : "";
}

function renderReforge() {
  const panel = app.elements.reforgePanel;
  const items = reforgeItems();
  const camp = app.state.run.status === "camp";
  if (items.length || !camp) improveNotice = false;
  panel.hidden = !camp || !items.length && !improveNotice;
  if (panel.hidden) {
    panel.innerHTML = "";
    return;
  }
  if (!items.length) {
    panel.innerHTML = `<div class="list-item reforge-card" role="status"><strong>Improve gear</strong>
      <p>Your squad has no Rare or Epic gear yet. Craft or find a Rare item, then improve it here.</p></div>`;
    return;
  }
  const { player, meta } = app.state;
  const wearer = selectedWearer(player);
  if (reforgeWearer !== wearer) selectReforge(null);
  // A paid choice comes first. Otherwise open on what the chosen hero wears, then on spare gear.
  const worn = equipmentForHero(player, wearer) || {};
  const own = equipmentSlots.map(slot => worn[slot]).find(entry => items.includes(entry));
  const item = items.find(entry => entry.instanceId === reforgeSelection)
    || items.find(entry => entry.reforge) || own
    || items.find(entry => player.inventory.includes(entry)) || items[0];
  const noneWorn = !own && !item.reforge && !reforgeSelection;
  const reroll = reforgeCost(item);
  const key = regionalIngredients[item.regionId || "verdant-woods"];
  const { gold, amount } = reroll || { gold: 0, amount: 0 };
  const owned = player.stashMaterials[key];
  const canPay = meta.totalGold >= gold && owned >= amount;
  const offer = item.reforge;
  const options = items.map((entry, i) => {
    const location = (entry.ownerId ? escapeHtml(rosterName(entry.ownerId, player)) + " · " : "") +
      (player.inventory.includes(entry) ? "Bag " + (player.inventory.indexOf(entry) + 1) : "Worn");
    return `<option value="${i}" ${entry === item ? "selected" : ""}>${location} · ${escapeHtml(entry.name)}${entry.reforge ? " · Choose" : ""}</option>`;
  }).join("");
  const traitButton = (id, keep = false) => {
    const trait = affixDefinitions.find(entry => entry.id === id);
    const label = keep ? "Keep" : offer ? "Take" : "Reroll";
    return `<button type="button" class="action-button ${keep ? "safe" : "secondary"}" data-action="${offer ? "chooseTrait" : "rollTrait"}"
      data-item-id="${escapeHtml(item.instanceId)}" data-choice-id="${id}" ${!offer && !canPay ? "disabled" : ""}>
      <span>${label} ${trait.name}</span><small>${formatBonuses(trait.stats)}</small></button>`;
  };
  const material = key === "voidink" ? "Void Ink" : sentenceCase(key);
  const temper = temperCost(item);
  const short = temper && [meta.totalGold < temper.gold ? `${temper.gold - meta.totalGold} more gold` : "",
    owned < temper.amount ? `${temper.amount - owned} more ${material}` : ""].filter(Boolean).join(" and ");
  const stat = gearStatLabels[temperStat(item)];
  panel.innerHTML = `<div class="list-item reforge-card">
    <strong>Improve gear</strong>
    ${noneWorn ? `<p><b>${escapeHtml(rosterName(wearer, player))} wears no Rare or Epic gear.</b></p>` : ""}
    <select aria-label="Gear to improve">${options}</select>
    <small>${escapeHtml(item.name)} · ${formatBonuses(item)}</small>
    <small>Owned · ${meta.totalGold} gold · ${owned} ${material}</small>
    ${offer ? "" : `<strong>Temper · ${item.temper || 0}/${MAX_TEMPER}</strong>
      <p>${temper ? `Add ${stat} +1 to this item. Each level costs more, and stronger gear also draws stronger foes. The bonus stays with this item. New gear starts at +0.` : "This item is fully tempered."}</p>
      ${temper && temperPreview(item) ? `<p><b>${escapeHtml(temperPreview(item))}</b></p>` : temper ? "<p><b>In your bag. No hero is wearing it.</b></p>" : ""}
      ${temper ? `<button type="button" class="action-button secondary" data-action="temper" data-item-id="${escapeHtml(item.instanceId)}" ${short ? "disabled" : ""}>
        <span>Temper to +${(item.temper || 0) + 1}</span><small>${temper.gold} gold · ${temper.amount} ${material}</small></button>
        ${short ? `<small>Need ${short}.</small>` : ""}` : ""}`}
    ${reroll || offer ? "<strong>Reforge a bonus</strong>" : ""}
    ${offer ? `<p>You’ve paid the smith. Choose a new bonus or keep the original. The fee is nonrefundable.</p>
      ${traitButton(offer.original, true)}${offer.options.map(id => traitButton(id)).join("")}`
      : !reroll ? "" : `<p>Pay ${gold} gold and ${amount} ${material} to reroll one bonus. Pick one of two offers or keep your current bonus.</p>
        <details class="stat-dossier"><summary>Possible bonuses</summary>
          <p>The smith offers two bonuses from this list. Only the bonus you select can change.</p>
          ${eligibleReforgeTraits(item).map(trait=>`<p><b>${trait.name}</b> · ${formatBonuses(trait.stats)}</p>`).join("")}
        </details>
        ${item.affixIds.map(id => traitButton(id)).join("")}`}
    </div>`;
  const select = panel.querySelector("select");
  select?.addEventListener("change", () => {
    selectReforge(items[Number(select.value)]?.instanceId);
    renderReforge();
    panel.querySelector("select")?.focus();
  });
  bindActionButtons(panel);
}

function reforgeTrait({ action, itemId, choiceId }) {
  if (app.state.run.status !== "camp") return;
  if (!app.state.player.equipmentByHero) personalGear(app.state.player);
  const item = reforgeItems().find(entry => entry.instanceId === itemId);
  if (!item) return;
  const { meta, player } = app.state;
  if (action === "rollTrait") {
    if (item.reforge || !item.affixIds.includes(choiceId)) return;
    const { key, gold, amount } = reforgeCost(item);
    if (meta.totalGold < gold || !(player.stashMaterials[key] >= amount)) return;
    const pool = eligibleReforgeTraits(item).map(trait=>trait.id);
    if (pool.length < 2) return;
    const draw = () => pool.splice(randomBetween(0, pool.length - 1), 1)[0];
    item.reforge = { original: choiceId, options: [draw(), draw()] };
    meta.totalGold -= gold;
    player.stashMaterials[key] -= amount;
    reportCampAction(`Paid ${gold} gold and ${formatRunMaterials({ [key]: amount })}. Choose a bonus.`);
  } else if (action === "chooseTrait") {
    const offer = item.reforge;
    if (!offer || (choiceId !== offer.original && !offer.options.includes(choiceId))) return;
    const ids = item.affixIds.map(id => id === offer.original ? choiceId : id);
    const template = lootTable.find(entry => entry.id === item.id);
    Object.assign(item, buildItemInstance(template, item.instanceId, ids, item.itemLevel, item.temper));
    delete item.reforge;
    syncDerivedStats({ preserveHealthRatio: true });
    reportCampAction(`${choiceId === offer.original ? "Kept" : "Reforged"} ${item.name}.`);
  } else return;
  selectReforge(itemId);
  saveAndRender();
}

function renderCrafting() {
  renderReforge();
  const inCamp = app.state.run.status === "camp";
  const inventoryHasRoom = app.state.player.inventory.length < MAX_INVENTORY_ITEMS;
  const wearer = renderWearerSelect("smithSelect", app.state.player);
  const owner = escapeHtml(rosterName(wearer, app.state.player));
  const activeSets = getActiveEquipmentSets(app.state.player, wearer);
  const player = app.state.player;
  const before = trainingStats(wearer, player);
  const worn = equipmentForHero(player, wearer);
  const slot=document.getElementById("recipeSlot").value||"all";
  const readyOnly=document.getElementById("readyRecipes").checked;
  const ready=r=>inCamp && inventoryHasRoom && app.state.meta.renown>=(r.unlockRenown||0)
    && hasRecipeMaterials(r) && app.state.meta.totalGold>=r.costGold;
  // Snapshot the filter and ordering, but recheck cost and eligibility on every purchase.
  if (!forgeList || forgeList.player !== app.state.player || forgeList.wearer !== wearer || forgeList.slot !== slot || forgeList.readyOnly !== readyOnly) {
    const recipes = craftingRecipes.filter(r =>
      (!r.unlockRegionId || app.state.world.unlockedRegionIds.includes(r.unlockRegionId)) &&
      (slot === "all" || lootTable.find(t => t.id === r.createItemId)?.slot === slot) && (!readyOnly || ready(r)))
      .map(recipe => {
        const item = lootTable.find(t => t.id === recipe.createItemId);
        const spare = player.inventory.some(i => i.id === item.id && canWear(i, wearer, player));
        const upgrade = !spare && compareToEquipped(item, wearer) > 0 &&
          !!changedStats(before, trainingStats(wearer, withGear(player, wearer, item)));
        return { recipe, priority: Number(upgrade) * 2 + Number(ready(recipe)) };
      }).sort((a,b) => b.priority - a.priority).map(row => row.recipe);
    forgeList = { player, wearer, slot, readyOnly, recipes };
  }
  const visibleRecipes = forgeList.recipes;
  app.elements.craftingPanel.innerHTML = visibleRecipes
    .map((recipe) => {
      const renownUnlocked = app.state.meta.renown >= (recipe.unlockRenown || 0);
      const canCraft = inCamp && inventoryHasRoom && renownUnlocked && hasRecipeMaterials(recipe) && app.state.meta.totalGold >= recipe.costGold;
      const item = lootTable.find((entry) => entry.id === recipe.createItemId);
      const after = trainingStats(wearer, withGear(player, wearer, item));
      const changes = changedStats(before, after) || "No change to starting stats.";
      const missing = [];
      if (!renownUnlocked) missing.push((recipe.unlockRenown - app.state.meta.renown) + " Renown");
      const costs = Object.entries({ gold: recipe.costGold, ...recipe.materials })
        .filter(([, required]) => required > 0)
        .map(([key, required]) => {
          const owned = key === "gold" ? app.state.meta.totalGold : app.state.player.stashMaterials[key];
          if (owned < required) missing.push((required - owned) + " " + sentenceCase(key));
          return `<span${owned < required ? ' class="is-short"' : ""}>${sentenceCase(key)} ${owned}/${required}</span>`;
        })
        .join(" · ");
      const spare = inCamp && player.inventory.find(gear => gear.id === item.id && canWear(gear, wearer, player) && compareToEquipped(gear, wearer) > 0);
      const wears = !spare && canWear({ ...item, ownerId: wearer }, wearer, player) && compareToEquipped(item, wearer) > 0;
      const availability = [missing.length ? "Need " + missing.join(" · ") : "",
        !inventoryHasRoom ? "Inventory full. Salvage gear first." : "", !inCamp ? "Craft at camp." : ""]
        .filter(Boolean).join(" · ") || "Ready to craft.";
      return `
        <div class="list-item recipe-card">
          <div class="recipe-title"><strong class="${rarityColors[item.rarity]}">${escapeHtml(recipe.name)}</strong>
            ${goalButton("recipe", recipe.id, item.name + " for " + rosterName(wearer,player), wearer)}</div>
          <div class="recipe-impact"><strong>${owner} · replaces ${escapeHtml(worn[item.slot].name)}</strong>
            <p>${escapeHtml(changes)}</p>
            ${gearComparisonMarkup(item, activeSets, wearer, true)}
            ${rarityOrder.indexOf(item.rarity) >= 2 ? "<small>Before random traits.</small>" : ""}
          </div>
          <strong class="recipe-status${canCraft ? " is-gain" : ""}">${availability}</strong>
          <div class="recipe-costs"><small>Owned / required</small> ${costs}</div>
          ${spare ? `<button class="action-button safe" data-action="equip" data-card="${recipe.id}" data-item-id="${spare.instanceId}" data-wearer="${wearer}" aria-label="Equip ${escapeHtml(spare.name)} for ${owner}">Equip for ${owner}</button>` : ""}
          <button class="action-button ${canCraft && !spare ? "primary" : "secondary"}" data-action="craft" data-recipe-id="${recipe.id}" data-wearer="${wearer}" ${wears ? 'data-wear="yes"' : ""} aria-label="Craft ${wears ? "and equip " : ""}${escapeHtml(item.name)} for ${owner}" ${canCraft ? "" : "disabled"}>
            ${spare ? "Craft another" : wears ? "Craft & equip" : "Craft"} for ${owner}
          </button>
        </div>
      `;
    })
    .join("");
  if(!visibleRecipes.length) app.elements.craftingPanel.innerHTML = '<p class="empty-state">No recipes match. Show all slots or turn off Ready to forge.</p>';
  bindActionButtons(app.elements.craftingPanel);
  bindGoalButtons(app.elements.craftingPanel);
}

function renderSummary() {
  const { run, meta } = app.state;
  const inCamp = run.status === "camp";
  const finished = run.status === "dead" || run.status === "complete";
  app.elements.runSummaryTitle.textContent = inCamp ? "Patrol Record" : "Patrol Pack";
  app.elements.runSummaryKicker.textContent = inCamp ? "Career" : finished ? "Resolved" : "At risk";
  app.elements.runSummaryKicker.classList.toggle("gold", !inCamp);
  app.elements.runSummaryKicker.classList.toggle("muted", inCamp);
  app.elements.runSummaryHint.textContent = inCamp
    ? `Quest Energy recovers by 1 every ${regenInterval(meta)/1000} seconds, up to ${energyLimit(meta).toLocaleString("en-US")}. Total XP includes all levels.`
    : `Enter for 25–50 Quest Energy. Each search or Hunt costs 1. Recover ${3600000/regenInterval(meta)} per hour, even offline.`;
  // On patrol, keep the explanation with the forecast instead of above the haul.
  app.elements.runSummaryHint.hidden = !inCamp;
  const details = app.elements.patrolDetails;
  details.hidden = inCamp;
  const tracked = !inCamp && upgradeGoalProgress(true);
  details.innerHTML = inCamp ? "" : (tracked ? '<p class="goal-progress">On safe return · ' + escapeHtml(tracked.text) + '</p>' : "") +
    patrolDetailsMarkup(run, app.elements.runSummaryHint.textContent);
  app.elements.runSummary.hidden = finished;
  const summaryEntries = inCamp
    ? [
        ["Company glory · Total XP", meta.totalXp],
        ["Quest Energy", meta.questEnergy],
        ["Deepest Level", meta.bestFloor],
        ["Renown", meta.renown],
        ["Patrols", meta.runs],
        ["Safe Exits", meta.extractions],
        ["Elites", meta.elitesDefeated],
        ["Patrol Events", meta.eventsResolved],
        ["Retreats", meta.retreats],
        ["Boss Clears", meta.victories],
        ["Deaths", meta.deaths],
      ]
    : [
        ["Squad", `${run.party.filter((member) => member.hp > 0).length} of ${run.party.length} standing`],
        ["Supply Kits", `${run.recoveryKits} left`],
      ];
  app.elements.runSummary.innerHTML = summaryEntries
    .map(([label, value]) => `<div class="summary-tile"><dt>${label}</dt><dd${label === "Quest Energy" ? " data-quest-points" : ""}>${escapeHtml(value)}</dd></div>`)
    .join("");
}

// Retention returns a copy of both the gear list and material counts. Preview
// overflow on those copies only, using the same ranking and salvage as banking.
function previewPatrolReturn(result) {
  const ratio = result === "retreat" ? 0.3 : result === "defeat" ? 0.1 : 1;
  const loot = retainedPatrolLoot(ratio);
  const room = Math.max(0, MAX_INVENTORY_ITEMS - app.state.player.inventory.length);
  const overflow = Math.max(0, loot.items.length - room);
  if (overflow) {
    loot.items.sort((a, b) => itemRetentionValue(b) - itemRetentionValue(a));
    for (const item of loot.items.splice(room)) {
      const salvage = getSalvageReward(item);
      loot.gold += salvage.gold;
      mergeMaterials(loot.materials, salvage.materials);
    }
  }
  return { ...loot, overflow, xp: getPatrolXp(app.state.run, result) };
}

function patrolOutcomeMarkup(label, outcome) {
  const materials = formatRunMaterials(outcome.materials);
  const gear = outcome.items.length;
  const total = [outcome.gold ? `${outcome.gold} gold` : "", gear ? `${gear} gear` : "", materials === "None" ? "" : materials].filter(Boolean);
  return `<div class="pack-outcome">
    <div><strong>${escapeHtml(label)}</strong><b>+${escapeHtml(outcome.xp)} XP</b></div>
    <p>${escapeHtml(total.join(" · ") || "No supplies")}</p>
    ${outcome.overflow ? `<small>Includes salvage from ${outcome.overflow} overflow item${outcome.overflow === 1 ? "" : "s"}.</small>` : ""}
  </div>`;
}

function patrolGearMarkup(items, full, retreat, defeat) {
  if (!items.length) return "";
  const ranking = [...items].sort((a, b) => itemRetentionValue(b) - itemRetentionValue(a));
  const rows = ranking.map((item, index) => {
    const equipped = equipmentForHero(app.state.player)[item.slot];
    const comparison = `${item.rarity} ${item.slot} · ${formatItemComparison(item)} vs ${equipped.name}`;
    const kept = index >= full.items.length ? "Overflow" : !retreat ? "To camp"
      : index < defeat.items.length ? "Run + defeat" : index < retreat.items.length ? "Run" : "Exit only";
    return `<li><div><strong>${escapeHtml(item.name)}</strong><span>${kept}</span></div>
      <small>${escapeHtml(comparison)}</small></li>`;
  });
  return `<details class="pack-fold">
    <summary>Pack gear (${items.length})${retreat ? ` · Run keeps ${retreat.items.length}` : ""}</summary>
    <ul>${rows.join("")}</ul>
  </details>`;
}

function heatDamageBonus(heat, sourceId = null) {
  const extra = sourceId ? getEquipmentSetBonusValue("heatDamageBonus", app.state.player, sourceId) : 0;
  return heat > 0 ? heat * HEAT_DAMAGE_PER_STACK + extra : 0;
}

function patrolPressureText(run) {
  if (run.regionId === "frostpeak-bastion") {
    return `Cold reduces healing by ${run.regionalState.cold * 10}%. Guard recovery is unaffected.`;
  }
  if (run.regionId === "sunscar-wastes") {
    const heat = run.regionalState.heat;
    return `Heat adds ${Math.round(heatDamageBonus(heat) * 100)}% squad damage and ${heat * 5}% enemy gold. ${heat >= 3
      ? `Scorch deals ${heat - 2} to each standing hero.` : "Scorch starts at 3 Heat."}`;
  }
  const law = getActiveAstralLaw(run);
  if (!law) return "";
  const changes = [];
  for (const [key, label] of [["playerDamageMultiplier", "squad damage"], ["enemyDamageMultiplier", "foe damage"], ["healingMultiplier", "healing"]]) {
    if (law[key]) changes.push(`${law[key] > 1 ? "+" : ""}${Math.round((law[key] - 1) * 100)}% ${label}`);
  }
  if (law.focusGainBonus) changes.push(`+${law.focusGainBonus * 12} Energy per gain`);
  if (law.armorPenetration) changes.push("foes ignore " + law.armorPenetration + "% Armor");
  if (law.statusDurationBonus) changes.push(`+${law.statusDurationBonus} round to conditions`);
  return changes.join(" · ");
}

function patrolTrailMarkup(run, hint) {
  const region = getRegionDefinition(run.regionId);
  const route = [region?.name, `Level ${run.floor}`];
  const descent = nextJobStop(run)?.name || (run.floor >= getRegionDepthCount(run.regionId) ? "Boss level"
    : `${Math.round(getPatrolDescentChance(run) * 100)}% descent chance`);
  const pace = trailPace(run);
  const reserve = `<span data-quest-points>${pace.remaining}</span>/${pace.capacity} · <span data-quest-clock>${questCountdown(app.state.meta)}</span>`;
  const pressure = patrolPressureText(run);
  const hunt = getHuntOffer(run);
  const depthText = `Level ${run.floor} · ${elitePairChance(run.floor)}% chance of an ${eliteGroupLabel(run.regionId, run.floor)}`;
  const prize = hunt && `<p><b>Hunt · ${escapeHtml(hunt.name)}</b>
    <br>Fight ${hunt.count} charged foes for 1 Quest Energy. Win to pack the extra materials.${hunt.group
      ? "<br>Glass Vow · Defeat the Mirage Adept before it acts in round 2 to interrupt Glass Hex. It blocks one Guard or Barrier gain in round 3. Choose Hunt to see the optional wager." : ""}</p>`;

  const row = (label, pace) => `<tr><th scope="row">${label}</th><td>+${pace.gold}%</td>
    <td>+${pace.drops} pts</td><td>+${pace.danger}%</td></tr>`;
  return `<details class="pack-fold trail-breakdown">
    <summary>Quest Energy · ${reserve}</summary>
    <p>${escapeHtml(route.filter(Boolean).join(" · "))}</p>
    <p>${escapeHtml(descent)} · ${escapeHtml(run.kills)} defeated</p>
    <p>${depthText} · ${winText(run.patrolWins)} · deepest level ${Math.max(run.floor,run.peakLevel||1)}</p>
    ${run.archiveAttempt?`<p>${archiveRace(run)}<br>${huntStanding(app.state.meta)}</p>`:""}
    <p>Deep finds · From level 2, every fifth patrol win yields an extra regional ingredient. From level 4, every third win does. Leave room in the pack.</p>
    <p>${regionalRewards(run.regionId)}</p>
    <p>${enemyStrengthText(run.regionId, run.partyPower)}</p>
    <p>${getPatrolXp(run, "defeat")} secure XP · ${getPatrolXp(run, "exit") - getPatrolXp(run, "defeat")} bonus XP</p>
    <p>${areaEntryFee(run.regionId)} entry + ${run.patrolSteps} searches${run.restSpent ? ` + ${run.restSpent} rest` : ""} = ${pace.spent} spent · ${(getPatrolXp(run, "exit") / pace.spent).toFixed(2)} XP per energy on Exit</p>
    ${prize || ""}
    <table aria-label="Trail bonuses by search">
      <thead><tr><th>Search</th><th>Gold</th><th>Extra material</th><th>Foe damage</th></tr></thead>
      <tbody>${row("Current", pace)}${row("Next", trailPace(run, 1))}</tbody>
    </table>
    ${pressure ? `<p>${escapeHtml(pressure)}</p>` : ""}
    <small>${escapeHtml(hint)}</small>
  </details>`;
}

function patrolDetailsMarkup(run, hint) {
  const { player, meta } = app.state;
  const groups = (run.pendingClears || 0) + Number(run.status === "complete");
  const banked = `<p class="pack-banked">
    ${groups ? `<span>${pendingClearLabel(groups)} · Return safely to keep the evidence. Run or defeat loses it.</span>` : ""}
    <span>Level ${escapeHtml(player.level)} · ${escapeHtml(player.xp)}/${levelCost(player)} XP</span>
    <span>Magic tablet · ${run.tabletGold} gold already paid</span>
    <span>${escapeHtml(meta.totalGold)} gold banked</span><span>${escapeHtml(meta.renown)} Renown</span>
  </p>`;
  if (run.status === "dead") return `<p>${escapeHtml(run.lastOutcome)}</p>${banked}`;
  if (run.status === "complete") {
    const clear = previewPatrolReturn("clear");
    return patrolOutcomeMarkup("Return Victorious", clear) + patrolGearMarkup(run.pendingItems, clear) + banked;
  }
  const inCombat = ["combat", "encounter"].includes(run.status);
  const exit = previewPatrolReturn("exit");
  const retreat = previewPatrolReturn("retreat");
  const defeat = previewPatrolReturn("defeat");
  return `
    ${inCombat ? patrolOutcomeMarkup("Run now", retreat) : patrolOutcomeMarkup(hasPatrolProgress(run) ? "Exit now" : "Cancel patrol", exit)}
    <details class="pack-fold">
      <summary>${inCombat ? "Compare Exit and defeat" : "Compare Run and defeat"}</summary>
      ${inCombat ? patrolOutcomeMarkup("Exit between fights", exit) : patrolOutcomeMarkup("Run in combat", retreat)}
      ${patrolOutcomeMarkup("Defeat", defeat)}
    </details>
    ${patrolGearMarkup(run.pendingItems, exit, retreat, defeat)}
    ${patrolTrailMarkup(run, hint)}
    ${banked}`;
}

// Board terms live at camp. Progress belongs to one patrol, and only a
// successful settlement turns the contract into a claim. Never store prices.
function boardTerms(job) {
  const spec = boardJobs.find(row => row.id === job?.id);
  const tier = regionDefinitions.findIndex(row => row.id === job?.zone) + 1;
  if (!spec || !tier) return null;
  const gold = spec.gold * tier;
  const materials = { [regionalIngredients[job.zone]]: spec.supplies + 2 * (tier - 1) };
  return { ...spec, gold, materials, pay: gold + "g + " + formatRunMaterials(materials) };
}

function currentBoardJob(run, meta = app.state.meta) {
  const job = meta.boardJob;
  return job && !job.ready && job.zone === run.regionId ? boardTerms(job) : null;
}

function escortProgress(run) {
  return run.rescueWin == null ? -1 : run.patrolWins - run.rescueWin;
}

function guardCount(job) {
  return job.foes === 2 ? "Two elites" : "Two elites and two guards";
}

function boardObjective(run, job) {
  const wins = escortProgress(run);
  if (wins < 0) {
    if (run.currentEvent?.id === boardTrail.id) return "Choose how to reach " + job.target + ".";
    if (run.eventsResolved.includes(boardTrail.id)) return "Defeat the elite guards.";
    return "Use Continue Patrol on Level 2 to find Cut traces.";
  }
  if (wins < job.escort) return `Protect ${job.target} · ${wins}/${job.escort} escort fights won.`;
  return "Return safely to claim " + job.pay + " in the Journal.";
}

function renderQuestBoard() {
  const { meta, world, run } = app.state;
  const job = meta.boardJob;
  const camp = run.status === "camp";
  const here = camp ? world.selectedRegionId : run.regionId;
  const zone = job?.zone || here;
  const region = getRegionDefinition(zone).name;
  const panel = document.getElementById("boardPanel");
  document.getElementById("boardStatus").textContent = job?.ready ? "Reward ready" : job ? job.zone === here ? "Active" : region : camp ? region : "Camp only";
  const cards = job ? [boardTerms(job)] : boardJobs.map(({id}) => boardTerms({id, zone}));
  const action = !job ? "acceptJob" : job.ready ? "claimJob" : "dropJob";
  panel.innerHTML = cards.map(row => {
    const underway = job && !camp && here === zone && run.status !== "dead";
    const progress = job?.ready ? "Back at Ridge Camp. Your payment is waiting."
      : underway ? boardObjective(run, row)
      : `Use Continue Patrol on Level 2 to find Cut traces and rescue ${row.target}.`;
    const button = !job ? "Accept · " + row.name : job.ready ? "Claim " + row.pay : "Give up contract";
    return `<article class="list-item">
      <strong>${row.name} · ${region}</strong>
      ${job ? "" : `<p>${row.story}</p>`}
      <p>${progress}</p>
      ${job?.ready || (underway && run.rescueWin != null) ? "" : `<p>${guardCount(row)} block the road. Win ${row.escort} more fights after the rescue and return safely on this patrol.</p>`}
      ${job?.ready ? "" : `<b>${row.pay}</b>`}
      ${camp ? `<button type="button" class="action-button ${job?.ready ? "safe" : job ? "secondary" : "primary"}"
        data-action="${action}" data-choice-id="${row.id}" data-region-id="${zone}">${button}</button>` : ""}
    </article>`;
  }).join("") + `<p class="micro-copy">Take one contract at camp. If you leave early, run or fall, try again from the start next patrol.</p>
    <p class="micro-copy">${postProgress(run) || "On patrol, use Continue Patrol after four wins to find paid work before the boss level. Look again six wins after each stop."}</p>`;
  bindActionButtons(panel);
}

function changeBoardJob({action, choiceId, regionId}) {
  const {run, world, meta, player} = app.state;
  if (run.status !== "camp") return;
  const job = meta.boardJob;
  const terms = boardTerms({id: choiceId, zone: regionId});
  if (!terms) return;
  if (action === "acceptJob") {
    if (job || regionId !== world.selectedRegionId || !world.unlockedRegionIds.includes(regionId) || !isRegionPlayable(regionId)) return;
    meta.boardJob = {id:choiceId, zone:regionId, ready:false};
    reportCampAction(terms.name + " accepted. Look for Cut traces on Level 2 in " + getRegionDefinition(regionId).name + ".");
  } else {
    if (job?.id !== choiceId || job.zone !== regionId) return;
    if (action === "claimJob" && job.ready) {
      meta.totalGold += terms.gold;
      mergeMaterials(player.stashMaterials, terms.materials);
      reportCampAction(terms.name + " paid " + terms.pay + ".");
    } else if (action === "dropJob" && !job.ready) {
      reportCampAction("You gave up the contract for " + terms.name + ".");
    } else return;
    delete meta.boardJob;
  }
  saveAndRender();
}

function returnBoardJob(run) {
  const job = currentBoardJob(run);
  if (!job || escortProgress(run) < job.escort) return;
  app.state.meta.boardJob.ready = true;
  app.state.campReport += ` ${job.name} complete. Claim ${job.pay} at the Quest Board in the Journal.`;
}

// Gold for the three-win post follows the level where it was accepted: 18, 30 or 45 per region tier.
function postPay(run, kind, level = run.post?.floor || 1) {
  const tier = regionDefinitions.findIndex(zone => zone.id === run.regionId) + 1;
  const material = regionalIngredients[run.regionId];
  if (kind === "shield") return { gold: 18 * tier, label: "1 Supply Kit" };
  const amount = kind === "watch" ? [18, 30, 45][clamp(level, 1, 3) - 1] * tier : kind === "bounty" ? 24 * tier : (kind === "crate" ? 3 : 2) + tier;
  return { amount, material, label: ["watch", "bounty"].includes(kind) ? amount + "g" : amount + " " + sentenceCase(material) };
}

function postStop(post) { return roadStops.find(stop => stop.id === post?.stop) || mercenaryPost; }

function standingHero(run, ...ids) { return run.party.find(hero => ids.includes(hero.id) && hero.hp > 0); }

// The next stop follows from saved progress, so a reload keeps the same offer.
function nextRoadStop(run, meta) {
  const post = run.post;
  if (["carry", "crate", "shield"].includes(post?.kind) && !post.done) return null;
  if (run.patrolWins < (post ? post.at + 6 : 4)) return null;
  const first = post ? roadStops.indexOf(postStop(post)) + 1 : Math.max(0, (meta.runs || 1) - 1);
  const relayFits = run.floor + 1 < getRegionDepthCount(run.regionId);
  for (let i = 0; i < roadStops.length; i++) {
    const stop = roadStops[(first + i) % roadStops.length];
    // The elite pair patrols from Level 2. A relay needs a deeper level before the boss.
    if (stop === bountyPost ? run.floor > 1 && bountyGroup(run) : stop !== supplyRelay || relayFits) return stop;
  }
}

function postProgress(run) {
  const post = run.post;
  if (!post || post.kind === "pass" || run.status === "dead") return "";
  const wins = post.wins ?? run.patrolWins - post.at;
  if (["shield", "bounty", "carry", "crate"].includes(post.kind)) {
    // The pilgrims can fall before the fight is won, so their news lasts until the end of it.
    if (post.fallen) return run.patrolWins - post.doneAt > Number(run.status !== "combat") ? ""
      : run.status === "combat" ? "The pilgrims have died. The fight goes on." : postReceipt(run);
    if (post.done) return post.doneAt === run.patrolWins && ["loot","complete","event"].includes(run.status) ? postReceipt(run) : "";
    const { label: pay, gold } = postPay(run, post.kind);
    if (post.kind === "bounty") return `Bounty · Defeat both elites for ${pay}.`;
    if (post.kind === "shield") return `Pilgrims · ${wins}/${post.need} wins · ${post.pilgrims ? pilgrimHealth(post.pilgrims) + " HP · " : ""}${
      run.recoveryKits >= supplyLimit(app.state.meta) ? gold + "g" : pay}.`;
    return `Relay · Use Continue Patrol to win a fight on Level ${post.floor + 1} or deeper for ${pay}.`;
  }
  if (wins < 3) return `Post · ${wins}/3 wins for ${postPay(run, post.kind).label} this patrol.`;
  return wins === 3 && ["loot","complete","event"].includes(run.status) ? postReceipt(run) : "";
}

// How an unfinished job ends when the squad leaves the road.
function pilgrimFarewell(run, safe) {
  if (run.post?.fallen && run.post.doneAt === run.patrolWins && ["combat", "encounter"].includes(run.status)) return " The pilgrims died in this fight. The job is unpaid.";
  if (!pilgrimJobOpen(run)) return "";
  return safe ? " You part from the pilgrims on the road. The job is unpaid." : " The pilgrims get away. The job is unpaid.";
}
// The same news for the one-line result at camp.
function pilgrimUnpaid(run) { return pilgrimFarewell(run, true) ? " · Pilgrim job unpaid" : ""; }

function nextJobStop(run, meta = app.state.meta) {
  if (!run.party?.length || run.floor >= getRegionDepthCount(run.regionId)) return null;
  if (run.floor === 2 && currentBoardJob(run, meta) && !run.eventsResolved.includes(boardTrail.id)) return boardTrail;
  return nextRoadStop(run, meta);
}

// Use this level's own elite pair. Enemies from another level may not appear here.
function bountyGroup(run) {
  return enemyParties[run.regionId][run.floor - 1]?.find(group => group.elite);
}

function rescueGroup(job, zone) {
  return enemyParties[zone][1].find(group => group.opening === job.opening);
}

// Calculate the choice from the actual squad on every render and again on use.
function fieldDressing(run) {
  const ally = mostInjuredAlly(run.party);
  if (!ally || ally.hp >= ally.maxHp) return null;
  const medic = run.party.some(hero => hero.id === "medic" && hero.hp > 0);
  const amount = Math.round(ally.maxHp * (medic ? .35 : .2) * getRegionalHealingMultiplier(run));
  return { ally, gain: Math.min(ally.maxHp - ally.hp, amount), medic };
}

function missionDiscovery(event, run) {
  const treatment = fieldDressing(run);
  const care = treatment && {
    label: treatment.medic ? "Medic · Bind wounds" : "Bind wounds",
    detail: `+${treatment.gain} HP for ${treatment.ally.name}. Fight normally.`
  };
  if (event === boardTrail) {
    const job = currentBoardJob(run);
    const ranger = run.party.some(hero => hero.id === "ranger" && hero.hp > 0);
    const [follow, trap, dress] = event.choices;
    return { ...event, text: `Brass buckles mark a trail to ${job.target}. ${guardCount(job)} block the way. Every choice starts a fight.`,
      choices: [follow, { ...trap, label: ranger ? "Ranger · Free ambush" : "Trap · 1 Supply Kit",
        detail: "Hit all foes for 15% HP and drain Energy.", effects: {potion: ranger ? 0 : -1} },
        ...(care ? [{ ...dress, ...care }] : [])] };
  }
  if (roadStops.includes(event) && event !== mercenaryPost) {
    const [job, pass] = event.choices;
    const decline = care ? { ...pass, ...care, label: "Decline · " + care.label } : pass;
    let offer = job;
    if (event === pilgrimCamp) {
      const medic = standingHero(run, "medic");
      const pay = postPay(run, "shield");
      offer = { ...job, label: medic ? "Medic · Treat and escort" : job.label,
        detail: `${medic ? "The Medic treats the splint. " : ""}They join you at ${pilgrimHealth(createPilgrims(run, null, Boolean(medic)))} HP. Keep them alive for ${pilgrimRules.wins} wins. One marked foe attacks them each round. Scavenge does not count. Earn ${pay.label}, or ${pay.gold}g if yours are full.` };
    } else if (event === bountyPost) {
      const ranger = standingHero(run, "ranger");
      offer = { ...job, label: ranger ? "Ranger · Ambush the pair" : job.label,
        detail: `${ranger ? "Hit both elites for 15% HP and drain Energy." : "Fight two elites now."} Win for ${postPay(run, "bounty").label}.` };
    } else {
      const strong = standingHero(run, "vanguard", "warden");
      const pay = postPay(run, strong ? "crate" : "carry");
      const room = Math.max(0, materialCapacity() - materialLoad(run.pendingMaterials));
      offer = { ...job, label: strong ? heroClassName(strong.id) + " · Take the heavy crate" : job.label,
        detail: `Use Continue Patrol to win a fight on Level ${run.floor + 1} or deeper for up to ${pay.label}. Hunt and Scavenge do not count. ${room} spaces free now.`, fullPack: room === 0 };
    }
    return { ...event, text: event.text + " You fight now, even if you decline.", choices: [offer, decline] };
  }
  if (event === mercenaryPost) {
    const [watch, haul, pass] = event.choices;
    const pay = postPay(run, "haul");
    const room = Math.max(0, materialCapacity() - materialLoad(run.pendingMaterials));
    return { ...event, text: "“Cover three fights this patrol and I can send my crew home.” You fight now, even if you decline.",
      choices: [
        { ...watch, detail: "Pack " + postPay(run, "watch", run.floor).label + " after 3 wins." },
        { ...haul, detail: `Up to ${pay.label} after 3 wins. ${room} spaces free now.`, fullPack: room === 0 },
        care ? { ...pass, ...care, label: "Decline · " + care.label } : pass
      ] };
  }
  return event;
}

function dressFieldWound(run) {
  const treatment = fieldDressing(run);
  if (!treatment) return;
  treatment.ally.hp += treatment.gain;
  syncLeaderHealthFromParty(run.party);
}

function startMissionFight(run, event, choice) {
  if (event.id === boardTrail.id) {
    const job = currentBoardJob(run);
    const group = rescueGroup(job, run.regionId);
    const trap = choice.effects.potion === -1;
    spawnPatrolEncounter(run, job.foes, false, choice.id === "trap" ? { group, role:"ranger", trap } : { group });
  } else {
    const kind = choice.id === "carry" && standingHero(run, "vanguard", "warden") ? "crate" : choice.id;
    run.post = {at:run.patrolWins, kind};
    if (event.id !== mercenaryPost.id) run.post.stop = event.id;
    if (kind === "shield") {
      const medic = Boolean(standingHero(run, "medic")), pilgrims = createPilgrims(run, null, medic);
      Object.assign(run.post, { need: pilgrimRules.wins, wins: 0, pilgrims });
      app.state.log.push(`${medic ? "The Medic treats the splint. The" : "The"} pilgrims join you at ${pilgrimHealth(pilgrims)} HP. Keep them alive for ${pilgrimRules.wins} wins.`);
    }
    if (["carry", "crate", "watch"].includes(kind)) run.post.floor = run.floor;
    if (kind === "bounty") {
      const group = bountyGroup(run);
      spawnPatrolEncounter(run, 2, false, standingHero(run, "ranger") ? { group, role:"ranger", trap:false } : { group });
    } else spawnPatrolEncounter(run);
  }
}

// sideFight is "hunt" or "scavenge". Every other fight on a patrol starts from Continue Patrol.
function advanceMissions(run, defeated, materials, sideFight = "") {
  const job = currentBoardJob(run);
  if (job && run.floor === 2 && run.rescueWin == null && run.eventsResolved.includes(boardTrail.id) &&
      run.enemyParty === rescueGroup(job, run.regionId).name && defeated.length === job.foes &&
      defeated.filter(foe => foe.eliteTraitId).length >= 2) {
    run.rescueWin = run.patrolWins;
    app.state.log.push(`You found ${job.target}. Win ${job.escort} more fights to get them through.`);
  }
  // Only the third new group win pays. Contract cargo shares the pack limit.
  const post = run.post;
  if (["shield", "bounty", "carry", "crate"].includes(post?.kind)) return advanceRoadJob(run, materials, sideFight);
  if (!post || post.kind === "pass" || run.patrolWins !== post.at + 3) return materials;
  const {amount, material} = postPay(run, post.kind);
  if (post.kind === "watch") {
    run.pendingGold += amount;
  } else {
    post.packed = fitMaterials({[material]:amount}, run)[material];
    // Reserve space for the promised share before ordinary drops.
    materials = { [material]:0, ...materials };
    materials[material] += amount;
  }
  app.state.log.push(postReceipt(run));
  return materials;
}

function advanceRoadJob(run, materials, sideFight = "") {
  const post = run.post;
  if (post.done) return materials;
  const pay = postPay(run, post.kind);
  if (post.kind === "shield") {
    // D57. Living pilgrims mean full pay, whatever happened to the heroes.
    if (sideFight === "scavenge") return materials;
    post.wins = (post.wins || 0) + 1;
    if (post.wins < post.need) return materials;
    delete post.pilgrims;
    if (run.recoveryKits < supplyLimit(app.state.meta)) { run.recoveryKits++; post.done = "kit"; }
    else { run.pendingGold += pay.gold; post.done = "gold"; }
  } else if (post.kind === "bounty") {
    run.pendingGold += pay.amount;
    post.done = "gold";
  } else {
    // Director, 29 December 2026: only a win reached through Continue Patrol delivers the load.
    if (run.floor <= post.floor || sideFight) return materials;
    post.packed = fitMaterials({[pay.material]:pay.amount}, run)[pay.material];
    // Reserve space for the promised share before ordinary drops.
    materials = { [pay.material]:0, ...materials };
    materials[pay.material] += pay.amount;
    post.done = "cargo";
  }
  post.doneAt = run.patrolWins;
  app.state.log.push(postReceipt(run));
  return materials;
}

function postReceipt(run) {
  if (run.post.done) {
    const {post} = run, pay = postPay(run, post.kind), name = postStop(post).name;
    if (post.fallen) return "You bury all six pilgrims beside the road. The job is unpaid.";
    if (post.kind === "shield" && post.done === "kit") return `All six pilgrims are safe · +1 Supply Kit · ${run.recoveryKits}/${supplyLimit(app.state.meta)}.`;
    if (post.kind === "shield" && post.done === "gold") return `All six pilgrims are safe · Packed ${pay.gold}g.`;
    if (post.done === "failed") return "The pilgrims turned back when a hero fell. No pay this time.";
    if (post.done === "kit") return `${name} · +1 Supply Kit · ${run.recoveryKits}/${supplyLimit(app.state.meta)}.`;
    if (post.done === "gold") return `${name} paid ${pay.gold || pay.amount}g into your pack.`;
    return `${name} · Packed ${post.packed}/${pay.amount} ${sentenceCase(pay.material)}.`;
  }
  const {amount, material} = postPay(run, run.post.kind);
  if (run.post.kind === "watch") return `Mercenary post paid ${amount}g into your pack.`;
  return `Mercenary post · Packed ${run.post.packed}/${amount} ${sentenceCase(material)}.`;
}

function restoreRoadJob(run) {
  const {at, kind, stop, need, floor, done, doneAt, packed, wins, pilgrims, fallen} = run.post;
  const kinds = { "pilgrim-camp": ["shield"], "bounty-post": ["bounty"], "supply-relay": ["carry", "crate"] }[stop];
  const whole = (value, low, high) => Number.isSafeInteger(value) && value >= low && value <= high;
  delete run.post;
  if (!kinds || !run.eventsResolved.includes(stop) || ![...kinds, "pass"].includes(kind) || !whole(at, 4, run.patrolWins)) return;
  const post = {at, kind, stop};
  if (kind === "shield") {
    if (!whole(need, 1, 2)) return;
    // Older saves counted every win since the camp. Keep the number they promised.
    Object.assign(post, { need, wins: clamp(toSafeInteger(wins, run.patrolWins - at), 0, need - 1) });
    if (!done && Number.isSafeInteger(pilgrims?.hp) && pilgrims.hp > 0) post.pilgrims = createPilgrims(run, pilgrims);
  }
  if (["carry", "crate"].includes(kind)) { if (!whole(floor, 1, getRegionDepthCount(run.regionId) - 1)) return; post.floor = floor; }
  const ends = { shield: ["failed", "kit", "gold"], bounty: ["gold"], carry: ["cargo"], crate: ["cargo"], pass: [] }[kind];
  const lost = done === "failed" && fallen === true;
  if (ends.includes(done) && whole(doneAt, at + Number(!lost), run.patrolWins)) {
    Object.assign(post, {done, doneAt}, lost ? {fallen} : {});
    if (done === "cargo") post.packed = clamp(toSafeInteger(packed, 0), 0, postPay(run, kind).amount);
  }
  run.post = post;
}

function restoreMissions(state) {
  const {run, meta, world} = state;
  const job = meta.boardJob;
  if (boardTerms(job) && world.unlockedRegionIds.includes(job.zone)) {
    meta.boardJob = {id:job.id, zone:job.zone, ready:job.ready === true};
  } else delete meta.boardJob;
  const active = run.party.length && !["camp", "dead"].includes(run.status);
  if (!(active && currentBoardJob(run, meta) && run.floor >= 2 && run.eventsResolved.includes(boardTrail.id) &&
        Number.isSafeInteger(run.rescueWin) && run.rescueWin > 0 && run.rescueWin <= run.patrolWins)) delete run.rescueWin;
  const post = run.post;
  if (active && post?.stop && post.stop !== mercenaryPost.id) restoreRoadJob(run);
  else if (active && run.eventsResolved.includes(mercenaryPost.id) && Number.isSafeInteger(post?.at) &&
      post.at >= 4 && post.at <= run.patrolWins && mercenaryPost.choices.some(c => c.id === post.kind)) {
    run.post = {at:post.at, kind:post.kind};
    if (post.kind === "watch" && Number.isSafeInteger(post.floor) && post.floor >= 1 && post.floor < getRegionDepthCount(run.regionId)) run.post.floor = post.floor;
    if (post.kind === "haul" && run.patrolWins >= post.at + 3) {
      run.post.packed = clamp(toSafeInteger(post.packed, 0), 0, postPay(run, post.kind).amount);
    }
  } else delete run.post;
}

function renderQuests() {
  renderQuestBoard();
  const {totalXp = 0, regionClears = {}} = app.state.meta;
  const records = courtRecords.filter(({zone}) => regionClears[zone] > 0);
  document.getElementById("companyGlory").textContent = totalXp.toLocaleString("en-US") + " EXP";
  document.getElementById("patrolHistory").innerHTML = journalPatrolMarkup();
  document.getElementById("warrantRecord").innerHTML = `
    <p>Under the royal warrant, your Company hunts monsters and protects the Frontier. From Ridge Camp, you choose who goes out and when to call them home.</p>
    <p><b>Glory</b> counts all the EXP you’ve earned across levels. Defeat foes, complete Patrol Events and claim quest rewards below. Renown opens new regions and camp upgrades. This browser keeps your score offline.</p>
    <h4>Wyvern’s Court · ${records.length}/${courtRecords.length} records</h4>
    <p>The Crown reads your tablet to pay bounties. The Court reads it for evidence. Defeat a regional boss and all its escorts, then return safely. Your first victory in each region adds a record here.</p>
    ${records.map(({zone,title,story}) => `<p id="court-${zone}" tabindex="-1"><b>${getRegionDefinition(zone).name} · ${title}</b><br>${story}</p>`).join("")}
    ${records.length === courtRecords.length ? `
      <details class="warrant" id="courtTestimony"><summary>${app.state.meta.testimonyRead ? "Read your testimony again" : "Testify before the Court"}</summary>
        <p>“Who holds the road?” asks the eldest wyvern. You lay the tablet beside the Crown’s petition.</p>
        <p>“We got grain through to forty households. The Castellan kept the lower gate shut. And here’s the mark your people made beside ours on the glass. We all owe safe passage to every traveller.”</p>
        <p>The clerk writes down your answer and leaves the petition open. Outside, a carter asks if you have anyone to spare.</p>
      </details>
      <p>Your patrols can continue while the Court considers the petition. Each point of EXP adds to your glory.</p>`
      : "<p>After a victory, choose Return Victorious or keep patrolling and use Exit Patrol later. If you run or fall, you lose any evidence you haven’t brought home. Bring back all four records to testify.</p>"}
    <a href="docs/guide/index.html#lore" target="_blank" rel="noopener">Optional tale · Nera and the lost wagons ↗</a>`;
  const testimony = document.getElementById("warrantRecord").querySelector("#courtTestimony");
  if (testimony && records.length === courtRecords.length && !app.state.meta.testimonyRead) {
    testimony.ontoggle = () => {
      if (!testimony.open || !testimony.isConnected) return;
      testimony.ontoggle = null;
      app.state.meta.testimonyRead = true;
      testimony.querySelector("summary").textContent = "Read your testimony again";
      document.getElementById("patrolHistory").innerHTML=journalPatrolMarkup();
      // Leave the testimony open while updating the next goal behind the Journal.
      renderTown();
      persistProgress();
    };
  }
  const inCamp = app.state.run.status === "camp";
  const priority = (quest) => quest.claimed ? 3 : !isQuestUnlocked(quest) ? 2 : quest.completed ? 0 : 1;
  app.elements.questPanel.innerHTML = [...app.state.quests]
    .sort((a, b) => priority(a) - priority(b))
    .map((quest) => {
      const unlocked = isQuestUnlocked(quest);
      const actionable = inCamp && unlocked && quest.completed && !quest.claimed;
      const rewardParts = [];
      if (quest.rewardGold) rewardParts.push(`${quest.rewardGold} Gold`);
      if (quest.rewardMaterials && formatRunMaterials(quest.rewardMaterials) !== "None") rewardParts.push(formatRunMaterials(quest.rewardMaterials));
      if (quest.rewardRenown) rewardParts.push(`${quest.rewardRenown} Renown`);
      const rewardText = rewardParts.join(" + ") || "Achievement progress";
      const lockText = quest.unlockRegionId
        ? `Unlock ${getRegionDefinition(quest.unlockRegionId)?.name || "the required region"}`
        : `Requires ${quest.unlockRenown || 0} Renown`;
      const availability = !unlocked
        ? `${lockText}.`
        : quest.claimed
          ? "Reward claimed."
          : !quest.completed
            ? "In progress."
            : !inCamp
              ? "Available at Camp."
              : "Ready to claim.";
      return `
        <div class="list-item ${quest.completed ? "quest-complete" : ""} ${unlocked ? "" : "is-locked"}">
          <strong>${quest.name}</strong>
          <div class="item-meta">
            <span>Progress: ${unlocked ? `${quest.progress} of ${quest.target}` : "Locked"}</span>
            <span>Reward: ${rewardText}</span>
          </div>
          <p>${escapeHtml(normalizeUiCopy(quest.description))}</p>
          <small class="availability-copy">${availability}</small>
          <button class="action-button ${actionable ? "safe" : "secondary"}" data-action="claimQuest" data-quest-id="${quest.id}" ${actionable ? "" : "disabled"}>
            ${quest.claimed ? "Claimed" : "Claim Reward"}
          </button>
        </div>
      `;
    })
    .join("");
  bindActionButtons(app.elements.questPanel);
}

function frostpeakReadiness() {
  const { player, meta } = app.state;
  const pieces = equipmentSetDefinitions.find(set => set.id === "wyvern-ward").itemIds;
  const rows = pieces.map(id => {
    const item = lootTable.find(t => t.id === id);
    const recipe = craftingRecipes.find(r => r.createItemId === id);
    const costs = { gold: recipe.costGold, ...recipe.materials };
    const missing = Object.entries(costs).map(([key, amount]) => {
      const stock = key === "gold" ? meta.totalGold : player.stashMaterials[key];
      return amount > stock ? `${amount - stock} ${sentenceCase(key)}` : "";
    }).filter(Boolean);
    const status = equipmentForHero(player)[item.slot]?.id === id ? "Equipped"
      : player.inventory.some(t => t.id === id && canWear(t, player.leaderId)) ? "In inventory"
      : missing.length ? "Need " + missing.join(", ")
      : player.inventory.length >= MAX_INVENTORY_ITEMS ? "Make inventory space" : "Ready to forge";
    return `<small>${item.name} · ${status}</small>`;
  });
  return `<p><strong>First climb</strong> · Enter now or take Verdant Hunts for Iron and Ember.
    Exit and forge two Wyvern Ward pieces for ${escapeHtml(rosterName(player.leaderId,player))} to gain +2 Attack and +1 Armor.</p>${rows.join("")}`;
}

function frostpeakRestHint(run) {
  if (run.regionId !== "frostpeak-bastion" || ![3,4].includes(run.floor) ||
      !["loot","patrol","victory"].includes(run.status) || run.party.some(h => h.hp <= 0)) return "";
  const mage = run.party.find(h => h.id === "arcanist");
  if (app.state.meta.questEnergy < restCosts.short) return "";
  if (mage && mage.energy < 25) return `${mage.energy} Mana · +18 Mana and Guard repair for ${restCosts.short} energy.`;
  return run.floor === 3 && run.floorVictories && run.party.some(h => h.shield < h.maxShield)
    ? `Restore Guard before level 4 · ${restCosts.short} energy` : "";
}

function renderWorld() {
  const { meta, world, run } = app.state;
  const inCamp = run.status === "camp";
  refreshWorldUnlocks();
  app.elements.renownLabel.textContent = `${meta.renown} Renown`;
  const power = inCamp ? partyPower(createPatrolParty(app.state.player)) : run.partyPower;
  app.elements.regionPanel.innerHTML = regionDefinitions
    .map((region) => {
      const unlocked = world.unlockedRegionIds.includes(region.id);
      const selected = world.selectedRegionId === region.id;
      const playable = isRegionPlayable(region.id);
      const canSelect = inCamp && unlocked && playable && !selected;
      const stateText = selected
        ? "Selected"
        : !unlocked
          ? "Requires " + regionRequirement(region, meta)
          : !playable
            ? "Region unavailable"
            : !inCamp
              ? "Available at Camp"
              : "Select Region";
      return `
        <div class="list-item world-item ${selected ? "is-selected" : ""} ${unlocked ? "" : "is-locked"}" style="--view:url('${escapeHtml(region.sceneByDepth[1])}')">
          <div class="item-meta ability-heading"><strong>${region.name}</strong><span>${entrySummary(region.id)} · ${region.subtitle}</span></div>
          <p>${escapeHtml(normalizeUiCopy(region.mechanic))}</p>
          <small>${enemyStrengthText(region.id, power)}</small>
          <small>${regionalRewards(region.id)}</small>
          ${inCamp && unlocked && region.id === "frostpeak-bastion" && !meta.regionClears[region.id] ? frostpeakReadiness() : ""}
          <small>${eliteGroupLabel(region.id, region.floors) === "elite pair" ? "Elite pairs" : "Elite groups"} · 0% at entry → ${elitePairChance(region.floors)}% on the boss floor</small>
          <div class="item-meta"><span>${region.floors} levels</span><span>Boss: ${region.boss}</span></div>
          ${unlocked ? `<small class="boss-briefing">${escapeHtml(bossBriefing(region, app.state.player))}</small>` : ""}
          <button class="action-button ${selected ? "safe" : canSelect ? "primary" : "secondary"}" data-action="selectRegion" data-region-id="${region.id}" ${canSelect ? "" : "disabled"}>${stateText}</button>
        </div>
      `;
    })
    .join("");
  bindActionButtons(app.elements.regionPanel);
}

function renderAchievements() {
  const completedCount = achievementDefinitions.filter((achievement) => app.state.achievements[achievement.id]?.completed).length;
  app.elements.achievementMeta.textContent = `${completedCount} of ${achievementDefinitions.length}`;
  app.elements.achievementPanel.innerHTML = achievementDefinitions
    .map((achievement) => {
      const progress = app.state.achievements[achievement.id] || { progress: 0, completed: false };
      const target = Math.max(1, achievement.target || 1);
      return `
        <div class="list-item achievement-item ${progress.completed ? "quest-complete" : ""}">
          <div class="item-meta ability-heading"><strong>${progress.completed ? "◆ " : "◇ "}${achievement.name}</strong><span>+${achievement.rewardRenown} Renown</span></div>
          <p>${escapeHtml(normalizeUiCopy(achievement.description))}</p>
          <div class="achievement-track" aria-label="${Math.min(progress.progress, target)} of ${target}"><span style="width:${Math.round(Math.min(progress.progress / target, 1) * 100)}%"></span></div>
          <div class="item-meta"><span>${progress.completed ? "Completed" : "In Progress"}</span><span>${Math.min(progress.progress, target)} of ${target}</span></div>
        </div>
      `;
    })
    .join("");
}

function renderCodex() {
  const { world } = app.state;
  const discoveredEnemies = new Set(world.discoveredEnemyIds);
  const discoveredItems = new Set(world.discoveredItemIds);
  const bankedItems = new Set(world.bankedItemIds);
  const discoveredEvents = new Set(world.discoveredEventIds);
  const masteredLaws = new Set(world.masteredLawIds);
  const enemyCount = allEnemyDefinitions.filter((enemy) => discoveredEnemies.has(enemy.id)).length;
  const itemCount = lootTable.filter((item) => discoveredItems.has(item.id)).length;
  const eventCount = expeditionEventDefinitions.filter((event) => discoveredEvents.has(event.id)).length;
  const lawCount = astralLawDefinitions.filter((law) => masteredLaws.has(law.id)).length;
  const discoveredTotal = enemyCount + itemCount + eventCount + lawCount;
  const codexTotal = allEnemyDefinitions.length + lootTable.length + expeditionEventDefinitions.length + astralLawDefinitions.length;
  app.elements.codexMeta.textContent = `${discoveredTotal} of ${codexTotal}`;
  app.elements.bestiaryMeta.textContent = `${enemyCount} of ${allEnemyDefinitions.length}`;
  app.elements.armoryMeta.textContent = `${itemCount} of ${lootTable.length}`;
  app.elements.loreMeta.textContent = `${eventCount + lawCount} of ${expeditionEventDefinitions.length + astralLawDefinitions.length}`;

  app.elements.bestiaryPanel.innerHTML = allEnemyDefinitions
    .map((enemy) => {
      const discovered = discoveredEnemies.has(enemy.id);
      if (!discovered) {
        return codexLockedMarkup("Unknown Enemy", "Encounter this enemy to reveal its record.");
      }
      const region = getRegionDefinition(enemy.regionId)?.name || "Verdant Woods";
      const depthLabel = enemy.boss ? "Regional Boss" : `Levels ${enemy.depths.join(", ")}`;
      const materialText = formatRunMaterials(enemy.materials);
      const portraitSource = combatantAssetSources[enemy.name] || enemy.artPath;
      return `
        <article class="list-item codex-entry has-portrait">
          <span class="codex-portrait" aria-hidden="true"><img src="${escapeHtml(portraitSource)}" alt="" decoding="async" onerror="this.hidden=true"></span>
          <div class="codex-entry-copy">
            <div class="item-meta ability-heading"><strong>${enemy.name}</strong><span>${enemy.boss ? "◆ Boss" : "Enemy"}</span></div>
            <p>${region} · ${depthLabel}</p>
            <div class="codex-facts"><span>Base HP ${enemy.hp}</span><span>Armor ${nativeArmor(enemy)}</span><span>Power ${enemy.attack[0]}-${enemy.attack[1]}</span><span>Drops ${materialText}</span></div>
            ${enemy.boss && bossPatterns[enemy.id] ? bossPatternNotes(enemy) : `<small class="codex-notes">Strikes a random standing hero. At ${COMBAT_ENERGY_MAX} Energy, its next strike gains ${CHARGED_STRIKE_BONUS}% power before Armor.</small>`}
          </div>
        </article>`;
    })
    .join("");

  app.elements.armoryPanel.innerHTML = lootTable
    .map((item) => {
      const discovered = discoveredItems.has(item.id);
      if (!discovered) {
        return codexLockedMarkup("Unknown Equipment", "Forge this item to add it to the Armory.");
      }
      const region = item.regionId ? getRegionDefinition(item.regionId)?.name || "Unknown Region" : "Verdant Woods";
      const custody = bankedItems.has(item.id) ? "Banked" : "Seen in the field";
      const itemSet = getEquipmentSetForItem(item);
      return `
        <article class="list-item codex-entry">
          <div class="item-meta ability-heading"><strong class="${rarityColors[item.rarity]}">${item.name}</strong><span>${item.rarity}</span></div>
          <p>${sentenceCase(item.slot)} · ${region}${itemSet ? ` · ${itemSet.name} set` : ""}</p>
          <div class="codex-facts"><span>${formatBonuses(item)}</span><span>${custody}</span></div>
        </article>`;
    })
    .join("");

  app.elements.lorePanel.innerHTML = expeditionEventDefinitions
    .map((event) => {
      const discovered = discoveredEvents.has(event.id);
      if (!discovered) {
        return codexLockedMarkup("Unknown Patrol Event", "Complete this event to read its story here.");
      }
      const region = event.regionId ? getRegionDefinition(event.regionId)?.name || "Unknown Region" : "Any Frontier";
      return `
        <article class="list-item codex-entry">
          <div class="item-meta ability-heading"><strong>${event.name}</strong><span>${region}</span></div>
          <p>${escapeHtml(personalizeDiscoveryText(normalizeUiCopy(event.text)))}</p>
          <small class="codex-notes">Recorded choices: ${event.choices.map((choice) => escapeHtml(getPatrolEventChoiceCopy(choice).label)).join(" · ")}</small>
        </article>`;
    })
    .join("") + astralLawDefinitions
    .map((law) => {
      if (!masteredLaws.has(law.id)) {
        return codexLockedMarkup("Unknown Law", "Win a fight under this Law in the Astral Archive to record it here.");
      }
      return `
        <article class="list-item codex-entry">
          <div class="item-meta ability-heading"><strong>${law.name}</strong><span>Astral Law</span></div>
          <p>${escapeHtml(normalizeUiCopy(law.description))}</p>
        </article>`;
    })
    .join("");
}

function codexLockedMarkup(title, description) {
  return `
    <article class="list-item codex-entry is-locked">
      <div class="item-meta ability-heading"><strong>◇ ${title}</strong><span>Locked</span></div>
      <p>${description}</p>
    </article>`;
}

function renderAbilityActionBar() {
  app.elements.abilityActionBar.hidden = true;
  app.elements.abilityActionBar.innerHTML = "";
}

function renderRunBoons() {
  const activeBoons = app.state.run.boons
    .map((boonId) => boonDefinitions.find((boon) => boon.id === boonId))
    .filter(Boolean);
  let regionalEffect = "";
  if (app.state.run.status !== "camp" && app.state.run.regionId === "frostpeak-bastion") {
    const cold = app.state.run.regionalState.cold;
    regionalEffect = `<span class="effect-chip regional-effect" title="Healing reduced by ${cold * 10}%.">Cold ${cold} of 4${cold ? ` · Healing −${cold * 10}%` : ""}</span>`;
  } else if (app.state.run.status !== "camp" && app.state.run.regionId === "sunscar-wastes") {
    const heat = app.state.run.regionalState.heat;
    const scorch = heat >= 3 ? ` Scorch ${heat - 2}.` : "";
    regionalEffect = `<span class="effect-chip regional-effect" title="Damage +${Math.round(heatDamageBonus(heat) * 100)}%. Gold +${heat * 5}%.${scorch}">Heat ${heat} of 5</span>`;
  } else if (app.state.run.status !== "camp" && app.state.run.regionId === "astral-archive") {
    const law = getActiveAstralLaw(app.state.run);
    const patrolDescription = normalizeUiCopy(law?.description || "");
    regionalEffect = law
      ? `<span class="effect-chip regional-effect" title="${escapeHtml(patrolDescription)}">Law · ${escapeHtml(law.name)}</span>`
      : "";
  }
  const eliteOmen = app.state.run.status !== "camp" && app.state.run.eliteChanceBonus > 0
    ? `<span class="effect-chip elite-effect" title="Elite chance increases on the next eligible fight.">Elite Omen +${Math.round(app.state.run.eliteChanceBonus * 100)}%</span>`
    : "";
  const statusEffects = app.state.run.status === "camp" ? "" : renderStatusBadges(app.state.run.playerStatuses);
  app.elements.runBoonList.hidden = app.state.run.status === "camp" || (activeBoons.length === 0 && !regionalEffect && !eliteOmen && !statusEffects);
  app.elements.runBoonList.innerHTML = regionalEffect + eliteOmen + statusEffects + activeBoons
    .map((boon) => {
      const description = getAutomatedBoonDescription(boon);
      return `<span class="effect-chip boon-effect" title="${escapeHtml(description)}">${escapeHtml(boon.name)} · ${escapeHtml(getAutomatedBoonLabel(boon))}</span>`;
    })
    .join("");
}

function getAutomatedBoonLabel(boon) {
  return {
    "keen-edge": "+3 Attack",
    "stone-skin": "+2 Armor",
    "quick-blood": "+8% Crit",
    "deep-reserves": "+10 Healing",
    "scavenger-luck": "+15% Bonus materials",
    "guardian-oath": "+12% Guard recovery",
  }[boon.id] || "Active";
}

function getAutomatedBoonDescription(boon) {
  return {
    "keen-edge": "+3 squad Attack.",
    "stone-skin": "+2 squad Armor.",
    "quick-blood": "+8% squad critical chance.",
    "deep-reserves": "+10 automatic healing.",
    "scavenger-luck": "+15% bonus material chance.",
    "guardian-oath": "+12% squad Guard recovery.",
  }[boon.id] || boon.description;
}

// A session belongs to one encounter. Never advance a patrol, retreat or spend a kit.
// Rebuild danger from remaining actors, including a saved partial turn. Never roll a target.
function autoBattleThreat(run) {
  const outlook = getRoundOutlook(run);
  const standing = run.party.filter(hero => hero.hp > 0);
  const hitsOf = foe => foe.boss?.hits || foe.skill?.hits || [];
  // A fixed attack cannot switch to a different hero if its only target falls or evades.
  const threatened = foe => hitsOf(foe).filter(hit => hit.counter !== "evade" && standing.some(hero => hero.id === hit.id));
  // The blow aimed at the pilgrims cannot reach a hero, so it never locks Auto.
  const attacks = outlook.enemies.filter(foe => !foe.acted && !foe.pilgrims && (!hitsOf(foe).length || threatened(foe).length));
  const pilgrims = pilgrimsHere(run), aimed = outlook.enemies.find(foe => foe.pilgrims);
  // A charged hit that costs any hero an eighth of their full HP or less is not worth stopping for.
  const small = hit => hit.max * 8 <= (standing.find(hero => hero.id === hit.id)?.maxHp || 0);
  const trivial = foe => !foe.boss && (!hitsOf(foe).length || foe.skill?.kind === "split" && hitsOf(foe).every(small)) && standing.every(hero => foe.max * 8 <= hero.maxHp && hero.hp - foe.max > hero.maxHp * 0.35);
  const charged = attacks.find(foe => foe.charged && hitsOf(foe).length && !trivial(foe)) || attacks.find(foe => foe.charged && !trivial(foe));
  if (charged) {
    const foe = run.currentEnemies.find(enemy => actorKey(enemy) === charged.id);
    const hits = threatened(charged);
    const aim = hits.length ? hits.map(hit => standing.find(hero => hero.id === hit.id).name).join(" + ")
      : standing.length === 1 ? standing[0].name : "random hero";
    const move = charged.boss?.move.name || (hits.length ? charged.skill?.name : "");
    const source = foe ? combatantLabel(foe, run) : charged.name;
    return { block: "Charged foe", detail: `Charged · ${source}${move ? " · " + move : ""} → ${aim}` };
  }
  const low = standing.find(hero => hero.hp <= hero.maxHp * 0.35);
  if (low) return { block: "Low HP", detail: `Low HP · ${low.name} ${low.hp}/${low.maxHp}` };

  // Any ordinary strike could land on this hero. A failed block can bypass Guard.
  // Only flag an approaching low-HP threshold for a known target, not random chip damage.
  const strikes = attacks.filter(foe => !foe.boss && !foe.skill?.hits.length).reduce((sum, foe) => sum + foe.max, 0);
  const boss = attacks.find(foe => foe.boss)?.boss;
  const skill = attacks.find(foe => foe.skill)?.skill;
  let warning = "";
  for (const hero of standing) {
    const hit = boss?.hits.find(target => target.id === hero.id);
    const aimed = skill?.hits.find(h => h.id === hero.id);
    const directed = (aimed?.max || 0) + (hit?.max || 0);
    const protectedHp = hero.hp + (hero.barrier || 0);
    if (strikes + directed + outlook.scorch >= protectedHp) {
      return { block: "Lethal risk", detail: `Lethal risk · ${hero.name} could fall this round` };
    }
    if (!warning && directed && protectedHp - directed <= hero.maxHp * 0.35) {
      warning = `${hit ? boss.move.name : skill.name} → ${hero.name} · Risk of low HP`;
    }
  }
  if (pilgrims && aimed && aimed.max >= pilgrims.hp + pilgrims.barrier) {
    warning = "Lethal risk · The pilgrims could die this round";
  }
  // Twin Strike only deals damage, so small hits follow the same rule as a charged basic.
  const slight = skill?.kind === "split" && skill.hits.every(small);
  // Battle Cry matters when it fills an ally. A charged ally then gets its own warning.
  const idle = skill?.kind === "rally" && !skill.fills;
  // A drain needs lost HP. Skip it when the target's Barrier covers everything that could land this round.
  const covered = skill?.kind === "drain" && skill.hits.every(hit =>
    (standing.find(hero => hero.id === hit.id)?.barrier || 0) >= strikes + hit.max + outlook.scorch);
  if (!warning && skill && !slight && !covered && !idle && !skill.lost) warning = `${skill.name} → ${skill.aim}`;
  return { block: "", detail: warning };
}

function autoBattleRisk(run) {
  return autoBattleThreat(run).block;
}

function autoBattleInterruption(run, session) {
  const threat = autoBattleThreat(run);
  if (threat.block) return threat.detail;
  if (run.currentEnemies.some(foe => foe.boss && foe.phaseTriggered) !== session.phase) return "Boss phase changed";
  const pilgrims = pilgrimsHere(run);
  if (session.pilgrimsSteady && pilgrims && pilgrims.hp <= pilgrims.maxHp * pilgrimRules.low) {
    session.pilgrimsSteady = false;
    return `Low HP · Pilgrims ${pilgrimHealth(pilgrims)}`;
  }
  // A deliberate restart acknowledges this round's forecast only.
  return run.turn !== session.startedOn ? threat.detail : "";
}

function stopAutoBattle(refresh = true, notice = "") {
  if (!autoBattle) return;
  globalThis.clearTimeout?.(autoBattle.timer);
  autoBattle = null;
  autoNotice = notice;
  if (refresh) renderActions();
}

function toggleAutoBattle() {
  if (autoBattle) return stopAutoBattle(true, "Auto paused by you.");
  const { run } = app.state;
  if (run.status !== "combat" || document.hidden || sidebarOpen || autoBattleRisk(run)) return;
  const enemies = run.currentEnemies;
  const session = { run, enemies, startedOn: run.turn, phase: enemies.some(foe => foe.boss && foe.phaseTriggered),
    pilgrimsSteady: Boolean(pilgrimsHere(run)) && pilgrimsHere(run).hp > pilgrimsHere(run).maxHp * pilgrimRules.low };
  autoNotice = "";
  autoBattle = session;
  function advance() {
    if (autoBattle !== session) return;
    if (app.state.run !== run || run.status !== "combat" || run.currentEnemies !== enemies) return stopAutoBattle();
    const risk = document.hidden ? "Page hidden" : sidebarOpen ? "Panel opened" : autoBattleInterruption(run, session);
    if (risk) return stopAutoBattle(true, "Auto paused · " + risk);
    fightPatrolRound();
    if (autoBattle === session) session.timer = setTimeout(advance, 1550);
  }
  session.timer = setTimeout(advance, 850);
  renderActions();
}

function fieldForgeUpgrade(run) {
  return forgeOpportunity(run.pendingMaterials)?.label ?? null;
}

function safeExitButton(run) {
  if (run.pendingClears) return buttonMarkup("exitPatrol", "Exit Patrol", "Victory · " + pendingClearLabel(run.pendingClears) + (pilgrimJobOpen(run) ? " · No pilgrim pay" : "") + " · " + getPatrolXp(run, "exit") + " XP", "safe");
  if (!hasPatrolProgress(run)) return buttonMarkup("exitPatrol", "Exit Patrol", "Entry fee spent · 0 XP", "safe");
  const { meta } = app.state;
  const xp = getPatrolXp(run, "exit");
  if (pilgrimJobOpen(run)) return buttonMarkup("exitPatrol", "Exit Patrol", "No pilgrim pay · " + xp + " XP", "safe");
  if (meta.upgradeGoal) return buttonMarkup("exitPatrol", "Exit Patrol", "Bank pack · " + xp + " XP", "safe");
  // Tablet gold is paid immediately. Only offer the reminder at a safe exit.
  const { player } = app.state;
  const capacity = partyCapacity(meta);
  const key = bunkOrder[capacity - 1];
  if (capacity > player.ownedHeroIds.length && meta.totalGold >= CONTRACT_PRICE) {
    return buttonMarkup("exitPatrol", "Exit Patrol", "Bank pack · " + "Hire a hero · " + xp + " XP", "safe");
  }
  if (key) {
    const [name,,rank,gold,item,n] = campImprovements[key];
    if (meta.totalGold >= gold && meta.renown >= rank &&
        (!item || player.stashMaterials[item] + (run.pendingMaterials[item] || 0) >= n)) {
      return buttonMarkup("exitPatrol", "Exit Patrol", "Bank pack · " + "Build " + name.toLowerCase() + " · " + xp + " XP", "safe");
    }
  }
  const upgrade = fieldForgeUpgrade(run);
  return buttonMarkup("exitPatrol", "Exit Patrol", (upgrade ? "Bank pack · Forge " + escapeHtml(upgrade) : "Bank pack") + " · " + xp + " XP", "safe");
}

function gatePreview(run) {
  const vanguard = run.party.find(h => h.id === "vanguard");
  return {
    fury: vanguard ? gainPatrolEnergy({...vanguard}, 24, run) : 0,
    iron: fitMaterials({iron:4}, run).iron
  };
}

function patrolHint(action, run, choice) {
  const chance = Math.round(getPatrolDescentChance(run) * 100);
  const noEnergy = app.state.meta.questEnergy < 1 && ["hunt","scavenge","patrol"].includes(action)
    ? "Wait for your next point of Quest Energy. " : "";
  switch (action) {
    case "patrol":
      if (nextJobStop(run)) return noEnergy + "Spend 1 Quest Energy to visit " + nextJobStop(run).name + ". Expect a fight.";
      return noEnergy + "Spend 1 Quest Energy to " + (run.floor >= getRegionDepthCount(run.regionId)
        ? "search for the regional boss." : chance
        ? `search this level. You have a ${chance}% chance of finding the way down.`
        : "search for monsters or clues. Win a fight here to open a route to the next level.");
    case "hunt": {
      const offer = getHuntOffer(run);
      if (!offer) return "";
      return noEnergy + `Spend 1 Quest Energy to fight ${offer.count} charged enemies on this level. Win to collect ${offer.name} if you have room.` +
        (offer.group ? " You can also wager on the outcome." : "");
    }
    case "scavenge":
      return noEnergy + "Spend 1 Quest Energy to look for supplies on this level. Expect a fight. " +
        (run.recoveryKits >= supplyLimit(app.state.meta) ? "Your supply kits are full."
          : `Victory gives you a ${Math.round(supplyRules.chance * 100)}% chance to find a kit.`);
    case "fieldRecover":
      return `A short rest costs ${restCosts.short} Quest Energy. A long rest costs ${restCosts.long} Quest Energy and one kit. Check what each hero will recover before you choose.` + (run.party.some(h => h.id === "arcanist") ? " A short rest restores up to 18 Mana. Use a Basic attack or a long rest to clear spell recovery." : "") +
        (run.party.some(h => h.id === "warden") ? " Your Warden adds four fights of Barrier to a long rest." : "") +
        (run.recoveryKits === 1 ? " You have one kit left for a long rest or revival." : "");
    case "exitPatrol":
      return !hasPatrolProgress(run) ? "Return to Ridge Camp. The entry fee has already been spent. You earn no XP or safe exit credit." :
        `Bring your pack back to Ridge Camp and secure ${getPatrolXp(run,"exit")} XP. You keep the gold already paid to camp.` + (run.pendingClears ? " Your Company will receive credit for the victory." : "") +
        (pilgrimJobOpen(run) ? " The pilgrim job is unfinished, so it will not pay." : "");
    case "eventChoice": {
      if (run.currentEvent?.id !== "fallen-gate") return "";
      const {fury: gain, iron: room} = gatePreview(run);
      if (choice === "breach") {
        return "Catch the sentries off guard. Each enemy loses up to 3 Armor for the first three rounds. " +
          (gain ? `Your Vanguard gains ${gain} Fury.` : "Your Vanguard already has full Fury.") + " You leave the iron behind and fight the sentries.";
      }
      return (room ? `You can carry ${room} of the 4 Iron.` : "Your pack is full, so you would leave all 4 Iron behind.") +
        " The noise alerts the sentries. You fight immediately. All enemies start at full Energy.";
    }
    default: return "";
  }
}

function positionPatrolHint() {
  const tip = document.getElementById("patrolHint");
  const box = patrolHintAnchor.getBoundingClientRect();
  if (box.bottom <= 0 || box.top >= innerHeight) return hidePatrolHint();
  const left = Math.min(innerWidth - tip.offsetWidth - 10, box.right - tip.offsetWidth);
  tip.style.left = Math.max(10,left) + "px";
  tip.style.top = (box.top > tip.offsetHeight + 12 ? box.top - tip.offsetHeight - 8 :
    Math.max(6, Math.min(innerHeight - tip.offsetHeight - 6, box.bottom + 8))) + "px";
}

function hidePatrolHint() {
  patrolHintAnchor = null;
  const tip = document.getElementById("patrolHint");
  if (tip) tip.hidden = true;
}

function bindDossierHints(panel) {
  if (patrolHintAnchor && !patrolHintAnchor.isConnected) hidePatrolHint();
  panel.querySelectorAll(".hint-trigger").forEach(info => {
    bindPatrolHint(info, info.getAttribute("aria-description"));
  });
}

function bindPatrolHint(info, copy) {
  const show = () => {
    const tip = document.getElementById("patrolHint");
    tip.textContent = copy;
    tip.hidden = false;
    patrolHintAnchor = info;
    positionPatrolHint();
  };
  // Closing a menu can leave a resting mouse over this button. Wait until the player moves it.
  info.addEventListener("pointermove", e=>{ if(e.pointerType !== "touch" && patrolHintAnchor !== info) show(); });
  info.addEventListener("pointerleave", e=>{ if(e.pointerType !== "touch" && !info.matches(":focus-visible")) hidePatrolHint(); });
  info.addEventListener("focus", () => {
    if (!info.matches(":focus-visible")) return;
    if (info.closest(".hero-dossier")) info.scrollIntoView({ block: "nearest" });
    show();
  });
  info.addEventListener("blur", hidePatrolHint);
  info.addEventListener("click", e=>{ e.stopPropagation(); show(); });
}

function installPatrolHints(run) {
  hidePatrolHint();
  if (!["patrol","loot","victory","event"].includes(run.status) || !document.createElement) return;
  for (const button of app.elements.actionButtons.querySelectorAll("button[data-action]")) {
    if (typeof button.before !== "function") continue;
    const copy = button.dataset.hint || patrolHint(button.dataset.action, run, button.dataset.choiceId);
    if (!copy) continue;
    const label = button.querySelector(".action-label").textContent;
    const holder = document.createElement("div");
    holder.className = "hinted-action";
    const info = document.createElement("button");
    info.type = "button";
    info.className = "hint-trigger";
    info.textContent = "i";
    info.setAttribute("aria-label", "About " + label + ". " + copy);
    info.setAttribute("aria-controls", "patrolHint");
    const detail = button.querySelector(".action-detail").textContent;
    button.setAttribute("aria-label", label + ". " + detail + ". " + copy);
    button.before(holder);
    holder.append(button, info);
    bindPatrolHint(info, copy);
  }
}

function updateFieldObjective(run) {
  const objective = document.getElementById("fieldObjective");
  objective.hidden = ["camp","dead"].includes(run.status);
  if (objective.hidden) return;
  const region = getRegionDefinition(run.regionId);
  const contract = app.state.quests.find(q => q.id === "kill-count");
  const fighting = run.status === "combat" || run.status === "encounter";
  const boss = fighting && run.currentEnemies.find(enemy => enemy.boss);
  let mission = region.id === "verdant-woods" && contract && !contract.completed
    ? `${contract.name} (${contract.progress}/${contract.target})` : `Defeat ${region.boss}`;
  let goal;
  if (run.status === "complete") {
    mission = "Return Victorious";
    goal = !app.state.meta.regionClears[run.regionId] ? "Secure your first record. Run or defeat will lose it."
      : run.archiveAttempt ? archiveRace(run) : "Bank your victory now or risk the evidence for another boss bounty.";
  } else if (fighting) {
    if (boss && boss.hp <= 0) {
      const left = run.currentEnemies.filter(enemy => enemy.hp > 0).length;
      mission = `${region.boss} defeated.`;
      goal = left === 1 ? "Defeat the last escort." : `Defeat the ${left} remaining escorts.`;
    } else if (boss) {
      mission = `Defeat ${region.boss}`;
      goal = run.currentEnemies.some(enemy => !enemy.boss && enemy.hp > 0) ? "Take down the escorts too." : "Finish the fight.";
    } else {
      goal = "Defeat the enemy group.";
    }
    if (run.pendingClears) goal += " Evidence at risk.";
  } else if (run.pendingClears) {
    mission = "Evidence at risk";
    goal = "Choose Exit Patrol to keep it. You lose it if you run or fall.";
  } else {
    goal = run.status === "event" ? "Decide how to proceed." :
      run.floor >= getRegionDepthCount(run.regionId) ? "Track the regional boss." :
      run.floorVictories ? "Search for a path to the next level." :
      "Hunt monsters to earn XP and look for a way down.";
  }
  if (run.lastLoot?.cullComplete && contract?.completed && !contract.claimed &&
      (["loot", "complete"].includes(run.status) || run.currentEvent?.stage === "chest")) {
    const notice = `${contract.name} complete.`;
    const claim = `Claim ${contract.rewardGold}g in the Journal at camp.`;
    if (run.status === "complete" || run.pendingClears) {
      goal += ` ${notice} ${claim}`;
    } else {
      mission = notice;
      goal = claim;
    }
  }
  const job = currentBoardJob(run);
  if (fighting) {
    if (job && run.rescueWin == null && run.eventsResolved.includes(boardTrail.id)) {
      mission = job.name;
      goal = "Defeat the guards to rescue " + job.target + ".";
    }
  } else {
    const stop = run.status === "event" ? null : nextJobStop(run);
    const guide = job && boardObjective(run, job);
    const post = postProgress(run);
    // Keep victory, evidence and the first paid kill milestone in view.
    if (!run.pendingClears && run.status !== "complete" && !run.lastLoot?.cullComplete && (guide || stop)) {
      mission = job?.name || stop.name;
      goal = guide || "Use Continue Patrol to visit. You can decline the work.";
    } else if (guide) {
      goal += " " + guide;
    }
    if (post) goal += " " + post;
  }
  if (run.status==="loot" && !run.pendingClears && !contract?.claimed &&
      !contract?.completed && !app.state.meta.upgrades.secondBunk && run.patrolWins===1 && !job) {
    goal = `Exit Patrol banks loot. Journal pays ${contract?.rewardGold||35}g at 6 kills. Bunk + hire · ${app.state.meta.totalGold}/${campImprovements.secondBunk[3]+CONTRACT_PRICE}g.`;
  }
  // Phones cannot always fit the Focus line above the squad, so it takes the goal's place there.
  const strip = fighting && focusTarget?.hp > 0 && run.currentEnemies.filter(foe => foe.hp > 0).length > 1
    ? `<div class="focus-strip"><span><b>◎ ${escapeHtml(focusTarget.name)} #${run.currentEnemies.indexOf(focusTarget) + 1}</b> <small><span class="focus-life">${focusTarget.shield ? focusTarget.shield + " Shield + " : ""}${focusTarget.hp} HP · </span>${focusBasics ? "Skills and basics" : "Skills only"}</small></span>${focusBasics ? "" : '<button type="button" data-renew-basics aria-label="Renew basics for one round at no Energy cost.">Renew basics</button>'}</div>` : "";
  objective.innerHTML = `${strip}<strong>${escapeHtml(mission)}</strong> <span>${escapeHtml(goal)}</span>`;
  const renew = strip && objective.querySelector?.("[data-renew-basics]");
  if (renew) renew.onclick = () => app.elements.renewFocus.click();
}

function patrolLossRecord(run, before, resolution, xp, eventCause) {
  const rows = app.state.battleHistory?.at(-1)?.rows || [];
  const hit = [...rows].reverse().find(r=>r.hp < 0 && !r.enemyTarget && (r.hostile || !r.sourceId));
  const cause = eventCause || (hit ? (hit.hostile
    ? `${hit.source} used ${hit.action || "a final blow"}. ${hit.target} lost the last ${-hit.hp} HP.`
    : `${hit.target} lost the last ${-hit.hp} HP to ${hit.action || hit.source || "a lingering effect"}.`)
    : "No one in the party could continue.");
  const materials = Object.fromEntries(Object.entries(before.materials)
    .map(([id,n])=>[id,Math.max(0,n - (resolution.kept.materials[id] || 0))]));
  const lost = formatResolvedLoot({materials, gold:before.gold-resolution.kept.gold, items:resolution.lostItems});
  return {cause, lost, saved:formatResolvedLoot(resolution.totals), xp,
    slain:run.kills + run.currentEnemies.filter(e=>e.hp<=0).length, fights:run.patrolWins + Number(["combat","encounter"].includes(run.status)),
    evidence:run.pendingClears || 0, bonus:Math.max(0,getPatrolXp(run,"exit") - xp),
    ...(pilgrimUnpaid(run) ? {pilgrims:run.post.fallen ? "They died. Job unpaid." : "They got away. Job unpaid."} : {})};
}
function renderLossRecord(run) {
  const overlay = document.getElementById("lossReport");
  const actions = app.elements.actionButtons;
  if (!overlay?.showModal || !actions?.parentElement) return;
  if (run.status !== "dead" || !app.elements.opening.hidden) {
    if (overlay.open) {
      document.querySelector(".mission-controls").append(actions);
      overlay.close();
    }
    return;
  }
  const record = run.lossRecord;
  const label = getRegionDefinition(run.regionId)?.name || "The Frontier";
  const rows = [
    ["Farthest point", `${label}, level ${record?.evidence ? getRegionDepthCount(run.regionId) : run.floor}`],
    ["Battles", `${record?.fights ?? run.patrolWins + 1} fought, ${run.patrolWins} won`],
    ["Monsters slain", String(record?.slain ?? run.kills)],
    ...(record ? [["Lost", record.lost + (record.bonus ? ` and ${record.bonus} bonus XP` : "") + (record.evidence ? " and regional evidence" : "")],
      ["Brought back",record.saved], ["Kept at camp",`${record.xp} XP and ${run.tabletGold || 0} gold from kills`]] : []),
    ...(record?.pilgrims ? [["Pilgrims", record.pilgrims]] : []),
    ...(renownReceipt(run) ? [["Renown earned", renownReceipt(run).slice(4)]] : []),
    ...(newRegionText() ? [["New region", newRegionText()]] : [])
  ];
  document.getElementById("lastBlow").textContent = record?.cause || run.lastOutcome;
  document.getElementById("lossDetails").innerHTML = rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join("");
  overlay.append(actions);
  if (!overlay.open) { overlay.showModal(); focusPatrolReport(); }
}

function renderActions() {
  const { run } = app.state;
  const focusedHelp = document.activeElement?.classList?.contains?.("hint-trigger")
    ? document.activeElement.previousElementSibling?.dataset.action : null;
  const focusedAction = typeof app.elements.actionButtons.contains === "function" && app.elements.actionButtons.contains(document.activeElement)
    ? document.activeElement?.dataset?.action || null
    : null;
  let actions = [];
  let danger = "";
  const { meta } = app.state;
  if (run.status === "camp") {
    const fee = areaEntryFee(app.state.world.selectedRegionId);
    const low = meta.questEnergy <= fee;
    actions = [
      buttonMarkup("descend", `Begin Patrol · ${escapeHtml(getRegionDefinition(app.state.world.selectedRegionId).name)}`,
        `${entrySummary(app.state.world.selectedRegionId)}<br>${low ? "Need " + (fee + 1) + " · " : ""}<span data-quest-points>${meta.questEnergy}</span>/${energyLimit(meta)} Quest Energy · <span data-quest-clock>${questCountdown(meta)}</span>`, "primary", low),
    ];
  } else if (run.status === "patrol" || run.status === "loot" || run.status === "victory") {
    const huntBoss = run.floor >= getRegionDepthCount(run.regionId);
    const patrolFloors = Math.min(getRegionDepthCount(run.regionId) - 1, run.party.length <= 2 ? run.party.length : Infinity);
    const stay = canScavenge(run) && run.recoveryKits < supplyLimit(meta) && run.patrolWins < Math.min(50, Math.ceil(50 * run.floor / patrolFloors));
    const hunt = getHuntOffer(run);
    const atRisk = run.party.some(hero => hero.hp <= hero.maxHp * 0.35);
    actions = [
      buttonMarkup("patrol", "Continue Patrol", trailPace(run).remaining
        ? (nextJobStop(run) ? "1 QE · " + nextJobStop(run).name : huntBoss ? "1 QE · Track the boss" : run.floorVictories ? `1 QE · Search · ${Math.round(getPatrolDescentChance(run)*100)}% to descend` : "1 QE · Search this level")
        : "Wait for 1 Quest Energy", atRisk || stay ? "secondary" : "primary", !meta.questEnergy),
      ...(hunt ? [buttonMarkup("hunt", `Hunt · ${escapeHtml(hunt.name)}`,
        `${hunt.count} charged${hunt.group ? " · Wager available" : " foes"} · 1 QE`, "hunt", !meta.questEnergy)] : []),

      ...(canScavenge(run) ? [buttonMarkup("scavenge", "Scavenge",
        run.recoveryKits >= supplyLimit(meta) ? "1 QE · Stay and fight · Kits full"
          : `1 QE · Stay and fight · ${Math.round(supplyRules.chance * 100)}% kit`,
        atRisk || !stay ? "secondary" : "primary", !meta.questEnergy)] : []),
      buttonMarkup("fieldRecover", "Rest", frostpeakRestHint(run) || `Short ${restCosts.short} QE · Long ${restCosts.long} QE + 1 kit`,
        atRisk && meta.questEnergy >= restCosts.long && run.recoveryKits > 0 ? "primary" : "defensive", meta.questEnergy < restCosts.short),
      safeExitButton(run),
    ];
  } else if (run.status === "event") {
    const expeditionEvent = getCurrentEventDefinition();
    if (expeditionEvent && run.currentEvent?.choosingLaw) {
      const pendingChoice = expeditionEvent.choices.find((choice) => choice.id === run.currentEvent.pendingChoiceId);
      actions = pendingChoice
        ? astralLawDefinitions.map((law) => astralLawChoiceMarkup(expeditionEvent, pendingChoice, law))
        : [];
    } else {
      actions = expeditionEvent
        ? expeditionEvent.choices.map((choice) => eventChoiceMarkup(expeditionEvent, choice))
        : [];
    }
    actions.push(safeExitButton(run));
  } else if (run.status === "encounter" || run.status === "combat") {
    const {block: risk, detail} = autoBattleThreat(run);
    if (detail && !autoBattle) danger = (risk ? "Auto unavailable · " : "Review before Auto · ") + detail;
    const retreat = previewPatrolReturn("retreat");
    const cargo = describePack(retreat, "");
    actions = [
      buttonMarkup("fightNext", "Fight next move", "One actor", "primary"),
      buttonMarkup("fight", "Fight 1 round", (run.partialRound ? "Finish " : "Play ") + "round " + run.turn, "primary"),
      buttonMarkup("autoFight", autoBattle ? "Pause" : "Auto", autoBattle ? "In battle" : risk || (detail.includes("pilgrims could die") ? "Pilgrims could die" : "This fight"),
        autoBattle ? "safe" : "defensive", !autoBattle && (!!risk || run.status !== "combat")),
      buttonMarkup("run", "Run", `<span class="run-cargo">${cargo ? "Keep " + cargo.replace(/ materials?\b/, " mats") : "No cargo"} · </span>${retreat.xp} XP`, "alert"),
    ];
  } else if (run.status === "complete") {
    actions = [
      buttonMarkup("complete", "Return Victorious", (!meta.regionClears[run.regionId] ? "Secure first record" : "Bank evidence") + (pilgrimJobOpen(run) ? " · No pilgrim pay" : "") + " · " + getPatrolXp(run,"clear") + " XP", "safe"),
      buttonMarkup("stayOut", "Stay on patrol", "Level " + (run.floor - 1) + " · Risk evidence for another bounty" +
        (run.archiveAttempt ? " · " + Math.max(0,archiveBudget-trailPace(run).spent) + " QE left in hunt" : ""), "defensive")
    ];
  } else if (run.status === "dead") {
    actions = [buttonMarkup("recover", "Recover at Camp", "Return with full HP", "secondary")];
  }
  const notice = document.getElementById("autoNotice");
  if (!["combat","loot"].includes(run.status)) autoNotice = "";
  const message = autoNotice || danger;
  notice.hidden = !message;
  if (notice.textContent !== message) notice.textContent = message;
  app.elements.actionButtons.innerHTML = actions.join("");
  app.elements.actionButtons.classList.toggle("combat-actions", run.status === "encounter" || run.status === "combat");
  app.elements.actionButtons.classList.toggle("event-actions", run.status === "event");
  app.elements.actionButtons.classList.toggle("patrol-actions", ["patrol", "loot", "victory"].includes(run.status));
  bindActionButtons(app.elements.actionButtons);
  installPatrolHints(run);
  renderLossRecord(run);
  if (focusedHelp) {
    const replacement = [...app.elements.actionButtons.querySelectorAll(".hint-trigger")]
      .find(info => info.previousElementSibling?.dataset.action === focusedHelp);
    replacement?.focus();
  } else if (focusedAction && !focusPatrolReport()) {
    const replacement = [...app.elements.actionButtons.querySelectorAll("button[data-action]")]
      .find((button) => button.dataset.action === focusedAction && !button.disabled);
    replacement?.focus?.();
  }
}

function renderLog() {
  // A chosen name such as “Focus” must survive the old resource terminology update.
  const name = app.state.player.name;
  const formatEntry = normalizeUiCopy(name) === name
    ? normalizeUiCopy : (entry) => String(entry).split(name).map(normalizeUiCopy).join(name);
  app.elements.logPanel.innerHTML = app.state.log.length
    ? app.state.log
        .slice()
        .reverse()
        .map((entry) => `<div class="log-entry">${escapeHtml(formatEntry(entry))}</div>`)
        .join("")
    : `<div class="empty-state">No patrol activity yet.</div>`;
}

function normalizeUiCopy(value) {
  return String(value || "")
    .replace(/\bFocus\b/g, "Energy")
    .replace(/\bhealth\b/gi, "HP")
    .replace(/\bfloors\b/gi, "Dungeon Levels")
    .replace(/\bfloor\b/gi, "Dungeon Level")
    .replace(/\brun pack\b/gi, "Patrol Pack");
}

function bindActionButtons(container) {
  container.querySelectorAll("button[data-action]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const focusToken = captureActionFocus(event.currentTarget);
      handleActionClick(event);
      if (!app.elements.restMenu.open && !app.elements.gearPreview.open && !app.elements.pathPreview.open && !app.elements.armory.open) restoreActionFocus(container, focusToken);
    });
  });
}

const actionFocusKeys = ["action", "slot", "itemId", "talentId", "abilityId", "recipeId", "questId", "regionId", "eventId", "choiceId", "lawId", "card"];

function captureActionFocus(button) {
  return Object.fromEntries(
    actionFocusKeys
      .filter((key) => button.dataset[key] !== undefined)
      .map((key) => [key, button.dataset[key]])
  );
}

// The first thing a player reads after a scene change should be the outcome,
// before they choose their next action.
function focusPatrolReport() {
  const loss = document.getElementById("lossReport");
  if (app.state.run.status === "dead" && loss.open) {
    document.getElementById("lossTitle").focus({preventScroll:true});
    loss.scrollTop = 0;
    return true;
  }
  if (app.state.run.status === "event" && app.state.run.currentEvent?.id === "fallen-gate" &&
      !document.getElementById("gateScene").hidden) {
    document.getElementById("gateHeading").focus({preventScroll:true});
    globalThis.scrollTo?.(0,0);
    hidePatrolHint();
    return true;
  }
  return false;
}
function restoreActionFocus(container, token) {
  if (container === app.elements.actionButtons && focusPatrolReport()) return;
  if (container === app.elements.formationPanel && ["swapHero", "moveHero", "benchHero", "deployHero", "hireHero"].includes(token.action)) {
    container.querySelector('[data-action="selectSlot"][aria-pressed="true"]')?.focus();
    app.elements.sidebarDrawerContent.scrollTop = 0;
    return;
  }
  const candidates = [...container.querySelectorAll("button[data-action]")];
  if (token.action === "craft") {
    const recipe = candidates.find(button => button.dataset.recipeId === token.recipeId);
    // Never transfer a repeat keypress to a different purchase.
    const target = recipe?.disabled ? recipe.closest?.(".list-item") : recipe;
    if (target) {
      if (recipe.disabled) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    return;
  }
  if (container === app.elements.craftingPanel && token.action === "equip") {
    // Stay on the recipe card, but never on a button that spends gold.
    const card = candidates.find(button => button.dataset.recipeId === token.card)?.closest?.(".list-item");
    if (card) { card.tabIndex = -1; card.focus({ preventScroll: true }); return; }
  }
  const exact = candidates.find((button) =>
    !button.disabled && Object.entries(token).every(([key, value]) => button.dataset[key] === value)
  );
  const sameAction = candidates.find((button) => !button.disabled && button.dataset.action === token.action);
  const mainFallback = container === app.elements.actionButtons
    ? candidates.find((button) => !button.disabled && button.classList.contains("primary")) || candidates.find((button) => !button.disabled)
    : null;
  const replacement = exact || sameAction || mainFallback;
  if (replacement) {
    replacement.focus();
    // On small screens the fixed dock can hide Recover and Exit below the
    // focused command. Keep the whole row in reach, except for long choice lists.
    if (container === app.elements.actionButtons && isCompactSidebar() && app.state.run.status !== "event") {
      container.scrollIntoView?.({ block: "nearest" });
    }
  } else if (sidebarOpen && app.elements.sidebarCloseButton) {
    app.elements.sidebarCloseButton.focus();
  }
}

function handleActionClick(event) {
  const action = event.currentTarget.dataset.action;
  if (action !== "autoFight") {
    autoNotice = "";
    stopAutoBattle(false);
  }
  if (["acceptJob", "dropJob", "claimJob"].includes(action)) return changeBoardJob(event.currentTarget.dataset);
  if (action === "improveGear") return openGearUpgrade(event.currentTarget.dataset.itemId);
  if (action === "temper") return temperItem(event.currentTarget.dataset);
  if (action === "rollTrait" || action === "chooseTrait") {
    reforgeTrait(event.currentTarget.dataset);
    return;
  }
  if (action === "openArmory") {
    openArmory();
    return;
  }
  if (action === "comparePaths") {
    comparePaths();
    return;
  }
  if (["selectSlot", "swapHero", "moveHero", "specialize", "selectKit", "hireHero", "deployHero", "benchHero", "appearance", "banner", "renameHero"].includes(action)) {
    handleFormationAction(event.currentTarget.dataset);
    return;
  }
  if (action === "filterGear") {
    const slot = event.currentTarget.dataset.slot;
    inventorySlotFilter = equipmentSlots.includes(slot) ? slot : "all";
    salvageArmedItemId = null;
    renderInventory();
    return;
  }
  if (action === "previewGear") {
    previewGear(event.currentTarget.dataset.itemId);
    return;
  }
  if (action === "equip") {
    gearTarget = event.currentTarget.dataset.wearer;
    equipItem(event.currentTarget.dataset.itemId, gearTarget);
    return;
  }
  if (action === "salvage") {
    salvageItem(event.currentTarget.dataset.itemId);
    return;
  }
  if (action === "craft") {
    craftItem(event.currentTarget.dataset.recipeId, event.currentTarget.dataset.wearer, event.currentTarget.dataset.wear === "yes");
    return;
  }
  if (action === "talent") {
    upgradeTalent(event.currentTarget.dataset.talentId);
    return;
  }
  if (action === "toggleAbility") {
    toggleEquippedAbility(event.currentTarget.dataset.abilityId);
    return;
  }
  if (action === "ability") {
    useAbility(event.currentTarget.dataset.abilityId);
    return;
  }
  if (action === "eventChoice") {
    resolveExpeditionEvent(event.currentTarget.dataset.eventId, event.currentTarget.dataset.choiceId);
    return;
  }
  if (action === "astralLawChoice") {
    resolveExpeditionEvent(
      event.currentTarget.dataset.eventId,
      event.currentTarget.dataset.choiceId,
      event.currentTarget.dataset.lawId
    );
    return;
  }
  if (action === "selectRegion") {
    selectRegion(event.currentTarget.dataset.regionId);
    return;
  }
  if (action === "claimQuest") {
    claimQuest(event.currentTarget.dataset.questId);
    return;
  }
  const actions = {
    descend: startNewRun,
    patrol: continuePatrol,
    scavenge: scavengePatrol,
    hunt: chooseHunt,
    fieldRecover: openRestMenu,
    exitPatrol,
    autoFight: toggleAutoBattle,
    fightNext: () => fightPatrolRound(true),
    fight: fightPatrolRound,
    run: runFromPatrolCombat,
    attack: () => attackEnemy(false),
    power: () => attackEnemy(true),
    guard: braceForImpact,
    potion: usePotion,
    retreat: retreatFromDungeon,
    push: pushDeeper,
    extract: extractLoot,
    complete: completeDungeon,
    stayOut: continueAfterBoss,
    recover: recoverAtCamp,
  };
  const handler = actions[action];
  if (handler) {
    handler();
  }
}

function buttonMarkup(action, label, detail, variant, disabled = false) {
  const glyphs = {
    descend: "➜",
    patrol: "➜",
    scavenge: "✦",
    hunt: "◆",
    fieldRecover: "✚",
    exitPatrol: "↩",
    fightNext: "➜",
    fight: "⚔︎",
    autoFight: autoBattle ? "Ⅱ" : "▶",
    run: "↩",
    attack: "/",
    power: "*",
    guard: "[]",
    potion: "+",
    retreat: "<",
    push: "V",
    extract: "^",
    complete: "!",
    stayOut: "↻",
    recover: "+",
  };
  return `
    <button class="action-button action-card ${variant}" data-action="${action}" ${disabled ? "disabled" : ""}>
      <span class="action-glyph" aria-hidden="true">${glyphs[action] || ">"}</span>
      <span class="action-label">${label}</span>
      <span class="action-detail">${detail}</span>
    </button>
  `;
}

function abilityActionMarkup(ability) {
  const unlocked = app.state.player.level >= ability.unlockLevel;
  const disabled = !unlocked || app.state.run.focus < ability.focusCost;
  const detail = !unlocked
    ? `Unlocks at Level ${ability.unlockLevel}`
    : app.state.run.focus < ability.focusCost
      ? `Needs ${ability.focusCost} Focus`
      : `${ability.focusCost} Focus · ${ability.description}`;
  return `
    <button class="action-button action-card ability-action" data-action="ability" data-ability-id="${ability.id}" ${disabled ? "disabled" : ""}>
      <span class="action-glyph" aria-hidden="true">${getAbilityGlyph(ability.id)}</span>
      <span class="action-label">${ability.name}</span>
      <span class="action-detail">${detail}</span>
    </button>
  `;
}

function eventChoiceMarkup(expeditionEvent, choice) {
  const disabled = !canResolveEventChoice(choice);
  const copy = getPatrolEventChoiceCopy(choice);
  const risky = choice.effects?.charged;
  let detail = escapeHtml(copy.detail);
  const kitCost = -(choice.effects?.potion || 0);
  if (kitCost > 0 && app.state.run.party.length) {
    const kits = app.state.run.recoveryKits;
    if (kits < kitCost) detail = "Need a Supply Kit. " + detail;
    else if (kits === kitCost) detail = "Last kit. No long rest or revival until you find another. " + detail;
  }
  const goldCost = -(choice.effects?.pendingGold || 0);
  if (goldCost > app.state.run.pendingGold) detail = `Need ${goldCost} gold in your pack. You carry ${app.state.run.pendingGold}. ` + detail;
  const hint = patrolHint("eventChoice", app.state.run, choice.id);
  if (expeditionEvent.id === "fallen-gate") {
    const {fury: gain, iron} = gatePreview(app.state.run);
    detail = choice.id === "breach"
      ? `Fight · Sunder · ${gain ? "+" + gain + " Fury" : "Fury full"}`
      : `${iron}/4 Iron · Fight charged foes`;
  }
  return `
    <button class="action-button action-card event-choice ${disabled ? "secondary" : risky ? "alert" : "primary"}" data-action="eventChoice" data-event-id="${expeditionEvent.id}" data-choice-id="${choice.id}" ${hint ? `data-hint="${escapeHtml(hint)}"` : ""} ${disabled ? "disabled" : ""}>
      <span class="action-glyph" aria-hidden="true">${risky ? "!" : "?"}</span>
      <span class="action-label">${escapeHtml(copy.label)}</span>
      <span class="action-detail">${detail}</span>
    </button>
  `;
}

function getDiscoveryGold(amount, player = app.state.player) {
  return amount > 0 ? Math.round(amount * (1 + (player.talents.pathfinder || 0) * 0.15)) : amount;
}

function personalizeDiscoveryText(text, player = app.state.player) {
  const names = new Map(partyRoleTemplates.map(h=>[h.name,rosterName(h.id,player)]));
  const subject = new RegExp("\\b(?:(?:the )?Vanguard|"+partyRoleTemplates.map(h=>h.name).join("|")+")\\b","g");
  return text.replace("her Folding Barricade", "the Folding Barricade")
    .replace("clears its hostile statuses","clears their hostile statuses")
    .replace(subject, match=>names.get(match) || player.name);
}

function getPatrolEventChoiceCopy(choice) {
  const translate = (value) => String(value || "")
    .replace(/Potion/g, "Supply Kit")
    .replace(/potion/g, "supply kit")
    .replace(/\bFocus\b/g, "Energy")
    .replace(/enemy turns?/gi, "combat rounds");
  let detail = translate(choice.detail);
  if (choice.effects?.potion === 1 && choice.effects.boon === "deep-reserves") {
    const { run, meta, player } = app.state;
    const kits = run.party.length ? run.recoveryKits : player.potions;
    const limit = run.party.length ? supplyLimit(meta) : 2;
    const room = kits < limit ? `Take 1 Supply Kit (${kits}/${limit} → ${kits + 1}/${limit}).`
      : `Kits full (${kits}/${limit}). Leave the kit behind.`;
    const boon = run.boons.includes(choice.effects.boon) ? "Deep Reserves already active." : "Gain Deep Reserves.";
    detail = `${room} ${boon} Pack ${choice.effects.pendingGold} gold.`;
  }
  if (choice.effects?.fieldForge) detail = `${fieldForgePrice()} pack gold · ${detail}`;
  if (choice.effects?.strength) return { label: choice.label, detail };
  if (choice.effects?.pendingGold > 0) {
    const gold = getDiscoveryGold(choice.effects.pendingGold);
    detail = detail.replace(/\b\d+(?=g\b| (?:pending )?gold\b)/, String(gold));
  }
  if (choice.effects?.materials) {
    const contents = choice.effects.materials;
    const excess = materialLoad(contents) - materialLoad(fitMaterials(contents));
    if (excess) detail += ` Pack limit · ${excess} will be left behind.`;
  }
  if (choice.effects?.charged) detail += " All enemies start at full Energy.";
  if (choice.effects?.focus) {
    detail = detail.replace(new RegExp(`\\b${choice.effects.focus} Energy\\b`, "g"), `${choice.effects.focus * COMBAT_ENERGY_GAIN} Energy`);
  }
  if (choice.effects?.healPercent) {
    detail = detail.replace(/\b(?:restore|heal) (\d+)%(?: HP)?/gi, "Vanguard restores $1% HP");
  }
  if (choice.effects?.damagePercent) {
    detail = detail.replace(/\bLose (\d+)% HP\b/g, "Vanguard takes $1% of max HP as damage, Barrier first, then a Guard roll");
  }
  if (choice.effects?.damage) {
    detail = detail
      .replace(/\bSuffer (\d+) damage\b/g, "Vanguard takes $1 damage, Barrier first, then a Guard roll")
      .replace(/\bsuffer (\d+) damage\b/g, "Vanguard takes $1 damage, Barrier first, then a Guard roll")
      .replace(/\blose (\d+) HP\b/gi, "Vanguard takes $1 damage, Barrier first, then a Guard roll");
  }
  if (choice.effects?.playerStatus?.id === "frail") {
    detail = detail.replace(/\bbecome Frail\b/g, "make the Vanguard Frail");
  }
  if (choice.effects?.cleansePlayerStatuses) {
    detail = detail
      .replace(/\band remove hostile player statuses\b/g, "and clears its hostile statuses")
      .replace(/\bRemove hostile player statuses\b/g, "Clear hostile statuses from the Vanguard");
  }
  if (choice.effects?.focus) {
    detail = detail
      .replace(/\bGain (\d+) Energy\b/g, "Vanguard gains $1 Energy")
      .replace(/\bgain (\d+) Energy\b/g, "Vanguard gains $1 Energy");
  }
  if (choice.effects?.setFocus !== undefined) {
    detail = detail
      .replace(/\bGain full Energy\b/g, "Vanguard gains full Energy")
      .replace(/\bgain full Energy\b/g, "Vanguard gains full Energy")
      .replace(/\bbegin with full Energy\b/g, "the Vanguard begins at full Energy")
      .replace(/\bBegin the next fight at full Energy\b/g, "Vanguard begins the next fight at full Energy");
  }
  if ((choice.effects?.focus || choice.effects?.setFocus !== undefined) && detail.includes("Energy") && !detail.includes("Vanguard")) {
    detail += " Energy applies to the Vanguard.";
  }
  if ((choice.effects?.focus || choice.effects?.setFocus !== undefined) && app.state.run.party[0]?.id === "arcanist") {
    detail += " Only resting restores Mana. This Energy gain has no effect.";
  } else if (choice.effects?.focus || choice.effects?.setFocus !== undefined) {
    const hero = app.state.run.party[0];
    if (hero) detail = detail.replace(/(Vanguard (?:gains|begins .*?at|begins the next fight at) (?:full|\d+)) Energy/g, "$1 " + resourceName(hero));
  }
  return { label: normalizeUiCopy(translate(choice.label)), detail: personalizeDiscoveryText(normalizeUiCopy(detail)) };
}

function astralLawChoiceMarkup(expeditionEvent, choice, law) {
  const active = getActiveAstralLaw()?.id === law.id;
  const description = normalizeUiCopy(law.description);
  return `
    <button class="action-button action-card event-choice ${active ? "secondary" : "primary"}" data-action="astralLawChoice" data-event-id="${expeditionEvent.id}" data-choice-id="${choice.id}" data-law-id="${law.id}" ${active ? "disabled" : ""}>
      <span class="action-glyph" aria-hidden="true">L</span>
      <span class="action-label">${law.name}</span>
      <span class="action-detail">${active ? "Already active" : escapeHtml(description)}</span>
    </button>`;
}

function getAbilityGlyph(abilityId) {
  return {
    berserk: "⚡",
    "shield-bash": "[]",
    rend: "//",
    rally: "+",
    riposte: "<>",
    execute: "X",
    "war-cry": "!",
    whirlwind: "`",
    aegis: "##",
    "second-wind": "+!",
    hamstring: "//",
    sunder: "<>",
    reckoning: "!!",
  }[abilityId] || "*";
}

function startNewRun() {
  const { player, meta } = app.state;
  if (!validPatrolParty(player.partyIds, player, meta) || player.partySize !== player.partyIds.length ||
      player.leaderId !== player.partyIds[0]) return;
  if (app.state.run.status !== "camp") {
    return;
  }
  refreshWorldUnlocks();
  normalizeWorldSelections(app.state);
  const fee = areaEntryFee(app.state.world.selectedRegionId);
  if (!spendQuestEnergy(fee, fee + 1)) return;
  salvageArmedItemId = null;
  const selectedRegion = getRegionDefinition(app.state.world.selectedRegionId);
  app.state.log.push(`Your patrol sets out for ${selectedRegion?.name || "Verdant Woods"}.`);
  meta.runs += 1;
  dismissNewRegions(meta);
  meta.bestFloor = Math.max(meta.bestFloor, 1);
  meta.regionBestDepths[app.state.world.selectedRegionId] = Math.max(
    meta.regionBestDepths[app.state.world.selectedRegionId] || 0,
    1
  );
  player.hp = player.maxHp;
  player.potions = 2;
  app.state.run = {
    ...createCampState(),
    recoveryKits: supplyLimit(meta),
    status: "patrol",
    floor: 1,
    regionId: app.state.world.selectedRegionId,
    peakLevel: 1,
    archiveAttempt: meta.testimonyRead===true && app.state.world.selectedRegionId==="astral-archive",
    currentEnemy: null,
    focus: clamp(1 + (player.talents.adrenaline || 0), 1, MAX_FOCUS),
    lastOutcome: meta.runs === 1
      ? "Fresh tracks cross the grain road. Follow them through Verdant Woods to find the Wyvern Guardian."
      : "Search the trail for foes and hidden supplies.",
  };
  app.state.run.party = createPatrolParty(player);
  app.state.run.partyPower = partyPower(app.state.run.party);
  app.state.run.regionalState = createRegionalState(app.state.run.regionId);
  if (app.state.run.regionId === "astral-archive") {
    app.state.run.regionalState.lawId = null;
    rerollAstralLaw(app.state.run, false);
  }
  // Kept as a trusted preview for schema-5 compatibility; patrol combat uses currentEnemies.
  app.state.run.currentEnemy = rollEnemy(1, app.state.run);
  if (!reduceMotion) fieldMotion.travel(app.state.run);
  saveAndRender();
}

function getActiveCombatEnemies(run = app.state.run) {
  if (Array.isArray(run.currentEnemies) && run.currentEnemies.length > 0) {
    return run.currentEnemies;
  }
  return run.currentEnemy ? [run.currentEnemy] : [];
}

function getPatrolDescentChance(run = app.state.run) {
  if (nextJobStop(run)) return 0;
  const bossFloor = getRegionDepthCount(run.regionId);
  if (run.floor >= bossFloor) {
    return 0;
  }
  if (run.floorVictories <= 0) {
    return 0;
  }
  return clamp(0.24 + (run.floorVictories - 1) * 0.17 + Math.max(0, run.floorPatrols - 1) * 0.05, 0.24, 0.85);
}

function isPatrolPartyFullyRecovered(party = app.state.run.party) {
  return Array.isArray(party) && party.length > 0 && party.every((member) =>
    member.hp >= member.maxHp && member.shield >= member.maxShield && member.energy >= member.maxEnergy
  );
}

// Deterministic offers never reroll on inspection or reload.
function huntForLevel(run) {
  if (run.floorVictories !== 1 || run.floor < 1 || run.floor >= getRegionDepthCount(run.regionId)) return null;
  const opening = run.regionId === "verdant-woods" && run.floor === 1;
  const key = opening ? "iron" : regionalIngredients[run.regionId];
  if (isGlassHuntFloor(run)) {
    return { key, amount: 4, name: "4 Sunshard", count: glassHunt.roster.length, group: glassHunt };
  }
  const amount = opening ? 3 : 1 + Math.ceil(run.floor / 2);
  return { key, amount, name: `${amount} ${sentenceCase(key)}`, count: run.floor + 2 };
}

function getHuntOffer(run = app.state.run) {
  if (run.pendingClears && isGlassHuntFloor(run) && run.glassWager === "won") return null;
  return ["patrol", "loot", "victory"].includes(run.status) ? huntForLevel(run) : null;
}

function chooseHunt() {
  const { run } = app.state;
  const hunt = getHuntOffer(run);
  if (!hunt?.group) return startHunt();
  const dialog = app.elements.restMenu;
  dialog.setAttribute("aria-label", "Glass Vow");
  const eligible = run.party.every(h => h.hp > 0);
  dialog.innerHTML = `
    <header><h2>Glass Vow</h2><span>1 Quest Energy</span></header>
    <p>Six charged enemies guard the shards. Defeat the Mirage Adept before its second action to stop Glass Hex.</p>
    <h3>Hunt</h3><p>Win to pack <strong>4 extra Sunshard</strong>.</p>
    <h3>Wager</h3><p>Defeat the Adept by the end of round 2 and win with everyone standing.
      Pack the same 4 shards and earn <strong>+${GLASS_WAGER_XP} bonus XP</strong>. Use Exit Patrol to keep the bonus.</p>
    <p>Miss either goal and lose the four extra shards. Regular rewards stay the same.</p>
    ${eligible ? "" : "<p>Revive fallen heroes before wagering.</p>"}
    <footer><button data-cancel>Cancel</button><button data-confirm>Hunt</button>
      <button data-wager ${eligible ? "" : "disabled"}>Wager</button></footer>`;
  dialog.refreshBalance = () => {
    dialog.querySelector("[data-confirm]").disabled = !app.state.meta.questEnergy;
    dialog.querySelector("[data-wager]").disabled = !eligible || !app.state.meta.questEnergy;
  };
  dialog.refreshBalance();
  dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
  for (const button of dialog.querySelectorAll("[data-confirm], [data-wager]")) {
    button.onclick = () => {
      dialog.close();
      if (app.state.run === run) startHunt(button.hasAttribute("data-wager"));
    };
  }
  dialog.showModal();
}

function startHunt(wager = false) {
  const { run } = app.state;
  const hunt = getHuntOffer(run);
  if (!hunt || (wager && (!hunt.group || run.party.some(h => h.hp <= 0)))) return;
  if (!spendPatrolSearch(run)) return;
  if (wager) run.glassWager = "open";
  spawnPatrolEncounter(run, hunt.count, false, { hunt });
}

function spendPatrolSearch(run) {
  if (!spendQuestEnergy(1)) return false;
  run.status = "patrol";
  sceneEffects = [];
  if (!reduceMotion) fieldMotion.travel(run);
  run.lastLoot = null;
  run.lastCombatReport = null;
  run.patrolSteps += 1;
  run.floorPatrols += 1;
  run.stepsSinceEncounter += 1;
  return true;
}

// Staying on a floor spends a search and risks a fight. Only a settled win
// can yield a kit. Store the pending choice and rolled encounter across reloads.
function canScavenge(run) {
  return canRest(run) && run.patrolWins > 0 && run.floor < getRegionDepthCount(run.regionId);
}

function scoutingOpportunity(run) {
  const scout = run.party.find(h => h.id === "ranger" && h.hp > 0);
  const care = fieldDressing(run);
  return {
    id: "scout-tracks", name: "Fresh tracks",
    text: "An enemy patrol crosses the supply trail ahead of you. Their backs are turned.",
    choices: [
      { id: "ambush", label: scout ? "Scout with Ranger · Free" : "Lay a trap · 1 Supply Kit",
        detail: "Ambush every foe for 15% of its max HP. Shields absorb damage first. Drain all enemy Energy.",
        effects: { potion: scout ? 0 : -1 } },
      { id: "engage", label: "Engage normally", detail: !scout && run.recoveryKits === 1
          ? `Fight without a trap. Keep your last kit for a long rest (${restCosts.long} QE) to revive fallen heroes.`
          : "Keep your supplies and fight head on.", effects: {} },
      ...(care ? [{id:"dress", label: care.medic ? "Medic · Bind wounds" : "Bind wounds",
        detail:`+${care.gain} HP for ${care.ally.name}. Fight normally.`, effects:{}}] : []),
    ],
  };
}

function scavengePatrol() {
  const {run} = app.state;
  if (!canScavenge(run) || !spendPatrolSearch(run)) return;
  run.scavenging = true;
  if (Math.random() < supplyRules.scouting) {
    run.currentEvent = { id: "scout-tracks" };
    run.status = "event";
    run.lastOutcome = scoutingOpportunity(run).text;
    app.state.log.push(run.lastOutcome);
    saveAndRender();
  } else startScavengeFight(run, false);
}

function startScavengeFight(run, ambush) {
  if (!run.scavenging || !["event","patrol"].includes(run.status) || run.floor >= getRegionDepthCount(run.regionId)) return;
  const scout = run.party.some(h => h.id === "ranger" && h.hp > 0);
  if (ambush && !scout) {
    if (run.recoveryKits < 1) return;
    run.recoveryKits--;
  }
  run.currentEvent = null;
  // A supply trail is a smaller skirmish, not the escalating march to the boss.
  const size = randomBetween(1, Math.min(run.party.length, run.floor + 1));
  spawnPatrolEncounter(run, size, false, ambush ? {role:"ranger", trap:!scout} : null);
}

function scavengeKit(run, meta) {
  if (run.recoveryKits >= supplyLimit(meta)) return false;
  if (Math.random() >= supplyRules.chance) return false;
  run.recoveryKits++;
  return true;
}

function continuePatrol() {
  const { run } = app.state;
  if (!["patrol", "loot", "victory"].includes(run.status)) return;
  const descentChance = getPatrolDescentChance(run);
  if (!spendPatrolSearch(run)) return;
  const bossFloor = getRegionDepthCount(run.regionId);
  const stop = nextJobStop(run);
  if (stop) return startPatrolDiscovery(run, false, {id:stop.id});

  if (run.floor < bossFloor && run.floorVictories > 0 && Math.random() < descentChance) {
    descendPatrolLevel(run);
    saveAndRender();
    return;
  }

  if (run.floor >= bossFloor) {
    if (run.floorPatrols >= 2 || Math.random() < 0.62) {
      spawnPatrolEncounter(run, null, true);
    } else {
      run.lastOutcome = "Fresh tracks lead out of sight. Search again to catch up with the boss.";
      app.state.log.push(`The squad found the boss’s trail on Level ${run.floor}.`);
      saveAndRender();
    }
    return;
  }

  const encounterChance = run.stepsSinceEncounter >= 2 ? 1 : 0.7;
  if (Math.random() < encounterChance) {
    // Roadside opportunities replace only normal contacts, never a route,
    // a quiet discovery or the final approach to a boss.
    if (Math.random() < 0.25 && startPatrolDiscovery(run, true)) return;
    spawnPatrolEncounter(run);
    return;
  }

  const discoveryChance = getRegionDefinition(run.regionId)?.eventChance ?? EXPEDITION_EVENT_CHANCE;
  if (expeditionEventDefinitions.length > 0 && Math.random() < discoveryChance && startPatrolDiscovery(run)) {
    return;
  }

  const material = run.floor === 1 ? "hide" : regionalIngredients[run.regionId];
  const amount = 1 + Math.floor(run.floor / 2) + (app.state.player.talents.pathfinder || 0);
  const {packed, left} = mergeMaterials(run.pendingMaterials, { [material]: amount });
  run.lastOutcome = `Quiet cache · Packed ${formatRunMaterials(packed)}.${left ? " Pack full · " + left + " left behind." : " No route down yet."}`;
  app.state.log.push(run.lastOutcome);

  saveAndRender();
}

function startPatrolDiscovery(run = app.state.run, specialist = false, scheduled = null) {
  const discovery = scheduled || rollExpeditionEvent(run, specialist);
  if (!discovery) {
    return false;
  }
  run.status = "event";
  run.currentEvent = discovery;
  run.currentEnemy = null;
  run.currentEnemies = [];
  const event = getCurrentEventDefinition();
  run.lastOutcome = `On Level ${run.floor}, the patrol found ${event?.name || "something off the trail"}.`;
  app.state.log.push(run.lastOutcome);
  saveAndRender();
  return true;
}

function descendPatrolLevel(run) {
  const previousFloor = run.floor;
  run.floor += 1;
  run.peakLevel=Math.max(run.peakLevel||1,run.floor);
  run.floorPatrols = 0;
  run.floorVictories = 0;
  run.floorScavenges = 0;
  run.stepsSinceEncounter = 0;
  run.turn = 1;
  run.currentEnemy = null;
  run.currentEnemies = [];
  app.state.meta.bestFloor = Math.max(app.state.meta.bestFloor, run.floor);
  app.state.meta.regionBestDepths[run.regionId] = Math.max(app.state.meta.regionBestDepths[run.regionId] || 0, run.floor);
  updateQuestProgress("floor", run.floor);
  if (run.regionId === "sunscar-wastes" && run.regionalState.heat > 0) {
    run.regionalState.heat -= 1;
  }
  if (run.regionId === "astral-archive") {
    rerollAstralLaw(run, false);
  }
  run.lastOutcome = `Route found from Level ${previousFloor} to Level ${run.floor}. ${run.floor === getRegionDepthCount(run.regionId) ? "The regional boss is close." : "Stronger enemies await."}`;
  app.state.log.push(run.lastOutcome);
  triggerSceneEffect("descent", run.floor);
}

function patrolGroupCap(run) {
  if (run.regionId === "verdant-woods" && run.party.length > 1) return run.party.length + VERDANT_EXTRA_FOES;
  // The Castellan takes one of the seven slots. Fixed encounters keep their roster.
  return run.regionId === "frostpeak-bastion" && run.floor >= 4 ? 7 : MAX_ENEMIES_PER_FIGHT;
}

// The most foes a squad can meet on its first fight at the next level.
function nextLevelFoes(run) {
  const next = { ...run, floor: run.floor + 1, floorVictories: 0, floorScavenges: 0 };
  const tier = Math.max(1, regionDefinitions.findIndex(entry => entry.id === run.regionId) + 1);
  const boss = next.floor >= getRegionDepthCount(run.regionId);
  const most = next.floor + Math.floor((tier - 1) / 2) + Math.min(4, next.floor) + Number(boss);
  return { boss, most: Math.min(most, patrolGroupCap(next)) };
}

function getPatrolEncounterSize(run, forcedCount = null, bossFight = false) {
  if (forcedCount !== null) {
    return clamp(toSafeInteger(forcedCount, 1), 1, MAX_ENEMIES_PER_FIGHT);
  }
  const regionTier = Math.max(1, regionDefinitions.findIndex((entry) => entry.id === run.regionId) + 1);
  const pressure = run.floor + Math.floor((run.floorVictories - (run.floorScavenges || 0)) / 2) + Math.floor((regionTier - 1) / 2);
  const spread = Math.max(1, Math.min(4, run.floor));
  const rolled = pressure + randomBetween(0, spread);
  return clamp(bossFight ? Math.max(3, rolled + 1) : rolled, 1, patrolGroupCap(run));
}

function spawnPatrolEncounter(run = app.state.run, forcedCount = null, forceBoss = false, opening = null) {
  const bossFloor = getRegionDepthCount(run.regionId);
  const bossFight = forceBoss || run.floor >= bossFloor;
  const size = getPatrolEncounterSize(run, forcedCount, bossFight);
  const rawEnemies = rollEnemyParty(run, size, bossFight, bossFight ? null : opening?.group || opening?.hunt?.group);
  run.currentEnemies = normalizePatrolEnemies(rawEnemies, run.floor, run);
  const groupAttackScale = clamp((0.9 - Math.max(0, size - 1) * 0.035) *
    (run.scavenging ? (run.party.length === 1 ? 0.7 : supplyRules.contact) : 1), 0.5, 0.9);
  run.currentEnemies.forEach((enemy) => {
    enemy.patrolAttackScale = groupAttackScale;
    enemy.attack = enemy.attack.map((value) => Math.max(1, Math.round(value * groupAttackScale)));
  });
  run.currentEnemy = run.currentEnemies[0] || null;
  run.party = createPatrolParty(app.state.player, run.party);
  resetEncounterOrders(run);
  // An older save has no numbers for the pilgrims. They join in full health at its next fight.
  if (pilgrimJobOpen(run)) {
    if (run.scavenging) app.state.log.push("The pilgrims stay out of this fight. It will not count.");
    else if (run.floor >= bossFloor) app.state.log.push("The pilgrims wait behind. Nothing can hurt them in this fight.");
    else {
      if (!run.post.pilgrims) {
        run.post.pilgrims = createPilgrims(run);
        app.state.log.push(`The pilgrims join you at ${pilgrimHealth(run.post.pilgrims)} HP. Wins left with them alive: ${run.post.need - run.post.wins}.`);
      }
      Object.assign(run.post.pilgrims, { barrier: 0, entryHp: run.post.pilgrims.hp });
    }
  }
  run.status = "combat";
  run.turn = 1;
  run.stepsSinceEncounter = 0;
  run.lastCombatReport = null;
  run.currentEnemies.forEach(discoverEnemy);
  // Only the resolved choice can request an opener. Save the resulting stats
  // and contact text, never a pending effect that could trigger on reload.
  app.state.battleHistory=[];
  run.huntMaterial = !bossFight && opening?.hunt ? opening.hunt.key : null;
  if (run.huntMaterial) {
    run.currentEnemies.forEach(enemy => { enemy.energy = enemy.maxEnergy; });
    run.lastOutcome = run.glassWager === "open"
      ? "Wager · Defeat the Mirage Adept by round 2. Keep all heroes standing."
      : `Hunt · All foes start charged. Win for ${opening.hunt.name} plus regular materials.`;

  } else {
    run.lastOutcome = opening?.group === caveGuard ? "Defeat the goblin sentries to reach the locked chest."
      : opening?.role && !bossFight ? applySpecialistOpening(run, opening) : "";
    if (run.lastOutcome && !opening.charged) {
      const cue = { ranger: "bow", arcanist: "storm", warden: "ward", medic: "heal",
        duelist: "blade", cantor: "song", alchemist: "potion" }[opening.role];
      if (cue) gameAudio.sound(null, cue);
    }
  }
  applyCampOpening(run);
  // Snapshot after contact effects such as Rescue Satchel. No refresh between rounds.
  for (const hero of run.party) hero.entryHp = hero.hp;
  const tactic = encounterTactic(run);
  app.state.log.push(`Dungeon Level ${run.floor} · ${tactic}`);
  if (!run.lastOutcome) run.lastOutcome = tactic;
  if (run.lastOutcome && run.lastOutcome !== tactic) app.state.log.push(run.lastOutcome);
  if (!reduceMotion) fieldMotion.travel(run);
  saveAndRender();
}

function applySpecialistOpening(run, { role, charged, trap }) {
  const enemies = run.currentEnemies;
  const standing = run.party.filter((ally) => ally.hp > 0);
  const name = standing.find((member) => member.id === role)?.name || partyRoleById.get(role)?.name;
  if (charged) {
    enemies.forEach((enemy) => { enemy.energy = enemy.maxEnergy; });
    return `${name} raised the alarm. All foes start charged.`;
  }
  switch (role) {
    case "vanguard": {
      enemies.forEach(enemy=>addEnemyStatus(enemy,"sundered",4,3,role));
      const gained = gainPatrolEnergy(standing.find(h=>h.id==="vanguard"),24,run);
      return `${name} breached the gate. All foes lose 3 Armor for three rounds. +${gained} Fury.`;
    }
    case "ranger":
      enemies.forEach((enemy) => {
        enemy.energy = 0;
        absorbDamage(enemy, Math.round(enemy.maxHp * 0.15), 1);
      });
      return trap ? `Trap · 1 Supply Kit spent (${run.recoveryKits} left). Ambush hit every foe and emptied enemy Energy.`
        : `${name}’s ambush hit every foe. Enemy Energy is empty.`;
    case "warden":
      standing.forEach((ally) => {
        ally.shield = ally.maxShield;
        gainPatrolEnergy(ally, 16, run);
      });
      return `${name} restored Guard and rallied the squad.`;
    case "arcanist":
      enemies.forEach((enemy) => {
        enemy.shield = 0;
        addEnemyStatus(enemy, "vulnerable", 3, 1, role);
      });
      return `${name} shattered every enemy Shield. All foes are Exposed.`;
    case "medic": {
      const ally = mostInjuredAlly(standing);
      if (!ally) return "";
      const heal = Math.min(ally.maxHp - ally.hp, Math.round(ally.maxHp * 0.45 * getRegionalHealingMultiplier(run)));
      ally.hp += heal;
      const energy = gainPatrolEnergy(ally, 30, run);
      syncLeaderHealthFromParty(run.party);
      const action = ally.id === role ? "tended their wounds" : `treated ${ally.name}`;
      return `${name} ${action}. +${heal} HP · +${energy} Energy`;
    }
    case "duelist": {
      const target = enemies.reduce((a, b) => a.maxHp >= b.maxHp ? a : b);
      const wound = absorbDamage(target, Math.round(target.maxHp * 0.4), 1);
      return `${name} struck ${combatantLabel(target)} for ${wound} damage, Shield first.`;
    }
    case "cantor":
      standing.forEach((ally) => gainPatrolEnergy(ally, 36, run));
      return `${name}’s refrain charged the squad’s Energy.`;
    case "alchemist":
      if (run.recoveryKits < supplyLimit(app.state.meta)) {
        run.recoveryKits += 1;
        return `${name} brewed a Supply Kit. Kits ${run.recoveryKits}/${supplyLimit(app.state.meta)}.`;
      }
      standing.forEach((ally) => gainPatrolEnergy(ally, 24, run));
      return `Kits full. ${name}’s tonic charged the squad’s Energy.`;
  }
}

function ensurePatrolCombatState(run = app.state.run) {
  if (!Array.isArray(run.party) || run.party.length === 0) {
    run.party = createPatrolParty(app.state.player);
  }
  if ((!Array.isArray(run.currentEnemies) || run.currentEnemies.length === 0) && run.currentEnemy) {
    run.currentEnemies = normalizePatrolEnemies([run.currentEnemy], run.floor, run);
  }
  run.currentEnemy = run.currentEnemies?.find((enemy) => enemy.hp > 0) || null;
  return run.party.length > 0 && Boolean(run.currentEnemy);
}

// Record effective loss at the HP/Shield boundary, before phase changes or healing.
function ledgerRecorder(run, report, animate, rows) {
  const roster = [...patrolAllies(run),...run.currentEnemies];
  const label = h => combatantLabel(h, run);
  return (actor, resolve, environmental="Conditions") => {
    const skillIndex = report.skills.length;
    const first = rows.length;
    const before = roster.map(h=>[h.hp,h.shield,h.barrier||0,h.energy]);
    const hostile=!!actor?.combatId;
    const fallback=hostile && isPatrolStrikeCharged(actor) ? "Charged hit" : "Basic attack";
    const hits=[];
    recordingHits=hits;
    try { animate(actor,resolve); } finally { recordingHits=null; }
    const source=actor?label(actor):environmental;
    const sourceId = actor?.combatId || actor?.id || "";
    const cast = report.skills.slice(skillIndex).filter(s => s.actorId === sourceId).at(-1)?.label;
    const action = actor ? (cast === "Critical" ? "Basic attack · Critical" : cast || fallback) : "";
    const targetInfo = target => ({ targetId: target.combatId || target.id, enemyTarget: !!target.combatId });
    if(actor && action.includes("winding up"))rows.push({source,hostile,target:"Next turn",action,hp:0,shield:0,barrier:0});
    for(const hit of hits) {
      rows.push({source,hostile,...targetInfo(hit.target),target:label(hit.target),action:hit.missed ? action + " · Block missed" : hit.reason||action,hp:-hit.hp,shield:-hit.shield,barrier:-(hit.barrier||0)});
    }
    roster.forEach((h,i)=>{
      let hp=h.hp-before[i][0],shield=h.shield-before[i][1],barrier=(h.barrier||0)-before[i][2];
      for(const hit of hits)if(hit.target===h){hp+=hit.hp;shield+=hit.shield;barrier+=hit.barrier||0;}
      if(hp || shield || barrier) rows.push({source,hostile,...targetInfo(h),target:label(h),action,hp,shield,barrier});
      else if (actor && !hostile && h !== actor && h.energy > before[i][3] && !h.combatId && cast && cast !== "Critical") {
        rows.push({source,hostile,...targetInfo(h),target:label(h),action,hp:0,shield:0,barrier:0,energy:h.energy-before[i][3]});
      }
    });
    if (actor && first === rows.length) {
      const dodge = report.skills.slice(skillIndex).find(s => s.label === "Evaded");
      const dodger = dodge && roster.find(h => h.id === dodge.actorId);
      rows.push({source,hostile,action,hp:0,shield:0,barrier:0,target:dodger ? label(dodger) : "",
        ...(dodger ? {...targetInfo(dodger), evaded:true} : {})});
    }
    for (let i = first; i < rows.length; i++) rows[i].sourceId = sourceId;
  };
}
function cleanBattleHistory(history) {
  if(!Array.isArray(history))return [];
  const text=v=>typeof v==="string"?v.slice(0,96):"";
  const amount=v=>clamp(toSafeInteger(v,0),-999999,999999);
  return history.slice(-40).filter(r=>Array.isArray(r?.rows)).map(r=>({
    turn:clamp(toSafeInteger(r.turn,1),1,99999),summary:text(r.summary),
    rows:r.rows.slice(0,90).filter(Boolean).map(e=>({source:text(e.source),target:text(e.target),
      sourceId:text(e.sourceId), ...(e.targetId ? {targetId:text(e.targetId),enemyTarget:e.enemyTarget===true} : {}),
      ...(e.evaded ? {evaded:true} : {}), ...(e.energy ? {energy:amount(e.energy)} : {}),
      action:text(e.action),hostile:e.hostile===true,hp:amount(e.hp),shield:amount(e.shield),barrier:amount(e.barrier)}))
  }));
}
// Derive direct damage from actual per-target losses. Conditions and healing
// remain separate even if a hero shares a name with a foe or another hero.
function roundDamage(rows, id) {
  return rows.reduce((sum, row) => sum + (row.sourceId === id && row.enemyTarget
    ? Math.max(0, -row.hp) + Math.max(0, -row.shield) + Math.max(0, -row.barrier) : 0), 0);
}

function impactText(row) {
  const total = -row.hp - row.shield - (row.barrier || 0);
  if (total > 0) return total + " damage";
  if (total < 0) return "+" + -total + " restored";
  if (row.evaded) return "Evaded";
  if (row.energy) return "+" + row.energy + " resource";
  return row.action.includes("winding up") ? "Windup" : "No damage";
}

function roundLines(rows) {
  return rows.map(row => {
    const layers = [[row.barrier,"Barrier"],[row.shield,row.enemyTarget ? "Shield" : "Guard"],[row.hp,"HP"]]
      .filter(([n]) => n).map(([n,label]) => Math.abs(n) + " " + label).join(" · ");
    return `<li class="${row.hostile ? "enemy-step" : "ally-step"}" data-source="${escapeHtml(row.sourceId || "")}">
      <span><b>${escapeHtml(row.source)}</b> · ${escapeHtml(row.action || "Field effect")}${row.target ? " → " + escapeHtml(row.target) : ""}</span>
      <strong>${impactText(row)}${layers ? "<small>" + layers + "</small>" : ""}</strong></li>`;
  }).join("");
}

function moveReceipt(rows) {
  const last=rows.findLast(row=>row.sourceId) || rows.at(-1);
  if (!last) return "Turn resolved";
  const hits=rows.filter(row=>row.sourceId===last.sourceId);
  const total=hits.reduce((sum,row)=>sum+Math.max(0,-row.hp-row.shield-(row.barrier||0)),0);
  const targets = [...new Set(hits.filter(h=>h.target && (h.hp || h.shield || h.barrier || h.energy || h.evaded)).map(h=>h.target))];
  const aim = targets.length>1 ? targets.length+" targets" : targets[0];
  return [last.source,last.action,aim,total ? total+" damage" : impactText(last)].filter(Boolean).join(" · ");
}

function roundHeadline(round) {
  const heroes = new Map();
  for (const row of round.rows) {
    if (!row.hostile && partyRoleById.has(row.sourceId) && !heroes.has(row.sourceId)) {
      const dealt = roundDamage(round.rows, row.sourceId);
      heroes.set(row.sourceId, row.source + " · " + row.action + (dealt ? " · " + dealt + " damage" : ""));
    }
  }
  return "R" + round.turn + " · " + ([...heroes.values()].join(" / ") || round.summary);
}

function renderRoundLog(run) {
  const panel = document.getElementById("roundLog");
  const round = app.state.battleHistory?.at(-1);
  panel.hidden = !round && !["combat","encounter"].includes(run.status);
  if (panel.hidden) return;
  const recap = document.getElementById("roundRecap");
  const stepped=round && (run.partialRound || run.lastCombatReport && run.lastCombatReport===lastSteppedReport);
  const previous = round && !run.lastCombatReport && !["combat", "encounter"].includes(run.status);
  const headline = stepped ? moveReceipt(round.rows) : round
    ? (previous ? "Previous battle · " : "") + roundHeadline(round) : "See actions and damage";
  if (recap.textContent !== headline) recap.textContent = headline;
  const body = document.getElementById("roundLogBody");
  const lines = round ? "<ol>" + roundLines(round.rows) + "</ol>" : "Fight next move to see the first action.";
  if (body.dataset.turn !== String(round?.turn) || body.innerHTML !== lines) {
    body.innerHTML = lines;
    body.dataset.turn = String(round?.turn);
    panel.scrollTop = stepped ? panel.scrollHeight : 0;
    body.scrollTop = stepped ? body.scrollHeight : 0;
  }
}

// Motion only highlights already settled actions. Nothing here resolves combat.
function highlightRound(run) {
  if (reduceMotion) return;
  const timeline = fieldMotion.read(run, performance.now());
  if (!timeline) return;
  const elapsed = performance.now() - timeline.start;
  const nodes = document.querySelectorAll("#turnChips [data-source], #roundLogBody [data-source], #loanField [data-source]");
  for (const node of nodes) {
    const action = timeline.actions.get(node.dataset.source);
    if (!action) continue;
    node.style.setProperty("--step-delay", Math.max(0,action.at - elapsed - 100) + "ms");
    node.classList.add("acting-now");
  }
}

function openBattleLedger() {
  stopAutoBattle(true, "Auto paused · Battle history opened");
  const history=app.state.battleHistory||[];
  // History stores the target label, not a side. Only enemy labels carry a battle number.
  // A custom name can also end in a number, so avoid guessing on a name collision.
  const heroNames = new Set(partyRoleTemplates.map(hero => rosterName(hero.id, app.state.player)));
  const protection = target => !/ #\d+$/.test(target) ? "Guard" : heroNames.has(target) ? "Guard/Shield" : "Shield";
  const delta=(n,kind,label)=>n?`<span class="${n>0?"gain":kind}">${n>0?"+":"−"}${Math.abs(n)} ${label}</span>`:"";
  const list=history.slice().reverse().map((round,i)=>{
    const rows=round.rows.map(row=>{
      return `<li class="${row.hostile?"hostile":"friendly"}">
        <div><strong>${escapeHtml(row.source)}</strong> <span aria-hidden="true">→</span> ${escapeHtml(row.target)}
          <small>${escapeHtml(row.action||"Field effect")}</small></div>
        <div class="impact"><b>${impactText(row)}</b>
          <small>${delta(row.barrier,"barrier","Barrier")} ${delta(row.shield,"ward",row.targetId ? (row.enemyTarget ? "Shield" : "Guard") : protection(row.target))} ${delta(row.hp,"life","HP")}</small></div></li>`;
    }).join("");
    return `<details ${i?"":"open"}><summary>Round ${round.turn} <small>${escapeHtml(round.summary)}</small></summary>
      <ul>${rows||"<li>No HP, Guard, Barrier or Shield changed.</li>"}</ul></details>`;
  }).join("");
  document.getElementById("ledgerBody").innerHTML=`<p>${history.length && !app.state.run.lastCombatReport ? "Previous battle" : "Latest battle"} · Actual HP, Guard, Barrier and Shield changes · Last 40 rounds</p>`+
    (list||"<p>Fight one round to see each hit.</p>");
  document.getElementById("battleLedger").showModal();
}

// Each column is one shuffled set of evenly spaced rolls. Reusing it keeps the
// bars steady across redraws and gives every possible party size equal coverage.
function forecastRoll(sample, column) {
  if (!forecastColumns[column]) {
    const rolls = Array.from({length: forecastSamples}, (_, i) => (i + 0.5) / forecastSamples);
    let seed = Math.imul(column + 1, 0x9e3779b9);
    for (let i = rolls.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [rolls[i], rolls[j]] = [rolls[j], rolls[i]];
    }
    forecastColumns[column] = rolls;
  }
  return forecastColumns[column][sample];
}

function estimateRoundDamage(party, enemies) {
  const live = app.state;
  const focus = focusTarget;
  const previousHits = recordingHits;
  const guest = run => { const unit = pilgrimsHere(run); return unit ? [unit] : []; };
  const actors = [...party, ...enemies, ...guest(live.run)];
  const losses = new Map(actors.map(actor => [actor, { hp: 0, shield: 0, barrier: 0 }]));
  if (!party.some(h => h.hp > 0) || !enemies.some(e => e.hp > 0)) return losses;

  // Combat helpers read the active run. Only operate on disposable copies,
  // never settle a victory, play a cue, advance the real RNG or write a save.
  const snapshot = JSON.stringify({ ...live.run, status: "combat", party, currentEnemies: enemies, currentEnemy: null });
  const simulate = (_, resolve) => resolve();
  try {
    for (let sample = 0; sample < forecastSamples; sample++) {
      const run = JSON.parse(snapshot);
      run.currentEnemy = run.currentEnemies.find(e => e.hp > 0);
      app.state = { ...live, run, log: [] };
      focusTarget = run.currentEnemies[enemies.indexOf(focus)] || null;
      let column = 0;
      previewRoll = () => forecastRoll(sample, column++);
      const copies = [...run.party, ...run.currentEnemies, ...guest(run)];
      recordingHits = [];
      resolvePatrolExchange(run, run.partialRound ? run.lastCombatReport : { outgoing: {}, incoming: {}, skills: [] }, simulate, focusBasics ? focusTarget : null);
      for (const {target, hp, shield, barrier} of recordingHits) {
        const loss = losses.get(actors[copies.indexOf(target)]);
        loss.hp += hp;
        loss.shield += shield;
        loss.barrier += barrier||0;
      }
    }
  } finally {
    previewRoll = null;
    recordingHits = previousHits;
    focusTarget = focus;
    app.state = live;
  }
  for (const loss of losses.values()) {
    loss.hp /= forecastSamples;
    loss.shield /= forecastSamples;
    loss.barrier /= forecastSamples;
  }
  return losses;
}

// A paused exchange only needs actor IDs and the information used to plan
// attacks before initiative. Never persist actor references or executable plans.
function openPartialRound(run) {
  const boss = planBossMove(run.currentEnemies.find(e=>e.boss && e.hp>0),run.party);
  return {
    turn:run.turn, acted:[], priorHex:run.lastCombatReport?.hexTarget || null,
    opening:[...run.party,...run.currentEnemies].map(h=>({key:actorKey(h),hp:h.hp,shield:h.shield,energy:h.energy})),
    ...(boss ? {boss:{phase:boss.phase,step:boss.step,conditioned:boss.conditioned,targets:boss.targets.map(actorKey)}} : {})
  };
}

function restorePartialRound(state) {
  const {run}=state;
  const p=run.partialRound;
  if (!p || run.status!=="combat") { delete run.partialRound; return; }
  const roster=[...run.party,...run.currentEnemies];
  const invalid=()=>{ throw new Error("Incomplete combat turn. Restore the previous save."); };
  if (p.turn!==run.turn || !run.lastCombatReport || state.battleHistory?.at(-1)?.turn!==run.turn ||
      !Array.isArray(p.acted) || !p.acted.length || p.acted.length>=roster.length ||
      new Set(p.acted).size!==p.acted.length || !p.acted.every(k=>roster.some(h=>actorKey(h)===k)) ||
      !Array.isArray(p.opening) || p.opening.length!==roster.length) invalid();
  const opening=roster.map(h=>{
    const saved=p.opening.find(entry=>entry?.key===actorKey(h));
    if(!saved) invalid();
    return {key:actorKey(h),hp:clamp(toSafeInteger(saved.hp,0),0,h.maxHp),
      shield:clamp(toSafeInteger(saved.shield,0),0,h.maxShield),energy:clamp(toSafeInteger(saved.energy,0),0,h.maxEnergy)};
  });
  run.partialRound={turn:run.turn,acted:p.acted,opening,priorHex:partyRoleById.has(p.priorHex)?p.priorHex:null};
  if (p.boss) {
    const b=p.boss;
    if (!Array.isArray(b.targets) || b.targets.length>run.party.length ||
        !b.targets.every(id=>run.party.some(h=>h.id===id))) invalid();
    run.partialRound.boss={phase:b.phase===1?1:0,step:b.step===1?1:0,conditioned:b.conditioned===true,targets:b.targets};
  }
  if (!actionOrder(run).length) invalid();
}

function currentBossPlan(run,enemy) {
  const saved=run.partialRound?.boss;
  if (!saved || !enemy?.boss) return planBossMove(enemy,run.party);
  const plan=planBossMove({...enemy,phaseTriggered:!!saved.phase,patternStep:saved.step},run.party);
  return plan && {...plan,enemy,conditioned:saved.conditioned,targets:saved.targets.map(id=>run.party.find(h=>h.id===id))};
}

function previousHex(run) {
  return run.partialRound ? run.partialRound.priorHex : run.lastCombatReport?.hexTarget;
}

function resolvePatrolExchange(run, report, record, priority, single = false) {
  const skill = planEnemySkill(run);
  const plan = currentBossPlan(run,run.currentEnemies.find(foe => foe.boss && foe.hp > 0));
  const mark = pilgrimMark(run);
  if (!run.partialRound) {
    if (single) run.partialRound=openPartialRound(run);
    record(null, () => applyPatrolEnemyOngoingEffects(run.currentEnemies, report));
  }
  let cast=skill && hasActed(run,skill.caster);
  let moved=false;
  for(const actor of actionOrder(run)){
    if(actor.hp<=0)continue;
    const allies=run.party.filter(h=>h.hp>0);
    const enemies=run.currentEnemies.filter(e=>e.hp>0);
    if(!enemies.length || !allies.length) break;
    if(single && moved) return false;
    moved=true;
    if (single) run.partialRound.acted.push(actorKey(actor));
    if(run.currentEnemies.includes(actor)){
      const move=skill?.caster===actor?skill:null;
      if(move)cast=true;
      record(actor,()=>resolvePatrolEnemyAction(actor,allies,report,plan,move,actor===mark ? pilgrimsHere(run) : null));
    } else {
      record(actor,()=>{
        const from=report.skills.length;
        takeHeroTurn(actor,enemies,patrolAllies(run),report,priority);
        if(actor.id!=="cantor" && report.skills.slice(from).some(s=>s.label!=="Critical" && !s.label.includes("winding up"))) {
          gainPatrolEnergy(run.party.find(h=>h.id==="cantor" && h.hp>0),10,run);
        }
      });
    }
  }
  if(skill && (!cast || skill.kind==="rally") && skill.caster.hp<=0)report.skillResult=skill.name+" interrupted";
  // Rally must never turn another enemy's forecast basic hit into a charged one.
  if (skill?.kind === "rally" && skill.caster.hp > 0 && run.party.some(hero => hero.hp > 0)) {
    resolveEnemySkill(skill, report);
  }
  record(null, () => applyPatrolRegionalPressure(run, report), "Scorch");
  if (run.openingAid) record(null, () => resolveOpeningAid(run, report), "Preparation");
  delete run.partialRound;
  return true;
}

function fightPatrolRound(single = false) {
  const { run } = app.state;
  if (!["encounter", "combat"].includes(run.status) || !ensurePatrolCombatState(run)) {
    return;
  }
  run.status = "combat";
  const resume=!!run.partialRound;
  const report = resume ? run.lastCombatReport : { outgoing: {}, incoming: {}, skills: [], summary: "" };
  const priorTotal = bucket => Object.values(bucket).reduce((a,b)=>a+b,0);
  const dealtBefore=priorTotal(report.outgoing), takenBefore=priorTotal(report.incoming);
  sceneEffects = [];
  if (run.focusEnemyId && !run.currentEnemies.includes(focusTarget)) restoreFocus(run);
  const priority = focusBasics ? focusTarget : null;
  pinnedEnemy = focusTarget;
  const rows=resume ? app.state.battleHistory.at(-1).rows : [];
  const animate = reduceMotion && !gameAudio.effectsActive() ? (_, resolve) => resolve() : fieldMotion.beginRound(run, report);
  const record=ledgerRecorder(run,report,animate,rows);
  const caster = planEnemySkill(run)?.caster;
  const marked = pilgrimThreat(run);
  const finished=resolvePatrolExchange(run, report, record, priority, single);
  const markActed = marked && rows.some(row => row.sourceId === marked.combatId && row.hostile);
  lastSteppedReport = single ? report : null;
  if (marked && (marked.hp <= 0) && !markActed && pilgrimsHere(run) && run.currentEnemies.some(foe => foe.hp > 0)) {
    app.state.log.push("The marked foe is down. The pilgrims are safe this round.");
  }
  settlePilgrims(run);
  if (finished) {
    if (run.focusEnemyId) run.focusBasics = false;
    focusBasics = false;
    tickPlayerStatusesAfterEnemyTurn(run);
  }
  syncLeaderHealthFromParty(run.party);
  const outgoingTotal = Object.values(report.outgoing).reduce((total, value) => total + value, 0);
  const incomingTotal = Object.values(report.incoming).reduce((total, value) => total + value, 0);
  const livingEnemies = run.currentEnemies.filter((enemy) => enemy.hp > 0);
  const livingParty = run.party.filter((member) => member.hp > 0);
  if (finished && run.glassWager === "open" && (livingParty.length < run.party.length ||
      (run.turn >= 2 && livingEnemies.some(e => e.id === "mirage-adept")))) {
    run.glassWager = "failed";
    report.highlight = "Wager lost · regular rewards only";
  }
  report.summary = `${outgoingTotal} dealt · ${incomingTotal} taken · ${livingEnemies.length} hostile${livingEnemies.length === 1 ? "" : "s"} left`;
  if (report.skillResult) report.summary += ` · ${caster ? combatantLabel(caster, run) + " · " : ""}${report.skillResult}`;
  if (report.bossResult) report.summary += ` · ${report.bossResult}`;
  if (report.highlight) report.summary += ` · ${report.highlight}`;
  if (report.focusCount) report.summary += ` · ${report.focusCount} redirected`;
  run.lastCombatReport = report;
  if (resume) app.state.battleHistory.pop();
  app.state.battleHistory=(app.state.battleHistory||[]).slice(-39);
  app.state.battleHistory.push({turn:run.turn,summary:report.summary,rows});
  run.currentEnemy = livingEnemies[0] || null;
  if (finished) {
    app.state.log.push(`Combat round ${run.turn}: ${report.summary}`);
    run.turn += 1;
  }
  const timeline = fieldMotion.read(run, performance.now());
  if (timeline) gameAudio.sound(timeline);
  if (reduceMotion) fieldMotion.clear();
  const exchange = reduceMotion ? null : timeline;
  const impact = bucket => exchange?.cues?.find(cue => cue.damage && bucket[cue.target])?.at ?? 0;
  if (outgoingTotal > dealtBefore) triggerSceneEffect("enemy-hit", outgoingTotal-dealtBefore, impact(report.outgoing));
  if (incomingTotal > takenBefore) triggerSceneEffect("player-hit", incomingTotal-takenBefore, impact(report.incoming));

  if (livingParty.length === 0) handlePatrolPartyDeath();
  else if (livingEnemies.length === 0) winPatrolEncounter(run.currentEnemies);
  else saveAndRender();
  highlightRound(run);
}

function lowestNonManaMeter(party) {
  return party.filter(h => h.hp > 0 && h.id !== "arcanist" && h.id !== PILGRIMS).sort((a, b) => a.energy - b.energy)[0];
}

function mostInjuredAlly(party) {
  return party.filter((ally) => ally.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
}

function combatWound(hero) {
  return Math.max(0, Math.min(hero.maxHp, hero.entryHp ?? hero.hp) - hero.hp);
}

function medicTreatment(party, assist = false) {
  const ally = mostInjuredAlly(party.filter(hero => {
    const wound = combatWound(hero);
    return wound > 0 && (!assist || hero.hp < hero.maxHp * .72 || wound >= hero.maxHp * .15);
  }));
  if (!ally) return null;
  const urgent = ally.hp < ally.maxHp * .72;
  return { ally, urgent, cost: urgent ? 78 : 100 };
}

function healAlly(member, ally, ratio, kitBonus = 0, bonusScale = 1) {
  if (!ally || ally.hp <= 0) return 0;
  const baseHeal = ratio ? ally.maxHp * (ratio + member.healingBonus * bonusScale) + squadBoon(ally, "potionHeal") : 0;
  const base = baseHeal + kitBonus;
  const room = member.id === "medic" ? combatWound(ally) : ally.maxHp - ally.hp;
  const heal = Math.min(room, Math.max(1, Math.round(base * getRegionalHealingMultiplier())));
  ally.hp += heal;
  return heal;
}

function strongestPatrolEnemy(enemies) {
  return enemies.reduce((best, foe) => foe.hp + foe.shield > best.hp + best.shield ? foe : best);
}

function drainEnemyCharge(enemy, amount, member, report) {
  const charged = isPatrolStrikeCharged(enemy);
  enemy.energy = Math.max(0, enemy.energy - amount);
  if (charged && enemy.hp > 0 && !isPatrolStrikeCharged(enemy)) {
    report.highlight ||= `${member.name} broke ${combatantLabel(enemy)}’s charge`;
  }
}

// Resolve again for each actor. A previous strike can kill the marked foe.
function markedEnemy(enemies) {
  return focusTarget?.hp > 0 && enemies.includes(focusTarget) ? focusTarget : null;
}

function resolveCompanionSkill(member, enemies, party, report) {
  const marked = markedEnemy(enemies);
  const combatKit = hasCombatKit(member.id);
  const spec = getSpecialization(member.id).id;
  const strike = (target, scale = 1) => {
    const raw = Math.round(rollPatrolMemberAttack(member) * scale);
    recordPatrolDamage(report.outgoing, target.combatId, applyLayeredDamage(target, raw, false, member.armorPenetration,member.id));
  };
  const standing = party.filter((ally) => ally.hp > 0);
  let heal = 0;
  let skillLabel = member.skill;
  if (member.id === "warden") {
    const shieldEnergy = getEquipmentSetBonusValue("braceFocusBonus", app.state.player, member.id) * 12;
    const base = spec === "sentinel" ? 0.75 : spec === "tempest" ? 0.25 : spec==="base" ? 0.34 : 0.42;
    const ratio = base + member.shieldBonus + (member.skillPower - 1) * 0.5;
    const allies = spec === "sentinel" ? [member] : standing;
    if (spec === "sentinel") {
      const other = standing.filter(hero => hero !== member);
      if (other.length) allies.push(mostInjuredAlly(other));
      skillLabel = other.length ? "Guard Cover · " + allies[1].name : "Guard Cover";
    }
    allies.forEach((ally) => {
      const shield = Math.max(3, Math.round(ally.maxShield * (ratio + squadBoon(ally, "braceReduction")))) + (combatKit ? 2 : 0);
      restoreCombatShield(ally, shield, report);
      gainPatrolEnergy(ally, shieldEnergy);
    });
    if (spec === "tempest") enemies.slice(0, 2).forEach((target) => strike(target));
    else strike(marked || choosePatrolTarget(enemies));
  } else if (member.id === "arcanist") {
    const power = member.skillPower * (combatKit ? 1.12 : 1);
    if (spec === "ember") {
      const target = marked || strongestPatrolEnemy(enemies);
      const exposed = getStatus(target.statuses, "vulnerable");
      strike(target, power * (exposed ? 2.25 : 1.85));
      if (exposed) report.highlight = `Ember exploited Exposure on ${combatantLabel(target)}`;
    } else if (spec === "frost") {
      // Retain the Chain Spark name used in training, orders and Assist.
      for (const hero of standing) giveBarrier(hero,.25,report);
      enemies.slice(0, 2).forEach((target) => {
        strike(target, power * 0.85);
        if (target.hp > 0) addEnemyStatus(target, "weakened", 2, 1, member.id);
      });
    } else {
      enemies.slice(0, spec==="base"?2:3).forEach((target) => strike(target, power * 1.05));
    }
  } else if (member.id === "ranger") {
    const targets = spec === "falconer" ? enemies.slice(0, 2)
      : [marked || strongestPatrolEnemy(enemies)];
    const scale = spec === "stalker" ? 1.65 : spec === "falconer" ? 0.75 : 1.12;
    targets.forEach((target) => {
      strike(target, scale * member.skillPower);
      if (target.hp <= 0) return;
      if (spec === "stalker") addEnemyStatus(target, "bleed", 3, Math.max(2, Math.round(member.attack[1] * 0.22)), member.id);
      else addEnemyStatus(target, "vulnerable", ["falconer","base"].includes(spec) ? 2 : 3, 1, member.id);
      if (combatKit) drainEnemyCharge(target, 24, member, report);
    });
  } else if (member.id === "duelist") {
    const targets = spec === "dancer" ? enemies.slice(0, 3)
      : [marked || (spec === "fencer" ? enemies.reduce((a, b) => a.energy >= b.energy ? a : b) : choosePatrolTarget(enemies))];
    targets.forEach((target) => {
      const scale = spec === "dancer" ? 0.85 : spec === "fencer" ? 1.3 : target.hp <= target.maxHp * 0.5 ? (spec==="base"?1.75:2.15) : 1.25;
      strike(target, scale * member.skillPower);
      if (spec === "fencer") drainEnemyCharge(target, 45, member, report);
    });
    if (targets.some((target) => target.hp <= 0)) {
      gainPatrolEnergy(member, (spec === "dancer" ? 10 : 0) + (combatKit ? 24 : 0));
    }
  } else if (member.id === "cantor") {
    const allies = standing.filter((ally) => ally !== member && ally.id !== "arcanist" && ally.id !== PILGRIMS).sort((a, b) => a.energy - b.energy);
    const charge = spec === "skald" ? 45 : spec === "hymnist" ? 12 : spec==="base"?18:24;
    const targets = spec === "skald" ? allies.slice(0, 1) : allies;
    targets.forEach((ally) => {
      const gained = gainPatrolEnergy(ally, charge + (combatKit ? 6 : 0));
      if (gained && ally.energy === ally.maxEnergy) {
        report.highlight ||= `${member.name} filled ${ally.name}’s ${resourceName(ally)}`;
      }
    });
    if (spec === "hymnist") {
      standing.forEach((ally) => { giveBarrier(ally,.2,report); });
    }
    strike(marked || choosePatrolTarget(enemies), spec === "skald" ? 1.55 : 1);
  } else if (member.id === "alchemist") {
    const potency = Math.max(2, Math.round((member.attack[0] + member.attack[1]) * 0.11));
    if (spec === "venom") {
      const target = marked || strongestPatrolEnemy(enemies);
      strike(target, 1.1 * member.skillPower);
      if (target.hp > 0) addEnemyStatus(target, "poison", 3, 2 * potency, member.id);
      if (combatKit) heal = healAlly(member, mostInjuredAlly(party), 0, 3);
    } else {
      if (spec === "apothecary") strike(marked || choosePatrolTarget(enemies), 0.9 * member.skillPower);
      else enemies.slice(0, spec==="base"?1:2).forEach((target) => {
        strike(target, 0.7 * member.skillPower);
        if (target.hp > 0) addEnemyStatus(target, "poison", 2, potency, member.id);
      });
      heal = healAlly(member, mostInjuredAlly(party), spec === "apothecary" ? 0.22 : 0.1, combatKit ? 3 : 0);
    }
  }
  report.skills.push({ actorId: member.id, label: heal ? `${member.skill} +${heal}` : skillLabel });
}

// A queued skill replaces this activation. Deduct only when a living actor
// begins the action. A committed windup releases on its next activation.
function takeHeroTurn(member,enemies,party,report,priority) {
  const build=heroBuild(member.id,app.state.player);
  const releasing=member.casting;
  const ordered=member.order;
  const data=availableSkill(member,ordered,app.state.player,party);
  const resting=member.cooldowns?.basic>0;
  member.order=null;
  member.casting=null;
  for(const key of Object.keys(member.cooldowns || {})) {
    if(--member.cooldowns[key]<=0) delete member.cooldowns[key];
  }
  const strike=(target,scale,pierce=false)=>{
    const raw=rollPatrolMemberAttack(member)*scale;
    recordPatrolDamage(report.outgoing,target.combatId,applyLayeredDamage(target,raw,pierce,pierce?100:member.armorPenetration,member.id));
  };
  const announce=label=>report.skills.push({actorId:member.id,label});
  if(releasing==="fire") {
    const scale=build.passive===0?3:2.6;
    enemies.forEach(e=>strike(e,scale*member.skillPower));
    member.cooldowns.fire=techniques.fire[2];
    member.spellRecovery=true;
    announce("Fireball");
    return;
  }
  if(data && ordered!=="signature"){
    const [label,cost,cd]=data;
    member.energy-=cost;
    if(ordered==="fire"){
      member.casting="fire";
      announce("Fireball · winding up");
      return;
    }
    if(cd) member.cooldowns[ordered]=cd;
    if(member.id==="arcanist") member.spellRecovery=true;
    if(member.id==="vanguard"){
      resolveAutomatedDoctrine(member,abilityDefinitions.find(a=>a.id===ordered),enemies,party,report);
      if(getSpecialization("vanguard").id==="fury")gainPatrolEnergy(member,10);
      return;
    }
    const allies=party.filter(a=>a.hp>0);
    const target=markedEnemy(enemies)||choosePatrolTarget(enemies);
    switch(ordered){
      case "barrier": allies.forEach(a=>giveBarrier(a,build.passive===1?.55:.4,report));break;
      case "brace": {
        const a=allies.reduce((a,b)=>a.shield/a.maxShield<=b.shield/b.maxShield?a:b);
        restoreCombatShield(a,Math.ceil(.6*a.maxShield),report);
        break;
      }
      case "shelter": allies.forEach(a=>restoreCombatShield(a,Math.ceil(.3*a.maxShield),report));break;
      case "mend": healAlly(member,member.id==="medic"?medicTreatment(party)?.ally:mostInjuredAlly(party),.14);break;
      case "rallying": allies.filter(a=>a!==member && a.id!=="arcanist").forEach(a=>gainPatrolEnergy(a,24));break;
      case "pierce": strike(target,1.5,true);break;
      case "fan": enemies.slice(0,member.weapon==="bow"?4:3).forEach(e=>strike(e,.9));break;
      case "drain": {
        const foe=markedEnemy(enemies)||enemies.reduce((a,b)=>a.energy>=b.energy?a:b);
        strike(foe,.8);
        drainEnemyCharge(foe,40,member,report);
        break;
      }
      case "venom": strike(target,.8);if(target.hp>0)addEnemyStatus(target, "poison", 3,Math.ceil(.22*member.attack[1]), member.id);break;
      case "weaken": strike(target,1);if(target.hp>0)addEnemyStatus(target, "weakened", 2, 1, member.id);break;
    }
    announce(label);
    return;
  }
  const assisted=!ordered && build.assist;
  const signature=member.id==="vanguard"?!build.skills.length || build.skills.some(id=>id!=="whirlwind"):build.skills.includes("signature");
  const allowSkill=!releasing && signature && (assisted || data && ordered==="signature");
  resolvePatrolPartyAction(member,enemies,party,report,priority,!!allowSkill,resting,!!releasing,assisted);
}


function basicWeaponMultiplier(weapon, resting) {
  if (weapon === "maul") return resting ? 0.65 : 2.4;
  if (weapon === "blade") return 0.92;
  if (weapon === "shield") return 0.9;
  if (weapon === "staff") return 0.75;
  if (weapon === "orb") return 0.85;
  return 1;
}

function resolvePatrolPartyAction(member, enemies, party, report, priority = null, allowSkill=true, resting=false, releasing=false, assisted=true) {
  // Mana persists between fights, including the basic action between casts.
  const mage = member.id === "arcanist";
  if (allowSkill && mage && member.energy >= 25 && !member.spellRecovery) {
    member.energy -= 25;
    member.spellRecovery = true;
    resolveCompanionSkill(member, enemies, party, report);
    return;
  }
  if (mage) member.spellRecovery = false;
  // Assist conserves Care on minor wounds. Manual orders may treat any fresh wound.
  if (allowSkill && member.id === "medic") {
    const treatment = medicTreatment(party, assisted);
    if (treatment && member.energy >= treatment.cost) {
      const { ally, urgent, cost } = treatment;
      const spec = getSpecialization(member.id).id;
      const ratio = spec === "lifebloom" ? 0.12 : spec === "surgeon" ? 0.21 : urgent ? 0.28 : 0.2;
      const patients = spec === "lifebloom" ? party.filter((hero) => hero.hp > 0 && hero.hp < hero.maxHp) : [ally];
      const heal = patients.reduce((total, hero) => total + healAlly(member, hero, ratio, hasCombatKit(member.id) ? 4 : 0, spec === "lifebloom" ? 0.25 : 1), 0);
      if (urgent && spec === "triage") restoreCombatShield(ally, Math.max(4, Math.round(ally.maxShield * 0.35)), report);
      member.energy -= cost;
      if (spec === "surgeon") {
        const recipient = ["arcanist", PILGRIMS].includes(ally.id) ? lowestNonManaMeter(party) : ally;
        gainPatrolEnergy(recipient, 32);
      }
      report.skills.push({ actorId: member.id, label: `${member.skill} +${heal}` });
      return;
    }
  } else if (allowSkill && member.id === "vanguard") {
    const { run, player } = app.state;
    const cycle = player.equippedAbilities.filter(id => id !== "whirlwind");
    const next = cycle[run.doctrineIndex % cycle.length];
    const ability = abilityDefinitions.find(a => a.id === next);
    const cost = ability?.furyCost ?? COMBAT_ENERGY_MAX;
    if (member.energy >= cost && !member.cooldowns?.[next]) {
      member.energy -= cost;
      resolveAutomatedDoctrine(member, ability, enemies, party, report);
      if (getSpecialization("vanguard").id==="fury") gainPatrolEnergy(member,10);
      if (cycle.length) run.doctrineIndex = (run.doctrineIndex + 1) % cycle.length;
      return;
    }
  } else if (allowSkill && !mage && member.energy >= COMBAT_ENERGY_MAX) {
    member.energy = 0;
    resolveCompanionSkill(member, enemies, party, report);
    return;
  }

  const stance = member.id === "vanguard" ? getSpecialization(member.id).id : null;
  const weapon=member.weapon;
  if(weapon==="maul" && !resting && !releasing){
    member.casting="basic";
    report.skills.push({actorId:member.id,label:"Great maul · winding up"});
    return;
  }
  if(weapon==="maul" && releasing) member.cooldowns.basic=1;
  const hits = stance === "fury" && weapon!=="maul" ? 2 : 1;
  const critChance = Math.min(0.65, member.criticalChance + getRunBoonValue("criticalChance"));
  let critical = false;
  let redirected = false;
  let killed = false, linedUp = false, dealt = false;
  for (let hit = 0; hit < hits; hit++) {
    const ordinary = choosePatrolTarget(enemies);
    const target = priority?.hp > 0 && enemies.includes(priority) ? priority : ordinary;
    if (!target) break;
    redirected ||= target !== ordinary;
    linedUp ||= target.hp === target.maxHp || Boolean(getStatus(target.statuses, "vulnerable"));
    const factor = basicWeaponMultiplier(weapon, resting);
    let raw = rollPatrolMemberAttack(member)*factor;
    const bonusPen=weapon==="maul" && !resting?45:weapon==="bow"?10:0;
    const splash=enemies.find(e=>e!==target && e.hp>0);
    const openingStrike = stance === "arms" && target.hp === target.maxHp;
    if (openingStrike) raw *= 1.15;
    if (hits===2) raw *= 0.55;
    if (stance === "protection") raw *= 0.85;
    if ((previewRoll ? previewRoll() : Math.random()) < critChance) {
      raw *= 1.5;
      critical = true;
      if(splash && weapon==="greatsword") recordPatrolDamage(report.outgoing,splash.combatId,applyLayeredDamage(splash,raw*.55,false,member.armorPenetration,member.id));
    }
    if (weapon === "orb") giveBarrier(member, .15, report);
    const damage = applyLayeredDamage(target, raw, false, member.armorPenetration+bonusPen,member.id);
    if (openingStrike && target.hp > 0) addEnemyStatus(target, "sundered", 2, 3, member.id);
    dealt ||= damage > 0;
    killed ||= target.hp <= 0;
    recordPatrolDamage(report.outgoing, target.combatId, damage);
  }
  if (critical) report.skills.push({ actorId: member.id, label: "Critical" });
  let baseGain = COMBAT_ENERGY_GAIN;
  switch (member.id) {
    case "vanguard": baseGain = dealt ? (stance === "fury" ? 30 : 24) : 0; break;
    case "warden": baseGain = 16; break;
    case "arcanist": baseGain = 0; break;
    case "medic": baseGain = party.some(h => h.hp > 0 && h.hp < h.maxHp) ? 28 : 16; break;
    case "ranger": baseGain = linedUp ? 30 : 18; break;
    case "duelist": baseGain = critical || killed ? 36 : 18; break;
    case "cantor": baseGain = 12; break;
    case "alchemist": baseGain = enemies.some(e => getStatus(e.statuses, "poison") || getStatus(e.statuses, "bleed")) ? 30 : 18; break;
  }
  if(weapon==="shield")restoreCombatShield(member,2,report);
  const passive=heroBuild(member.id,app.state.player).passive;
  if((["vanguard","alchemist"].includes(member.id) && passive===0 && dealt) || (member.id==="cantor" && passive===1)) baseGain+=6;
  gainPatrolEnergy(member, baseGain);
  if (redirected) report.focusCount = (report.focusCount || 0) + 1;
}

function resolveAutomatedDoctrine(member, ability, enemies, party, report) {
  const label = ability?.name || member.skill;
  const tags = new Set(ability?.tags || []);
  if (tags.has("heal") || ability?.kind === "support" && tags.has("fortify")) {
    const lowestAlly = mostInjuredAlly(party);
    const heal = healAlly(member, lowestAlly, 0.24);
    restoreCombatShield(lowestAlly, Math.max(3, Math.round(lowestAlly.maxShield * 0.3)), report);
    report.skills.push({ actorId: member.id, label: `${label} +${heal}` });
    return;
  }
  if (tags.has("mitigation") || tags.has("brace") || ability?.kind === "stance") {
    const shieldEnergy = getEquipmentSetBonusValue("braceFocusBonus", app.state.player, member.id) * 12;
    const oathguard = member.id === "vanguard" && getSpecialization(member.id).id === "protection";
    party.filter((ally) => ally.hp > 0).forEach((ally) => {
      const base = oathguard ? (ally === member ? 0.5 : 0.24) : 0.34;
      restoreCombatShield(ally, Math.max(3, Math.round(ally.maxShield * (base + member.shieldBonus + (member.skillPower - 1) * 0.5 + squadBoon(ally, "braceReduction")))), report);
      gainPatrolEnergy(ally, shieldEnergy);
    });
    report.skills.push({ actorId: member.id, label });
    return;
  }
  if (tags.has("multi-hit") || ability?.id === "whirlwind") {
    enemies.filter((enemy) => enemy.hp > 0).forEach((target) => {
      const raw = rollPatrolMemberAttack(member);
      recordPatrolDamage(report.outgoing, target.combatId, applyLayeredDamage(target, raw, false, member.armorPenetration,member.id));
    });
    report.skills.push({ actorId: member.id, label });
    return;
  }
  const target = markedEnemy(enemies) || choosePatrolTarget(enemies);
  let multiplier = ability?.id === "war-cry" ? 0.85 : Number(ability?.multiplier) || 1.72;
  if (ability?.id === "execute" && target.hp / Math.max(1, target.maxHp) <= 0.35) {
    multiplier = Math.max(multiplier, 2.35);
  }
  if (ability?.id === "reckoning") {
    const missingHp = 1 - member.hp / Math.max(1, member.maxHp);
    multiplier += missingHp * 1.15;
  }
  const base = rollPatrolMemberAttack(member);
  const critical = ability?.id === "berserk" && (previewRoll ? previewRoll() : Math.random()) <
    Math.min(.65, member.criticalChance + getRunBoonValue("criticalChance")) + .25;
  const raw = Math.round(base * multiplier * member.skillPower * (critical ? 1.5 : 1));
  const piercesGuard = ["shield-bash", "sunder"].includes(ability?.id)
    || ability?.id === "reckoning" && member.hp / Math.max(1, member.maxHp) <= 0.3;
  recordPatrolDamage(report.outgoing, target.combatId, applyLayeredDamage(target, raw, piercesGuard, member.armorPenetration,member.id));
  if (target.hp > 0 && ["shield-bash", "sunder"].includes(ability?.id)) {
    addEnemyStatus(target, "vulnerable", 3, 1, member.id);
  }
  if (target.hp > 0 && ability?.id === "rend") {
    const bleed = Math.max(2, Math.round((member.attack[0] + member.attack[1]) * 0.16));
    addEnemyStatus(target, "bleed", 3, bleed, member.id);
  }
  if (ability?.id === "sunder") {
    if (target.hp > 0) addEnemyStatus(target, "sundered", 3, 3, member.id);
  }
  if (ability?.id === "hamstring") {
    drainEnemyCharge(target, 35, member, report);
    if (target.hp > 0) {
      addEnemyStatus(target, "weakened", 2, 1, member.id);
    }
  }
  if (ability?.id === "war-cry") {
    enemies.filter((enemy) => enemy.hp > 0).forEach((enemy) => addEnemyStatus(enemy, "vulnerable", 3, 1, member.id));
    party.filter((ally) => ally.hp > 0).forEach((ally) => {
      gainPatrolEnergy(ally, 12);
    });
  }
  report.skills.push({ actorId: member.id, label:critical ? label+" · Critical" : label });
}

function applyPatrolEnemyOngoingEffects(enemies, report) {
  enemies.filter((enemy) => enemy.hp > 0).forEach((enemy) => {
    for (const id of ["vulnerable", "sundered"]) {
      const effect = getStatus(enemy.statuses, id);
      if (effect) effect.turns -= 1;
    }
    for (const id of ["bleed", "poison"]) {
      const effect = getStatus(enemy.statuses, id);
      if (!effect || enemy.hp <= 0) continue;
      const damage = applyLayeredDamage(enemy, Math.max(1, effect.potency || 1), true, 100);
      if(damage && recordingHits?.length) recordingHits.at(-1).reason=sentenceCase(id);
      recordPatrolDamage(report.outgoing, enemy.combatId, damage);
      effect.turns -= 1;
    }
    enemy.statuses = normalizeStatuses(enemy.statuses, ENEMY_STATUS_IDS);
  });
}

function getPatrolArmor(target, run = app.state.run, player = app.state.player) {
  if (target.id === PILGRIMS) return 0;
  const frail = target.id === (player.leaderId ?? defaultLeaderId) ? getStatus(run.playerStatuses, "frail")?.potency || 0 : 0;
  const protection = target.id === "vanguard" && getSpecialization("vanguard", player).id === "protection" ? 2 : 0;
  return Math.max(0, (target.armor || 0) + protection + getRunBoonValue("armor", run) - frail);
}

// One damage curve for both sides. Reductions are flat points shared by
// attackers. Penetration is personal and applies only to the remaining Armor.
function armorAfterReduction(target) {
  return Math.max(0, (target.armor || 0) - (getStatus(target.statuses, "sundered")?.potency || 0));
}

function armorMultiplier(armor, penetration = 0) {
  const effective = Math.max(0, armor) * (1 - clamp(penetration, 0, 100) / 100);
  return ARMOR_CONSTANT / (ARMOR_CONSTANT + effective);
}

function damageAfterArmor(raw, armor, penetration = 0) {
  return raw > 0 ? Math.max(1, Math.round(raw * armorMultiplier(armor, penetration))) : 0;
}

function armorPercent(armor) {
  return Math.round(100 * (1 - armorMultiplier(armor))) + "%";
}

function enemyPenetration(enemy, run) {
  return Math.max(enemy.armorPenetration || 0, run.regionId === "sunscar-wastes" ? 20 : 0,
    getActiveAstralLaw(run)?.armorPenetration || 0);
}

function isPatrolStrikeCharged(enemy) {
  return enemy.energy >= (enemy.boss ? 82 : COMBAT_ENERGY_MAX);
}

// Compute a hit before any Shield diversion or overkill cap. The preview uses
// the same rounding at each step as combat, without choosing a random target.
function patrolStrikeDamage(enemy, attack, armor, run, scale = 1) {
  let raw = isPatrolStrikeCharged(enemy) ? Math.round(attack * (enemy.boss ? 1.55 : 1 + CHARGED_STRIKE_BONUS / 100)) : attack;
  if (scale !== 1) raw = Math.max(1, Math.round(raw * scale));
  if (getStatus(enemy.statuses, "weakened")) {
    raw = Math.max(1, Math.round(raw * 0.78));
  }
  const law = getActiveAstralLaw(run);
  raw = Math.max(1, Math.round(raw * (Number(law?.enemyDamageMultiplier) || 1) * (1 + trailPace(run).danger / 100)));
  return damageAfterArmor(raw, armor, enemyPenetration(enemy, run));
}

function nextSunscarPressure(run) {
  const previousHeat = clamp(toSafeInteger(run.regionalState?.heat, 0), 0, 5);
  const heat = Math.min(5, previousHeat + 1);
  return { previousHeat, heat, scorch: Math.max(0, heat - 2) };
}

// One planned move in round two. Pick before heroes act and never replace a
// defeated caster or target. Recomputing from a save consumes no random rolls.
function planEnemySkill(run) {
  if (run.turn === 2 && run.partialRound) {
    const live=[...run.party,...run.currentEnemies];
    const opening=h=>({...h,...run.partialRound.opening.find(s=>s.key===actorKey(h))});
    const skill=planEnemySkill({...run,partialRound:null,party:run.party.map(opening),currentEnemies:run.currentEnemies.map(opening)});
    const restore=h=>live.find(a=>actorKey(a)===actorKey(h));
    return skill && {...skill,caster:restore(skill.caster),target:restore(skill.target),targets:skill.targets.map(restore)};
  }
  if (run.turn !== 2 || run.status !== "combat") return null;
  const group = enemyParties[run.regionId]?.[run.floor - 1]?.find(row => row.name === run.enemyParty);
  if (group?.opening === "ambush") return null;
  const foes = run.currentEnemies.filter(e => e.hp > 0 && !e.boss);
  const party = run.party.filter(hero => hero.hp > 0);
  if (foes.length < 2 || !party.length) return null;
  const find = (...ids) => foes.find(e => ids.includes(e.id));
  const vulnerable = [...party].sort((a,b) => a.shield - b.shield);
  const charged = [...party].sort((a,b) => b.energy - a.energy)[0];
  const plan = (caster, kind, name, target, effect, counter, targets = []) => ({
    caster, kind, name, target, effect, counter, targets,
  });
  const seer = find("frost-seer");
  const revenants = foes.filter(e => e.id === "blackice-revenant");
  if (seer && revenants.length) {
    const target = mostInjuredAlly(revenants);
    return plan(seer, "mend", "Rime Mend", target, "Heal 10% of maximum HP", "Defeat the Revenant or the Seer before the Seer acts.");
  }
  const adept = find("mirage-adept");
  if (adept) return plan(adept, "hex", "Glass Hex", vulnerable[0], "Block the first Guard or Barrier gain in round 3", "Defeat the Adept before it acts. HP healing still works.");
  const herald = find("ash-cultist", "devourer-herald", "void-illuminator");
  if (herald) {
    const ally = foes.filter(e => e !== herald).sort((a,b) => b.energy - a.energy)[0];
    return plan(herald, "rally", "Battle Cry", ally, "+24 Energy after enemy attacks", "Drain the ally’s Energy or defeat either foe.");
  }
  const thief = find("crypt-spider", "glass-scorpion", "royal-redactor");
  if (thief) return plan(thief, "drain", "Energy Siphon", charged, "Lose up to 20 Energy if HP is lost", "Protect the target’s HP or defeat the attacker before it acts.", [charged]);
  const twin = find("sand-wraith", "theorem-serpent");
  if (twin && party.length >= 2) {
    const pair = vulnerable.slice(-2);
    return plan(twin, "split", "Twin Strike", pair[0], "Two hits at 65% power, one per target", "Weaken the attacker or restore Guard to both targets.", pair);
  }
  const guard = find("gloom-knight", "whiteout-warden", "catalog-knight");
  if (guard) {
    const ally = foes.filter(e => e !== guard).sort((a,b) => a.shield - b.shield)[0];
    return plan(guard, "ward", "Shield Oath", ally, "Refill this foe’s Shield", "Finish the protected foe before the guard acts.");
  }
  const wolves = foes.filter(e => e.id === "moss-wolf");
  if (wolves.length >= 2) return plan(wolves[0], "pack", "Pack Hunt", vulnerable[0], "+25% strike power with another wolf alive", "Leave one wolf to cancel the bonus.", [vulnerable[0]]);
  return null;
}

function enemySkillPreview(skill, run, player) {
  const { caster, target, targets, kind, name, counter } = skill;
  // An ally can fall between single moves. The action then does nothing, so say so.
  const lost = !targets.length && target?.hp <= 0;
  const effect = lost ? "No effect. That target is down" : skill.effect;
  const label = actor => combatantLabel(actor, run);
  const aim = targets.length ? targets.map(label).join(" + ") : label(target);
  const hits = targets.map(hero => {
    const damage = attack => patrolStrikeDamage(caster, attack, getPatrolArmor(hero, run, player), run, skillScale(skill, run));
    return { id: hero.id, min: damage(caster.attack[0]), max: damage(caster.attack[1]) };
  });
  return { kind, lost, name, aim, effect, counter, hits, source: label(caster), ...(kind === "hex" ? { hexTarget: target.id } : {}), ...(kind === "rally" ? { fills: target.energy + 24 >= 100 } : {}) };
}

function skillScale(skill, run) {
  if (skill.kind === "split") return 0.65;
  if (skill.kind === "pack" && run.currentEnemies.some(e => e !== skill.caster && e.id === "moss-wolf" && e.hp > 0)) return 1.25;
  return 1;
}

function restoreCombatShield(ally, amount, report) {
  if (amount <= 0 || ally.shield >= ally.maxShield) return;
  // The previous round's report expires when the current round settles.
  if (!report.hexBlocked && previousHex(app.state.run) === ally.id) {
    report.hexBlocked = true;
    report.highlight ||= "Glass Hex blocked " + ally.name + "’s Guard";
    return;
  }
  ally.shield = Math.min(ally.maxShield, ally.shield + amount);
}

function resolveEnemySkill(skill, report, hpBefore) {
  const { caster, kind, name, target } = skill;
  if (caster.hp <= 0) {
    report.skillResult = name + " interrupted";
    return;
  }
  if (target.hp <= 0 && !skill.targets.length) {
    report.skillResult = name + " lost its target";
    return;
  }
  let detail = "";
  if (kind === "mend") {
    const heal = Math.min(target.maxHp - target.hp, Math.round(target.maxHp * 0.1));
    target.hp += heal;
    detail = "+" + heal + " HP";
  } else if (kind === "ward") {
    detail = "+" + (target.maxShield - target.shield) + " Shield";
    target.shield = target.maxShield;
  } else if (kind === "hex") {
    report.hexTarget = target.id;
    detail = target.name + " marked";
  } else if (kind === "rally") {
    const gain = Math.min(24, target.maxEnergy - target.energy);
    target.energy += gain;
    detail = "+" + gain + " Energy";
  } else if (kind === "drain") {
    const amount = target.hp < hpBefore ? Math.min(20, target.energy) : 0;
    target.energy -= amount;
    detail = amount ? target.name + " −" + amount + " Energy" : "resisted";
  } else if (kind === "pack" && skillScale(skill, app.state.run) === 1) {
    detail = "bonus broken";
  }
  report.skills.push({ actorId: caster.combatId, label: name });
  report.skillResult = name + (detail ? " · " + detail : "");
}


function getRoundOutlook(run = app.state.run, player = app.state.player) {
  const armorRatings = run.party.filter((ally) => ally.hp > 0).map((ally) => getPatrolArmor(ally, run, player));
  if (!armorRatings.length || !["encounter", "combat"].includes(run.status)) {
    return { enemies: [], charged: 0, maxIncoming: 0, scorch: 0 };
  }
  const planned = planEnemySkill(run);
  const mark = pilgrimMark(run);
  const enemies = getActiveCombatEnemies(run).filter((enemy) => enemy.hp > 0).map((enemy) => {
    const [low, high] = enemy.attack;
    // The squad can trigger a phase before this boss retaliates.
    const ceiling = enemy.boss && enemy.phase && !enemy.phaseTriggered
      ? bossPhaseAttack(high, enemy.phase) : high;
    if (hasActed(run,enemy)) return {id:actorKey(enemy),name:formatEnemyName(enemy),min:0,max:0,acted:true,charged:false};
    const plan = currentBossPlan(run,enemy);
    const boss = plan && previewBossMove(plan, ceiling, run, player);
    const skill = planned?.caster === enemy ? enemySkillPreview(planned, run, player) : null;
    const hits = boss?.hits || skill?.hits;
    if (enemy === mark) return { id: actorKey(enemy), name: formatEnemyName(enemy), pilgrims: true,
      min: patrolStrikeDamage(enemy, low, 0, run), max: patrolStrikeDamage(enemy, ceiling, 0, run), charged: isPatrolStrikeCharged(enemy) };
    return {
      id: enemy.combatId || enemy.id,
      name: formatEnemyName(enemy),
      ...(boss ? { boss } : {}),
      ...(skill ? { skill } : {}),
      min: hits?.length ? hits.reduce((sum, hit) => sum + hit.min, 0)
        : Math.min(...armorRatings.map((armor) => patrolStrikeDamage(enemy, low, armor, run))),
      max: hits?.length ? hits.reduce((sum, hit) => sum + hit.max, 0)
        : Math.max(...armorRatings.map((armor) => patrolStrikeDamage(enemy, ceiling, armor, run))),
      charged: isPatrolStrikeCharged(enemy),
    };
  });
  return {
    enemies,
    charged: enemies.filter((enemy) => enemy.charged).length,
    maxIncoming: enemies.reduce((total, enemy) => total + enemy.max, 0),
    scorch: enemies.length && run.regionId === "sunscar-wastes" ? nextSunscarPressure(run).scorch : 0,
  };
}

function resolvePatrolEnemyAction(enemy, party, report, plan = null, skill = null, guest = null) {
  if (enemy.boss && bossPatterns[enemy.id]) {
    const move = plan?.enemy === enemy ? plan : planBossMove(enemy, party);
    resolveBossMove(move, party, report);
    return;
  }
  const targets = skill?.targets.length ? skill.targets : [guest || party[randomBetween(0, party.length - 1)]];
  const attack = randomBetween(enemy.attack[0], enemy.attack[1]);
  const scale = skill ? skillScale(skill, app.state.run) : 1;
  const hpBefore = skill?.target.hp;
  if (isPatrolStrikeCharged(enemy)) {
    report.skills.push({ actorId: enemy.combatId, label: enemy.boss ? "Boss Strike" : "Power Strike" });
  }
  for (const target of targets) {
    if (target.hp <= 0) continue;
    if(!skill && !isPatrolStrikeCharged(enemy) && target.evasion && (previewRoll?previewRoll():Math.random())*100<target.evasion){
      report.skills.push({actorId:target.id,label:"Evaded"});
      report.highlight=target.name+" evaded "+combatantLabel(enemy);
      continue;
    }
    const raw = patrolStrikeDamage(enemy, attack, getPatrolArmor(target), app.state.run, scale);
    hitPatrolHero(target, party, report, raw);
  }
  if (skill && skill.kind !== "rally") resolveEnemySkill(skill, report, hpBefore);
  finishHostileAction(enemy);
}

function hitPatrolHero(target, party, report, raw) {
  // Oathguard spends only the Fighter's available Guard. Diverted damage
  // counts once in the round report and still breaks a flawless boss clear.
  let diverted = 0;
  const unprotected = Math.max(0, raw - (target.barrier || 0));
  if (unprotected && target.id !== "vanguard" && getSpecialization("vanguard").id === "protection") {
    const fighter = party.find((ally) => ally.id === "vanguard" && ally.hp > 0 && ally.shield > 0);
    if (fighter) {
      diverted = Math.min(fighter.shield, Math.ceil(unprotected * (target.hp < target.maxHp / 2 ? 0.4 : 0.25)));
      fighter.shield -= diverted;
      if(diverted)recordingHits?.push({target:fighter,hp:0,shield:diverted,reason:"Intercept"});
      if (diverted) gainPatrolEnergy(fighter, 6);
      recordPatrolDamage(report.incoming, fighter.id, diverted);
    }
  }
  const shieldBefore = target.shield;
  const damage = raw > diverted ? applyLayeredDamage(target, raw - diverted) : 0;
  if (target.id === "vanguard" && damage > 0 && target.hp > 0) gainPatrolEnergy(target, 6);
  if (diverted || target.shield < shieldBefore) {
    gainPatrolEnergy(party.find(h => h.id === "warden" && h.hp > 0), 6);
  }
  app.state.run.damageTaken += damage + diverted;
  if (app.state.run.currentEnemies.some((candidate) => candidate.boss) && damage + diverted > 0) {
    app.state.run.flawlessBoss = false;
  }
  recordPatrolDamage(report.incoming, target.id, damage);
}

function finishHostileAction(enemy) {
  enemy.energy = isPatrolStrikeCharged(enemy) ? 0 : Math.min(enemy.maxEnergy, enemy.energy + 18);
  const weakened = getStatus(enemy.statuses, "weakened");
  if (weakened) {
    weakened.turns -= 1;
    enemy.statuses = normalizeStatuses(enemy.statuses, ENEMY_STATUS_IDS);
  }
  enemy.intent = rollEnemyIntent(enemy, enemy.intent, app.state.run.floor);
}

function applyPatrolRegionalPressure(run, report) {
  const incomingBeforeHazard = Object.values(report.incoming).reduce((total, value) => total + value, 0);
  if (incomingBeforeHazard <= 0 || run.party.every((member) => member.hp <= 0)) {
    return;
  }
  if (run.regionId === "frostpeak-bastion") {
    const previousCold = clamp(toSafeInteger(run.regionalState?.cold, 0), 0, 4);
    run.regionalState.cold = Math.min(4, previousCold + 1);
    if (run.regionalState.cold > previousCold) {
      app.state.log.push(`Frostpeak Cold rises to ${run.regionalState.cold}/4. Healing is ${run.regionalState.cold * 10}% weaker.`);
    }
    return;
  }
  if (run.regionId !== "sunscar-wastes") {
    return;
  }
  const { previousHeat, heat, scorch } = nextSunscarPressure(run);
  run.regionalState.heat = heat;
  if (heat > previousHeat) {
    app.state.log.push(`Sunscar Heat rises to ${heat}/5. Your squad hits harder and earns more gold from kills.`);
  }
  if (!scorch) {
    return;
  }
  const bossActive = run.currentEnemies.some((enemy) => enemy.boss);
  run.party.filter((member) => member.hp > 0).forEach((member) => {
    const damage = applyLayeredDamage(member, scorch);
    recordPatrolDamage(report.incoming, member.id, damage);
    run.damageTaken += damage;
    if (bossActive && damage > 0) {
      run.flawlessBoss = false;
    }
  });
}

function choosePatrolTarget(enemies) {
  return enemies
    .filter((enemy) => enemy.hp > 0)
    .sort((a, b) => (a.hp + a.shield) / Math.max(1, a.maxHp + a.maxShield) - (b.hp + b.shield) / Math.max(1, b.maxHp + b.maxShield))[0];
}

function rollPatrolMemberAttack(member) {
  return randomBetween(member.attack[0], member.attack[1]) + Math.max(0, toSafeInteger(getRunBoonValue("attack"), 0));
}

function applyLayeredDamage(target, rawDamage, piercesGuard = false, penetration = 0, sourceId = null) {
  let damage = Math.max(1, Math.round(rawDamage));
  if (target.combatId) {
    const law = getActiveAstralLaw();
    if (target.hp / Math.max(1, target.maxHp) <= 0.35) {
      damage = Math.max(1, Math.round(damage * (1 + (app.state.player.talents.executioner || 0) * 0.15)));
    }
    damage = Math.max(1, Math.round(damage * (Number(law?.playerDamageMultiplier) || 1)));
    if (app.state.run.regionId === "sunscar-wastes") {
      const heat = clamp(toSafeInteger(app.state.run.regionalState?.heat, 0), 0, 5);
      damage = Math.max(1, Math.round(damage * (1 + heatDamageBonus(heat, sourceId))));
    }
    if (target.boss && sourceId) {
      damage = Math.max(1, Math.round(damage * (1 + getEquipmentSetBonusValue("bossDamageBonus", app.state.player, sourceId))));
    }
    if (getStatus(target.statuses, "vulnerable")) {
      damage = Math.max(1, Math.round(damage * VULNERABLE_DAMAGE_MULTIPLIER));
    }
    if (getEnemyIntent(target).tone === "guard" && !piercesGuard) {
      damage = Math.max(1, Math.round(damage * ENEMY_GUARD_REDUCTION));
    }
    damage = damageAfterArmor(damage, armorAfterReduction(target), penetration);
  }
  // Incoming hits were mitigated in patrolStrikeDamage, shared with the forecast.
  const dealt = absorbDamage(target, damage, 0, !target.combatId && piercesGuard);
  if (target.combatId) maybeTriggerBossPhase(target);
  return dealt;
}

// Environmental hazards skip Armor. Opening moves cannot kill.
function absorbDamage(target, damage, minimumHp = 0, bypassGuard = false) {
  const barrier=Math.min(target.barrier||0,damage);
  if(barrier){target.barrier-=barrier;damage-=barrier;}
  // Enemy Shield is automatic. Only heroes with Guard left roll, once per hit.
  const canBlock = damage > 0 && !target.combatId && target.shield > 0 && !bypassGuard;
  const missed = canBlock && (previewRoll ? previewRoll() : Math.random()) * 100 >= (target.blockChance ?? BASE_GUARD_CHANCE);
  const shieldDamage = missed || bypassGuard ? 0 : Math.min(Math.max(0, target.shield || 0), damage);
  target.shield = Math.max(0, (target.shield || 0) - shieldDamage);
  const hpDamage = Math.min(Math.max(0, target.hp - minimumHp), damage - shieldDamage);
  target.hp = Math.max(0, target.hp - hpDamage);
  if(hpDamage||shieldDamage||barrier)recordingHits?.push({target,hp:hpDamage,shield:shieldDamage,barrier,missed});
  return barrier + shieldDamage + hpDamage;
}

function recordPatrolDamage(bucket, actorId, damage) {
  if (!actorId || damage <= 0) {
    return;
  }
  bucket[actorId] = (bucket[actorId] || 0) + damage;
}

function syncLeaderHealthFromParty(party = app.state.run.party) {
  const leader = party[0];
  if (!leader) {
    return;
  }
  app.state.player.hp = Math.round(leader.hp / Math.max(1, leader.maxHp) * app.state.player.maxHp);
}

// The tablet settles once at the end of an encounter. It never enters the pack.
function payTablet(gold, kills) {
  if (!kills) return;
  const { run, meta } = app.state;
  meta.totalGold += gold;
  run.tabletGold = (run.tabletGold || 0) + gold;
  app.state.log.push(`Magic tablet · ${kills} slain · +${gold} gold paid to camp.`);
}

function bountyFor(enemy, run, scavengerRank) {
  return Math.ceil(
    randomBetween(enemy.gold[0], enemy.gold[1]) * (enemy.boss ? 1 : 0.62) * (run.scavenging ? 0.35 : 1) *
    (1 + scavengerRank * 0.1) * (Number(enemy.rewardMultiplier) || 1) *
    getRegionalRewardMultiplier(run) * (1 + trailPace(run).gold / 100) * bountyFactor(run)
  );
}

function creditPatrolKill(run, enemy) {
  progressAchievement("first-blood", 1);
  updateQuestProgress("kills", 1, true, { regionId: run.regionId, enemyId: enemy.id, boss: Boolean(enemy.boss) });
}

function payPartialEncounter(run) {
  if (!["combat", "encounter"].includes(run.status)) return;
  const slain = run.currentEnemies.filter(enemy => enemy.hp <= 0);
  const rank = app.state.player.talents.scavenger || 0;
  payTablet(slain.reduce((sum, enemy) => sum + bountyFor(enemy, run, rank), 0), slain.length);
  // getPatrolXp counts fallen enemies in unfinished fights separately from run.kills.
  for (const enemy of slain) {
    if (!enemy.boss) creditPatrolKill(run, enemy);
  }
}

function winPatrolEncounter(defeatedEnemies) {
  for(const member of app.state.run.party) {
    member.casting=member.order=null;
    member.cooldowns={};
    member.barrier=0;
  }
  const { run, player, meta } = app.state;
  if (run.post?.pilgrims) run.post.pilgrims.barrier = 0;
  if (!Array.isArray(defeatedEnemies) || defeatedEnemies.length === 0 || !["encounter", "combat"].includes(run.status)) {
    return;
  }
  const materials = normalizeMaterialMap({}, createCampState().pendingMaterials);
  const scavengerRank = player.talents.scavenger || 0;
  let gold = 0;
  let boss = null;
  const cull = app.state.quests.find(q => q.id === "kill-count");
  const cullInProgress = cull && !cull.completed;
  defeatedEnemies.forEach((enemy) => {
    gold += bountyFor(enemy, run, scavengerRank);

    Object.entries(enemy.materials || {}).forEach(([material, amount]) => {
      materials[material] = (materials[material] || 0) + Math.max(0, Math.ceil(amount * (enemy.boss ? 1 : 0.55)));
    });
    run.kills += 1;
    run.depthXp += run.floor - 1;
    creditPatrolKill(run, enemy);
    if (enemy.eliteTraitId) {
      meta.elitesDefeated += 1;
      progressAchievement("elite-hunter", meta.elitesDefeated, true);
      updateQuestProgress("elites", 1, true, { regionId: run.regionId, enemyId: enemy.id, eliteTraitId: enemy.eliteTraitId });
    }
    if (enemy.boss) {
      boss = enemy;
      updateQuestProgress("bosses", 1, true, { regionId: run.regionId, enemyId: enemy.id });
    }
  });
  if (run.regionId === "astral-archive") {
    const law = getActiveAstralLaw(run);
    if (law && !app.state.world.masteredLawIds.includes(law.id)) {
      app.state.world.masteredLawIds.push(law.id);
      progressAchievement("six-impossible-laws", app.state.world.masteredLawIds.length, true);
      app.state.log.push(`Law mastered: ${law.name} is added to the Frontier Codex.`);
    }
  }
  if (scavengerRank > 0) {
    const material = Object.keys(materials).find((key) => materials[key] > 0) || "iron";
    materials[material] += scavengerRank;
  }
  const hunt = huntForLevel(run);
  let wagerResult = null;
  if (hunt && run.huntMaterial === hunt.key && !boss) {
    if (hunt.group && run.glassWager) {
      wagerResult = run.glassWager === "open" ? "won" : "lost";
      run.glassWager = wagerResult === "won" ? "won" : null;
    }
    if (wagerResult !== "lost") materials[hunt.key] += hunt.amount;
  }
  const hunted = Boolean(run.huntMaterial);
  run.huntMaterial = null;
  run.floorVictories += 1;
  run.patrolWins++;
  if (run.scavenging) run.floorScavenges++;
  const foundKit = run.scavenging && !boss && scavengeKit(run, meta);
  const scavenged = run.scavenging;
  run.scavenging = false;
  const guaranteed = boss || defeatedEnemies.some(enemy => enemy.eliteTraitId) || run.floorVictories % 3 === 0;
  if (guaranteed || rollBonusMaterial(run.floor)) {
    const keys = Object.keys(materials).filter(key => materials[key] > 0);
    const bonus = keys.length ? keys[randomBetween(0, keys.length - 1)] : "iron";
    materials[bonus] += 1;
  }
  const deepFind = run.floor>=2 && run.patrolWins%(run.floor>=4?3:5)===0 && regionalIngredients[run.regionId];
  if (deepFind) materials[deepFind]=(materials[deepFind]||0)+1;
  // Put the find first in the incoming haul. Never displace an earlier reward.
  const drops = advanceMissions(run, defeatedEnemies, materials, scavenged ? "scavenge" : hunted ? "hunt" : "");
  const haul = mergeMaterials(run.pendingMaterials, deepFind ? {[deepFind]:drops[deepFind],...drops} : drops);

  if (boss) {
    const region = getRegionDefinition(run.regionId);
    const bossGold = Math.max(0, toSafeInteger(region?.bossCacheGold, BOSS_CLEAR_GOLD_BONUS));
    if (!run.bossRewardGranted) {
      gold += bossGold;
      run.bossRewardGranted = true;
    }
    run.bossDefeated = true;
    run.status = "complete";
    run.lastOutcome = `${pendingClearLabel(run.pendingClears + 1)} in ${region.name}. The bounty is safe. You lose the evidence if you run or fall.`;
    if (boss.id === "wyvern-guardian") progressAchievement("guardian-fallen", 1);
    if (boss.id === "rimebound-castellan") progressAchievement("white-siege", 1);
    if (boss.id === "gilded-devourer") progressAchievement("glass-pilgrim", 1);
    if (boss.id === "unwritten-king") progressAchievement("living-index", 1);
    if (run.flawlessBoss) progressAchievement("untouched", 1);
  } else {
    run.status = "loot";
    run.lastOutcome = `Battle won. The tablet paid ${gold} gold. Packed ${formatRunMaterials(haul.packed)}.`;
  }
  if (deepFind && haul.packed[deepFind] > ((run.post?.kind==="haul" && run.patrolWins-run.post.at===3) || (run.post?.done==="cargo" && run.post.doneAt===run.patrolWins) ? run.post.packed || 0 : 0)) {
    run.lastOutcome += " Deep find · +1 " + sentenceCase(deepFind) + ".";
    app.state.log.push("Deep find · +1 " + sentenceCase(deepFind) + " packed.");
  }
  if (foundKit) {
    run.lastOutcome += " Found a supply cache · +1 Supply Kit.";
    app.state.log.push(`Found a supply cache · +1 Supply Kit · ${run.recoveryKits}/${supplyLimit(meta)}.`);
  }
  if (haul.left) run.lastOutcome += ` Pack full · ${haul.left} materials left behind.`;
  payTablet(gold, defeatedEnemies.length);
  if (wagerResult) app.state.log.push(glassWagerReceipt(wagerResult));
  run.lastLoot = {
    ...(cullInProgress && cull.completed ? { cullComplete: true } : {}),
    foundKit,
    wagerResult,
    tabletPaid: true,
    gold,
    materials: haul.packed,
    leftBehind: haul.left,
    items: [],
    defeatedCount: defeatedEnemies.length,
    enemyNames: defeatedEnemies.map((enemy) => formatEnemyName(enemy)).slice(0, MAX_ENEMIES_PER_FIGHT),
    boss: Boolean(boss),
  };
  run.currentEnemies = [];
  run.currentEnemy = null;
  run.turn = 1;
  app.state.log.push(`The squad found ${formatRunMaterials(materials)}.`);
  if (defeatedEnemies.every(foe => foe.id === caveGoblin.id) && run.eventsResolved.includes("boulder-cave")) {
    run.status = "event";
    // Roll only once. Reopening the chest prompt cannot change the lock.
    run.currentEvent = { id: "boulder-cave", stage: "chest", trapped: Math.random() < 0.5 };
    run.lastOutcome = "The goblins fall. A copper wire runs under the lock.";
    app.state.log.push(run.lastOutcome);
  }
  triggerSceneEffect(boss ? "boss-victory" : "victory", gold, Math.max(0, (fieldMotion.read(run, performance.now())?.end || 0) - 180));
  saveAndRender();
}

function canRest(run) {
  return ["patrol", "loot", "victory"].includes(run.status) && run.party.some(hero => hero.hp > 0);
}

// A short rest helps standing heroes. A long rest revives the squad before passives apply.
function fieldRestPlan(kind, run = app.state.run) {
  if (!canRest(run) || typeof kind !== "string" || !Object.hasOwn(restCosts, kind)) return null;
  const long = kind === "long";
  const party = run.party.map(h => ({ ...h }));
  const participating = party.filter(h => long || h.hp > 0);
  const has = role => participating.some(h => h.id === role);
  const cold = Math.max(0, (run.regionalState.cold || 0) - (long ? 2 : 0) - (has("ranger") ? long ? 2 : 1 : 0));
  const cleanse = long || has("alchemist");
  const multiplier = run.regionId === "frostpeak-bastion" ? 1 - cold * 0.1 : getRegionalHealingMultiplier(run);
  const player = app.state.player;
  const baseRatio = ((long ? 0.75 : 0.12) + (has("medic") ? long ? 0.1 : 0.02 : 0)
    + (player.talents["field-medicine"] || 0) * (long ? 0.03 : 0.005));
  const meters = participating.filter(h => h.id !== "arcanist");
  const lowest = [...meters].sort((a,b) => a.energy - b.energy)[0];
  for (const h of participating) {
    const ratio = (baseRatio + calculateDerivedStats(player, h.id).intelligence * (long ? 0.005 : 0.001)) * multiplier;
    const ceiling = long ? h.maxHp : Math.ceil(h.maxHp * 0.65);
    h.hp = h.hp === 0 && has("alchemist") ? h.maxHp :
      Math.max(h.hp, Math.min(ceiling, h.hp + Math.ceil(h.maxHp * ratio - 1e-9)));
    const repair = has("warden") ? 0.19 : 0.16;
    h.shield = long ? h.maxShield : Math.min(h.maxShield, h.shield + Math.ceil(h.maxShield * repair));
    if (h.id === "arcanist") {
      if (long) h.spellRecovery = false;
      h.energy = long ? h.maxEnergy : Math.min(h.maxEnergy, h.energy + 18);
      continue;
    }
    let gain = long ? 48 : 0;
    if (h.id === "vanguard" || h.id === "ranger") gain += long ? 30 : 12;
    if (h.id === "warden" && long) gain += 25;
    if (h.id === "alchemist") gain += long ? 30 : 15;
    if (has("cantor")) gain += long ? 12 : 6;
    if (has("duelist") && h === lowest) gain += long ? 35 : 15;
    gainPatrolEnergy(h, gain, run);
  }
  // The pilgrims rest at the plain rate. Hero passives and talents are for heroes.
  const guests = pilgrimJobOpen(run) && run.post.pilgrims ? { ...run.post.pilgrims } : null;
  if (guests) {
    const limit = long ? guests.maxHp : Math.ceil(guests.maxHp * 0.65);
    guests.hp = Math.max(guests.hp, Math.min(limit, guests.hp + Math.ceil(guests.maxHp * (long ? 0.75 : 0.12) * multiplier - 1e-9)));
    guests.shield = long ? guests.maxShield : Math.min(guests.maxShield, guests.shield + Math.ceil(guests.maxShield * 0.16));
  }
  // A Warden revived by this rest participates, regardless of who prepares the next fight.
  const watch = long && has("warden");
  const changed = (watch && run.wellRested < supplyRules.duration)
    || party.some((h,i) => ["hp","shield","energy","spellRecovery"].some(key => h[key] !== run.party[i][key]))
    || Boolean(guests) && ["hp","shield"].some(key => guests[key] !== run.post.pilgrims[key])
    || Boolean(cleanse && getStatus(run.playerStatuses, "frail")) || (run.regionId === "frostpeak-bastion" && cold !== run.regionalState.cold);
  return { party, participating, guests, cold, long, watch, cleanse, cost: restCosts[kind], changed };
}

function recoverPatrolParty(kind = "short", role = null) {
  const { run } = app.state;
  const plan = fieldRestPlan(kind, run);
  if (!plan || (!plan.long && role !== null)) return false;
  const leader = plan.long ? plan.party.find(h => h.id === (role ?? plan.party[0].id)) : null;
  if (plan.long && !leader) return false;
  if (!plan.changed && (!leader || run.preparation?.role === leader.id)) return false;
  if (plan.long && !(run.recoveryKits >= 1)) return false;
  if (!spendQuestEnergy(plan.cost)) return false;
  if (plan.long) {
    run.recoveryKits--;
    // Keep any paid charges in earlier saves. Only Warden’s Watch can refresh them.
    if (plan.watch) run.wellRested = supplyRules.duration;
  }
  run.restSpent = (run.restSpent || 0) + plan.cost;
  if (leader) run.preparation = { kind, role: leader.id };
  let restored = 0;
  plan.party.forEach(({hp, shield, energy, spellRecovery}, i) => {
    restored += hp - run.party[i].hp;
    Object.assign(run.party[i], { hp, shield, energy, spellRecovery });
  });
  const relief = plan.guests ? plan.guests.hp - run.post.pilgrims.hp : 0;
  if (plan.guests) Object.assign(run.post.pilgrims, { hp: plan.guests.hp, shield: plan.guests.shield });
  if (run.regionId === "frostpeak-bastion") run.regionalState.cold = plan.cold;
  if (plan.cleanse) run.playerStatuses = run.playerStatuses.filter(s => s.id !== "frail");
  syncLeaderHealthFromParty(run.party);
  run.status = "patrol";
  run.lastLoot = null;
  run.lastOutcome = `${plan.long ? "Long" : "Short"} rest · −${plan.cost} Quest Energy · +${restored} HP` + (plan.guests ? ` · Pilgrims +${relief} HP` : "") +
    (leader ? ` · −1 Supply Kit (${run.recoveryKits} left) · ${leader.name} prepared ${campSkills[leader.id].name}.` : "") +
    (plan.watch ? ` Warden’s Watch · Party Barrier for ${run.wellRested} fights.` : "");
  app.state.log.push(run.lastOutcome);
  if (restored) triggerSceneEffect("heal", restored);
  gameAudio.sound(null, restored ? "heal" : "ward");
  saveAndRender();
  return true;
}

function restSpellReadiness(mage) {
  if (mage.hp <= 0) return "Fallen";
  const player = app.state.player;
  const equipped = heroBuild(mage.id, player).skills;
  if (!equipped.length) return "No spells equipped";
  if (mage.casting) return "Casting";
  if (mage.spellRecovery) return "Basic attack first or take a long rest to clear spell recovery.";
  const ready = equipped.map(key => availableSkill(mage, key, player)).filter(Boolean);
  if (ready.length) return "Ready · " + ready.map(data => data[0]).join(", ");
  const spells = skillBook(mage.id, player).filter(s => equipped.includes(s.id) && !mage.cooldowns?.[s.id]);
  if (!spells.length) return "Spells on cooldown";
  const [name, cost] = spells.reduce((a, b) => a.data[1] <= b.data[1] ? a : b).data;
  return `${name} needs ${cost - mage.energy} more Mana`;
}

function openRestMenu() {
  const { run } = app.state;
  if (!canRest(run)) return;
  const dialog = app.elements.restMenu;
  dialog.setAttribute("aria-label", "Make camp");
  const draw = (kind, selected) => {
    const plan = fieldRestPlan(kind);
    if (!plan) return;
    const { party, long, cost } = plan;
    const available = party.filter(h => h.hp > 0);
    const chosen = available.find(h => h.id === selected) || available[0];
    const prior = run.preparation;
    const balance = app.state.meta.questEnergy;
    const spent = trailPace(run).spent;
    const xp = getPatrolXp(run, "exit");
    const mage = party.find(h => h.id === "arcanist");
    const protection = plan.watch
      ? `Warden’s Watch · Each standing hero starts the next ${supplyRules.duration} fights with extra Barrier equal to ${Math.round(supplyRules.barrier * 100)}% of their maximum Guard, up to the cap. Refreshes without stacking.`
      : run.wellRested ? `Existing Barrier bonus · ${run.wellRested} ${run.wellRested === 1 ? "fight" : "fights"} left. Only a deployed Warden can refresh it.`
      : "Deploy a Warden to add party Barrier to long rests.";
    dialog.innerHTML = `
      <header><h2 id="restTitle">Make camp</h2><span>${balance} QE · ${run.recoveryKits} ${run.recoveryKits === 1 ? "kit" : "kits"}</span></header>
      <div class="rest-tabs">${["short", "long"].map(k => `<button type="button" data-rest="${k}" aria-pressed="${k === kind}">${k === "short" ? "Short" : "Long"} rest · ${restCosts[k]} QE${k === "long" ? " + 1 kit" : ""}</button>`).join("")}</div>
      <p>${long ? "Revive fallen allies. +75% HP, full Guard, +48 to non-Mana meters. Refill Mana, clear spell recovery and Frail, and remove 2 Cold. " + protection : "Standing heroes gain 12% HP up to 65% and 16% Guard. Long rests revive fallen allies." + (mage?.hp > 0 ? " A short rest restores up to 18 Mana but leaves spell recovery in place." : "")}</p>
      ${long && run.recoveryKits === 1 ? "<p><strong>Last kit.</strong> Rest now or save it for a later revival. Short rests cost no kits.</p>" : ""}
      <table><thead><tr><th>After rest</th><th>HP</th><th>Guard</th><th>Resource</th></tr></thead>
      <tbody>${party.map((h,i) => `<tr><th>${escapeHtml(h.role)}</th>${["hp","shield","energy"].map(key => `<td>${key === "energy" ? resourceName(h) + " " : ""}${run.party[i][key] === h[key] ? h[key] : `${run.party[i][key]} → <b>${h[key]}</b>`}</td>`).join("")}</tr>`).join("")}${plan.guests ? `<tr><th>${pilgrimTag} Pilgrims</th>${["hp","shield"].map(key => `<td>${run.post.pilgrims[key] === plan.guests[key] ? plan.guests[key] : `${run.post.pilgrims[key]} → <b>${plan.guests[key]}</b>`}</td>`).join("")}<td>–</td></tr>` : ""}</tbody></table>
      <p>${mage ? `Arcanist · <b>${escapeHtml(restSpellReadiness(mage))}</b><br>` : ""}XP per energy on Exit · ${(xp / spent).toFixed(2)} → <b>${(xp / (spent + cost)).toFixed(2)}</b></p>
      <h3>Passive bonuses</h3>
      <div class="rest-passives">${plan.participating.map(h => `<div><b>${escapeHtml(h.role)}</b> · ${campSkills[h.id][kind]}</div>`).join("")}</div>
      ${run.regionId === "frostpeak-bastion" ? `<p>Cold ${run.regionalState.cold} → ${plan.cold} before healing</p>` : ""}
      ${long ? `<h3>Choose one preparation · next fight</h3>
      ${prior ? `<p>Replaces ${campSkills[prior.role].name}.</p>` : ""}
      <div class="rest-choices">${available.map(h => `<label><input type="radio" name="restRole" value="${h.id}" ${chosen === h ? "checked" : ""}>
        <span><strong>${escapeHtml(h.role)} · ${campSkills[h.id].name}</strong>${campSkills[h.id].effect}</span></label>`).join("")}</div>` : ""}
      <footer><button type="button" data-cancel>Cancel</button><button type="button" data-confirm></button></footer>`;
    const confirm = dialog.querySelector("[data-confirm]");
    const role = () => dialog.querySelector("input:checked")?.value ?? null;
    const update = () => {
      const unchanged = !plan.changed && (!long || prior?.role === role());
      const missingKit = long && run.recoveryKits < 1;
      confirm.disabled = unchanged || missingKit || app.state.meta.questEnergy < cost;
      confirm.textContent = missingKit ? "Need 1 Supply Kit" : unchanged ? "No recovery needed" : confirm.disabled ? `Need ${cost} Quest Energy` : `Rest for ${cost} Quest Energy${long ? " + 1 kit" : ""}`;
    };
    dialog.querySelectorAll("input").forEach(input => input.onchange = update);
    dialog.querySelectorAll("[data-rest]").forEach(button => button.onclick = () => {
      draw(button.dataset.rest, role());
      dialog.querySelector("[aria-pressed=true]").focus();
    });
    dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
    confirm.onclick = () => {
      if (app.state.run === run && recoverPatrolParty(kind, role())) {
        dialog.close();
        app.elements.actionButtons.querySelector('[data-action="fieldRecover"]')?.focus();
      } else update();
    };
    dialog.refreshBalance = () => {
      dialog.querySelector("header span").textContent = `${app.state.meta.questEnergy} QE · ${run.recoveryKits} ${run.recoveryKits === 1 ? "kit" : "kits"}`;
      update();
    };
    update();
  };
  draw("short");
  dialog.showModal();
}

function applyCampOpening(run) {
  if (run.wellRested > 0) {
    run.wellRested--;
    for (const hero of patrolAllies(run)) {
      if (hero.hp > 0) hero.barrier = Math.min(hero.maxBarrier, hero.barrier + Math.ceil(hero.maxShield * supplyRules.barrier));
    }
    const source = run.party.some(h => h.id === "warden") ? "Warden’s Watch" : "Well rested";
    run.lastOutcome = [run.lastOutcome, source + " · Party Barrier."].filter(Boolean).join(" ");
  }
  const prep = run.preparation;
  if (!prep) return;
  const { role } = prep;
  const foes = run.currentEnemies;
  const leader = run.party.find(h => h.id === role);
  run.preparation = null;
  if (!leader) return;
  if (role === "warden" || role === "medic") {
    run.openingAid = prep;
  } else if (role === "vanguard") {
    const target = foes.reduce((a,b) => armorAfterReduction(a) >= armorAfterReduction(b) ? a : b);
    // Sunder and Exposed tick at the start of the heroes' turn.
    addEnemyStatus(target, "sundered", 4, 3, prep.role);
  } else if (role === "duelist") {
    addEnemyStatus(strongestPatrolEnemy(foes), "vulnerable", 4, 1, prep.role);
  } else if (role === "arcanist") {
    for (const foe of foes) foe.shield -= Math.ceil(foe.shield * 0.6);
  } else if (role === "ranger") {
    for (const foe of foes) foe.energy = Math.max(0, foe.energy - 35);
  } else if (role === "cantor") {
    for (const ally of run.party) if (ally.hp > 0) gainPatrolEnergy(ally, 30, run);
  } else if (role === "alchemist") {
    const potency = Math.max(2, Math.round((leader.attack[0] + leader.attack[1]) * 0.11));
    const ranked = [...foes].sort((a,b) => (b.hp + b.shield) - (a.hp + a.shield));
    for (const foe of ranked.slice(0, 3)) addEnemyStatus(foe, "poison", 2, potency, prep.role);
  }
  run.lastOutcome = [run.lastOutcome, campSkills[role].name + " · " + campSkills[role].effect].filter(Boolean).join(" ");
}

function resolveOpeningAid(run, report) {
  const prep = run.openingAid;
  if (!prep) return;
  run.openingAid = null;
  if (!run.party.some(h => h.hp > 0)) return;
  const survivors = patrolAllies(run).filter(h => h.hp > 0);
  if (prep.role === "warden") {
    for (const h of survivors) restoreCombatShield(h, Math.ceil(h.maxShield * 0.5), report);
  } else {
    for (const h of survivors) h.hp += Math.min(combatWound(h), Math.ceil(h.maxHp * 0.2 * getRegionalHealingMultiplier(run)));
  }
  report.highlight ||= campSkills[prep.role].name;
}

function hasPatrolProgress(run = app.state.run) {
  return run.floor > 1 || run.kills > 0 || run.eventsResolved.length > 0 ||
    run.pendingGold > 0 || run.pendingItems.length > 0 ||
    Object.values(run.pendingMaterials).some((amount) => amount > 0);
}

// Completed fights have already recorded their kills. Count slain members of an
// unfinished group from the saved enemies, so previews and settlement agree.
function getPatrolXp(run, result) {
  const partial = ["combat", "encounter"].includes(run.status)
    ? run.currentEnemies.filter(enemy => enemy.hp <= 0) : [];
  const events = run.xpEvents || 0;
  const kills = run.kills + partial.length;
  const secure = kills + 2 * events;
  const bossesDown = (run.pendingClears || 0) + Number(run.status === "complete" || partial.some(enemy => enemy.boss));
  // Keep the save counter in whole floor steps. Round once per settlement,
  // including unfinished fights, before applying the retreat penalty.
  const depth = (run.depthXp || 0) + partial.length * (run.floor - 1) + bossesDown * BOSS_KILL_XP;
  const scaled = (4 * kills + depth * (depthXpRates[run.regionId] || 1)) * powerReward(run.partyPower);
  const bonus = 4 * events + Math.round(scaled)
    + (run.glassWager === "won" ? GLASS_WAGER_XP : 0);
  return secure + (result === "defeat" ? 0 : result === "retreat" ? Math.floor(bonus / 4) : bonus);
}

function exitPatrol() {
  const { run, meta, player } = app.state;
  if (!["patrol", "loot", "victory", "event"].includes(run.status)) {
    return;
  }
  if (run.pendingClears) return completeDungeon();
  const floor = run.floor;
  if (hasPatrolProgress(run)) {
    const xp = getPatrolXp(run, "exit");
    const resolution = bankRunLoot(1);
    meta.extractions += 1;
    progressAchievement("safe-hands", meta.extractions, true);
    updateQuestProgress("extractions", 1, true, { regionId: run.regionId, floor });
    const progress = grantXp(xp);
    app.state.campHeadline = `Banked ${describePack(resolution.totals, "no loot")}${bountyReceipt(run)} · +${xp} XP${renownReceipt(run)}${pilgrimUnpaid(run)}`;
    app.state.campReport = `Safe exit from Level ${floor}${renownReceipt(run)}. ${progress} Banked ${formatResolvedLoot(resolution.kept)}.${formatInventoryOverflowSuffix(resolution)}`;
    app.state.campReport += trailReceipt(run, xp) + recordPatrol(run,xp,"Exit") + pilgrimFarewell(run, true);
    returnBoardJob(run);
  } else {
    app.state.campReport = "Patrol cancelled. The squad returned to camp without earning XP or a safe exit." + trailReceipt(run, 0);
    app.state.campHeadline = "Patrol cancelled. No rewards earned.";
  }
  app.state.log.push(app.state.campReport);
  app.state.run = createCampState();
  player.hp = player.maxHp;
  saveAndRender();
}

function runFromPatrolCombat() {
  const { run, meta, player } = app.state;
  if (!["encounter", "combat"].includes(run.status)) {
    return;
  }
  const floor = run.floor;
  const earnedXp = getPatrolXp(run, "retreat");
  payPartialEncounter(run);
  const resolution = bankRunLoot(0.3);
  meta.retreats += 1;
  const progress = earnedXp ? grantXp(earnedXp) + " " : "";
  app.state.campHeadline = `Retreated · Kept ${describePack(resolution.totals, "no loot")}${bountyReceipt(run)} · +${earnedXp} XP${renownReceipt(run)}${pilgrimUnpaid(run)}`;
  app.state.campReport = `Retreated from Level ${floor}${renownReceipt(run)}. ${progress}Recovered ${formatResolvedLoot(resolution.kept)}.${formatLostGearSuffix(resolution.lostItems)}${formatInventoryOverflowSuffix(resolution)}`;
  if (run.pendingClears) app.state.campReport += " Regional evidence lost.";
  app.state.campReport += trailReceipt(run, earnedXp) + recordPatrol(run,earnedXp,"Run") + pilgrimFarewell(run, false);
  app.state.log.push(app.state.campReport);
  app.state.run = createCampState();
  player.hp = player.maxHp;
  saveAndRender();
}

function handlePatrolPartyDeath(eventCause = "") {
  const { run, meta, player } = app.state;
  if (run.status === "dead" || run.status === "camp") return;
  const floor = run.floor;
  const xp = getPatrolXp(run, "defeat");
  if (xp) grantXp(xp);
  payPartialEncounter(run);
  const farewell = pilgrimFarewell(run, false), unpaid = pilgrimUnpaid(run);
  const before = captureRunLoot();
  const resolution = bankRunLoot(0.1);
  run.lossRecord = patrolLossRecord(run,before,resolution,xp,eventCause);
  meta.deaths += 1;
  run.status = "dead";
  run.currentEnemies = [];
  run.currentEnemy = null;
  run.lastLoot = null;
  run.lastOutcome = `Squad lost on Level ${floor}${renownReceipt(run)}. Recovery crews saved ${formatResolvedLoot(resolution.kept)}. +${xp} XP.${formatInventoryOverflowSuffix(resolution)}`;
  if (run.pendingClears) run.lastOutcome += " Regional evidence lost.";
  run.pendingClears = 0;
  run.lastOutcome += trailReceipt(run, xp) + recordPatrol(run,xp,"Defeat") + farewell;
  app.state.campReport = run.lastOutcome;
  app.state.campHeadline = `Defeat · Kept ${describePack(resolution.totals, "no loot")}${bountyReceipt(run)} · +${xp} XP${renownReceipt(run)}${unpaid}`;
  app.state.log.push(run.lastOutcome);
  player.hp = 0;
  saveAndRender();
}

function toggleEquippedAbility(abilityId) {
  const { player, run } = app.state;
  const ability = abilityDefinitions.find((entry) => entry.id === abilityId);
  if (!ability || run.status !== "camp" || player.level < ability.unlockLevel) {
    return;
  }
  const index = player.equippedAbilities.indexOf(abilityId);
  if (index >= 0) {
    player.equippedAbilities.splice(index, 1);
    app.state.log.push(`${ability.name} is removed from Automatic Techniques.`);
  } else if (player.equippedAbilities.length < MAX_EQUIPPED_ABILITIES) {
    player.equippedAbilities.push(abilityId);
    app.state.log.push(`${ability.name} is equipped for the next patrol.`);
  } else {
    return;
  }
  saveAndRender();
}

function selectRegion(regionId) {
  const region = getRegionDefinition(regionId);
  if (
    app.state.run.status !== "camp" ||
    !region ||
    !isRegionPlayable(region.id) ||
    !regionEarned(region, app.state.meta) ||
    !app.state.world.unlockedRegionIds.includes(region.id)
  ) {
    return;
  }
  app.state.world.selectedRegionId = region.id;
  dismissNewRegions(app.state.meta);
  delete app.state.run.courtRecordId;
  delete app.state.run.courtRecordGroups;
  app.state.campReport = "";
  app.state.campHeadline = "";
  app.state.log.push(`Your next patrol will head to ${region.name}.`);
  saveAndRender();
}


function getRegionDefinition(regionId) {
  return regionDefinitions.find((region) => region.id === regionId) || regionDefinitions[0] || null;
}

function isRegionPlayable(regionId) {
  return Boolean(getRegionDefinition(regionId)?.playable);
}

function borderRecords(meta) {
  return courtRecords.filter(({zone}) => zone !== "astral-archive" && meta.regionClears[zone] > 0).length;
}

function regionEarned(region, meta) {
  if (meta.renown < (region.unlockRenown || 0)) return false;
  return region.id !== "astral-archive" || meta.regionClears[region.id] > 0 || borderRecords(meta) === 3;
}

function regionRequirement(region, meta) {
  const renown = region.unlockRenown + " Renown";
  return region.id === "astral-archive" && !meta.regionClears[region.id]
    ? renown + " · " + borderRecords(meta) + "/3 border records" : renown;
}

function refreshWorldUnlocks() {
  const {world, meta} = app.state;
  const before = world.unlockedRegionIds;
  world.unlockedRegionIds = regionDefinitions.filter(zone => regionEarned(zone, meta)).map(zone => zone.id);
  const opened = world.unlockedRegionIds.filter(id => !before.includes(id));
  if (opened.length) {
    meta.newRegions = [...new Set([...(meta.newRegions || []), ...opened])];
    opened.forEach(id => app.state.log.push(`${getRegionDefinition(id).name} is now open.`));
  }
  normalizeWorldSelections(app.state);
}

function newRegionText(meta = app.state.meta) {
  return (meta.newRegions || []).map(id => getRegionDefinition(id).name + " is now open.").join(" ");
}
function dismissNewRegions(meta) { delete meta.newRegions; }
function normalizeWorldSelections(state) {
  const selectedRegion = getRegionDefinition(state.world.selectedRegionId);
  if (!selectedRegion?.playable || !state.world.unlockedRegionIds.includes(selectedRegion.id)) {
    state.world.selectedRegionId = "verdant-woods";
  }
}

function progressAchievement(achievementId, amount = 1, absolute = false) {
  const definition = achievementDefinitions.find((achievement) => achievement.id === achievementId);
  const progress = app.state.achievements[achievementId];
  if (!definition || !progress || progress.completed) {
    return false;
  }
  progress.progress = absolute
    ? Math.max(progress.progress, Math.max(0, toSafeInteger(amount, 0)))
    : progress.progress + Math.max(0, toSafeInteger(amount, 0));
  const target = Math.max(1, definition.target || 1);
  if (progress.progress < target) {
    return false;
  }
  progress.progress = target;
  progress.completed = true;
  progress.claimed = true;
  awardPatrolRenown(achievementId, definition.rewardRenown);
  refreshWorldUnlocks();
  app.state.log.push(`Chronicle complete: ${definition.name}. Gained ${definition.rewardRenown || 0} Renown.`);
  return true;
}

function attackEnemy(usePowerStrike) {
  const { run } = app.state;
  if (
    !run.currentEnemy ||
    (run.status !== "encounter" && run.status !== "combat") ||
    (usePowerStrike && run.focus < POWER_STRIKE_COST)
  ) {
    return;
  }
  run.status = "combat";
  const derived = getDerivedStats();
  let damage = randomBetween(derived.attackMin, derived.attackMax);
  let critical = false;
  if (usePowerStrike) {
    run.focus -= POWER_STRIKE_COST;
    damage = Math.round(damage * 1.2) + derived.powerBonus;
  } else {
    gainFocus(1);
    critical = Math.random() < derived.criticalChance;
    if (critical) {
      damage = Math.round(damage * 1.5);
    }
  }
  const actionName = usePowerStrike ? "Breaker" : critical ? "Critical Strike" : "Strike";
  damageEnemy(damage, {
    actionId: usePowerStrike ? "breaker" : "strike",
    actionName,
    piercesGuard: usePowerStrike,
  });
  finishPlayerAction();
}

function useAbility(abilityId) {
  const { run, player } = app.state;
  const ability = abilityDefinitions.find((entry) => entry.id === abilityId);
  if (
    !ability ||
    !run.currentEnemy ||
    !["encounter", "combat"].includes(run.status) ||
    !player.equippedAbilities.includes(ability.id) ||
    player.level < ability.unlockLevel ||
    run.focus < ability.focusCost
  ) {
    return;
  }
  run.status = "combat";
  run.focus -= ability.focusCost;
  const derived = getDerivedStats();
  const enemy = run.currentEnemy;
  const intentId = enemy.intent;
  const intent = getEnemyIntent(enemy);

  if (ability.id === "shield-bash") {
    const phaseWasTriggered = Boolean(enemy.phaseTriggered);
    const baseDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * ability.multiplier);
    damageEnemy(baseDamage, { actionId: ability.id, actionName: ability.name, piercesGuard: true });
    const triggeredPhase = !phaseWasTriggered && Boolean(enemy.phaseTriggered);
    addEnemyStatus(enemy, "vulnerable", 3, 1);
    const interrupted = intent.tone === "heavy" || ["heal", "buff", "debuff"].includes(intent.type);
    if (enemy.hp <= 0) {
      winEncounter();
      return;
    }
    if (interrupted) {
      tickEnemyStatusesAfterPlayerAction(enemy);
      run.turn += 1;
      if (!triggeredPhase) {
        enemy.intent = rollEnemyIntent(enemy, intentId, run.floor);
      }
      run.lastOutcome = triggeredPhase
        ? `${ability.name} interrupts ${intent.label}, but ${enemy.phase.name} begins. The enemy is Exposed.`
        : `${ability.name} interrupts ${intent.label}. The enemy is Exposed.`;
      app.state.log.push(run.lastOutcome);
      saveAndRender();
      return;
    }
    finishPlayerAction();
    return;
  }

  if (ability.id === "rend") {
    const baseDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * ability.multiplier);
    damageEnemy(baseDamage, { actionId: ability.id, actionName: ability.name });
    addEnemyStatus(enemy, "bleed", 3, Math.max(3, Math.round(derived.strength * 0.45)));
    app.state.log.push(`${enemy.name} begins bleeding.`);
    finishPlayerAction();
    return;
  }

  if (ability.id === "rally") {
    const heal = Math.min(
      player.maxHp - player.hp,
      Math.max(1, Math.round((12 + derived.intelligence * 2) * getRegionalHealingMultiplier(run)))
    );
    player.hp += heal;
    addPlayerStatus("fortify", 1, 1);
    run.lastPlayerAction = ability.id;
    app.state.log.push(`${ability.name} restores ${heal} HP and grants Fortify.`);
    triggerSceneEffect("heal", heal);
    finishPlayerAction();
    return;
  }

  if (ability.id === "riposte") {
    addPlayerStatus("riposte", 1, 1);
    run.lastPlayerAction = ability.id;
    app.state.log.push(`${player.name} settles into a Riposte stance.`);
    triggerSceneEffect("brace", 0);
    finishPlayerAction();
    return;
  }

  if (ability.id === "execute") {
    const healthRatio = enemy.hp / Math.max(1, enemy.maxHp);
    const multiplier = healthRatio <= 0.35 ? 2.45 : ability.multiplier;
    const baseDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * multiplier);
    damageEnemy(baseDamage, { actionId: ability.id, actionName: ability.name, piercesGuard: healthRatio <= 0.35 });
    finishPlayerAction();
    return;
  }

  if (ability.id === "war-cry") {
    addEnemyStatus(enemy, "vulnerable", 4, 1);
    gainFocus(1);
    run.lastPlayerAction = ability.id;
    app.state.log.push("War Cry keeps the foe Exposed for longer.");
    finishPlayerAction();
    return;
  }

  if (ability.id === "whirlwind") {
    for (let hit = 0; hit < ability.hits && enemy.hp > 0; hit += 1) {
      const hitDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * ability.multiplier);
      damageEnemy(hitDamage, { actionId: ability.id, actionName: `${ability.name} ${hit + 1}/${ability.hits}` });
    }
    finishPlayerAction();
    return;
  }

  if (ability.id === "aegis") {
    run.braceActive = true;
    addPlayerStatus("fortify", 2, 1);
    run.lastPlayerAction = ability.id;
    app.state.log.push(`${player.name} raises Aegis to Brace and gain Fortify.`);
    triggerSceneEffect("brace", 0);
    finishPlayerAction();
    return;
  }

  if (ability.id === "second-wind") {
    const heal = Math.min(
      player.maxHp - player.hp,
      Math.max(1, Math.round(player.maxHp * 0.28 * getRegionalHealingMultiplier(run)))
    );
    player.hp += heal;
    run.playerStatuses = run.playerStatuses.filter((status) => status.id !== "frail");
    run.lastPlayerAction = ability.id;
    app.state.log.push(`${ability.name} restores ${heal} HP and clears Frail.`);
    triggerSceneEffect("heal", heal);
    finishPlayerAction();
    return;
  }

  if (ability.id === "hamstring") {
    const baseDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * ability.multiplier);
    damageEnemy(baseDamage, { actionId: ability.id, actionName: ability.name });
    addEnemyStatus(enemy, "weakened", 3, 1);
    app.state.log.push(`${enemy.name} is Weakened. Its next attacks lose 22% power.`);
    finishPlayerAction();
    return;
  }

  if (ability.id === "sunder") {
    const baseDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * ability.multiplier);
    damageEnemy(baseDamage, { actionId: ability.id, actionName: ability.name, piercesGuard: true });
    addEnemyStatus(enemy, "sundered", 3, 3);
    addEnemyStatus(enemy, "vulnerable", 3, 1);
    app.state.log.push('Sunder reduces Armor by 3 and leaves the target Exposed for 3 turns.');
    finishPlayerAction();
    return;
  }

  if (ability.id === "reckoning") {
    const missingHealth = 1 - player.hp / Math.max(1, player.maxHp);
    const multiplier = ability.multiplier + missingHealth * 1.15;
    const baseDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * multiplier);
    damageEnemy(baseDamage, {
      actionId: ability.id,
      actionName: ability.name,
      piercesGuard: player.hp / Math.max(1, player.maxHp) <= 0.3,
    });
    finishPlayerAction();
  }
}

function damageEnemy(rawDamage, options = {}) {
  const enemy = app.state.run.currentEnemy;
  if (!enemy) {
    return 0;
  }
  const intent = getEnemyIntent(enemy);
  let damage = Math.max(1, Math.round(rawDamage));
  if (enemy.hp / Math.max(1, enemy.maxHp) <= 0.35) {
    damage = Math.max(1, Math.round(damage * (1 + (app.state.player.talents.executioner || 0) * 0.15)));
  }
  const astralLaw = getActiveAstralLaw(app.state.run);
  if (astralLaw?.playerDamageMultiplier) {
    damage = Math.max(1, Math.round(damage * astralLaw.playerDamageMultiplier));
  }
  if (app.state.run.regionId === "sunscar-wastes") {
    const heat = clamp(toSafeInteger(app.state.run.regionalState?.heat, 0), 0, 5);
    damage = Math.max(1, Math.round(damage * (1 + heatDamageBonus(heat, app.state.player.leaderId))));
  }
  if (enemy.boss) {
    damage = Math.max(1, Math.round(damage * (1 + getEquipmentSetBonusValue("bossDamageBonus"))));
  }
  if (getStatus(enemy.statuses, "vulnerable")) {
    damage = Math.round(damage * VULNERABLE_DAMAGE_MULTIPLIER);
  }
  if (intent.tone === "guard" && !options.piercesGuard) {
    damage = Math.max(1, Math.round(damage * ENEMY_GUARD_REDUCTION));
    app.state.log.push(`${enemy.name}'s guard absorbs part of the blow.`);
  }
  damage = damageAfterArmor(damage, armorAfterReduction(enemy), getDerivedStats().armorPenetration);
  enemy.hp -= damage;
  app.state.run.lastPlayerAction = options.actionId || "attack";
  app.state.run.lastDamageSource = options.actionId || "attack";
  app.state.log.push(`${options.actionName || "Attack"} hits ${enemy.name} for ${damage} damage.`);
  triggerSceneEffect("enemy-hit", damage);
  maybeTriggerBossPhase(enemy);
  return damage;
}

function bossPhaseAttack(value, phase) {
  return Math.max(1, Math.round(value * (Number(phase.attackMultiplier) || 1)));
}

function maybeTriggerBossPhase(enemy, silent = false, force = false) {
  const phase = enemy?.phase;
  if (
    !enemy?.boss ||
    !phase ||
    enemy.phaseTriggered ||
    enemy.hp <= 0 ||
    (!force && enemy.hp / Math.max(1, enemy.maxHp) > (Number(phase.threshold) || 0.5))
  ) {
    return false;
  }
  enemy.phaseTriggered = true;
  enemy.patternStep = 0;
  enemy.attack = enemy.attack.map((value) => bossPhaseAttack(value, phase));
  enemy.armor = Math.max(0, toSafeInteger(enemy.armor, 0) + Math.max(0, toSafeInteger(phase.armor, 0)));
  if (!silent) {
    enemy.intent = "enrage";
    app.state.log.push(`${combatantLabel(enemy)} enters ${phase.name || "a final phase"}. Attack +${Math.round((phase.attackMultiplier - 1) * 100)}%${phase.armor ? ` · Armor +${phase.armor}` : ""}.`);
    if (!enemy.combatId) triggerSceneEffect("boss-victory", 0);
  }
  return true;
}

function finishPlayerAction() {
  const { run } = app.state;
  const enemy = run.currentEnemy;
  if (!enemy) {
    return;
  }
  if (enemy.hp <= 0) {
    winEncounter();
    return;
  }
  tickEnemyStatusesAfterPlayerAction(enemy);
  const result = applyEnemyTurn();
  if (result === "player-dead") {
    handleDeath();
  } else if (result === "enemy-dead") {
    winEncounter();
  } else {
    run.lastOutcome = `${formatEnemyName(enemy)} still stands.`;
    saveAndRender();
  }
}

function usePotion() {
  const { player, run } = app.state;
  if (player.potions <= 0 || player.hp >= player.maxHp || (run.status !== "encounter" && run.status !== "combat")) {
    return;
  }
  const derived = getDerivedStats();
  player.potions -= 1;
  const heal = Math.min(player.maxHp - player.hp, derived.potionHeal);
  player.hp += heal;
  app.state.log.push(`You drink a potion and recover ${heal} HP.`);
  triggerSceneEffect("heal", heal);
  run.lastPlayerAction = "potion";
  tickEnemyStatusesAfterPlayerAction(run.currentEnemy);
  const result = applyEnemyTurn("The enemy completes its intent while you recover");
  if (result === "player-dead") {
    handleDeath();
  } else if (result === "enemy-dead") {
    winEncounter();
  } else {
    run.lastOutcome = `${player.name} regains footing, but the enemy used the opening.`;
    saveAndRender();
  }
}

function braceForImpact() {
  const { run } = app.state;
  if (!run.currentEnemy || (run.status !== "encounter" && run.status !== "combat")) {
    return;
  }
  run.status = "combat";
  run.braceActive = true;
  run.lastPlayerAction = "brace";
  const focusGain = 1 + getEquipmentSetBonusValue("braceFocusBonus");
  const lawFocusGain = Math.max(0, toSafeInteger(getActiveAstralLaw(run)?.focusGainBonus, 0));
  gainFocus(focusGain);
  app.state.log.push(`You brace behind your shield and gain ${focusGain + lawFocusGain} Focus.`);
  triggerSceneEffect("brace", 0);
  tickEnemyStatusesAfterPlayerAction(run.currentEnemy);
  const result = applyEnemyTurn();
  if (result === "player-dead") {
    handleDeath();
  } else if (result === "enemy-dead") {
    winEncounter();
  } else {
    run.lastOutcome = "Check the foe’s next move before you act.";
    saveAndRender();
  }
}

function applyEnemyTurn(prefix) {
  const { player, run } = app.state;
  const enemy = run.currentEnemy;
  if (!enemy) {
    return null;
  }
  const derived = getDerivedStats();
  const phaseTriggeredAtTurnStart = Boolean(enemy.phaseTriggered);
  const intentId = enemy.intent;
  const intent = getEnemyIntent(enemy);
  const intentType = intent.type || "attack";
  let totalDamage = 0;

  if (intentType === "heal") {
    const healed = Math.min(enemy.maxHp - enemy.hp, Math.max(1, Math.round(enemy.maxHp * intent.healPercent)));
    enemy.hp += healed;
    app.state.log.push(`${formatEnemyName(enemy)} uses ${intent.label} and restores ${healed} HP.`);
    triggerSceneEffect("heal", healed);
  } else if (intentType === "buff") {
    enemy.attackBuff = clamp((Number(enemy.attackBuff) || 0) + intent.attackBuff, 0, 0.6);
    app.state.log.push(`${formatEnemyName(enemy)} uses ${intent.label}. Future attacks are empowered.`);
  } else {
    const hits = intentType === "multi" ? intent.hits : 1;
    const reduction = getEffectiveArmor(derived, run);
    for (let hit = 0; hit < hits; hit += 1) {
      const empoweredMultiplier = 1 + (Number(enemy.attackBuff) || 0);
      const lawDamageMultiplier = getActiveAstralLaw(run)?.enemyDamageMultiplier || 1;
      const weakenedMultiplier = getStatus(enemy.statuses, "weakened") ? 0.78 : 1;
      const rawDamage = Math.max(
        1,
        Math.round(randomBetween(enemy.attack[0], enemy.attack[1]) * intent.multiplier * empoweredMultiplier * lawDamageMultiplier * weakenedMultiplier)
      );
      let mitigated = damageAfterArmor(rawDamage, reduction, enemyPenetration(enemy, run));
      if (run.braceActive) {
        mitigated = Math.max(1, Math.round(mitigated * (1 - getBraceReduction(run))));
      }
      if (getStatus(run.playerStatuses, "fortify")) {
        mitigated = Math.max(1, Math.round(mitigated * (1 - FORTIFY_DAMAGE_REDUCTION)));
      }
      if (getStatus(run.playerStatuses, "riposte")) {
        mitigated = Math.max(1, Math.round(mitigated * (1 - RIPOSTE_DAMAGE_REDUCTION)));
      }
      totalDamage += mitigated;
    }
    player.hp = Math.max(0, player.hp - totalDamage);
    run.damageTaken += totalDamage;
    if (run.regionId === "frostpeak-bastion" && totalDamage > 0) {
      const previousCold = run.regionalState.cold;
      run.regionalState.cold = clamp(previousCold + 1, 0, 4);
      if (run.regionalState.cold > previousCold) {
        app.state.log.push(`Frostpeak Cold rises to ${run.regionalState.cold}/4. Healing is now ${run.regionalState.cold * 10}% weaker.`);
      }
    }
    if (enemy.boss && totalDamage > 0) {
      run.flawlessBoss = false;
    }
    const braceText = run.braceActive ? " Your brace absorbs most of it." : "";
    const hitText = hits > 1 ? ` across ${hits} hits` : "";
    app.state.log.push(prefix
      ? `${prefix}: ${totalDamage} damage${hitText}.${braceText}`
      : `${formatEnemyName(enemy)} uses ${intent.label} for ${totalDamage} damage${hitText}.${braceText}`);
    triggerSceneEffect("player-hit", totalDamage);

    if (intentType === "debuff") {
      addPlayerStatus("frail", 3, 2);
      app.state.log.push(`${player.name} is Frail. Armor is reduced for two turns.`);
    }
    const eliteTrait = getEliteTrait(enemy);
    if (eliteTrait?.healOnHit && totalDamage > 0 && enemy.hp > 0) {
      const healed = Math.min(enemy.maxHp - enemy.hp, Math.max(1, Math.round(totalDamage * eliteTrait.healOnHit)));
      enemy.hp += healed;
      if (healed > 0) {
        app.state.log.push(`${formatEnemyName(enemy)} siphons ${healed} HP.`);
      }
    }
    if (getStatus(run.playerStatuses, "riposte") && player.hp > 0 && enemy.hp > 0) {
      const counterDamage = Math.round(randomBetween(derived.attackMin, derived.attackMax) * 0.68);
      damageEnemy(counterDamage, { actionId: "riposte", actionName: "Riposte", piercesGuard: true });
    }
  }

  resolveSunscarHeatAfterEnemyTurn(run, player, enemy);
  run.braceActive = false;
  run.turn += 1;
  tickPlayerStatusesAfterEnemyTurn(run);
  if (player.hp <= 0) {
    return "player-dead";
  }
  if (enemy.hp <= 0) {
    return "enemy-dead";
  }
  const bleed = getStatus(enemy.statuses, "bleed");
  if (bleed) {
    enemy.hp -= bleed.potency;
    run.lastDamageSource = "bleed";
    app.state.log.push(`${formatEnemyName(enemy)} suffers ${bleed.potency} Bleed damage.`);
    triggerSceneEffect("enemy-hit", bleed.potency);
    bleed.turns -= 1;
    enemy.statuses = enemy.statuses.filter((status) => status.turns > 0);
    if (enemy.hp <= 0) {
      return "enemy-dead";
    }
    maybeTriggerBossPhase(enemy);
  }
  if (phaseTriggeredAtTurnStart || !enemy.phaseTriggered) {
    enemy.intent = rollEnemyIntent(enemy, intentId, run.floor);
  }
  return null;
}

function resolveSunscarHeatAfterEnemyTurn(run, player, enemy) {
  if (run.regionId !== "sunscar-wastes") {
    return 0;
  }
  const previousHeat = clamp(toSafeInteger(run.regionalState?.heat, 0), 0, 5);
  if (run.braceActive) {
    run.regionalState.heat = Math.max(0, previousHeat - 1);
    if (run.regionalState.heat < previousHeat) {
      app.state.log.push(`You brace against the heat. Heat falls to ${run.regionalState.heat}/5.`);
    } else {
      app.state.log.push("Your brace keeps the desert Heat from rising.");
    }
    return 0;
  }
  run.regionalState.heat = Math.min(5, previousHeat + 1);
  if (run.regionalState.heat > previousHeat) {
    app.state.log.push(`Sunscar Heat rises to ${run.regionalState.heat}/5. You hit harder and earn more gold from kills.`);
  }
  if (run.regionalState.heat < 3 || player.hp <= 0) {
    return 0;
  }
  const scorchDamage = run.regionalState.heat - 2;
  player.hp = Math.max(0, player.hp - scorchDamage);
  run.damageTaken += scorchDamage;
  if (enemy.boss) {
    run.flawlessBoss = false;
  }
  app.state.log.push(`The glass desert Scorches ${player.name} for ${scorchDamage} damage. Brace to vent Heat.`);
  triggerSceneEffect("player-hit", scorchDamage);
  return scorchDamage;
}

function gainFocus(amount) {
  const lawBonus = amount > 0 ? Math.max(0, toSafeInteger(getActiveAstralLaw(app.state.run)?.focusGainBonus, 0)) : 0;
  app.state.run.focus = clamp(app.state.run.focus + amount + lawBonus, 0, MAX_FOCUS);
}

function gainPatrolEnergy(member, amount, run = app.state.run) {
  if (!member || member.id === "arcanist" || member.id === PILGRIMS || amount <= 0) {
    return 0;
  }
  const before = clamp(toSafeInteger(member.energy, 0), 0, member.maxEnergy);
  const lawBonus = Math.max(0, toSafeInteger(getActiveAstralLaw(run)?.focusGainBonus, 0)) * 12;
  member.energy = Math.min(member.maxEnergy, before + amount + lawBonus);
  return member.energy - before;
}

function getStatus(statuses, id) {
  return Array.isArray(statuses) ? statuses.find((status) => status.id === id && status.turns > 0) : null;
}

function addEnemyStatus(enemy, id, turns, potency = 1, sourceId = app.state.player.leaderId) {
  enemy.statuses = normalizeStatuses(enemy.statuses, ENEMY_STATUS_IDS);
  addOrRefreshStatus(
    enemy.statuses,
    id,
    turns + getAstralStatusDurationBonus() + (sourceId ? getEquipmentSetBonusValue("statusDurationBonus", app.state.player, sourceId) : 0),
    potency
  );
}

function addPlayerStatus(id, turns, potency = 1) {
  const statuses = app.state.run.playerStatuses;
  const equipmentBonus = id === "frail" ? 0 : getEquipmentSetBonusValue("statusDurationBonus");
  addOrRefreshStatus(statuses, id, turns + getAstralStatusDurationBonus() + equipmentBonus, potency);
}

function addOrRefreshStatus(statuses, id, turns, potency) {
  const existing = getStatus(statuses, id);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    existing.potency = Math.max(existing.potency, potency);
    return;
  }
  statuses.push({ id, turns, potency });
}

function tickEnemyStatusesAfterPlayerAction(enemy) {
  enemy.statuses
    .filter((status) => status.id !== "bleed")
    .forEach((status) => { status.turns -= 1; });
  enemy.statuses = normalizeStatuses(enemy.statuses, ENEMY_STATUS_IDS);
}

function tickPlayerStatusesAfterEnemyTurn(run) {
  run.playerStatuses.forEach((status) => {
    status.turns -= 1;
  });
  run.playerStatuses = normalizeStatuses(run.playerStatuses, PLAYER_STATUS_IDS);
}

function getRunBoonValue(key, run = app.state.run) {
  return run.boons.reduce((total, boonId) => {
    const boon = boonDefinitions.find((entry) => entry.id === boonId);
    return total + (Number(boon?.[key]) || 0);
  }, 0);
}

function getActiveAstralLaw(run = app.state.run) {
  if (run?.regionId !== "astral-archive") {
    return null;
  }
  return astralLawDefinitions.find((law) => law.id === run.regionalState?.lawId) || null;
}

function getAstralStatusDurationBonus(run = app.state.run) {
  return Math.max(0, toSafeInteger(getActiveAstralLaw(run)?.statusDurationBonus, 0));
}

function setAstralLaw(run, lawId, announce = true) {
  if (run.regionId !== "astral-archive" || !astralLawDefinitions.some((law) => law.id === lawId)) {
    return null;
  }
  run.regionalState.lawId = lawId;
  const law = getActiveAstralLaw(run);
  if (announce && law) {
    app.state.log.push(`${law.name} takes hold: ${law.description.replaceAll("Focus", "Energy")}`);
  }
  return law;
}

function rerollAstralLaw(run = app.state.run, announce = true) {
  if (run.regionId !== "astral-archive" || astralLawDefinitions.length === 0) {
    return null;
  }
  const alternatives = astralLawDefinitions.filter((law) => law.id !== run.regionalState?.lawId);
  const pool = alternatives.length > 0 ? alternatives : astralLawDefinitions;
  return setAstralLaw(run, pool[randomBetween(0, pool.length - 1)].id, announce);
}

function getRegionalHealingMultiplier(run = app.state.run) {
  if (run.regionId === "frostpeak-bastion") {
    return 1 - clamp(toSafeInteger(run.regionalState?.cold, 0), 0, 4) * 0.1;
  }
  if (run.regionId === "astral-archive") {
    return Number(getActiveAstralLaw(run)?.healingMultiplier) || 1;
  }
  return 1;
}

function getRegionalRewardMultiplier(run = app.state.run) {
  if (run.regionId === "sunscar-wastes") {
    return 1 + clamp(toSafeInteger(run.regionalState?.heat, 0), 0, 5) * 0.05;
  }
  return 1;
}

function getEffectiveArmor(derived, run = app.state.run) {
  const frail = getStatus(run.playerStatuses, "frail");
  return Math.max(0, derived.armor - (frail?.potency || 0));
}

function getBraceReduction() {
  return clamp(
    BRACE_DAMAGE_REDUCTION + getRunBoonValue("braceReduction") + (app.state.player.talents.warden || 0) * 0.05,
    0,
    0.82
  );
}

function getEliteTrait(enemy) {
  return eliteTraitDefinitions.find((trait) => trait.id === enemy?.eliteTraitId) || null;
}

function formatEnemyName(enemy) {
  const trait = getEliteTrait(enemy);
  return trait ? `${trait.name} ${enemy.name}` : enemy.name;
}

function renderStatusBadges(statuses = [], effectIds = [], eliteMode = false) {
  const statusNames = {
    bleed: "Bleeding",
    poison: "Poisoned",
    vulnerable: "Exposed",
    weakened: "Weakened",
    fortify: "Fortified",
    riposte: "Riposte",
    sundered: "Sundered",
    frail: "Frail",
  };
  const statusDescriptions = {
    bleed: "Takes damage at the start of each round",
    poison: "Takes damage at the start of each round",
    vulnerable: "Takes 25% more damage",
    fortify: "Takes 28% less damage",
    riposte: "Reduces the next hit and counters",
    sundered: "Armor reduced for all attackers",
    frail: "Armor is reduced",
  };
  const badges = normalizeStatuses(statuses).map((status) => {
    const potency = ["bleed", "poison", "frail", "sundered"].includes(status.id) && status.potency ? ` ${status.potency}` : "";
    const label = `${statusNames[status.id] || sentenceCase(status.id)}${potency} · ${status.turns}t`;
    return `<span class="effect-chip status-effect" title="${statusDescriptions[status.id] || "Timed combat effect"}">${label}</span>`;
  });
  effectIds.forEach((effectId) => {
    const effect = eliteMode
      ? eliteTraitDefinitions.find((entry) => entry.id === effectId)
      : boonDefinitions.find((entry) => entry.id === effectId);
    if (effect) {
      badges.unshift(`<span class="effect-chip ${eliteMode ? "elite-effect" : "boon-effect"}" title="${effect.description}">${effect.name}</span>`);
    }
  });
  return badges.join("");
}

function discoverEnemy(enemy) {
  if (!enemy) {
    return;
  }
  const enemyId = enemy.id || enemy.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!app.state.world.discoveredEnemyIds.includes(enemyId)) {
    app.state.world.discoveredEnemyIds.push(enemyId);
  }
}

function retreatFromDungeon() {
  const { run, meta, player } = app.state;
  if (!["event", "encounter", "combat"].includes(run.status)) {
    return;
  }
  const floor = run.floor;
  const resolution = bankRunLoot(0.3);
  meta.retreats += 1;
  grantXp(Math.floor((35 + floor * 10) * 0.5));
  app.state.log.push(
    `You retreat from floor ${floor} and recover ${formatResolvedLoot(resolution.kept)}.${formatLostGearSuffix(resolution.lostItems)}${formatInventoryOverflowSuffix(resolution)}`
  );
  app.state.campReport = `Retreated from Level ${floor}. Recovered ${formatResolvedLoot(resolution.kept)}.${formatLostGearSuffix(resolution.lostItems)}${formatInventoryOverflowSuffix(resolution)}`;
  app.state.run = createCampState();
  player.hp = player.maxHp;
  saveAndRender();
}

function pushDeeper() {
  const { run, meta } = app.state;
  const bossFloor = getRegionDepthCount(run.regionId);
  if (run.status !== "victory" || run.floor >= bossFloor) {
    return;
  }
  run.floor += 1;
  meta.bestFloor = Math.max(meta.bestFloor, run.floor);
  meta.regionBestDepths[run.regionId] = Math.max(meta.regionBestDepths[run.regionId] || 0, run.floor);
  updateQuestProgress("floor", run.floor);
  run.focus = Math.max(1, run.focus);
  run.braceActive = false;
  run.turn = 1;
  run.currentEnemy = null;
  if (run.regionId === "sunscar-wastes" && run.regionalState.heat > 0) {
    run.regionalState.heat -= 1;
    app.state.log.push(`A cool wind brings Heat down to ${run.regionalState.heat}/5.`);
  }
  if (run.regionId === "astral-archive") {
    rerollAstralLaw(run);
  }
  if (
    run.floor < bossFloor &&
    expeditionEventDefinitions.length > 0 &&
    Math.random() < (getRegionDefinition(run.regionId)?.eventChance ?? EXPEDITION_EVENT_CHANCE)
  ) {
    run.currentEvent = rollExpeditionEvent(run);
    run.status = "event";
    const event = getCurrentEventDefinition();
    run.lastOutcome = `Patrol Event · ${event.name} on the way to Level ${run.floor}.`;
  } else {
    startFloorEncounter(run);
  }
  app.state.log.push(run.lastOutcome);
  saveAndRender();
}

function canUseSpecialist(event, run, player) {
  const role = event.specialist;
  const kit = fieldKitDefinitions[role]?.[0];
  return Boolean(kit && player.partyIds?.includes(role) && player.fieldKits?.[role] === kit.id &&
    run.floor >= 1 && run.floor < getRegionDepthCount(run.regionId) &&
    run.party.some((member) => member.id === role && member.hp > 0));
}

function fieldForgePrice(player = app.state.player) {
  return 28 + 6 * (player.level - 1);
}

function caveChest() {
  return {
    id: "boulder-cave", name: "The wired chest",
    text: "A copper wire runs from the lock into a crack in the lid. Anything you take goes in your pack.",
    choices: [
      { id: "pick", label: "Pick the lock", detail: "A Ranger with Lockpicks can safely pack 120 gold and up to 6 Iron.", effects: { lockpicks: true } },
      { id: "smash", label: "Smash the lock", detail: "There’s a 50% chance of 45 gold and up to 2 Iron. Otherwise the trap costs each standing hero 20% of max HP, down to 1 HP.", effects: {} },
      { id: "abandon", label: "Leave the chest", detail: "Walk away without risking the trap.", effects: {} }
    ]
  };
}

function finishCave(run, message) {
  run.currentEvent = null;
  run.status = "patrol";
  run.lastOutcome = message;
  app.state.log.push(message);
  saveAndRender();
}

function resolveCaveChest(run, choice) {
  if (choice === "abandon") return finishCave(run, "The chest stays shut. You follow the cart tracks back to the road.");
  if (choice === "smash" && run.currentEvent.trapped) {
    for (const hero of run.party) {
      if (hero.hp > 0) hero.hp = Math.max(1, hero.hp - Math.ceil(hero.maxHp * 0.2));
    }
    syncLeaderHealthFromParty(run.party);
    return finishCave(run, "The wire snaps. Darts wound the squad. The goblins’ purse falls down a shaft.");
  }
  const gold = choice === "pick" ? 120 : 45;
  const iron = choice === "pick" ? 6 : 2;
  const before = run.pendingMaterials.iron;
  run.pendingGold += gold;
  mergeMaterials(run.pendingMaterials, { iron });
  finishCave(run, `You packed ${gold} gold and ${run.pendingMaterials.iron - before} Iron from the chest. Choose Exit Patrol to bring it home.`);
}

function rollExpeditionEvent(run, specialist = false) {
  const eligible = specialist
    ? specialistEventDefinitions.filter((event) => canUseSpecialist(event, run, app.state.player))
    : expeditionEventDefinitions.filter((event) => !event.scheduled && !event.specialist &&
        (!event.regionId || event.regionId === run.regionId) &&
        (event.id !== "boulder-cave" || (run.party.length && !run.eventsResolved.includes(event.id))) &&
        event.choices.some(choice => choice.id !== "leave" && canPayForChoice(choice, run)));
  if (eligible.length === 0) return null;
  const unvisited = eligible.filter((event) => !run.eventsResolved.includes(event.id));
  const pool = unvisited.length > 0 ? unvisited : eligible;
  const event = pool[randomBetween(0, pool.length - 1)];
  return event ? { id: event.id } : null;
}

function getCurrentEventDefinition() {
  const { run, player } = app.state;
  if (run.scavenging && run.currentEvent?.id === "scout-tracks") return scoutingOpportunity(run);
  if (run.currentEvent?.id === "boulder-cave" && run.currentEvent.stage === "chest") return caveChest();
  const event = expeditionEventDefinitions.find((entry) => entry.id === run.currentEvent?.id);
  if (event?.scheduled) return nextJobStop(run) === event ? missionDiscovery(event, run) : null;
  if (!event?.specialist) return event || null;
  if (!canUseSpecialist(event, run, player)) return null;
  return { ...event, text: personalizeDiscoveryText(event.text, player) };
}

// Also passed directly to Array.find and Array.filter by patrol policies.
function canResolveEventChoice(choice) {
  return canPayForChoice(choice, app.state.run);
}

function canPayForChoice(choice, run) {
  if (choice.fullPack) return false;
  const effects = choice.effects || {};
  if (effects.healPercent && run.party.length && run.party[0].hp <= 0) return false;
  if (effects.strength && !run.party.some(h => h.hp > 0 && h.id === "vanguard" && h.attack[1] + getRunBoonValue("attack", run) >= effects.strength)) return false;
  if (effects.mana && !run.party.some(h => h.hp > 0 && h.id === "arcanist" && h.energy >= effects.mana)) return false;
  if (effects.lockpicks && !(run.party.some(h => h.id === "ranger" && h.hp > 0) &&
      app.state.player.level >= 3 && app.state.player.training?.ranger?.charm === "lockpicks")) return false;
  if (effects.fieldForge && (run.pendingGold < fieldForgePrice() || run.boons.includes(effects.boon))) return false;
  const availableRecovery = run.party.length > 0 ? run.recoveryKits : app.state.player.potions;
  if ((effects.potion || 0) < 0 && availableRecovery < Math.abs(effects.potion)) {
    return false;
  }
  if ((effects.pendingGold || 0) < 0 && run.pendingGold < Math.abs(effects.pendingGold)) {
    return false;
  }
  return true;
}

function resolveExpeditionEvent(eventId, choiceId, selectedLawId = null) {
  const { run, player, meta, world } = app.state;
  const patrolPartyActive = Array.isArray(run.party) && run.party.length > 0;
  const leader = patrolPartyActive ? run.party[0] : player;
  const event = getCurrentEventDefinition();
  const choice = event?.choices.find((entry) => entry.id === choiceId);
  const awaitingLawChoice = Boolean(run.currentEvent?.choosingLaw);
  if (
    run.status !== "event" ||
    event?.id !== eventId ||
    !choice ||
    !canResolveEventChoice(choice) ||
    (awaitingLawChoice && run.currentEvent.pendingChoiceId !== choiceId) ||
    (selectedLawId && !astralLawDefinitions.some((law) => law.id === selectedLawId))
  ) {
    return;
  }
  if (event.id === "boulder-cave") {
    if (run.currentEvent.stage === "chest") return resolveCaveChest(run, choice.id);
    if (!patrolPartyActive || run.eventsResolved.includes(event.id)) return;
  }
  if ((choice.id === "dress" && [boardTrail.id, "scout-tracks"].includes(event.id)) || (roadStops.some(stop => stop.id === event.id) && choice.id === "pass")) dressFieldWound(run);
  if (event.id === "scout-tracks") {
    startScavengeFight(run, choiceId === "ambush");
    return;
  }
  const copy = getPatrolEventChoiceCopy(choice);
  const effects = choice.effects || {};
  if (effects.lawChoice && run.regionId === "astral-archive" && !selectedLawId) {
    run.currentEvent = { id: event.id, choosingLaw: true, pendingChoiceId: choice.id };
    run.lastOutcome = "Six Laws fill the margins of the page. Choose a different Law for this level.";
    app.state.log.push(run.lastOutcome);
    saveAndRender();
    return;
  }
  if (effects.healPercent && leader.hp > 0) {
    const restored = Math.max(1, Math.round(leader.maxHp * effects.healPercent * getRegionalHealingMultiplier(run)));
    leader.hp = Math.min(leader.maxHp, leader.hp + restored);
  }
  if (effects.damagePercent) {
    absorbDamage(leader, Math.max(1, Math.round(leader.maxHp * effects.damagePercent)));
  }
  if (effects.damage) {
    absorbDamage(leader, effects.damage);
  }
  if (effects.mana) run.party.find(h => h.id === "arcanist").energy -= effects.mana;
  if (effects.fieldForge) run.pendingGold -= fieldForgePrice(player);
  if (effects.pendingGold) {
    const eventGold = getDiscoveryGold(effects.pendingGold, player);
    run.pendingGold = Math.max(0, run.pendingGold + eventGold);
  }
  if (effects.potion) {
    if (patrolPartyActive) {
      run.recoveryKits = clamp(run.recoveryKits + effects.potion, 0, supplyLimit(app.state.meta));
    } else {
      player.potions = clamp(player.potions + effects.potion, 0, 2);
    }
  }
  if (effects.materials) {
    mergeMaterials(run.pendingMaterials, effects.materials);
  }
  if (effects.focus) {
    if (patrolPartyActive) {
      gainPatrolEnergy(leader, effects.focus * COMBAT_ENERGY_GAIN, run);
    } else {
      gainFocus(effects.focus);
    }
  }
  if (effects.setFocus !== undefined) {
    if (patrolPartyActive) {
      const value = Math.round(clamp(effects.setFocus, 0, MAX_FOCUS) / MAX_FOCUS * leader.maxEnergy);
      leader.energy = leader.id === "arcanist" ? Math.min(value, leader.energy) : value;
    } else {
      run.focus = clamp(effects.setFocus, 0, MAX_FOCUS);
    }
  }
  if (effects.boon) {
    addRunBoon(effects.boon);
  }
  if (Array.isArray(effects.boons)) {
    effects.boons.forEach(addRunBoon);
  }
  if (effects.lawReroll && run.regionId === "astral-archive") {
    rerollAstralLaw(run);
  }
  if (effects.lawChoice && selectedLawId && run.regionId === "astral-archive") {
    setAstralLaw(run, selectedLawId);
  }
  if (effects.cleansePlayerStatuses) {
    run.playerStatuses = run.playerStatuses.filter((status) => !HOSTILE_PLAYER_STATUS_IDS.has(status.id));
  }
  if (effects.coldDelta && run.regionId === "frostpeak-bastion") {
    run.regionalState.cold = clamp(run.regionalState.cold + effects.coldDelta, 0, 4);
  }
  if (effects.heatDelta && run.regionId === "sunscar-wastes") {
    run.regionalState.heat = clamp(run.regionalState.heat + effects.heatDelta, 0, 5);
  }
  if (effects.playerStatus) {
    addPlayerStatus(effects.playerStatus.id, effects.playerStatus.turns, effects.playerStatus.potency);
  }
  if (effects.eliteChance) {
    run.eliteChanceBonus = clamp(run.eliteChanceBonus + effects.eliteChance, 0, 0.5);
  }
  if (effects.renown) {
    awardPatrolRenown(event.id, effects.renown);
  }
  if (!run.eventsResolved.includes(event.id)) {
    run.eventsResolved.push(event.id);
  }
  if (!world.discoveredEventIds.includes(event.id)) {
    world.discoveredEventIds.push(event.id);
  }
  if (patrolPartyActive) {
    run.xpEvents += 1;
    run.depthXp += run.floor - 1;
  }
  meta.eventsResolved += 1;
  progressAchievement("wayfarer", world.discoveredEventIds.length, true);
  updateQuestProgress("events", 1, true, { regionId: run.regionId, eventId: event.id });
  app.state.log.push(`${event.name}: ${copy.label}. ${copy.detail}`);
  run.currentEvent = null;
  if (event.scheduled) return startMissionFight(run, event, choice);
  if (event.id === "boulder-cave") {
    if (choice.id === "outside") return finishCave(run, "You gather a few coins outside and return to the road. " + copy.detail);
    spawnPatrolEncounter(run, caveGuard.roster.length, false, { group: caveGuard });
    return;
  }
  if (patrolPartyActive) {
    if (run.party.every((member) => member.hp <= 0)) {
      handlePatrolPartyDeath(event.name + " claimed the last standing hero when the party chose “" + copy.label + "”.");
      return;
    }
    syncLeaderHealthFromParty(run.party);
    const opening = event.specialist ? { role: event.specialist, charged: effects.charged } : null;
    spawnPatrolEncounter(run, null, false, opening);
    return;
  }
  if (player.hp <= 0) {
    handleDeath();
    return;
  }
  startFloorEncounter(run);
  run.lastOutcome = `Beyond ${event.name}, ${formatEnemyName(run.currentEnemy)} blocks the way.`;
  saveAndRender();
}

function addRunBoon(boonId) {
  if (boonDefinitions.some((boon) => boon.id === boonId) && !app.state.run.boons.includes(boonId)) {
    app.state.run.boons.push(boonId);
  }
}

function startFloorEncounter(run) {
  run.currentEvent = null;
  run.currentEnemy = rollEnemy(run.floor, run);
  run.status = "encounter";
  run.lastOutcome = `You descend to floor ${run.floor}. ${formatEnemyName(run.currentEnemy)} blocks the path.`;
  discoverEnemy(run.currentEnemy);
}

function extractLoot() {
  const { run, meta, player } = app.state;
  if (run.status !== "victory") {
    return;
  }
  const floor = run.floor;
  const resolution = bankRunLoot();
  meta.extractions += 1;
  progressAchievement("safe-hands", meta.extractions, true);
  updateQuestProgress("extractions", 1, true, { regionId: run.regionId, floor });
  grantXp(35 + floor * 10);
  app.state.log.push(`You extract successfully from floor ${floor} with ${formatResolvedLoot(resolution.kept)}.${formatInventoryOverflowSuffix(resolution)}`);
  app.state.campReport = `Patrol exited from Level ${floor}. Banked ${formatResolvedLoot(resolution.kept)}.${formatInventoryOverflowSuffix(resolution)}`;
  app.state.run = createCampState();
  player.hp = player.maxHp;
  saveAndRender();
}

function pendingClearLabel(count) {
  return count + (count === 1 ? " boss group defeated" : " boss groups defeated");
}

function continueAfterBoss() {
  const { run } = app.state;
  if (run.status !== "complete" || run.floor !== getRegionDepthCount(run.regionId) || !run.bossRewardGranted) return;
  run.pendingClears = (run.pendingClears || 0) + 1;
  run.peakLevel=run.floor;
  run.bossDefeated = run.bossRewardGranted = false;
  // Backtrack without generating descent rewards or resetting the patrol budget.
  run.floor--;
  run.floorPatrols = run.floorVictories = run.floorScavenges = run.stepsSinceEncounter = 0;
  run.status = "patrol";
  run.lastLoot = null;
  run.enemyParty = null;
  run.lastOutcome = `Level ${run.floor} · ${pendingClearLabel(run.pendingClears)}. Win here to find the boss again.`;
  app.state.log.push(run.lastOutcome);
  saveAndRender();
}

function completeDungeon() {
  const { run, meta, player } = app.state;
  const immediate = run.status === "complete";
  if (!immediate && !(run.pendingClears && ["patrol", "loot", "victory", "event"].includes(run.status))) return;
  const groups = (run.pendingClears || 0) + Number(immediate);
  const floor = getRegionDepthCount(run.regionId);
  const regionId = run.regionId;
  const xp = getPatrolXp(run, "clear");
  const region = getRegionDefinition(regionId);
  const regionTier = Math.max(1, regionDefinitions.findIndex((entry) => entry.id === regionId) + 1);
  const resolution = bankRunLoot();
  meta.extractions += 1;
  const first = !meta.regionClears[regionId];
  meta.victories += groups;
  meta.regionClears[regionId] = (meta.regionClears[regionId] || 0) + groups;
  const clearRenown = regionTier * groups;
  meta.renown += clearRenown;
  refreshWorldUnlocks();
  progressAchievement("safe-hands", meta.extractions, true);
  updateQuestProgress("clears", groups, true, { regionId, floor });
  const progress = grantXp(xp);
  const outcome = groups === 1 ? "Boss defeated" : pendingClearLabel(groups);
  app.state.campHeadline = `${outcome} · ${describePack(resolution.totals)}${bountyReceipt(run)} · +${xp} XP${renownReceipt(run, clearRenown)}${pilgrimUnpaid(run)}`;
  app.state.campReport = `${region.name} · ${outcome}${renownReceipt(run, clearRenown)}. ${progress} Banked ${formatResolvedLoot(resolution.kept)}.${formatInventoryOverflowSuffix(resolution)}`;
  app.state.campReport += trailReceipt(run, xp) + recordPatrol(run,xp,"Victory",groups) + pilgrimFarewell(run, true);
  returnBoardJob(run);
  app.state.log.push(app.state.campReport);
  app.state.run = createCampState();
  if (first) {
    app.state.run.courtRecordId = regionId;
    app.state.run.courtRecordGroups = groups;
  }
  player.hp = player.maxHp;
  saveAndRender();
}

function recoverAtCamp() {
  const { player } = app.state;
  app.state.run = createCampState();
  player.hp = player.maxHp;
  player.potions = 2;
  app.state.log.push("The recovery crew brought your party back to Ridge Camp. Everyone is ready to travel again.");
  saveAndRender();
}

function handleDeath() {
  const { run, meta, player } = app.state;
  const floor = run.floor;
  const resolution = bankRunLoot(0.1);
  meta.deaths += 1;
  app.state.log.push(
    `${player.name} falls on floor ${floor}. The recovery party saves ${formatResolvedLoot(resolution.kept)}.${formatLostGearSuffix(resolution.lostItems)}${formatInventoryOverflowSuffix(resolution)}`
  );
  run.status = "dead";
  run.lastOutcome = `Defeat. Recovered ${formatResolvedLoot(resolution.kept)}.${formatInventoryOverflowSuffix(resolution)}`;
  run.currentEnemy = null;
  player.hp = 0;
  saveAndRender();
}

function winEncounter() {
  const { run, player, meta } = app.state;
  const enemy = run.currentEnemy;
  const eliteTrait = getEliteTrait(enemy);
  if (
    eliteTrait?.deathBurst &&
    !["breaker", "execute"].includes(run.lastDamageSource)
  ) {
    const burstDamage = eliteTrait.deathBurst;
    player.hp = Math.max(0, player.hp - burstDamage);
    run.damageTaken += burstDamage;
    app.state.log.push(`${formatEnemyName(enemy)} detonates for ${burstDamage} damage. Breaker or Execute would have prevented it.`);
    triggerSceneEffect("player-hit", burstDamage);
    if (player.hp <= 0) {
      handleDeath();
      return;
    }
  }
  const scavengerRank = app.state.player.talents.scavenger;
  const goldGain = Math.ceil(
    randomBetween(enemy.gold[0], enemy.gold[1]) *
    (1 + scavengerRank * 0.1) *
    (Number(enemy.rewardMultiplier) || 1) *
    getRegionalRewardMultiplier(run) * bountyFactor(run)
  );
  payTablet(goldGain, 1);
  collectMaterials(enemy.materials);
  if (scavengerRank > 0) {
    const bonusKey = ["hide", "iron", "fang", "ember"].find((key) => enemy.materials[key] > 0) || "iron";
    mergeMaterials(run.pendingMaterials, { [bonusKey]: scavengerRank });
  }
  run.kills += 1;
  run.depthXp += run.floor - 1;
  progressAchievement("first-blood", 1);
  if (run.regionId === "astral-archive") {
    const lawId = getActiveAstralLaw(run)?.id;
    if (lawId && !app.state.world.masteredLawIds.includes(lawId)) {
      app.state.world.masteredLawIds.push(lawId);
      progressAchievement("six-impossible-laws", app.state.world.masteredLawIds.length, true);
      app.state.log.push(`Law mastered: ${getActiveAstralLaw(run).name} is added to the Frontier Codex.`);
    }
  }
  if (eliteTrait) {
    meta.elitesDefeated += 1;
    progressAchievement("elite-hunter", meta.elitesDefeated, true);
    updateQuestProgress("elites", 1, true, { regionId: run.regionId, enemyId: enemy.id, eliteTraitId: enemy.eliteTraitId });
  }
  updateQuestProgress("kills", 1, true, { regionId: run.regionId, enemyId: enemy.id, boss: Boolean(enemy.boss) });
  if (enemy.boss) {
    updateQuestProgress("bosses", 1, true, { regionId: run.regionId, enemyId: enemy.id });
  }
  app.state.log.push(`${formatEnemyName(enemy)} falls. Materials packed for the forge.`);

  triggerSceneEffect(enemy.boss ? "boss-victory" : "victory", goldGain);
  run.currentEnemy = null;
  run.braceActive = false;
  if (enemy.boss) {
    const region = getRegionDefinition(run.regionId);
    const bossCacheGold = Math.max(
      0,
      toSafeInteger(region?.bossCacheGold, BOSS_CLEAR_GOLD_BONUS)
    );
    if (enemy.id === "wyvern-guardian") {
      progressAchievement("guardian-fallen", 1);
    } else if (enemy.id === "rimebound-castellan") {
      progressAchievement("white-siege", 1);
    } else if (enemy.id === "gilded-devourer") {
      progressAchievement("glass-pilgrim", 1);
    } else if (enemy.id === "unwritten-king") {
      progressAchievement("living-index", 1);
    }
    if (run.flawlessBoss) {
      progressAchievement("untouched", 1);
    }
    if (!run.bossRewardGranted) {
      app.state.meta.totalGold += bossCacheGold;
      run.tabletGold += bossCacheGold;
      run.bossRewardGranted = true;
    }
    run.status = "complete";
    run.lastOutcome = `${region?.name || "Dungeon"} conquered. Tablet paid a ${bossCacheGold} gold bonus.`;
    app.state.log.push(run.lastOutcome);

  } else {
    run.status = "victory";
    run.lastOutcome = "Floor cleared. Extract now, or push for better rewards.";
  }
  saveAndRender();
}

function reportCampAction(message) {
  app.state.log.push(message);
  if (sidebarOpen) {
    app.elements.drawerFeedback.textContent = message;
    app.elements.drawerFeedback.hidden = false;
  }
}

function equipItem(instanceId, heroId = app.state.player.leaderId) {
  const { player, run } = app.state;
  if (run.status !== "camp") return false;
  const index = player.inventory.findIndex(item => item.instanceId === instanceId);
  if (!canWear(player.inventory[index], heroId, player)) return false;
  if (!player.equipmentByHero) personalGear(player);
  const [item] = player.inventory.splice(index, 1);
  const equipment = equipmentForHero(player, heroId);
  const replaced = equipment[item.slot];
  item.ownerId = heroId;
  equipment[item.slot] = item;
  player.inventory.push(replaced);
  salvageArmedItemId = null;
  reportCampAction(`Equipped ${item.name} for ${rosterName(heroId, player)}. ${replaced.name} returned to inventory.`);
  syncDerivedStats({ preserveHealthRatio: true, previousMaxHp: player.maxHp });
  saveAndRender();
  return true;
}

function salvageItem(instanceId) {
  if (app.state.run.status !== "camp") {
    return;
  }
  const { inventory, stashMaterials } = app.state.player;
  const index = inventory.findIndex((item) => item.instanceId === instanceId);
  if (index === -1) {
    salvageArmedItemId = null;
    return;
  }
  if (inventory[index].reforge) {
    reportCampAction("Finish choosing a bonus in the Forge before you salvage gear.");
    return;
  }
  if (salvageArmedItemId !== instanceId) {
    salvageArmedItemId = instanceId;
    renderInventory();
    return;
  }
  const item = inventory.splice(index, 1)[0];
  const reward = getSalvageReward(item);
  app.state.meta.totalGold += reward.gold;
  mergeMaterials(stashMaterials, reward.materials);
  salvageArmedItemId = null;
  reportCampAction(`${item.name} salvaged for ${formatSalvageReward(reward)}.`);
  saveAndRender();
}

function craftItem(recipeId, heroId = app.state.player.leaderId, wear = false) {
  const { player } = app.state;
  if (!gearRecipients(player).includes(heroId)) return;
  const recipe = craftingRecipes.find((entry) => entry.id === recipeId);
  if (
    !recipe ||
    app.state.run.status !== "camp" ||
    app.state.player.inventory.length >= MAX_INVENTORY_ITEMS ||
    (recipe.unlockRegionId && !app.state.world.unlockedRegionIds.includes(recipe.unlockRegionId)) ||
    app.state.meta.renown < (recipe.unlockRenown || 0) ||
    !hasRecipeMaterials(recipe) ||
    app.state.meta.totalGold < recipe.costGold
  ) {
    return;
  }
  app.state.meta.totalGold -= recipe.costGold;
  spendMaterials(recipe.materials);
  const goal = app.state.meta.upgradeGoal;
  if (goal?.kind === "recipe" && goal.id === recipeId && goal.heroId === heroId) delete app.state.meta.upgradeGoal;
  const template = lootTable.find(item => item.id === recipe.createItemId);
  const item = createItem(recipe.createItemId, {
    rollAffixes: rarityOrder.indexOf(template.rarity) >= 2, floor: Math.max(1, rarityOrder.indexOf(template.rarity) * 2),
  });
  item.ownerId = heroId;
  addInventoryItems([item], "Crafted gear");
  app.state.meta.itemsCrafted += 1;
  progressAchievement("master-smith", app.state.meta.itemsCrafted, true);
  reportCampAction(`Crafted ${item.name} for ${rosterName(heroId, player)}. ${compareToEquipped(item, heroId) > 0 ? "Choose Equip to wear it." : "Find it in Equipment."}`);
  updateQuestProgress("crafts", 1, true, { regionId: recipe.unlockRegionId || "verdant-woods", recipeId: recipe.id, itemId: recipe.createItemId });
  if (wear && compareToEquipped(item, heroId) > 0 && equipItem(item.instanceId, heroId) !== false) {
    reportCampAction(`Crafted ${item.name}. ${rosterName(heroId, player)} is wearing it. The old gear is in Equipment.`);
  }
  saveAndRender();
  return item;
}

function upgradeTalent(talentId) {
  const talent = talentDefinitions.find((entry) => entry.id === talentId);
  if (!talent || app.state.run.status !== "camp" || app.state.player.talentPoints <= 0) {
    return;
  }
  const currentRank = app.state.player.talents[talentId] || 0;
  if (currentRank >= talent.maxRank) {
    return;
  }
  app.state.player.talents[talentId] = currentRank + 1;
  app.state.player.talentPoints -= 1;
  reportCampAction(`${talent.name} rises to rank ${currentRank + 1}.`);
  saveAndRender();
}

function claimQuest(questId) {
  const quest = app.state.quests.find((entry) => entry.id === questId);
  if (app.state.run.status !== "camp" || !quest || !isQuestUnlocked(quest) || !quest.completed || quest.claimed) {
    return;
  }
  quest.claimed = true;
  app.state.meta.totalGold += Math.max(0, toSafeInteger(quest.rewardGold, 0));
  mergeMaterials(app.state.player.stashMaterials, quest.rewardMaterials || {});
  if (quest.rewardRenown) {
    app.state.meta.renown += Math.max(0, toSafeInteger(quest.rewardRenown, 0));
    refreshWorldUnlocks();
  }
  const lesson=questId==="kill-count" && !app.state.meta.upgrades.secondBunk
    ? ` You have ${app.state.meta.totalGold} gold. Compare gear at the Blacksmith or save ${campImprovements.secondBunk[3]+CONTRACT_PRICE} for a bunk and a hire.` : "";
  reportCampAction(`Rewards claimed for ${quest.name}.${lesson}`);
  saveAndRender();
}

function isQuestUnlocked(quest) {
  return (
    app.state.meta.renown >= (quest.unlockRenown || 0) &&
    (!quest.unlockRegionId || app.state.world.unlockedRegionIds.includes(quest.unlockRegionId))
  );
}

function questMatchesContext(quest, context) {
  return (
    (!quest.regionId || quest.regionId === context.regionId) &&
    (!quest.enemyId || quest.enemyId === context.enemyId) &&
    (!quest.eventId || quest.eventId === context.eventId) &&
    (!quest.recipeId || quest.recipeId === context.recipeId) &&
    (!quest.itemId || quest.itemId === context.itemId)
  );
}

function updateQuestProgress(type, value, additive = false, context = {}) {
  app.state.quests.forEach((quest) => {
    const tracksLifetimeProgress = quest.id === "elite-contract";
    if (
      quest.type !== type ||
      quest.completed ||
      (!tracksLifetimeProgress && !isQuestUnlocked(quest)) ||
      !questMatchesContext(quest, context)
    ) {
      return;
    }
    quest.progress = additive ? quest.progress + value : Math.max(quest.progress, value);
    if (quest.progress >= quest.target) {
      quest.progress = quest.target;
      quest.completed = true;
      app.state.log.push(`Quest complete: ${quest.name}. Open the Journal at camp to claim your reward.`);
    }
  });
}

function levelCost(player) {
  return XP_PER_LEVEL * player.level;
}

function grantXp(amount) {
  app.state.meta.totalXp += amount;
  const { player } = app.state;
  const initialLevel = player.level;
  player.xp += amount;
  while (player.level < 99 && player.xp >= levelCost(player)) {
    player.xp -= levelCost(player);
    player.level += 1;
    player.talentPoints += 1;
    if(player.level===2) {
      if(player.equippedAbilities.length<4 && !player.equippedAbilities.includes("whirlwind"))player.equippedAbilities.push("whirlwind");
      for(const [id,school] of Object.entries(skillSchools)){
        const build=heroBuild(id,player);
        if(!build.skills.includes(school[0])) build.skills.push(school[0]);
        player.training[id]=build;
      }
      app.state.log.push("New skills equipped. Visit the Training Hall to choose a passive for each hero.");
    }
    if(player.level===PATH_LEVEL)app.state.log.push("Class paths unlocked. Visit the Barracks to specialize your heroes.");
    app.state.log.push(`The Company reached level ${player.level}. You earned 1 talent point.`);
  }
  if (player.level === 99) player.xp = 0;
  const levels = player.level - initialLevel;
  if (levels > 0) {
    syncDerivedStats();
    player.hp = player.maxHp;
    app.state.log.push("Each level adds 1 Strength, 1 Vitality and 8 max HP. You return to camp at full HP.");
  }
  return `+${amount} XP.` + (levels > 0 ? ` Reached level ${player.level} and gained ${levels} talent point${levels === 1 ? "" : "s"}.` : "");
}

function hasRecipeMaterials(recipe) {
  return Object.entries(recipe.materials).every(([key, value]) => app.state.player.stashMaterials[key] >= value);
}

function spendMaterials(cost) {
  Object.entries(cost).forEach(([key, value]) => {
    app.state.player.stashMaterials[key] -= value;
  });
}

function collectMaterials(materials) {
  return mergeMaterials(app.state.run.pendingMaterials, materials);
}

function captureRunLoot() {
  const { run } = app.state;
  return {
    gold: run.pendingGold,
    materials: { ...run.pendingMaterials },
    items: [...run.pendingItems],
  };
}

function retainedPatrolLoot(retainedRatio) {
  const loot = captureRunLoot();
  loot.gold = Math.floor(loot.gold * retainedRatio);
  Object.keys(loot.materials).forEach((key) => {
    loot.materials[key] = Math.floor(loot.materials[key] * retainedRatio);
  });
  if (retainedRatio < 1) {
    const keepCount = retainedRatio <= 0.1 ? 0 : Math.ceil(loot.items.length * retainedRatio);
    loot.items = loot.items
      .sort((left, right) => itemRetentionValue(right) - itemRetentionValue(left))
      .slice(0, keepCount);
  }
  return loot;
}

function applyRunRetention(retainedRatio) {
  const { run } = app.state;
  const retained = retainedPatrolLoot(retainedRatio);
  run.pendingGold = retained.gold;
  run.pendingMaterials = retained.materials;
  run.pendingItems = retained.items;
}

function bankRunLoot(retainedRatio = 1) {
  const before = captureRunLoot();
  applyRunRetention(retainedRatio);
  const retained = captureRunLoot();
  const keptIds = new Set(retained.items.map((item) => item.instanceId));
  const lostItems = before.items.filter((item) => !keptIds.has(item.instanceId));
  app.state.meta.totalGold += retained.gold;
  mergeMaterials(app.state.player.stashMaterials, retained.materials);
  const inventoryResult = addInventoryItems(retained.items, "Patrol pack overflow");
  const kept = { ...retained, items: inventoryResult.stored };
  const totals = { ...kept, gold: kept.gold + inventoryResult.salvage.gold, materials: { ...kept.materials } };
  mergeMaterials(totals.materials, inventoryResult.salvage.materials);
  app.state.run.pendingGold = 0;
  app.state.run.pendingMaterials = { ...createCampState().pendingMaterials };
  app.state.run.pendingItems = [];
  return { kept, totals, lostItems, inventoryOverflow: inventoryResult.overflow, overflowSalvage: inventoryResult.salvage };
}

function addInventoryItems(items, sourceLabel = "Reward") {
  const inventory = app.state.player.inventory;
  const candidates = (Array.isArray(items) ? items : []).filter(Boolean);
  const available = Math.max(0, MAX_INVENTORY_ITEMS - inventory.length);
  const valueOrdered = candidates.length > available
    ? [...candidates].sort((left, right) => itemRetentionValue(right) - itemRetentionValue(left))
    : candidates;
  const stored = valueOrdered.slice(0, available);
  const overflow = valueOrdered.slice(available);
  inventory.push(...stored);
  stored.forEach(registerBankedItem);

  const salvage = {
    gold: 0,
    materials: Object.fromEntries(Object.keys(app.state.player.stashMaterials).map((key) => [key, 0])),
  };
  overflow.forEach((item) => {
    discoverItem(item);
    const reward = getSalvageReward(item);
    salvage.gold += reward.gold;
    mergeMaterials(salvage.materials, reward.materials);
  });
  if (overflow.length > 0) {
    app.state.meta.totalGold += salvage.gold;
    mergeMaterials(app.state.player.stashMaterials, salvage.materials);
    app.state.log.push(
      `${sourceLabel}: inventory limit reached, so ${overflow.length} gear ${overflow.length === 1 ? "piece was" : "pieces were"} auto-salvaged for ${formatSalvageReward(salvage)}.`
    );
  }
  return { stored, overflow, salvage };
}

function mergeMaterials(target, source) {
  const inPack = target === app.state.run.pendingMaterials;
  const packed = inPack ? fitMaterials(source || {}) : source || {};
  for (const [key, amount] of Object.entries(packed)) {
    target[key] = (target[key] || 0) + amount;
  }
  const left = inPack ? materialLoad(source || {}) - materialLoad(packed) : 0;
  if (left) app.state.log.push(`Your pack is full. You left ${left} materials behind. Use Exit Patrol to bring the rest home.`);
  return {packed, left};
}

function getSalvageReward(item) {
  if (item.inherited) return { gold: 0, materials: {} };
  const value = salvageValues[item.rarity] || salvageValues.Common;
  const primaryMaterial = {
    weapon: "iron",
    armor: "hide",
    trinket: "fang",
  }[item.slot];
  const materials = { hide: 0, iron: 0, fang: 0, ember: value.ember };
  materials[primaryMaterial] += value.materials;
  return {
    gold: value.gold,
    materials,
  };
}

function formatSalvageReward(reward) {
  const materials = formatRunMaterials(reward.materials);
  return `${reward.gold} Gold${materials === "None" ? "" : ` + ${materials}`}`;
}

// The rarity weight already prices the guaranteed weapon penetration tier.
function itemRetentionValue(item) {
  return (
    item.attack +
    item.vitality +
    item.agility +
    item.intelligence +
    rarityOrder.indexOf(item.rarity) * 2
  );
}

function syncDerivedStats(options = {}) {
  const { player } = app.state;
  const derived = getDerivedStats();
  const previousMaxHp = Math.max(1, options.previousMaxHp || player.maxHp || derived.maxHp);
  if (options.preserveHealthRatio) {
    player.hp = Math.round((player.hp / previousMaxHp) * derived.maxHp);
  }
  player.maxHp = derived.maxHp;
  player.hp = clamp(toSafeInteger(player.hp, player.maxHp), 0, player.maxHp);
}

function getDerivedStats() {
  const derived = calculateDerivedStats(app.state.player);
  const potionHeal = Math.max(
    1,
    Math.round((derived.potionHeal + getRunBoonValue("potionHeal")) * getRegionalHealingMultiplier())
  );
  return {
    ...derived,
    attackMin: derived.attackMin + getRunBoonValue("attack"),
    attackMax: derived.attackMax + getRunBoonValue("attack"),
    armor: derived.armor + getRunBoonValue("armor"),
    criticalChance: Math.min(derived.criticalChance + getRunBoonValue("criticalChance"), 0.5),
    potionHeal,
  };
}

function calculateDerivedStats(player, id = player.leaderId) {
  const equipment = equipmentForHero(player, id);
  const setBonuses = getEquipmentSetBonuses(player, id);
  const bonus = equipmentSlots.reduce(
    (acc, slot) => {
      const item = equipment[slot];
      acc.attack += item.attack;
      acc.vitality += item.vitality;
      acc.agility += item.agility;
      acc.intelligence += item.intelligence;
      return acc;
    },
    { attack: 0, vitality: 0, agility: 0, intelligence: 0 }
  );
  const earnedLevels = Math.max(0, player.level - 1);
  const strength = player.baseStats.strength + earnedLevels * LEVEL_STRENGTH_GROWTH;
  const vitality = player.baseStats.vitality + earnedLevels * LEVEL_VITALITY_GROWTH + bonus.vitality + (setBonuses.vitality || 0);
  const agility = player.baseStats.agility + bonus.agility + (setBonuses.agility || 0);
  const intelligence = player.baseStats.intelligence + bonus.intelligence + (setBonuses.intelligence || 0);
  const brutalityBonus = player.talents.brutality * 2;
  const maxHp = 42 + vitality * 2 + earnedLevels * LEVEL_HP_GROWTH;
  return {
    strength,
    vitality,
    agility,
    intelligence,
    maxHp,
    armorPenetration: equipment.weapon.armorPenetration || 0,
    armor: Math.floor(vitality / 4) + player.talents.bulwark + (setBonuses.armor || 0),
    criticalChance: Math.min(0.08 + agility * 0.012 + (player.talents.precision || 0) * 0.04 + (setBonuses.criticalChance || 0), 0.5),
    potionHeal: POTION_HEAL + intelligence * 2 + (player.talents["field-medicine"] || 0) * 4 + (setBonuses.potionHeal || 0),
    powerBonus: POWER_STRIKE_BONUS + intelligence,
    attackMin: 4 + Math.floor(strength / 2) + bonus.attack + brutalityBonus + (setBonuses.attack || 0),
    attackMax: 8 + strength + bonus.attack + brutalityBonus + (setBonuses.attack || 0),
  };
}

function getEquipmentSetForItem(itemOrId) {
  const itemId = typeof itemOrId === "string" ? itemOrId : itemOrId?.id;
  return equipmentSetDefinitions.find((set) => set.itemIds.includes(itemId)) || null;
}

function getActiveEquipmentSets(player = app.state.player, id = player.leaderId) {
  const equipment = equipmentForHero(player, id);
  const equippedIds = new Set(equipmentSlots.map((slot) => equipment?.[slot]?.id).filter(Boolean));
  return equipmentSetDefinitions.map((set) => {
    const pieces = set.itemIds.reduce((count, itemId) => count + Number(equippedIds.has(itemId)), 0);
    return {
      ...set,
      pieces,
      activeBonuses: set.bonuses.filter((bonus) => pieces >= bonus.pieces),
    };
  });
}

function getEquipmentSetBonuses(player = app.state.player, id = player.leaderId) {
  return getActiveEquipmentSets(player, id).reduce((totals, set) => {
    set.activeBonuses.forEach((bonus) => {
      Object.entries(bonus).forEach(([key, value]) => {
        if (key !== "pieces" && key !== "description" && typeof value === "number") {
          totals[key] = (totals[key] || 0) + value;
        }
      });
    });
    return totals;
  }, {});
}

function getEquipmentSetBonusValue(key, player = app.state.player, id = player.leaderId) {
  return Number(getEquipmentSetBonuses(player, id)[key]) || 0;
}

function syncPlayerState(state) {
  const derived = calculateDerivedStats(state.player);
  state.player.maxHp = derived.maxHp;
  state.player.hp = state.run?.status === "camp" ? derived.maxHp : clamp(toSafeInteger(state.player.hp, derived.maxHp), 0, derived.maxHp);
}

function normalizeItem(item, expectedSlot) {
  if (!item || typeof item !== "object") {
    return null;
  }
  const template = lootTable.find((entry) => entry.id === item.id);
  if (!template || item.slot !== template.slot || (expectedSlot && item.slot !== expectedSlot)) {
    return null;
  }
  if (typeof item.instanceId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(item.instanceId)) {
    return null;
  }
  const validAffixIds = new Set(affixDefinitions.map((affix) => affix.id));
  const affixIds = Array.isArray(item.affixIds)
    ? [...new Set(item.affixIds)].filter((id) => validAffixIds.has(id)).slice(0, 3)
    : [];
  const normalized = buildItemInstance(
    template,
    item.instanceId,
    affixIds,
    clamp(toSafeInteger(item.itemLevel, 1), 1, 99),
    ["Rare", "Epic"].includes(template.rarity) ? clamp(toSafeInteger(item.temper, 0), 0, MAX_TEMPER) : 0
  );
  if (item.ownerId != null) {
    if (!partyRoleById.has(item.ownerId)) throw new Error("Unknown gear owner.");
    normalized.ownerId = item.ownerId;
  }
  if (item.inherited === true) normalized.inherited = true;
  const offer = item.reforge;
  if (reforgeCost(normalized) && affixIds.includes(offer?.original) &&
      Array.isArray(offer.options) && offer.options.length === 2 && new Set(offer.options).size === 2 &&
      offer.options.every(id => validAffixIds.has(id) && !affixIds.includes(id))) {
    normalized.reforge = { original: offer.original, options: [...offer.options] };
  }
  return normalized;
}

function validateTraining(errors) {
  const text = value => typeof value === "string" && value.trim().length > 0;
  const level = value => Number.isInteger(value) && value >= 1 && value <= 99;
  const uniqueList = list => Array.isArray(list) && list.length > 0 && new Set(list).size === list.length;

  // Whirlwind uses the Fighter's ability ID and the spin technique's cost.
  for (const [id, unlock] of [["berserk", 1], ["shield-bash", 1], ["whirlwind", 2]]) {
    if (!abilityDefinitions.some(a => a.id === id && a.unlockLevel === unlock)) {
      errors.push(`Fighter needs ${id} at level ${unlock}.`);
    }
  }
  for (const ability of abilityDefinitions) {
    if (!text(ability.name) || !level(ability.unlockLevel)) errors.push(`Invalid Fighter skill ${ability.id}.`);
  }
  if (techniques.spin?.[3] !== 2) errors.push("Whirlwind needs the level 2 spin technique.");
  for (const [id, entry] of Object.entries(techniques)) {
    // The save reader supports two subsequent activations of cooldown.
    const [name, cost, cooldown, unlock, effect] = Array.isArray(entry) ? entry : [];
    if (!text(name) || !text(effect) || !level(unlock) || !Number.isInteger(cost) || cost < 0 ||
        cost > COMBAT_ENERGY_MAX || !Number.isInteger(cooldown) || cooldown < 0 || cooldown > 2) {
      errors.push(`Invalid technique ${id}. Check name, cost, cooldown, unlock and effect.`);
    }
  }
  for (const id of Object.keys(skillSchools)) {
    if (id === "vanguard" || !partyRoleById.has(id)) errors.push(`Unknown skill school ${id}.`);
  }
  for (const {id, skill} of partyRoleTemplates) {
    if (!text(skill)) errors.push(`Missing signature skill for ${id}.`);
    if (id !== "vanguard") {
      const school = skillSchools[id];
      if (!uniqueList(school) || school.length !== schoolUnlockLevels.length) {
        errors.push(`Skill school ${id} needs ${schoolUnlockLevels.length} distinct techniques.`);
      } else {
        for (const key of school) {
          if (key === "spin" || !Object.hasOwn(techniques, key)) errors.push(`Skill school ${id} references unknown technique ${key}.`);
        }
      }
    }
    const training = trainedRoles[id];
    const [speed, weapons, armor] = Array.isArray(training) ? training : [];
    if (!Number.isInteger(speed) || speed <= 0 || !uniqueList(weapons) || !uniqueList(armor)) {
      errors.push(`Invalid initiative or equipment choices for ${id}.`);
    } else {
      for (const key of [...weapons, ...armor]) {
        if (!Object.hasOwn(armaments, key)) errors.push(`Training for ${id} references unknown equipment ${key}.`);
      }
    }
    const passives = passivePairs[id];
    if (!Array.isArray(passives) || passives.length !== 2 || passives.some(p => !text(p?.[0]) || !text(p?.[1]))) {
      errors.push(`Invalid passive pair for ${id}.`);
    }
  }
  for (const key of ["clasp", ...accessoryChoices("ranger")]) {
    if (!Object.hasOwn(armaments, key)) errors.push(`Missing accessory ${key}.`);
  }
  for (const [key, item] of Object.entries(armaments)) {
    if (!text(item?.[0]) || !text(item?.[1]) || !Number.isInteger(item?.[2])) errors.push(`Invalid equipment ${key}.`);
  }
}

function validateContentRegistries() {
  const errors = [];
  const assertUniqueIds = (label, entries) => {
    const seen = new Set();
    entries.forEach((entry) => {
      if (!entry || typeof entry.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry.id)) {
        errors.push(`${label} contains an invalid ID.`);
        return;
      }
      if (seen.has(entry.id)) {
        errors.push(`${label} contains duplicate ID ${entry.id}.`);
      }
      seen.add(entry.id);
    });
  };

  assertUniqueIds("abilities", abilityDefinitions);
  assertUniqueIds("roles", partyRoleTemplates);
  validateTraining(errors);
  assertUniqueIds("affixes", affixDefinitions);
  assertUniqueIds("achievements", achievementDefinitions);
  assertUniqueIds("boons", boonDefinitions);
  assertUniqueIds("elite traits", eliteTraitDefinitions);
  assertUniqueIds("events", expeditionEventDefinitions);
  assertUniqueIds("laws", astralLawDefinitions);
  assertUniqueIds("quests", questTemplates);
  assertUniqueIds("enemies", allEnemyDefinitions);
  for (const enemy of allEnemyDefinitions) {
    if (!Number.isInteger(enemy.initiative) || enemy.initiative <= 0) {
      errors.push(`Enemy ${enemy.id} needs positive integer initiative.`);
    }
  }
  assertUniqueIds("regions", regionDefinitions);
  assertUniqueIds("equipment sets", equipmentSetDefinitions);
  assertUniqueIds("items", lootTable);
  assertUniqueIds("recipes", craftingRecipes);

  const regionIds = new Set(regionDefinitions.map((region) => region.id));
  const itemIds = new Set(lootTable.map((item) => item.id));
  const lawIds = new Set(astralLawDefinitions.map((law) => law.id));
  const boonIds = new Set(boonDefinitions.map((boon) => boon.id));
  const referencedBoonIds = new Set();
  equipmentSetDefinitions.forEach((set) => {
    if (!Array.isArray(set.itemIds) || set.itemIds.length < 2 || new Set(set.itemIds).size !== set.itemIds.length) {
      errors.push(`Equipment set ${set.id} needs at least two unique item IDs.`);
    }
    (set.itemIds || []).forEach((itemId) => {
      if (!itemIds.has(itemId)) {
        errors.push(`Equipment set ${set.id} references unknown item ${itemId}.`);
      }
    });
    if (!Array.isArray(set.bonuses) || set.bonuses.some((bonus) => !Number.isInteger(bonus.pieces) || bonus.pieces < 2 || bonus.pieces > set.itemIds.length)) {
      errors.push(`Equipment set ${set.id} contains an invalid piece threshold.`);
    }
  });
  regionalEnemyDefinitions.forEach((enemy) => {
    if (!regionIds.has(enemy.regionId)) {
      errors.push(`Enemy ${enemy.id} references unknown region ${enemy.regionId}.`);
    }
    if (!Array.isArray(enemy.depths) || enemy.depths.length === 0) {
      errors.push(`Enemy ${enemy.id} has no authored depths.`);
    }
    const weightTotal = Object.values(enemy.intentWeights || {}).reduce((total, value) => total + (Number(value) || 0), 0);
    if (weightTotal !== 100) {
      errors.push(`Enemy ${enemy.id} intent weights total ${weightTotal}, not 100.`);
    }
    Object.keys(enemy.intentWeights || {}).forEach((intentId) => {
      if (!enemyIntents[intentId]) {
        errors.push(`Enemy ${enemy.id} references unknown intent ${intentId}.`);
      }
    });
  });
  regionDefinitions.filter((region) => region.playable).forEach((region) => {
    const depthCount = Math.max(1, Number(region.depthCount || region.floors) || 1);
    const parties = enemyParties[region.id] || [];
    if (parties.length !== depthCount || parties.flat().length < 15) errors.push("Missing encounters in " + region.id);
    parties.forEach((rows, index) => {
      if (!rows.some(row => !row.elite) || (index > 0 && !rows.some(row => row.elite)) ||
          rows.some(row => row.roster.length < 2 || !formationTactics[row.opening]) ||
          new Set(rows.map(row => row.name)).size !== rows.length) errors.push("Invalid formation table in " + region.id);
    });
    if (Object.keys(region.sceneByDepth || {}).length < depthCount) {
      errors.push(`Region ${region.id} is missing one or more scene mappings.`);
    }
    if (region.id !== "verdant-woods") {
      const bossAtDepth = regionalEnemyDefinitions.some(
        (enemy) => enemy.regionId === region.id && enemy.boss && enemy.depths.includes(depthCount)
      );
      if (!bossAtDepth) {
        errors.push(`Region ${region.id} has no boss at depth ${depthCount}.`);
      }
    }
  });
  regionDefinitions.forEach((region) => {
    (region.lawIds || []).forEach((lawId) => {
      if (!lawIds.has(lawId)) {
        errors.push(`Region ${region.id} references unknown Law ${lawId}.`);
      }
    });
  });
  expeditionEventDefinitions.forEach((event) => {
    if (event.specialist && (!fieldKitDefinitions[event.specialist]?.[0] || !partyRoleById.has(event.specialist))) {
      errors.push(`Event ${event.id} requires an unknown specialist or kit.`);
    }
    if (event.regionId && !regionIds.has(event.regionId)) {
      errors.push(`Event ${event.id} references unknown region ${event.regionId}.`);
    }
    if (!Array.isArray(event.choices) || event.choices.length < 2) {
      errors.push(`Event ${event.id} needs at least two choices.`);
    }
    (event.choices || []).forEach((choice) => {
      const choiceBoonIds = [
        choice.effects?.boon,
        ...(Array.isArray(choice.effects?.boons) ? choice.effects.boons : []),
      ].filter(Boolean);
      choiceBoonIds.forEach((boonId) => {
        if (!boonIds.has(boonId)) {
          errors.push(`Event ${event.id} references unknown boon ${boonId}.`);
        } else {
          referencedBoonIds.add(boonId);
        }
      });
    });
  });
  boonDefinitions.forEach((boon) => {
    if (!referencedBoonIds.has(boon.id)) {
      errors.push(`Boon ${boon.id} has no authored event grant path.`);
    }
  });
  craftingRecipes.forEach((recipe) => {
    if (!itemIds.has(recipe.createItemId)) {
      errors.push(`Recipe ${recipe.id} creates unknown item ${recipe.createItemId}.`);
    }
    if (recipe.unlockRegionId && !regionIds.has(recipe.unlockRegionId)) {
      errors.push(`Recipe ${recipe.id} references unknown region ${recipe.unlockRegionId}.`);
    }
  });
  questTemplates.forEach((quest) => {
    if (!Number.isInteger(quest.target) || quest.target < 1) {
      errors.push(`Quest ${quest.id} needs a positive integer target.`);
    }
    if (quest.unlockRegionId && !regionIds.has(quest.unlockRegionId)) {
      errors.push(`Quest ${quest.id} references unknown region ${quest.unlockRegionId}.`);
    }
    if (quest.rewardItemId) errors.push("Contracts grant resources only.");
  });

  if (errors.length > 0) {
    throw new Error(`Frontier Saga content validation failed:\n${errors.join("\n")}`);
  }
}

function toSafeInteger(value, fallback) {
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : fallback;
}

function normalizeMaterialMap(value, fallback) {
  return Object.fromEntries(
    Object.keys(fallback).map((key) => [key, Math.max(0, toSafeInteger(value?.[key], fallback[key] || 0))])
  );
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function normalizeStringIdList(value, limit = 100) {
  if (!Array.isArray(value)) {
    return [];
  }
  return [...new Set(value)]
    .filter((id) => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id))
    .slice(0, Math.max(0, limit));
}

function normalizeStatuses(value, allowedIds = null) {
  if (!Array.isArray(value)) {
    return [];
  }
  const normalized = [];
  value.forEach((entry) => {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string") {
      return;
    }
    const id = entry.id.toLowerCase();
    const limits = STATUS_LIMITS[id];
    if (!limits || (allowedIds && !allowedIds.has(id))) {
      return;
    }
    const turns = clamp(toSafeInteger(entry.turns, 0), 0, limits.turns);
    if (turns <= 0) {
      return;
    }
    const potency = clamp(Number(entry.potency) || 0, 0, limits.potency);
    const existing = normalized.find((status) => status.id === id);
    if (existing) {
      existing.turns = Math.max(existing.turns, turns);
      existing.potency = Math.max(existing.potency, potency);
    } else {
      normalized.push({ id, turns, potency });
    }
  });
  return normalized.slice(0, 12);
}

function normalizeLootReveal(value) {
  if (!value || typeof value !== "object") {
    return null;
  }
  return {
    ...(value.cullComplete === true ? { cullComplete: true } : {}),
    foundKit: value.foundKit === true,
    leftBehind: Math.max(0, toSafeInteger(value.leftBehind, 0)),
    wagerResult: ["won", "lost"].includes(value.wagerResult) ? value.wagerResult : null,
    tabletPaid: value.tabletPaid === true,
    gold: Math.max(0, toSafeInteger(value.gold, 0)),
    materials: normalizeMaterialMap(value.materials, createCampState().pendingMaterials),
    items: Array.isArray(value.items) ? value.items.slice(0, 4).map((item) => normalizeItem(item)).filter(Boolean) : [],
    defeatedCount: clamp(toSafeInteger(value.defeatedCount, 1), 1, MAX_ENEMIES_PER_FIGHT),
    enemyNames: Array.isArray(value.enemyNames)
      ? value.enemyNames.filter((name) => typeof name === "string").slice(0, MAX_ENEMIES_PER_FIGHT).map((name) => name.slice(0, 80))
      : [],
    boss: Boolean(value.boss),
  };
}

function normalizeCombatReport(value) {
  if (!value || typeof value !== "object") {
    return null;
  }
  const normalizeDamageBucket = (bucket) => Object.fromEntries(
    Object.entries(bucket && typeof bucket === "object" ? bucket : {})
      .filter(([id]) => /^[A-Za-z0-9._+-]{1,80}$/.test(id))
      .slice(0, 5 + MAX_ENEMIES_PER_FIGHT)
      .map(([id, damage]) => [id, clamp(toSafeInteger(damage, 0), 0, 99999)])
  );
  return {
    outgoing: normalizeDamageBucket(value.outgoing),
    incoming: normalizeDamageBucket(value.incoming),
    skills: Array.isArray(value.skills)
      ? value.skills.filter((entry) => entry && typeof entry.actorId === "string" && typeof entry.label === "string")
          .slice(0, 5 + MAX_ENEMIES_PER_FIGHT)
          .map((entry) => ({ actorId: entry.actorId.slice(0, 80), label: entry.label.slice(0, 80) }))
      : [],
    summary: typeof value.summary === "string" ? value.summary.slice(0, 180) : "",
    ...(typeof value.skillResult === "string" ? {skillResult:value.skillResult.slice(0,120)} : {}),
    ...(value.hexBlocked === true ? {hexBlocked:true} : {}),
    ...(partyRoleById.has(value.hexTarget) ? { hexTarget: value.hexTarget } : {}),
    ...(typeof value.bossResult === "string" ? { bossResult: value.bossResult.slice(0, 100) } : {}),
    ...(typeof value.highlight === "string" && value.highlight ? { highlight: value.highlight.slice(0, 100) } : {}),
    ...(value.focusCount ? { focusCount: clamp(toSafeInteger(value.focusCount, 0), 0, 5) } : {}),
  };
}

function normalizeExpeditionEvent(value, run, player, meta = app.state.meta) {
  if (!value || typeof value !== "object" || typeof value.id !== "string") {
    return null;
  }
  if (run.scavenging && value.id === "scout-tracks") return { id: value.id };
  const event = expeditionEventDefinitions.find((entry) => entry.id === value.id);
  if (event?.scheduled) return nextJobStop(run, meta) === event ? {id:event.id} : null;
  if (!event || (event.specialist && !canUseSpecialist(event, run, player))) {
    return null;
  }
  if (event.id === "boulder-cave") {
    if (run.regionId !== event.regionId || !caveGoblin.depths.includes(run.floor)) return null;
    if (!run.eventsResolved.includes(event.id)) return { id: event.id };
    if (value.stage !== "chest" || typeof value.trapped !== "boolean") return null;
    return { id: event.id, stage: "chest", trapped: value.trapped };
  }
  const pendingChoice = event.choices.find((choice) => choice.id === value.pendingChoiceId && choice.effects?.lawChoice);
  return value.choosingLaw && pendingChoice
    ? { id: event.id, choosingLaw: true, pendingChoiceId: pendingChoice.id }
    : { id: event.id };
}

function discoverItem(item) {
  if (!item?.id || app.state.world.discoveredItemIds.includes(item.id)) {
    return;
  }
  app.state.world.discoveredItemIds.push(item.id);
}

function registerBankedItem(item) {
  if (!item?.id || !lootTable.some((template) => template.id === item.id)) {
    return;
  }
  discoverItem(item);
  if (!app.state.world.bankedItemIds.includes(item.id)) {
    app.state.world.bankedItemIds.push(item.id);
  }
  progressAchievement("arsenal", app.state.world.bankedItemIds.length, true);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[character];
  });
}

function formatItemComparison(item, id) {
  const difference = compareToEquipped(item, id);
  return difference === 0 ? "Same Gear Score" : `${difference > 0 ? "+" : ""}${difference} Gear Score`;
}

function calculateGearScore(equipment) {
  return equipmentSlots.reduce((score, slot) => score + itemRetentionValue(equipment[slot]) + 1, 0);
}

function formatBonuses(item) {
  return Object.entries(gearStatLabels)
    .filter(([key]) => item[key])
    .map(([key, label]) => key === "armorPenetration" ? "+" + item[key] + "% Armor Pen." : `${label} +${item[key]}`)
    .join(" | ");
}

function compareToEquipped(item, id = item.ownerId || app.state.player.leaderId) {
  return itemRetentionValue(item) - itemRetentionValue(equipmentForHero(app.state.player, id)[item.slot]);
}

function gearComparisonMarkup(item, activeSets, id = item.ownerId || app.state.player.leaderId, recipe = false) {
  const equipped = equipmentForHero(app.state.player, id)[item.slot];
  const score = compareToEquipped(item, id);
  const changes = Object.entries(gearStatLabels)
    .filter(([key]) => item[key] !== equipped[key])
    .map(([key, label]) => {
      const delta = (item[key] || 0) - (equipped[key] || 0);
      return `<span class="${delta > 0 ? "is-gain" : "is-loss"}">${label} ${delta > 0 ? "+" : ""}${delta}${key === "armorPenetration" ? "%" : ""}</span>`;
    })
    .join(" · ");
  const setChanges = activeSets.map((set) => {
    const incoming = set.itemIds.includes(item.id);
    const outgoing = set.itemIds.includes(equipped.id);
    if (!incoming && !outgoing) return "";
    const pieces = set.pieces + Number(incoming) - Number(outgoing);
    const changed = set.bonuses.find((bonus) => (pieces >= bonus.pieces) !== (set.pieces >= bonus.pieces));
    if (!changed) {
      return incoming ? `<small class="set-copy">${escapeHtml(set.name)} · ${pieces}/${set.itemIds.length} on equip</small>` : "";
    }
    const effect = normalizeUiCopy(getAutomatedSetBonusDescription(set, changed));
    return `<small class="set-copy ${incoming ? "is-gain" : "is-loss"}">${incoming ? "Gain" : "Lose"} ${escapeHtml(set.name)} ${changed.pieces}-piece · ${escapeHtml(effect)}</small>`;
  }).join("");
  const details = `
    <div class="item-meta">
      <span>${item.rarity} ${sentenceCase(item.slot)}</span>
      <span>${formatBonuses(item)}</span>
    </div>
    <div class="gear-comparison">
      <div class="gear-score"><span class="${score > 0 ? "is-gain" : score < 0 ? "is-loss" : ""}">${formatItemComparison(item, id)}</span> vs ${escapeHtml(equipped.name)}</div>
      <div class="gear-deltas">${changes || "Same item stats"}</div>
      ${recipe ? "" : setChanges}
    </div>`;
  return recipe ? setChanges + '<details><summary>Item stats &amp; score</summary>' + details + '</details>' : details;
}

function buildEncounterText() {
  const { run } = app.state;
  if (run.status === "camp") {
    const region = getRegionDefinition(app.state.world.selectedRegionId);
    const boss = region.boss.startsWith("The ") ? region.boss : `the ${region.boss}`;
    if (app.state.campReport) return app.state.campHeadline || app.state.campReport.split(". ")[0];
    if (!app.state.meta.runs) return "The grain road is blocked. Send a patrol into Verdant Woods to clear a path for the wagons.";
    if (region.id === "frostpeak-bastion" && !app.state.meta.regionClears[region.id]) {
      return "Before you climb, check the Blacksmith for Wyvern Ward recipes.";
    }
    if (app.state.meta.regionClears[region.id]) return `The road through ${region.name} is open. You can challenge ${boss} again on level ${getRegionDepthCount(region.id)}.`;
    if ((app.state.meta.regionBestDepths[region.id] || 0) >= getRegionDepthCount(region.id) - 1) return "Open Squad to check equipment.";
    return `Track ${boss} on Level ${getRegionDepthCount(region.id)}. Open Squad to check equipment.`;
  }
  if (run.status === "patrol") {
    return run.lastOutcome || `The squad is patrolling Dungeon Level ${run.floor}.`;
  }
  if (run.status === "loot") {
    const down = run.party.filter((member) => member.hp <= 0).length;
    if (down) {
      const energy = app.state.meta.questEnergy;
      const revive = run.recoveryKits && energy >= restCosts.long;
      if (revive) return `${down} down. Revive with 10 Quest Energy and 1 kit, or choose Exit Patrol.`;
      const supply = run.recoveryKits ? "Revival needs 10 QE." : "No kits.";
      const rest = energy >= restCosts.short && fieldRestPlan("short", run)?.changed ? "Short rest helps survivors. " : "";
      if (!energy) return `${down} down. ${supply} Choose Exit Patrol or wait for energy.`;
      const search = !run.recoveryKits && canScavenge(run) ? "Scavenge for a kit or " : "";
      return `${down} down. ${supply} ${rest}${search}choose Exit Patrol.`;
    }
    const pilgrims = pilgrimJobOpen(run) && run.post.pilgrims;
    if (pilgrims && pilgrims.hp <= pilgrims.maxHp * pilgrimRules.low && app.state.meta.questEnergy >= restCosts.short && fieldRestPlan("short", run).guests.hp > pilgrims.hp) {
      return "The pilgrims are hurt. Rest before the next fight.";
    }
    const upgrade = fieldForgeUpgrade(run);
    if (run.patrolWins >= 50) return `${run.patrolWins} wins · 50 reached! Keep exploring or choose Exit Patrol to ${upgrade ? "forge " + upgrade : "bank your haul"}.`;
    if (upgrade) return `${winText(run.patrolWins)} · Exit Patrol to forge ${upgrade} or keep scavenging for materials and kits.`;
    const chance = Math.round(getPatrolDescentChance(run) * 100);
    if (nextJobStop(run)) return "Continue Patrol to visit " + nextJobStop(run).name + " or choose Exit Patrol.";
    const search = run.floor >= getRegionDepthCount(run.regionId) ? "Track the boss" : chance ? chance + "% chance to descend" : "Search this level";
    if (getHuntOffer(run)) return `You can hunt here for materials or return with ${getPatrolXp(run, "exit")} XP.`;
    return `${search}. Exit Patrol secures ${getPatrolXp(run, "exit")} XP and your pack.`;
  }
  if (run.status === "event") {
    const expeditionEvent = getCurrentEventDefinition();
    if (!expeditionEvent) return "The trail forks here. The patrol waits for orders.";
    const prompt = `${expeditionEvent.name}: ${expeditionEvent.text}`;
    if (expeditionEvent.scheduled || expeditionEvent.id === "scout-tracks") return prompt;
    if (expeditionEvent.id === "fallen-gate") return prompt + " Either choice starts a fight. Exit Patrol to leave safely.";
    if (expeditionEvent.id === "boulder-cave") return prompt;
    if (expeditionEvent.id === "ember-forge") return `Wandering Forge · ${run.pendingGold} pack gold. “Coin up front,” says the smith. “The work will last until you get home.” Only Exit Patrol avoids a fight.`;
    return run.party.length ? `${prompt} Both choices lead to combat.` : prompt;
  }
  if (run.status === "victory" || run.status === "complete" || run.status === "dead") {
    return run.lastOutcome;
  }
  const outlook = getRoundOutlook(run);
  const scorch = outlook.scorch ? ` Scorch may add ${outlook.scorch} per hero.` : "";
  // Their own line is hidden in these fights, so the damage line says where they are.
  const away = !pilgrimJobOpen(run) || pilgrimsHere(run) ? ""
    : run.scavenging ? "Pilgrims stay out · " : run.floor >= getRegionDepthCount(run.regionId) ? "Pilgrims wait behind · " : "";
  return away + (outlook.enemies.length === 1 ? `Up to ${outlook.maxIncoming} damage if the foe strikes.`
    : `${away ? "Foes" : "All foes together ·"} up to ${outlook.maxIncoming} damage this round.`) + scorch;
}

function buildCanvasLabel() {
  const { run, player } = app.state;
  if (run.status === "camp") {
    const region = getRegionDefinition(app.state.world.selectedRegionId);
    return `The Company is preparing a patrol in ${region?.name || "Verdant Woods"}.`;
  }
  if (run.status === "patrol") {
    return `The squad patrols Dungeon Level ${run.floor}. Pack: ${describePack(captureRunLoot())}. The tablet has paid ${run.tabletGold} gold.`;
  }
  if (run.status === "event") {
    const expeditionEvent = getCurrentEventDefinition();
    return `The squad discovers ${expeditionEvent?.name || "something off the trail"} on Dungeon Level ${run.floor}.`;
  }
  if (["encounter", "combat"].includes(run.status)) {
    const enemies = getActiveCombatEnemies(run);
    const livingParty = run.party.filter((member) => member.hp > 0).length;
    const livingEnemies = enemies.filter((enemy) => enemy.hp > 0).length;
    return `${enemyPartyName(run)} · ${livingParty} squad members face ${livingEnemies} hostile${livingEnemies === 1 ? "" : "s"} on Dungeon Level ${run.floor}. Green shows allied Guard or enemy Shield. Violet shows Barrier, yellow HP and blue resources.`;
  }
  if (run.status === "loot" || run.status === "victory" || run.status === "complete") {
    return `The tablet paid gold and the squad packed materials on Dungeon Level ${run.floor}.`;
  }
  return `The squad has fallen on Dungeon Level ${run.floor}.`;
}

function rollEnemy(floor, runConfig = {}) {
  const pool = getEnemyTemplatesForDepth(runConfig.regionId || "verdant-woods", floor);
  if (pool.length === 0) {
    return null;
  }
  const template = pool[randomBetween(0, pool.length - 1)];
  const enemy = createScaledEnemy(template, floor, runConfig, null, true);
  enemy.intent = rollEnemyIntent(enemy, null, floor);
  return enemy;
}

function normalizeEnemy(enemy, floor, runConfig = {}) {
  const pool = getEnemyTemplatesForDepth(runConfig.regionId || enemy?.regionId || "verdant-woods", floor);
  if (!enemy || typeof enemy !== "object" || pool.length === 0) {
    return null;
  }
  const template = pool.find((entry) => entry.id === enemy.id || entry.name === enemy.name) || pool[0];
  const scaled = createScaledEnemy(template, floor, runConfig, enemy.eliteTraitId, false);
  const previousMaxHp = Math.max(1, toSafeInteger(enemy.maxHp, template.hp));
  const previousHp = clamp(toSafeInteger(enemy.hp, previousMaxHp), 1, previousMaxHp);
  const hpRatio = previousHp / previousMaxHp;
  const normalized = {
    ...scaled,
    hp: clamp(Math.ceil(scaled.maxHp * hpRatio), 1, scaled.maxHp),
    statuses: normalizeStatuses(enemy.statuses, ENEMY_STATUS_IDS),
    attackBuff: clamp(Number(enemy.attackBuff) || 0, 0, 0.6),
    intent: normalizeEnemyIntent(enemy.intent) || rollEnemyIntent(scaled, null, floor),
  };
  if (enemy.phaseTriggered) {
    maybeTriggerBossPhase(normalized, true, true);
  }
  return normalized;
}

function getEnemyTemplatesForDepth(regionId, floor) {
  if (regionId === "verdant-woods") {
    return enemiesByFloor.find((entry) => entry.floor === floor)?.enemies || [];
  }
  return regionalEnemyDefinitions.filter(
    (enemy) => enemy.regionId === regionId && Array.isArray(enemy.depths) && enemy.depths.includes(floor)
  );
}

// Native defense is species-specific and independent of health and descent.
function nativePenetration(enemy) {
  return { "icefang-lynx": 15, "sunscar-raider": 30, "royal-redactor": 30 }[enemy.id] || 0;
}

function nativeArmor(enemy) {
  if (enemy.boss) return { "wyvern-guardian": 0, "rimebound-castellan": 1, "gilded-devourer": 2, "unwritten-king": 3 }[enemy.id] || 0;
  if (["gloom-knight", "obsidian-juggernaut", "catalog-knight"].includes(enemy.id)) return 4;
  if (["whiteout-warden", "glass-scorpion", "censored-giant"].includes(enemy.id)) return 2;
  if (["rime-legionary", "blackice-revenant"].includes(enemy.id)) return 1;
  return 0;
}

function createScaledEnemy(template, floor, runConfig, existingEliteTraitId = null, allowEliteRoll = true) {
  let eliteTraitId = eliteTraitDefinitions.some((trait) => trait.id === existingEliteTraitId)
    ? existingEliteTraitId
    : null;
  if (allowEliteRoll && !template.boss && floor > 1 && eliteTraitDefinitions.length > 0) {
    const eventEliteChance = Math.max(0, Number(runConfig.eliteChanceBonus) || 0);
    const eliteChance = clamp(
      BASE_ELITE_CHANCE + eventEliteChance,
      0,
      0.65
    );
    if (Math.random() < eliteChance) {
      eliteTraitId = eliteTraitDefinitions[randomBetween(0, eliteTraitDefinitions.length - 1)].id;
    }
    if (eventEliteChance > 0) {
      runConfig.eliteChanceBonus = 0;
    }
  }
  const trait = eliteTraitDefinitions.find((entry) => entry.id === eliteTraitId);
  const strength = enemyStrength(runConfig);
  const hpMultiplier = strength.hp * (trait?.hpMultiplier || 1);
  const late = floor >= LATE_ATTACK.floor && LATE_ATTACK.regions.includes(runConfig.regionId) ? LATE_ATTACK.scale : 1;
  const attackMultiplier = strength.attack * (trait?.attackMultiplier || 1) * late;

  const maxHp = Math.max(1, Math.round(template.hp * hpMultiplier));
  return {
    ...JSON.parse(JSON.stringify(template)),
    hp: maxHp,
    maxHp,
    attack: template.attack.map((value) => Math.max(1, Math.round(value * attackMultiplier))),
    eliteTraitId,
    armor: nativeArmor(template) + (trait?.armor || 0),
    armorPenetration: nativePenetration(template),
    rewardMultiplier: (trait?.rewardMultiplier || 1),
    statuses: [],
    attackBuff: 0,
    phaseTriggered: false,
  };
}

function normalizeEnemyIntent(intent) {
  return typeof intent === "string" && enemyIntents[intent] ? intent : null;
}

function rollEnemyIntent(enemy, previousIntent = null, floor = null) {
  const resolvedFloor = floor || (enemy.boss ? getRegionDepthCount(enemy.regionId) : 1);
  const eliteTrait = getEliteTrait(enemy);
  let pool = enemy.intentWeights
    ? Object.entries(enemy.intentWeights).flatMap(([intentId, weight]) =>
        enemyIntents[intentId] ? Array.from({ length: Math.max(1, Math.round(weight / 5)) }, () => intentId) : []
      )
    : enemy.boss
    ? ["strike", "heavy", "heavy", "guard", "multi", "enrage", "mend"]
    : resolvedFloor <= 1
      ? ["quick", "strike", "strike", "heavy"]
      : resolvedFloor === 2
      ? ["quick", "strike", "heavy", "guard", "multi", "mend"]
      : ["strike", "heavy", "heavy", "guard", "quick", "multi", "hex", "enrage"];
  if (eliteTrait?.intentBias === "heavy") {
    pool = [...pool, "heavy", "heavy", "enrage"];
  } else if (eliteTrait?.intentBias === "control") {
    pool = [...pool, "hex", "guard", "mend"];
  } else if (eliteTrait?.healOnHit) {
    pool = [...pool, "mend"];
  }
  if (enemy.phaseTriggered) {
    pool = [...pool, "heavy", "multi", "enrage"];
  }
  pool = pool.filter((intentId) => {
    const intent = enemyIntents[intentId];
    if (intent?.type === "heal" && enemy.hp >= enemy.maxHp) {
      return false;
    }
    if (intent?.type === "buff" && (Number(enemy.attackBuff) || 0) >= 0.6) {
      return false;
    }
    return true;
  });
  if (pool.length === 0) {
    pool = ["strike"];
  }
  const candidates = pool.filter((intent) => intent !== previousIntent);
  const weightedPool = candidates.length > 0 ? candidates : pool;
  return weightedPool[randomBetween(0, weightedPool.length - 1)];
}

function getEnemyIntent(enemy) {
  return enemyIntents[normalizeEnemyIntent(enemy?.intent) || "strike"];
}

function getIntentDamagePreview(enemy, intent) {
  const currentHeat = app.state.run.regionId === "sunscar-wastes"
    ? clamp(toSafeInteger(app.state.run.regionalState?.heat, 0), 0, 5)
    : 0;
  const projectedHeat = Math.min(5, currentHeat + 1);
  const projectedScorch = projectedHeat >= 3 ? projectedHeat - 2 : 0;
  const scorchSuffix = projectedScorch > 0
    ? ` · +${projectedScorch} Scorch if the turn resolves unbraced`
    : "";
  if (intent.type === "heal") {
    return `Restores up to ${Math.max(1, Math.round(enemy.maxHp * intent.healPercent))} HP${scorchSuffix}`;
  }
  if (intent.type === "buff") {
    return `No attack damage this turn; later attacks gain power${scorchSuffix}`;
  }
  const reduction = getEffectiveArmor(getDerivedStats());
  const empoweredMultiplier =
    (1 + (Number(enemy.attackBuff) || 0)) *
    (getActiveAstralLaw()?.enemyDamageMultiplier || 1) *
    (getStatus(enemy.statuses, "weakened") ? 0.78 : 1);
  const hits = intent.type === "multi" ? intent.hits : 1;
  const previewHit = (attack) => {
    let damage = damageAfterArmor(Math.round(attack * intent.multiplier * empoweredMultiplier), reduction, enemyPenetration(enemy, app.state.run));
    if (getStatus(app.state.run.playerStatuses, "fortify")) {
      damage = Math.max(1, Math.round(damage * (1 - FORTIFY_DAMAGE_REDUCTION)));
    }
    if (getStatus(app.state.run.playerStatuses, "riposte")) {
      damage = Math.max(1, Math.round(damage * (1 - RIPOSTE_DAMAGE_REDUCTION)));
    }
    return damage;
  };
  const min = previewHit(enemy.attack[0]) * hits;
  const max = previewHit(enemy.attack[1]) * hits;
  return `Expected ${min}-${max} damage${scorchSuffix}`;
}

function getCombatTip(intent) {
  if (app.state.run.regionId === "sunscar-wastes") {
    const heat = clamp(toSafeInteger(app.state.run.regionalState?.heat, 0), 0, 5);
    if (heat >= 3) {
      return `Heat ${heat}/5: Brace vents 1 Heat; acting normally risks ${Math.min(3, heat - 1)} Scorch after the enemy turn.`;
    }
    if (heat === 2) {
      return "Heat 2/5: your next unbraced enemy turn ignites Scorch. End the fight or Brace to cool down.";
    }
  }
  if (["heal", "buff", "debuff"].includes(intent.type)) {
    return `${intent.label}: Shield Bash can interrupt this setup action.`;
  }
  if (intent.tone === "heavy") {
    return "Heavy intent: Brace now to blunt the hit and gain Focus.";
  }
  if (intent.tone === "guard") {
    return "Guard intent: Breaker pierces it; a normal Strike is halved.";
  }
  if (app.state.run.focus >= POWER_STRIKE_COST) {
    return `Focus ready: spend ${POWER_STRIKE_COST} on Breaker or hold it for a guarded turn.`;
  }
  return "Strike builds Focus. Brace is safer and also builds Focus.";
}

function rollBonusMaterial(floor) {
  const pathfinderBonus = (app.state.player.talents.pathfinder || 0) * 0.04;
  const trailBonus = trailPace(app.state.run).drops / 100;
  const chance = Math.min(0.4 + floor * 0.08 + getRunBoonValue("dropChance") + pathfinderBonus + trailBonus, 0.95);
  return Math.random() < chance;
}

function createItem(id, options = {}) {
  const template = lootTable.find((item) => item.id === id);
  if (!template) {
    return null;
  }
  const affixIds = options.rollAffixes ? rollItemAffixes(template.rarity, options.floor || 1) : [];
  return buildItemInstance(template, `${id}-${makeId()}`, affixIds, options.floor || 1);
}

function rollItemAffixes(rarity, floor) {
  const maximum = { Common: 0, Uncommon: 1, Rare: 2, Epic: 3 }[rarity] || 0;
  const count = Math.min(maximum, floor >= 4 && maximum > 0 ? maximum : Math.max(0, maximum - (Math.random() < 0.35 ? 1 : 0)));
  const pool = [...affixDefinitions];
  const selected = [];
  while (selected.length < count && pool.length > 0) {
    const index = randomBetween(0, pool.length - 1);
    selected.push(pool.splice(index, 1)[0].id);
  }
  return selected;
}

function buildItemInstance(template, instanceId, affixIds = [], itemLevel = 1, temper = 0) {
  const stats = {
    attack: template.attack,
    vitality: template.vitality,
    agility: template.agility,
    intelligence: template.intelligence,
  };
  const affixes = affixIds
    .map((id) => affixDefinitions.find((affix) => affix.id === id))
    .filter(Boolean);
  affixes.forEach((affix) => {
    Object.entries(affix.stats).forEach(([key, value]) => {
      stats[key] += value;
    });
  });
  if (temper) stats[temperStat(template)] += temper;
  const prefix = affixes.map((affix) => affix.name).join(" ");
  return {
    ...template,
    ...stats,
    name: (prefix ? `${prefix} ${template.name}` : template.name) + (temper ? ` +${temper}` : ""),
    baseName: template.name,
    affixIds: affixes.map((affix) => affix.id),
    ...(temper ? { temper } : {}),
    itemLevel,
    instanceId,
  };
}

function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

function sentenceCase(text) {
  if (text === "voidink") return "Void Ink";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatRunMaterials(materials) {
  return Object.entries(materials)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => `${sentenceCase(key)} ×${value}`)
    .join(" · ") || "None";
}

function formatItemList(items) {
  if (!items.length) {
    return "None";
  }
  const counts = items.reduce((result, item) => {
    result[item.name] = (result[item.name] || 0) + 1;
    return result;
  }, {});
  return Object.entries(counts)
    .map(([name, count]) => (count > 1 ? `${name} ×${count}` : name))
    .join(", ");
}

function formatResolvedLoot(loot) {
  const parts = loot.gold ? [`${loot.gold} gold`] : [];
  const materials = formatRunMaterials(loot.materials);
  if (materials !== "None") {
    parts.push(materials);
  }
  if (loot.items.length) {
    parts.push(formatItemList(loot.items));
  }
  return parts.join(", ") || "no supplies";
}

function formatLostGearSuffix(items) {
  return items.length ? ` Lost run gear: ${formatItemList(items)}.` : "";
}

function formatInventoryOverflowSuffix(resolution) {
  const items = Array.isArray(resolution?.inventoryOverflow) ? resolution.inventoryOverflow : [];
  if (items.length === 0) {
    return "";
  }
  return ` Inventory full: ${formatItemList(items)} ${items.length === 1 ? "was" : "were"} auto-salvaged for ${formatSalvageReward(resolution.overflowSalvage)}.`;
}

function randomBetween(min, max) {
  const roll = previewRoll ? previewRoll() : Math.random();
  return Math.floor(roll * (max - min + 1)) + min;
}

// Load each backdrop or combatant on its first appearance. Keep drawing the
// procedural fallback while the image decodes, including in reduced motion.
function getReadyRasterAsset(registry, key) {
  let record = registry.get(key);
  if (!record && typeof globalThis.Image === "function") {
    const asset = (registry === sceneAssets ? sceneAssetSources : combatantAssetSources)[key];
    const source = asset?.src || asset;
    if (typeof source !== "string") return null;
    // Multiple poses can share a sheet, including while its first frame is decoding.
    for (const existing of registry.values()) {
      if (existing.source === source) {
        registry.set(key, existing);
        return existing.status === "ready" ? existing : null;
      }
    }
    const image = new globalThis.Image();
    record = { image, source, status: "loading" };
    registry.set(key, record);
    image.decoding = "async";
    image.onload = () => {
      record.status = image.complete && image.naturalWidth > 0 ? "ready" : "failed";
      if (record.status === "ready" && registry === combatantAssets) {
        drawStartingHero();
        drawPathOptions();
        redrawSquadPreviews();
        if (heroArt.anchors[key] || key.startsWith("gear:") || key.startsWith("cuirass:")) refreshHeroPortraits();
      }
      if (record.status === "ready" && !document.hidden && loanBattle && !startingParty) drawLoanField();
      else if (record.status === "ready" && !document.hidden && sceneIsVisible) {
        drawScene();
      }
    };
    image.onerror = () => {
      record.status = "failed";
    };
    image.src = source;
  }
  if (
    !record ||
    record.status !== "ready" ||
    !record.image.complete ||
    record.image.naturalWidth <= 0
  ) {
    return null;
  }
  return record;
}

function drawRasterScene(context, key, width, height) {
  const record = getReadyRasterAsset(sceneAssets, key);
  if (!record) {
    return null;
  }
  const { image } = record;
  // Paired panoramas share a sheet. Leave a small gutter at the seam to avoid
  // sampling pixels from the adjacent floor when the browser scales the image.
  const row = sceneAssetSources[key]?.row;
  const sourceHeight = row === undefined ? image.naturalHeight : Math.floor(image.naturalHeight / 2) - 6;
  const scale = Math.max(width / image.naturalWidth, height / sourceHeight);
  const artWidth = image.naturalWidth * scale;
  const artHeight = sourceHeight * scale;
  // Keep the ground plane in frame when the combat view crops the sky.
  const x = (width - artWidth) * 0.5;
  const y = (height - artHeight) * (key === "camp" ? 0.57 : 0.72);
  try {
    if (row === undefined) {
      context.drawImage(image, x, y, artWidth, artHeight);
    } else {
      context.drawImage(image, 0, row * (image.naturalHeight - sourceHeight), image.naturalWidth, sourceHeight,
        x, y, artWidth, artHeight);
    }
    const source = record.source || sceneAssetSources[key]?.src || sceneAssetSources[key];
    return { x, y, width: artWidth, height: artHeight, source };
  } catch (error) {
    record.status = "failed";
    return null;
  }
}

function getRasterCombatantLayout(key, groundX, groundY, options = {}) {
  const record = getReadyRasterAsset(combatantAssets, key);
  if (!record) {
    return null;
  }
  const frame = combatantFrames[key];
  const sourceWidth = frame ? frame[2] : record.image.naturalWidth;
  const sourceHeight = frame ? frame[3] : record.image.naturalHeight;
  const scale = Math.min(options.maxWidth / sourceWidth, options.maxHeight / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  const offsetX = Math.round(options.offsetX || 0);
  const offsetY = Math.round(options.offsetY || 0);
  return {
    key,
    image: record.image,
    frame,
    x: Math.round(groundX - width / 2 + offsetX),
    y: Math.round(groundY - height + offsetY),
    width,
    height,
  };
}

function gearIcon(id) {
  const tile = heroArt.tiles.get(id);
  if (!tile) return "";
  const url = heroArt.sources[`gear:${tile.slot}`];
  return `<span class="gear-icon" aria-hidden="true" style="background-image:url('${url}');background-position:${tile.column * 100 / 3}% ${tile.row * 100 / 3}%"></span>`;
}

function drawWornItem(context, layout, id, x, y, size) {
  const tile = heroArt.tiles.get(id);
  if (!tile) return;
  const record = getReadyRasterAsset(combatantAssets, `gear:${tile.slot}`);
  if (!record) return;
  const { image } = record;
  const w = image.naturalWidth / 4;
  const h = image.naturalHeight / 4;
  const unit = layout.height / 100;
  context.drawImage(image, tile.column * w, tile.row * h, w, h,
    layout.x + layout.width / 2 + (x - size / 2) * unit, layout.y + (y - size / 2) * unit,
    size * unit, size * unit);
}

// Remove the original blade along the hand seam. Atlas replacements fit inside
// this cached sprite. The longer steel blade follows the same hand outside its bounds.
function withEquippedBlade(layout, weapon) {
  const socket = bladeSockets[layout.key];
  if (!socket || !document.createElement) return layout;
  const plainSteel = weapon === "rustblade" && layout.key.endsWith(":arms");
  if (!plainSteel && !getReadyRasterAsset(combatantAssets, "gear:weapon")) return layout;
  const key = [layout.key, layout.armorKey, weapon].join(":");
  let image = bladeModels.get(key);
  if (!image) {
    const { from: [x, y], to: [tx, ty], seam } = socket;
    image = document.createElement("canvas");
    const [srcX, srcY, w, h] = layout.frame;
    image.height = Math.min(h, 800);
    image.width = Math.round(w / h * image.height);
    const context = image.getContext("2d");
    context.imageSmoothingQuality = "high";
    const unit = image.height / 100;
    context.translate(image.width / 2, 0);
    context.scale(unit, unit);
    // The shared atlas puts every tip in the upper left and grip at lower right.
    const halberd = weapon === "bastion-halberd";
    const size = Math.hypot(tx - x, ty - y) / Math.SQRT1_2;
    // Share a single edge with the moving arm to keep the blade clear of the
    // chest during the swing, even for the widest silhouettes.
    const traceBlade = () => {
      context.beginPath();
      context.moveTo(seam[0], seam[1]);
      for (let i = 2; i < seam.length; i += 2) context.lineTo(seam[i], seam[i + 1]);
      context.lineTo(51, -1);
      context.closePath();
    };
    if (!plainSteel) {
      context.save();
      traceBlade();
      context.clip();
      context.translate(x, y);
      const reach = halberd && layout.key.endsWith(":arms") ? 3 : 0;
      context.rotate(Math.atan2(ty - y, tx - x + reach));
      const breadth = layout.key.endsWith(":dancer") ? 0.86 : 0.59;
      context.scale(1, halberd ? 0.42 : breadth);
      // Taper at the grip to omit the tile's own crossguard and its outer tips.
      context.beginPath();
      for (const side of [-1, 1]) {
        const points = [[0, .07], [.12, .12], [.28, .5], [1, .5]];
        for (const [u, v] of side < 0 ? points : points.reverse()) context.lineTo(u * size, side * v * size);
      }
      context.closePath();
      context.clip();
      context.rotate(3 * Math.PI / 4);
      drawWornItem(context, { x: -50, y: 0, width: 100, height: 100 }, weapon, -size * .075, -size * .075, size);
      context.restore();
    }

    traceBlade();
    context.rect(-55, -2, 110, 104);
    context.clip("evenodd");
    context.drawImage(layout.image, srcX, srcY, w, h, -50 * w / h, 0, 100 * w / h, 100);
    // Keep the three path previews, an alternate look and an inventory trial.
    if (bladeModels.size >= 5) bladeModels.delete(bladeModels.keys().next().value);
    bladeModels.set(key, image);
  }
  return { ...layout, image, frame: null, plainSteel };
}

function drawHero(context, layout, id, player, flash = false, pose = null) {
  const anchor = heroArt.anchors[layout.key];
  if (!anchor) return drawRasterCombatant(context, layout, flash);
  if (player.equipmentByHero || player.partyIds[0] === id) {
    const equipment = equipmentForHero(player, id);
    layout = bodyArmor.dress(layout, equipment?.armor);
    layout = withEquippedBlade(layout, equipment?.weapon.id ?? "rustblade");
  }
  if (pose) {
    drawGroundShadow(context, layout.x + layout.width / 2, layout.y + layout.height - 3,
      layout.width * 0.52, layout.height * 0.074);
    return heroMotion.draw(context, layout, id, pose,
      local => drawGreatsword(context, local),
      local => drawFrontGear(context, local, id, player, anchor));
  }
  drawGreatsword(context, layout);
  if (!drawRasterCombatant(context, layout, flash)) return false;
  drawFrontGear(context, layout, id, player, anchor);
  return true;
}

// Carry the common blade from the same hand socket as the atlas weapons.
// Drawing past the cropped frame gives the two-handed sword its full reach.
function drawGreatsword(ctx, layout) {
  if (!layout.plainSteel) return;
  const { from: [x, y], to: [tx, ty] } = bladeSockets[layout.key];
  const tip = layout.key === "alt:arms" ? 55 : 53;
  const facet = (color, ...points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  ctx.translate(layout.x + layout.width / 2, layout.y);
  ctx.scale(layout.height / 100, layout.height / 100);
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(ty - y, tx - x));
  // Seat the tang behind the existing guard even at full swing.
  facet("#25242a", -4,-1.9, 1,-3.5, 1,3.5, -4,1.9);
  facet("#9caeba", -3,-1.4, 1,-2.5, 1,0, -3,0);
  facet("#101821", -1,-4.5, tip-10,-3.5, tip,0, tip-10,3.5, -1,4.5);
  facet("#f3faf8", 0,-3.9, tip-10,-2.9, tip-1.5,0, tip-10,2.9, 0,3.9);
  facet("#abc1d0", 0,-2.9, tip-10,-2.2, tip-2,0, 0,0);
  facet("#506781", 0,0, tip-2,0, tip-10,2.3, 0,3.2);
  facet("#364657", 2,-.8, tip-13,-.4, tip-10,0, 2,.4);
  facet("#d4e4e9", 2,.4, tip-10,0, 3,1);
  facet("#dbeaf1", 16,-3, 24,-2.7, 19,-.6, 13,-.7);
  facet("#738da1", 13,.8, 19,.6, 15,2.9, 9,3);
  ctx.restore();
}

function drawFrontGear(context, layout, id, player, anchor) {
  const [sx, sy, tx, ty, kx, ky] = anchor;
  const gear = equipmentForHero(player, id);
  if (player.equipmentByHero || player.partyIds[0] === id) {
    const size = bodyArmor.styles[gear?.armor?.id ?? "brigandine"]?.size ?? 18;
    const shoulderX = sx - (size - 18) * .32;
    drawWornItem(context, layout, gear?.armor.id ?? "brigandine", shoulderX, sy, size);
    bodyArmor.inlays(context, layout, gear?.armor, shoulderX, sy, size);
    drawWornItem(context, layout, gear?.trinket.id ?? "lucky-charm", tx, ty, 10);
  }
  const kit = player.fieldKits?.[id] ?? fieldKitDefinitions[id]?.[0].id;
  if (kit) drawWornItem(context, layout, kit, kx, ky, 15);
}

function drawRasterCombatant(context, layout, flash = false) {
  try {
    drawGroundShadow(context, layout.x + layout.width / 2, layout.y + layout.height - 3,
      layout.width * 0.52, layout.height * 0.074);
    const frame = layout.frame || [];
    context.drawImage(layout.image, ...frame, layout.x, layout.y, layout.width, layout.height);
    if (flash) {
      context.save();
      context.globalCompositeOperation = "screen";
      context.globalAlpha = 0.64;
      context.drawImage(layout.image, ...frame, layout.x - 1, layout.y, layout.width, layout.height);
      context.restore();
    }
    return true;
  } catch (error) {
    return false;
  }
}

function initializeSceneAnimationControls() {
  const resizeScene = ({ width, height }) => {
    if (!width || !height) return;
    const density = Math.min(globalThis.devicePixelRatio || 1, 2, 2560 / width, 1440 / height);
    const pixelWidth = Math.max(1, Math.round(width * density));
    const pixelHeight = Math.max(1, Math.round(height * density));
    if (pixelWidth === app.canvas.width && pixelHeight === app.canvas.height) return;
    app.canvas.width = pixelWidth;
    app.canvas.height = pixelHeight;
    if (!document.hidden && sceneIsVisible) drawScene();
  };
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(([entry]) => resizeScene(entry.contentRect)).observe(app.canvas);
  } else if (app.canvas.getBoundingClientRect) {
    const measureScene = () => resizeScene(app.canvas.getBoundingClientRect());
    globalThis.addEventListener?.("resize", measureScene);
    measureScene();
  }
  document.addEventListener("visibilitychange", refreshSceneAnimation);
  const motionSetting = document.getElementById("motionSetting");
  const motionKey = "frontier-saga-motion";
  let setting;
  try { setting = localStorage.getItem(motionKey); } catch { /* Device preference applies. */ }
  motionSetting.value = ["reduced", "full"].includes(setting) ? setting : "system";
  const updateMotionPreference = () => {
    reduceMotion = motionSetting.value === "system" ? Boolean(motionPreference?.matches) : motionSetting.value === "reduced";
    app.elements.gameLayout.dataset.motion = reduceMotion ? "reduced" : "full";
    refreshSceneAnimation();
  };
  motionSetting.addEventListener("change", () => {
    try { localStorage.setItem(motionKey, motionSetting.value); } catch { /* Use session settings. */ }
    updateMotionPreference();
  });
  updateMotionPreference();
  if (motionPreference?.addEventListener) {
    motionPreference.addEventListener("change", updateMotionPreference);
  } else if (motionPreference?.addListener) {
    motionPreference.addListener(updateMotionPreference);
  }
  if (typeof IntersectionObserver === "function") {
    sceneObserver = new IntersectionObserver(
      (entries) => {
        const nextVisibility = entries.some((entry) => entry.isIntersecting);
        if (nextVisibility !== sceneIsVisible) {
          sceneIsVisible = nextVisibility;
          refreshSceneAnimation();
        }
      },
      { rootMargin: "120px" }
    );
    sceneObserver.observe(app.canvas);
  }
}

function hasVisibleStage() {
  return !document.hidden && (app.elements.appShell.hidden
    ? (startingParty || loanBattle) && !app.elements.partyPicker.hidden
    : sceneIsVisible);
}

function refreshSceneAnimation() {
  if (reduceMotion || document.hidden) {
    sceneEffects = [];
    fieldMotion.clear();
  }
  if (sceneAnimationFrame !== null) {
    globalThis.cancelAnimationFrame?.(sceneAnimationFrame);
    sceneAnimationFrame = null;
  }
  startSceneAnimation();
}

function startSceneAnimation() {
  if (!hasVisibleStage() || sceneAnimationFrame !== null) {
    return;
  }
  if (reduceMotion) {
    if (app.elements.appShell.hidden) drawStartingHero();
    else drawScene();
    return;
  }
  const animate = (timestamp) => {
    sceneAnimationFrame = null;
    if (!hasVisibleStage() || reduceMotion) return;
    if (timestamp - lastSceneDrawTime >= 1000 / 30) {
      if (app.elements.appShell.hidden) drawStartingHero(timestamp);
      else drawScene(timestamp);
      lastSceneDrawTime = timestamp;
    }
    sceneAnimationFrame = requestAnimationFrame(animate);
  };
  sceneAnimationFrame = requestAnimationFrame(animate);
}

function triggerSceneEffect(type, value, delay = 0) {
  if (reduceMotion) {
    sceneEffects = [];
    if (!document.hidden && sceneIsVisible) {
      drawScene();
    }
    return;
  }
  sceneEffects.push({ type, value, startedAt: performance.now() + delay });
  sceneEffects = sceneEffects.slice(-8);
  startSceneAnimation();
}

function drawScene(timestamp = performance.now(), canvas = app.canvas) {
  const context = canvas.getContext("2d");
  const { run } = app.state;
  const height = SCENE_LOGICAL_HEIGHT;
  const scale = canvas.height / height;
  const width = canvas.width / scale;
  const inCamp = run.status === "camp";
  const combat = run.status === "combat" || run.status === "encounter";
  sceneEffects = sceneEffects.filter((effect) => timestamp - effect.startedAt <= 720);

  context.save();
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  const regionSceneKey = `${run.regionId}-${clamp(run.floor, 1, getRegionDepthCount(run.regionId))}`;
  const sceneKey = inCamp ? "camp"
    : sceneAssetSources[regionSceneKey] ? regionSceneKey : `floor-${clamp(run.floor, 1, DUNGEON_BOSS_FLOOR)}`;
  const backdrop = drawRasterScene(context, sceneKey, width, height);
  if (backdrop) {
    drawRasterAtmosphere(context, backdrop, width, run.floor, timestamp);
  } else {
    drawBackdrop(context, width, height, run.floor, timestamp);
    if (inCamp) drawCamp(context, width, height, timestamp);
    else drawDungeonFloor(context, width, height, run.floor, timestamp);
  }

  if (inCamp) { context.restore(); return; }
  const squad = run.party?.length ? run.party : [{ id: app.state.player.leaderId }];
  const living = squad.filter((member) => member.hp !== 0).slice(0, 5);
  const exchange = reduceMotion ? null : fieldMotion.read(run, timestamp);
  const hostiles = combat ? getActiveCombatEnemies(run).filter((enemy) => enemy.hp > 0) : [];
  const formation = formationSlots(living, hostiles, width, combat);
  const initial = exchange ? formationSlots(exchange.heroes, exchange.foes, width, true) : formation;
  fieldMotion.place(context, initial, formation, exchange, timestamp, reduceMotion, focusTarget);
  if (canvas === app.canvas && !app.elements.lootReveal.hidden) {
    app.elements.lootReveal.style.opacity = exchange ? String(clamp(1 - (exchange.end - timestamp + exchange.start) / 175, 0, 1)) : "";
  }
  if (!exchange && ["loot", "victory", "complete"].includes(run.status)) {
    drawTreasureChest(context, Math.round(width * 0.72) - 30, 254 + getIdleBob(timestamp), 5);
  } else if (!exchange && run.status === "dead") {
    drawGravestone(context, Math.round(width * 0.5) - 30, 246, 5);
  }
  drawVignette(context, width, height);
  drawSceneEffects(context, timestamp, width);
  context.restore();
}

function formationSlots(members, enemies, width, combat) {
  const slots = [];
  // The leader fronts the group on the right. Render the back rank first.
  const spacing = Math.min(width * (members.length===5 ? 0.088 : 0.108), combat ? 188 : 117);
  const frontX = Math.min(width * 0.422, width * 0.265 + (members.length - 1) * spacing / 2);
  const height = Math.min(spacing * 1.3, combat ? 207 : 144);
  for (const rank of [1, 0]) {
    members.forEach((member, index) => {
      if (index % 2 !== rank) return;
      const x = frontX - index * spacing;
      const y = rank ? 285 : 312;
      const maxHeight = rank ? height * 0.91 : height;
      slots.push({ actor: member, hostile: false, x, y, w: spacing, h: maxHeight });
    });
  }
  if (enemies.length) addHostileSlots(slots, enemies, width);
  return slots;
}

function addHostileSlots(slots, enemies, width) {
  const unit = slots.find(slot=>!slot.hostile)?.w || width * 0.108;
  const add = (actor, x, y, w, h) => {
    const size = actor.boss ? 1.32 : 0.97;
    slots.push({actor, hostile:true, x, y, w:Math.min(w,unit*size), h:Math.min(h,unit*1.2*size)});
  };
  const boss = enemies.find((enemy) => enemy.boss);
  const others = enemies.filter((enemy) => enemy !== boss);
  // Reserve a separate position for the boss. A second, staggered rank keeps all ten visible.
  const bossWidth = boss ? Math.min(width * (others.length > 4 ? 0.128 : 0.19), 300) : 0;
  const left = width * 0.53 + bossWidth;
  const space = width * 0.445 - bossWidth;
  const twoRanks = others.length > 4;
  const columns = twoRanks ? Math.ceil(others.length / 2) : others.length;
  const spacing = Math.min(space / (Math.max(1, columns) + (twoRanks ? 0.42 : 0)), 224);
  const center = left + space * 0.5;
  if (twoRanks) {
    others.slice(columns).forEach((enemy, index) => {
      const x = center + (index - (columns - 1) / 2 + 0.21) * spacing;
      add(enemy, x, 227, spacing * 0.92, 130);
    });
  }
  others.slice(0, columns).forEach((enemy, index) => {
    const x = center + (index - (columns - 1) / 2 - (twoRanks ? 0.21 : 0)) * spacing;
    const y = twoRanks ? 317 : 309 - (index % 2) * 22;
    const maxWidth = others.length === 1 ? Math.min(space, 300) : spacing * 0.98;
    add(enemy, x, y, maxWidth, twoRanks ? 138 : 207);
  });
  if (boss) {
    const x = others.length ? width * 0.53 + bossWidth / 2 : width * 0.72;
    add(boss, x, 314, bossWidth, 250);
  }
}

function drawRasterAtmosphere(context, art, width, floor, timestamp) {
  const time = reduceMotion ? 0 : timestamp;
  context.save();
  if (art.source?.endsWith("ridge-market.png")) {
    drawFirelight(context, art, 0.916, 0.62, time, 0.75);
  } else if (art.source?.endsWith("verdant-gate.png")) {
    drawFirelight(context, art, 0.292, 0.55, time, 0.65);
    drawFirelight(context, art, 0.711, 0.55, time + 440, 0.65);
  }
  const count = Math.round(width / 56);
  for (let index = 0; index < count; index += 1) {
    const drift = time / (64 + index % 5 * 13);
    const x = (index * 137 + drift) % width;
    const y = 292 - (index * 47 + time / (95 + index * 3)) % 265;
    const size = index % 4 === 0 ? 2 : 1;
    context.globalAlpha = 0.35 + (index % 3) * 0.13;
    context.fillStyle = floor === 1 ? "#a6f9e4" : "#ffce76";
    context.fillRect(x, y, size, size);
  }
  context.restore();
}

function drawFirelight(context, art, relativeX, relativeY, time, size) {
  const x = art.x + art.width * relativeX;
  const y = art.y + art.height * relativeY;
  const radius = art.height * 0.145 * size;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 0.77 + Math.sin(time / 116) * 0.14 + Math.cos(time / 45) * 0.08;
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, "rgba(255,161,54,0.47)");
  glow.addColorStop(1, "rgba(249,93,22,0)");
  context.fillStyle = glow;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  context.fillStyle = "#ffb541";
  for (let index = 0; index < 12; index++) {
    const progress = (time / (1220 + index * 96) + index * 0.42) % 1;
    const drift = Math.sin(index * 14 + progress * 5) * 0.22 + progress * 0.26;
    const sparkSize = radius * (index % 3 === 0 ? 0.044 : 0.025);
    context.globalAlpha = 1 - progress;
    context.fillRect(x + drift * radius, y - progress * radius * 1.45, sparkSize, sparkSize * 1.6);
  }
  context.restore();
}

function getIdleBob(timestamp) {
  return reduceMotion ? 0 : Math.round(Math.sin(timestamp / 420) * 2);
}

function drawBackdrop(context, width, height, floor, timestamp) {
  const palettes = [
    ["#263c4c", "#151726", "#08100f"],
    ["#22354a", "#172231", "#0b1017"],
    ["#272d48", "#1a1b2d", "#0d0d16"],
    ["#352743", "#211728", "#0d0b13"],
    ["#3c252f", "#24151c", "#0d090d"],
  ];
  const palette = palettes[clamp(floor, 0, palettes.length - 1)];
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, palette[0]);
  gradient.addColorStop(0.56, palette[1]);
  gradient.addColorStop(1, palette[2]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  if (floor === 0) {
    context.fillStyle = "rgba(244,225,173,0.72)";
    context.beginPath();
    context.arc(520, 72, 31, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = palette[0];
    context.beginPath();
    context.arc(532, 65, 28, 0, Math.PI * 2);
    context.fill();
  }
  for (let i = 0; i < 34; i += 1) {
    const drift = reduceMotion ? 0 : Math.floor((timestamp / (38 + (i % 5) * 7)) % width);
    const x = (i * 97 + drift) % width;
    const y = (i * 43 + floor * 17) % 190;
    const glow = i % 7 === 0;
    context.fillStyle = glow ? "rgba(243,189,79,0.36)" : "rgba(224,235,238,0.16)";
    context.fillRect(x, y, glow ? 3 : 2, glow ? 3 : 2);
  }
}

function drawCamp(context, width, height, timestamp) {
  context.fillStyle = "#142921";
  drawHill(context, -70, 272, 250, 130);
  drawHill(context, 130, 268, 300, 118);
  drawHill(context, 410, 274, 270, 128);
  for (let x = 10; x < width; x += 52) {
    drawPine(context, x, 204 + (x % 3) * 7, 0.65 + (x % 4) * 0.07, "#19362b");
  }
  context.fillStyle = "#1d4d37";
  context.fillRect(0, 270, width, height - 270);
  context.fillStyle = "#173929";
  for (let x = 0; x < width; x += 32) {
    context.fillRect(x, 278 + (x % 3) * 8, 18, height - 278);
  }
  drawWatchtower(context, 498, 132);
  drawTent(context, 255, 216);
  drawForge(context, 375, 241, timestamp);
  drawTorch(context, 475, 205, timestamp);
  drawForegroundFoliage(context, width, height, "#0d2119");
}

function drawDungeonFloor(context, width, height, floor, timestamp) {
  const wall = ["#29354a", "#343047", "#423044", "#4b2d35"][clamp(floor - 1, 0, 3)];
  const stone = shadeColor(wall, 11);
  context.fillStyle = "rgba(6,7,11,0.68)";
  context.fillRect(0, 52, width, 230);
  context.fillStyle = wall;
  for (let y = 70; y < 270; y += 31) {
    for (let x = -20; x < width; x += 64) {
      const offset = (Math.floor(y / 31) % 2) * 30;
      context.fillRect(x + offset, y, 58, 25);
      context.fillStyle = stone;
      context.fillRect(x + offset, y, 58, 3);
      context.fillStyle = wall;
    }
  }
  context.fillStyle = "#090a10";
  context.beginPath();
  context.arc(322, 205, 106, Math.PI, 0);
  context.fill();
  context.fillRect(216, 204, 212, 72);
  context.fillStyle = shadeColor(wall, 18);
  context.fillRect(205, 122, 17, 156);
  context.fillRect(421, 122, 17, 156);
  context.fillRect(205, 118, 233, 12);
  drawTorch(context, 182, 155, timestamp);
  drawTorch(context, 452, 155, timestamp + 160);
  context.fillStyle = "#2d2b36";
  context.fillRect(0, 270, width, height - 270);
  for (let x = -20; x < width; x += 72) {
    context.fillStyle = x % 144 === 0 ? "#393642" : "#24232d";
    context.fillRect(x, 270, 64, 34);
    context.fillRect(x + 32, 306, 64, 32);
  }
  if (floor <= 2) {
    drawVines(context, 32, 70, 112);
    drawVines(context, 596, 76, 92);
  } else {
    drawCracks(context, 74, 118);
    drawCracks(context, 552, 104);
  }
  drawForegroundFoliage(context, width, height, floor <= 2 ? "#0b211b" : "#17121a");
}

function drawFighter(context, groundX, groundY, maxWidth, maxHeight, timestamp, member, pose = null) {
  const fallbackScale = Math.max(1, Math.floor(Math.min(maxWidth / 17, maxHeight / 18)));
  const isBracing = hasRecentSceneEffect("brace", timestamp, 420);
  const isStriking = !pose && hasRecentSceneEffect("enemy-hit", timestamp, 260);
  const hit = !pose && hasRecentSceneEffect("player-hit", timestamp, 180) && app.state.run.lastCombatReport?.incoming?.[member.id];
  const spriteKey = heroSpriteKey(member?.id || "vanguard");
  const options = {
    maxHeight,
    maxWidth,
    offsetX: hit ? -5 : isStriking ? 8 : isBracing ? -3 : 0,
    offsetY: isStriking && !hit ? -3 : 0,
  };
  const baseKey = `${isAlternateLook(member.id) ? "alt" : "party"}:${member.id}`;
  const rasterLayout = getRasterCombatantLayout(spriteKey, groundX, groundY, options)
    || (spriteKey !== baseKey && getRasterCombatantLayout(baseKey, groundX, groundY, options));
  if (rasterLayout && drawHero(context, rasterLayout, member.id, app.state.player, hit, pose)) {
    return;
  }
  const fighterArt = globalThis.FRONTIER_FIGHTER_ART;
  if (fighterArt?.frames?.idle && fighterArt?.palette) {
    const frameName = getFighterArtFrame(fighterArt, timestamp);
    const frame = fighterArt.frames[frameName] || fighterArt.frames.idle;
    const scale = Math.max(1, Math.floor(Math.min(maxWidth / fighterArt.width, maxHeight / fighterArt.height)));
    const anchor = fighterArt.anchor || { x: Math.floor(fighterArt.width / 2), y: fighterArt.height - 1 };
    const x = Math.round(groundX - anchor.x * scale);
    const y = Math.round(groundY - anchor.y * scale);
    drawPixelSprite(context, frame, fighterArt.palette, x, y, scale);
    return;
  }
  const sprite = [
    ".......11........",
    "......1221.......",
    ".....122221......",
    ".....133331......",
    ".....344443......",
    "....35555553.....",
    "...3556776553....",
    "..885566665588...",
    ".888556aa655888..",
    "..8856aaaa6588...",
    "...56aabba65.....",
    "...56aaaaa65..cc.",
    "....6a66a6...ccc.",
    "....66..66....c..",
    "...666..666......",
    "..666....666.....",
    "..99......99.....",
    ".999......999....",
  ];
  const palette = {
    1: "#2d203a",
    2: "#7c3556",
    3: "#f0bd91",
    4: "#4a2638",
    5: "#c9c6c3",
    6: "#797b85",
    7: "#d9aa45",
    8: "#7d3144",
    9: "#3a3440",
    a: "#5a6070",
    b: "#e3b95f",
    c: "#edf1ec",
  };
  const x = Math.round(groundX - (sprite[0].length * fallbackScale) / 2);
  const y = Math.round(groundY - sprite.length * fallbackScale);
  drawPixelSprite(context, sprite, palette, x, y, fallbackScale);
}

function getFighterArtFrame(fighterArt, timestamp) {
  if (fighterArt.frames.brace && hasRecentSceneEffect("brace", timestamp, 420)) {
    return "brace";
  }
  if (fighterArt.frames.strike && hasRecentSceneEffect("enemy-hit", timestamp, 260)) {
    return "strike";
  }
  return "idle";
}

function hasRecentSceneEffect(type, timestamp, maxAge) {
  for (let index = sceneEffects.length - 1; index >= 0; index -= 1) {
    const effect = sceneEffects[index];
    const age = timestamp - effect.startedAt;
    if (effect.type === type && age >= 0 && age <= maxAge) {
      return true;
    }
  }
  return false;
}

function drawEnemy(context, enemy, groundX, groundY, maxWidth, maxHeight, timestamp, pose = null) {
  const fallbackScale = Math.max(1, Math.floor(Math.min(maxWidth / 18, maxHeight / 13)));
  const hit = !pose && hasRecentSceneEffect("enemy-hit", timestamp, 180) && app.state.run.lastCombatReport?.outgoing?.[enemy.combatId];
  const rasterLayout = getRasterCombatantLayout(enemy.name, groundX, groundY, {
    maxHeight,
    maxWidth,
    offsetX: hit ? 5 : 0,
    offsetY: hit ? -3 : 0,
  });
  if (rasterLayout) {
    drawEnemyAura(
      context,
      enemy,
      rasterLayout.x,
      rasterLayout.y,
      rasterLayout.width,
      rasterLayout.height
    );
    if (pose) {
      const { x, y, width, height } = rasterLayout;
      drawGroundShadow(context, x + width / 2, y + height - 3, width * 0.52, height * 0.074);
      if (pose.fall) {
        context.translate(groundX, groundY);
        context.rotate(pose.fall * 0.43);
        context.translate(-groundX, -groundY);
      }
      enemyMotion.draw(context, rasterLayout, enemy, pose);
      return;
    }
    if (drawRasterCombatant(context, rasterLayout, hit)) {
      return;
    }
  }
  const enemyArt = globalThis.FRONTIER_ENEMY_ART?.[enemy.name];
  if (enemyArt?.frames?.idle && enemyArt?.palette) {
    const width = enemyArt.width || enemyArt.dimensions?.width || enemyArt.frames.idle[0].length;
    const height = enemyArt.height || enemyArt.dimensions?.height || enemyArt.frames.idle.length;
    const scale = Math.max(1, Math.floor(Math.min(maxWidth / width, maxHeight / height)));
    const anchor = enemyArt.anchor || { x: Math.floor(width / 2), y: height - 1 };
    const frameName = enemyArt.frames.threat && getEnemyIntent(enemy).tone !== "strike" ? "threat" : "idle";
    const frame = enemyArt.frames[frameName] || enemyArt.frames.idle;
    const x = Math.round(groundX - anchor.x * scale);
    const y = Math.round(groundY - anchor.y * scale);
    drawEnemyAura(context, enemy, x, y, width * scale, height * scale);
    drawPixelSprite(context, frame, enemyArt.palette, x, y, scale);
    if (hit) {
      context.save();
      context.globalCompositeOperation = "screen";
      context.globalAlpha = 0.32;
      drawPixelSprite(context, frame, enemyArt.palette, x - 1, y, scale);
      context.restore();
    }
    return;
  }
  const sprites = {
    "Moss Wolf": [
      "...11.......11...",
      "..1221.....1221..",
      ".122221111122221.",
      "12222222222222221",
      "12222522252222221",
      ".1222222222222221.",
      "..13333333333331..",
      "...13333333331...",
      "....33.....33....",
      "...44.......44...",
      "..44.........44..",
    ],
    "Bandit Scout": [
      "......11.........",
      ".....1221........",
      "....122221.......",
      "....125521.......",
      "....133331.......",
      "...13333331..44..",
      "..13335533314444.",
      "...33555533..44..",
      "....35..53.......",
      "....4....4.......",
      "...44....44......",
    ],
    "Crypt Spider": [
      ".....222222......",
      "....23333332.....",
      "...2335555332....",
      "..233333333332...",
      "...2333333332....",
      ".4..23333332..4..",
      "44...2....2...44.",
      ".44..2....2..44..",
      "..4..2....2..4...",
      ".....5....5......",
    ],
    "Ash Cultist": [
      "......11.........",
      ".....1221........",
      "....122221.......",
      "....125521.......",
      "....133331.......",
      "...13333331......",
      "..1334444331..55.",
      "...3444443..5555.",
      "....444444...55..",
      "....4....4.......",
      "...44....44......",
    ],
    "Wyvern Whelp": [
      ".......11........",
      "......1221.......",
      ".....122221......",
      "....12252221.....",
      "...1233333321....",
      "..123333333321...",
      ".44.23333332.44...",
      "444..333333..444.",
      "4....33..33....4.",
      ".....5....5......",
      "....55....55.....",
    ],
    "Gloom Knight": [
      "......11.........",
      ".....1221........",
      "....122221.......",
      "....125521.......",
      "...13333331......",
      "..1333333331..44.",
      "..1334444331.4444",
      "...3444443...44..",
      "....44..44.......",
      "....5....5.......",
      "...55....55......",
    ],
    "Wyvern Guardian": [
      ".....111111......",
      "....12222221.....",
      "...1225552221....",
      "..123333333321...",
      ".12333333333321..",
      "1233333333333321.",
      ".23333333333332..",
      "44.3333333333.44.",
      "4444.333333.4444.",
      "4..4..33.33..4..4",
      "......55.55......",
      ".....55...55.....",
    ],
  };
  const palette = {
    1: enemy.color,
    2: shadeColor(enemy.color, -20),
    3: shadeColor(enemy.color, 18),
    4: "#495057",
    5: "#f8f9fa",
  };
  const sprite = sprites[enemy.name] || sprites["Bandit Scout"];
  const x = Math.round(groundX - (sprite[0].length * fallbackScale) / 2);
  const y = Math.round(groundY - sprite.length * fallbackScale);
  drawEnemyAura(context, enemy, x, y, sprite[0].length * fallbackScale, sprite.length * fallbackScale);
  drawPixelSprite(context, sprite, palette, x, y, fallbackScale);
}

function drawTreasureChest(context, x, y, scale) {
  const glow = context.createRadialGradient(x + 20, y + 12, 2, x + 20, y + 12, 72);
  glow.addColorStop(0, "rgba(255,221,102,0.42)");
  glow.addColorStop(1, "rgba(255,180,44,0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x + 20, y + 12, 72, 0, Math.PI * 2);
  context.fill();
  const sprite = [
    "...111111...",
    "..12222221..",
    ".1222222221.",
    "133333333331",
    "144445444441",
    "144444444441",
    ".1111111111.",
  ];
  const palette = {
    1: "#6f4518",
    2: "#bc6c25",
    3: "#dda15e",
    4: "#ffca3a",
    5: "#fff2a8",
  };
  drawPixelSprite(context, sprite, palette, x, y, scale);
}

function drawGravestone(context, x, y, scale) {
  const sprite = [
    "...111111...",
    "..12222221..",
    ".1222222221.",
    ".1223332221.",
    ".1222322221.",
    ".1223332221.",
    ".1222222221.",
    ".1333333331.",
    "333333333333",
  ];
  const palette = {
    1: "#adb5bd",
    2: "#868e96",
    3: "#495057",
  };
  drawPixelSprite(context, sprite, palette, x, y, scale);
}

function drawPixelSprite(context, sprite, palette, x, y, scale) {
  sprite.forEach((row, rowIndex) => {
    [...row].forEach((token, colIndex) => {
      if (token === ".") {
        return;
      }
      context.fillStyle = palette[token];
      context.fillRect(x + colIndex * scale, y + rowIndex * scale, scale, scale);
    });
  });
}

function shadeColor(color, percent) {
  const num = parseInt(color.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `#${(0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1)}`;
}

function drawHill(context, x, baseY, width, height) {
  context.beginPath();
  context.moveTo(x, baseY);
  context.lineTo(x + width * 0.24, baseY - height * 0.36);
  context.lineTo(x + width * 0.42, baseY - height * 0.26);
  context.lineTo(x + width * 0.66, baseY - height * 0.74);
  context.lineTo(x + width, baseY);
  context.closePath();
  context.fill();
}

function drawPine(context, x, y, scale, color) {
  context.fillStyle = "#111a17";
  context.fillRect(x - 3 * scale, y, 6 * scale, 45 * scale);
  context.fillStyle = color;
  for (let tier = 0; tier < 3; tier += 1) {
    const tierY = y - 30 * scale + tier * 15 * scale;
    const half = (20 - tier * 2) * scale;
    context.beginPath();
    context.moveTo(x, tierY);
    context.lineTo(x - half, tierY + 34 * scale);
    context.lineTo(x + half, tierY + 34 * scale);
    context.closePath();
    context.fill();
  }
}

function drawWatchtower(context, x, y) {
  context.fillStyle = "#18171d";
  context.fillRect(x + 14, y + 45, 48, 120);
  context.fillStyle = "#4a4655";
  context.fillRect(x + 19, y + 48, 38, 112);
  context.fillStyle = "#676170";
  context.fillRect(x + 11, y + 38, 54, 13);
  context.fillStyle = "#292531";
  context.beginPath();
  context.moveTo(x, y + 40);
  context.lineTo(x + 38, y);
  context.lineTo(x + 76, y + 40);
  context.closePath();
  context.fill();
  context.fillStyle = "#f3bd4f";
  context.fillRect(x + 31, y + 67, 14, 11);
  context.fillStyle = "#17151c";
  for (let step = 0; step < 4; step += 1) {
    context.fillRect(x + 27, y + 94 + step * 18, 22, 6);
  }
}

function drawTent(context, x, y) {
  context.fillStyle = "#3b2536";
  context.beginPath();
  context.moveTo(x, y + 46);
  context.lineTo(x + 42, y);
  context.lineTo(x + 88, y + 46);
  context.closePath();
  context.fill();
  context.fillStyle = "#6f334c";
  context.beginPath();
  context.moveTo(x + 42, y);
  context.lineTo(x + 45, y + 46);
  context.lineTo(x + 88, y + 46);
  context.closePath();
  context.fill();
  context.fillStyle = "#17121a";
  context.beginPath();
  context.moveTo(x + 43, y + 20);
  context.lineTo(x + 58, y + 46);
  context.lineTo(x + 31, y + 46);
  context.closePath();
  context.fill();
  context.fillStyle = "#d7a94a";
  context.fillRect(x + 40, y - 8, 4, 58);
}

function drawForge(context, x, y, timestamp) {
  context.fillStyle = "#17161a";
  context.fillRect(x, y, 75, 31);
  context.fillStyle = "#6b5b55";
  context.fillRect(x + 6, y + 5, 63, 22);
  context.fillStyle = "#272329";
  context.fillRect(x + 18, y + 7, 39, 18);
  drawTorch(context, x + 37, y + 8, timestamp, 24);
  context.fillStyle = "#80838c";
  context.fillRect(x + 84, y + 8, 31, 10);
  context.fillRect(x + 91, y + 18, 18, 8);
}

function drawTorch(context, x, y, timestamp, radius = 42) {
  const flicker = reduceMotion ? 0 : Math.sin(timestamp / 76 + x) * 4;
  const glow = context.createRadialGradient(x, y, 2, x, y, radius + flicker);
  glow.addColorStop(0, "rgba(255,225,130,0.45)");
  glow.addColorStop(0.5, "rgba(238,127,43,0.16)");
  glow.addColorStop(1, "rgba(238,90,30,0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x, y, radius + flicker, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#74301f";
  context.fillRect(x - 3, y + 7, 6, 18);
  context.fillStyle = "#ef7830";
  context.fillRect(x - 6, y - 3, 12, 15);
  context.fillStyle = "#ffe27a";
  context.fillRect(x - 2, y - 7 - Math.round(flicker / 2), 5, 13);
}

function drawForegroundFoliage(context, width, height, color) {
  context.fillStyle = color;
  for (let x = -8; x < width + 12; x += 24) {
    const blade = 12 + ((x * 7) % 22);
    context.beginPath();
    context.moveTo(x, height);
    context.lineTo(x + 8, height - blade);
    context.lineTo(x + 13, height);
    context.closePath();
    context.fill();
  }
}

function drawVines(context, x, y, length) {
  context.strokeStyle = "#254735";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(x, y);
  context.bezierCurveTo(x + 18, y + length * 0.25, x - 12, y + length * 0.7, x + 12, y + length);
  context.stroke();
  context.fillStyle = "#356344";
  for (let offset = 22; offset < length; offset += 27) {
    context.fillRect(x + (offset % 2 ? 2 : -8), y + offset, 12, 6);
  }
}

function drawCracks(context, x, y) {
  context.strokeStyle = "rgba(8,8,12,0.7)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + 13, y + 18);
  context.lineTo(x + 5, y + 33);
  context.lineTo(x + 21, y + 51);
  context.moveTo(x + 13, y + 18);
  context.lineTo(x + 28, y + 11);
  context.stroke();
}

function drawGroundShadow(context, x, y, width, height) {
  context.save();
  context.translate(x, y);
  context.scale(width, height);
  const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "rgba(4,5,13,0.78)");
  shadow.addColorStop(0.55, "rgba(4,5,13,0.52)");
  shadow.addColorStop(1, "rgba(4,5,13,0)");
  context.fillStyle = shadow;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function drawEnemyAura(context, enemy, x, y, width, height) {
  const charged = enemy.energy >= (enemy.boss ? 82 : COMBAT_ENERGY_MAX);
  const guarding = getEnemyIntent(enemy).tone === "guard";
  if (!charged && !guarding && !enemy.boss) return;
  const radius = Math.max(width, height) * 0.64;
  const centerX = x + width / 2;
  const centerY = y + height * 0.5;
  const aura = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
  const color = charged ? "255,55,45" : guarding ? "105,224,255" : "255,150,52";
  aura.addColorStop(0, `rgba(${color},0.65)`);
  aura.addColorStop(1, `rgba(${color},0)`);
  context.save();
  context.globalCompositeOperation = "lighter";
  context.fillStyle = aura;
  context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);
  context.restore();
}

function drawSceneEffects(context, timestamp, width) {
  let playerFloatOffset = 0;
  let enemyFloatOffset = 0;
  sceneEffects.forEach((effect) => {
    const effectAge = timestamp - effect.startedAt;
    if (effectAge < 0 || effectAge > 720) return;
    const offset = effect.type === "enemy-hit" ? enemyFloatOffset++ : playerFloatOffset++;
    context.save();
    drawSceneEffect(context, effect, effectAge, width, offset);
    context.restore();
  });
}

function drawSceneEffect(context, effect, effectAge, width, stackOffset) {
  const progress = clamp(effectAge / 720, 0, 1);
  const enemyTarget = effect.type === "enemy-hit";
  const x = width * (enemyTarget ? 0.75 : 0.265);
  const y = 95 - progress * 47 + stackOffset * 38;
  context.globalAlpha = Math.min(1, (1 - progress) * 2);
  if (effect.type === "descent") {
    context.fillStyle = "#9ff8ff";
    for (let row = 0; row < 3; row++) {
      const top = 145 + row * 17 + progress * 83;
      for (let step = -4; step <= 4; step++) {
        context.fillRect(width / 2 + step * 7 - 3.5, top - Math.abs(step) * 4, 7, 8);
      }
    }
    return;
  }
  if (effect.type === "brace") {
    context.fillStyle = "#8de4f6";
    [22, 30, 36, 40, 36, 30, 18].forEach((size, row) => {
      context.fillRect(x - size / 2, 184 + row * 7, size, 4);
    });
    return;
  }
  if (["victory", "boss-victory"].includes(effect.type)) {
    context.fillStyle = "#ffdc70";
    for (let spark = 0; spark < 16; spark++) {
      const angle = spark * (Math.PI / 8);
      context.fillRect(width * 0.72 + Math.cos(angle) * progress * 98, 260 + Math.sin(angle) * progress * 75, 6, 6);
    }
    return;
  }
  const healing = effect.type === "heal";
  context.fillStyle = healing ? "#95ffbd" : enemyTarget ? "#ff5167" : "#ffe066";
  if (effectAge < 220 && !healing && !app.state.run.lastCombatReport) {
    const radius = 12 + progress * 168;
    for (let spark = 0; spark < 8; spark++) {
      const angle = spark * Math.PI / 4;
      context.fillRect(x + Math.cos(angle) * radius, 214 + Math.sin(angle) * radius, 7, 7);
    }
  }
  const label = healing ? (effect.value ? `+${effect.value}` : "+") : `−${effect.value}`;
  context.font = '900 38px monospace';
  context.lineWidth = 7;
  context.lineJoin = "round";
  context.strokeStyle = "#130e19";
  context.textAlign = "center";
  context.strokeText(label, x, y);
  context.fillText(label, x, y);
}

function drawVignette(context, width, height) {
  context.save();
  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(3,5,15,0.20)");
  shade.addColorStop(0.14, "rgba(3,5,15,0)");
  shade.addColorStop(0.86, "rgba(3,5,15,0)");
  shade.addColorStop(1, "rgba(3,5,15,0.29)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
  context.restore();
}
