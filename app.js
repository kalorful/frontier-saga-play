const STORAGE_KEY = "dungeon-legends-vertical-slice";
const CORRUPT_SAVE_KEY = `${STORAGE_KEY}-corrupt-backup`;
const ONBOARDING_KEY = `${STORAGE_KEY}-onboarding-v2`;
const SAVE_SCHEMA_VERSION = 6;
const SAVE_EXPORT_FORMAT = "frontier-saga-save";
const MAX_SAVE_CHARACTERS = 2_000_000;
const MAX_INVENTORY_ITEMS = 200;
const MAX_PENDING_ITEMS = 50;
const MAX_LOG_ENTRY_LENGTH = 500;
const QUEST_ENERGY_CAP = 1000;
const QUEST_REGEN_MS = 18_000; // 200 points per hour, also while closed.
const ENTRY_FEES = { "verdant-woods": 25, "frostpeak-bastion": 35, "sunscar-wastes": 40, "astral-archive": 50 };
const MAX_PARTY_MEMBERS = 4;
const MAX_ENEMIES_PER_FIGHT = 10;
const PATROL_RECOVERY_KITS = 2; // Discovery supplies only.
// Class meters use the existing 0–100 save slot. Enemy charge and Quest Energy are separate.
const HEAT_DAMAGE_PER_STACK = 0.06;
const restCosts = { short: 1, long: 10 };
const classResources = {
  vanguard: { name: "Fury", rule: "Gain 24 on a damaging basic action (30 for Twinfang) and 6 per enemy hit taken, including Shield damage." },
  warden: { name: "Resolve", rule: "Gain 16 on a basic and 6 whenever an enemy strike hits a friendly Shield." },
  arcanist: { name: "Mana", rule: "Spells cost 25. Basic attacks alternate with spells while Mana lasts. Only rests restore Mana. Long rests also ready the next spell." },
  medic: { name: "Care", rule: "Gain 16 on a basic, plus 12 if anyone is hurt. Urgent healing costs 78 below 72% HP. Normal healing costs 100." },
  ranger: { name: "Aim", rule: "Gain 18 on a basic, plus 12 against a full-HP or Exposed target." },
  duelist: { name: "Momentum", rule: "Gain 18 on a basic, plus 18 on a critical hit or kill." },
  cantor: { name: "Harmony", rule: "Gain 12 on a basic and 10 whenever another hero uses a skill." },
  alchemist: { name: "Reagents", rule: "Gain 18 on a basic, plus 12 if a foe is Poisoned or Bleeding." },
};
const resourceName = hero => classResources[hero.id]?.name || "Energy";
const campSkills = {
  vanguard: { short: "+12 Fury", long: "+30 Fury", name: "Find the seam", effect: "Sunder the most armored foe by 3 for 3 rounds." },
  warden: { short: "+10% Shield for everyone", long: "+25 Resolve", name: "Brace the line", effect: "After round 1, restore 50% Shield to survivors." },
  arcanist: { short: "+25 Mana", long: "Full Mana and ready to cast", name: "Unravel wards", effect: "Strip 60% of each foe’s current Shield." },
  medic: { short: "+4% HP for everyone", long: "+10% HP for everyone", name: "Field dressing", effect: "After round 1, heal survivors for 20% HP." },
  ranger: { short: "+12 Aim and remove 1 Cold", long: "+30 Aim and clear Cold", name: "Lay a snare", effect: "Drain 35 Energy from every foe." },
  duelist: { short: "+15 to the lowest meter except Mana", long: "+35 to the lowest meter except Mana", name: "Call a challenge", effect: "Expose the strongest foe for 3 rounds." },
  cantor: { short: "+6 to all meters except Mana", long: "+12 to all meters except Mana", name: "Marching song", effect: "Grant 30 to all standing heroes’ meters except Mana." },
  alchemist: { short: "+15 Reagents and clear Frail", long: "+30 Reagents and revive at full HP", name: "Venom coating", effect: "Poison up to 3 strong foes for 2 rounds." },
};

const COMBAT_ENERGY_MAX = 100;
const ARMOR_CONSTANT = 8;
const COMBAT_ENERGY_GAIN = 24;
const FOCUS_ENERGY_COST = 12;
const CHARGED_STRIKE_BONUS = 32;
const DUNGEON_BOSS_FLOOR = 4;
const BOSS_CLEAR_GOLD_BONUS = 25;
const BOSS_KILL_XP = 20;
const depthXpRates = { "sunscar-wastes": 2, "astral-archive": 2.75 };

function regionalRewards(regionId) {
  const rate = depthXpRates[regionId] || 1;
  return `Depth XP ×${rate} · Boss +${BOSS_KILL_XP * rate} XP` +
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
const MAX_EQUIPPED_ABILITIES = 3;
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
    energyStart: 42,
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
const defaultPartyIds = partyRoleTemplates.slice(0, MAX_PARTY_MEMBERS).map((role) => role.id);
const defaultLeaderId = defaultPartyIds[0];
const classLore = {
  vanguard: "A road guard who survived the flood. Break the enemy line, chain quick strikes or spend personal Shield to protect allies.",
  warden: "A gatekeeper trained to shelter caravans. Rebuild the squad’s Shields before a volley or cover a wounded ally.",
  arcanist: "A scholar of the blue script. Spend a limited store of Mana on lightning, fire or wards. Only resting refills it.",
  medic: "A field surgeon from the river hospice. Watch the injured and hold Care until someone needs treatment.",
  ranger: "A pathfinder who reads tracks before dawn. Mark prey for the squad, spread Exposure or bleed a stubborn foe.",
  duelist: "A former toll-road champion. Finish weakened foes, steal a charged turn or cut through the front rank.",
  cantor: "A keeper of the marching songs. Turn allied skills into rhythm and accelerate the party’s next techniques.",
  alchemist: "A distiller from the flooded gardens. Poison groups, exploit lingering wounds or turn the same mixtures into medicine.",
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
  return id === "vanguard" ? "Fighter" : partyRoleById.get(id).role;
}

function normalizeHeroName(value, leaderId) {
  const name = typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, 32).replace(/[\ud800-\udbff]$/, "")
    : "";
  return name || partyRoleById.get(leaderId).name;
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
    { id: "folding-barricade", name: "Folding Barricade", description: "Find cover to recharge the party’s Shields." },
    { id: "pulse-coil", name: "Pulse Coil", description: "Bulwark Pulse restores 2 extra Shield per ally." },
  ],
  arcanist: [
    { id: "rune-prism", name: "Rune Prism", description: "Dispel enemy Shields before battle." },
    { id: "prism", name: "Storm Prism", description: "Chain Spark deals 12% more damage." },
  ],
  medic: [
    { id: "rescue-satchel", name: "Rescue Satchel", description: "Revive or heal the weakest ally before battle." },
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
    { id: "arms", name: "Ridgebreaker", style: "Line breaker", description: "A two-handed opener. First hits against full HP deal +15% and cut Armor by 3 for two rounds so allies can follow through." },
    { id: "fury", name: "Twinfang", style: "Technique specialist", description: "Two 55% strikes can split across foes. Gain 30 Fury per damaging basic. After a technique, keep 10 Fury for the next one." },
    { id: "protection", name: "Oathguard", style: "Bodyguard", description: "+2 Armor. Spend Shield to intercept 25% for allies, 40% below half HP. Guard skills restore 50% Shield to self, 24% to allies. Basics −15%." },
  ],
  warden: [
    { id: "bastion", name: "Bastion", style: "Party defense", description: "Pulse restores 42% Shield to all standing heroes, then strikes." },
    { id: "sentinel", name: "Sentinel", style: "Rescue", description: "Raise a physical shield for the most injured ally and yourself. Restore 75% Shield to each, then strike." },
    { id: "tempest", name: "Tempest", style: "Counterattack", description: "Pulse restores 25% Shield to all and strikes up to two foes." },
  ],
  arcanist: [
    { id: "storm", name: "Storm", style: "Crowd damage", description: "Chain Spark hits up to three foes at 105% power each." },
    { id: "ember", name: "Ember", style: "Single target", description: "Focus a 185% Spark on the strongest foe. Deals 225% if Exposed." },
    { id: "frost", name: "Frost", style: "Control", description: "Cast Frost Ward on all standing heroes for 25% Shield. Hit up to two foes at 85% and Weaken them." },
  ],
  medic: [
    { id: "triage", name: "Triage", style: "Emergency care", description: "Urgent Mend restores 28% HP and some Shield. Normal Mend heals 20%." },
    { id: "lifebloom", name: "Lifebloom", style: "Group care", description: "Mend heals each injured hero for 12% HP plus a quarter of the healing bonus. No Shield repair." },
    { id: "surgeon", name: "Surgeon", style: "Battle support", description: "Mend restores 21% HP and grants 32 resource. A mage’s share goes to the lowest living non-Mana meter. No Shield repair." },
  ],
  ranger: [
    { id: "tracker", name: "Tracker", style: "Mark", description: "Mark hits the strongest foe at 112% and Exposes it for three rounds." },
    { id: "falconer", name: "Falconer", style: "Crowd control", description: "Mark up to two foes at 75% each and Expose both for two rounds." },
    { id: "stalker", name: "Stalker", style: "Pursuit", description: "Hit the foe with the most HP + Shield at 165%. Apply Bleed for three rounds instead of Exposure." },
  ],
  duelist: [
    { id: "finisher", name: "Finisher", style: "Execute", description: "Flourish hits at 125%, rising to 215% at half HP or less." },
    { id: "fencer", name: "Fencer", style: "Disruption", description: "Hit the most charged foe at 130% and drain 45 Energy." },
    { id: "dancer", name: "Blade Dancer", style: "Cleave", description: "Flourish hits up to three foes at 85% each. A kill refunds 10 Momentum once per cast, plus 24 with Tempo Sash." },
  ],
  cantor: [
    { id: "herald", name: "Herald", style: "Tempo", description: "Chorus grants 24 to other standing heroes’ meters except Mana, then strikes." },
    { id: "skald", name: "Skald", style: "Soloist", description: "Chorus adds 45 to the lowest allied meter except Mana and strikes at 155%." },
    { id: "hymnist", name: "Hymnist", style: "Sustain", description: "Restore 20% Shield to all, add 12 to other heroes’ meters except Mana, then strike." },
  ],
  alchemist: [
    { id: "botanist", name: "Botanist", style: "Poison & aid", description: "Bloom hits two foes at 70%, Poisons for two rounds and heals one hero for 10%." },
    { id: "venom", name: "Venomist", style: "Persistent damage", description: "Bloom hits the strongest foe at 110% and inflicts double Poison for three rounds. No base heal." },
    { id: "apothecary", name: "Apothecary", style: "Restoration", description: "Bloom hits one foe at 90% and heals one hero for 22% instead of inflicting Poison." },
  ],
};

function getSpecialization(roleId, player = app.state.player) {
  const choices = specializationDefinitions[roleId];
  return choices.find((spec) => spec.id === player.specializations?.[roleId]) || choices[0];
}

// Each row is in turn order. Unlisted kit choices use the companion's patrol kit.
const formationPresets = [
  {
    id: "first-clear", name: "First clear", summary: "Protect the squad and repair damage.",
    lineup: [["vanguard", "protection"], ["warden", "bastion", "pulse-coil"], ["arcanist", "storm"], ["medic", "triage"]],
  },
  {
    id: "boss-hunt", name: "Boss hunt", summary: "Pair Tracker and Ember against a single foe.",
    lineup: [["vanguard", "arms"], ["ranger", "tracker"], ["arcanist", "ember", "prism"], ["medic", "surgeon", "mend-wrap"]],
  },
  {
    id: "fast-patrol", name: "Fast patrol", summary: "Charge allies early and clear groups.",
    lineup: [["vanguard", "fury"], ["cantor", "herald", "brass-reed"], ["duelist", "dancer", "tempo-sash"], ["alchemist", "botanist"]],
  },
];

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
const abilityDefinitions = expansionContent.abilities || [];
const achievementDefinitions = expansionContent.achievements || [];
const boonDefinitions = expansionContent.boons || [];
const eliteTraitDefinitions = expansionContent.eliteTraits || [];
const specialistEventDefinitions = expansionContent.specialistEvents || [];
const expeditionEventDefinitions = [...(expansionContent.events || []), ...specialistEventDefinitions];
const astralLawDefinitions = expansionContent.laws || [];
const regionalQuestDefinitions = expansionContent.quests || [];
const regionalEnemyDefinitions = expansionContent.enemies || [];
const regionalItemDefinitions = expansionContent.items || [];
const regionalRecipeDefinitions = expansionContent.recipes || [];
const regionDefinitions = expansionContent.regions || [];
const equipmentSetDefinitions = expansionContent.sets || [];
const SCENE_LOGICAL_HEIGHT = 360;
const sceneAssetSources = {
  camp: "assets/scenes/ridge-market.png",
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
    `alt:${id}`, defaultPartyIds.includes(id) ? "assets/art/founders-alt.png" : "assets/art/recruits-alt.png",
  ])),
  fighter: "assets/art/fighter.png",
  "fighter:arms": "assets/art/fighter-builds.png",
  "fighter:fury": "assets/art/fighter-builds.png",
  ...Object.fromEntries(
    Object.entries(partyPortraitSources).map(([id, source]) => [`party:${id}`, source])
  ),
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
    "text": "The Kingdom is pushing its borders beyond the ridge. In the capital, the new roads run straight across the royal map. Out here on the Frontier, the last three grain wagons turned back.",
    "note": "“Monsters hold the road through Verdant Woods. We have enough soldiers to guard the gates. Who’s going to feed the town?”"
  },
  {
    "location": "Ridge Camp",
    "title": "Your royal warrant",
    "text": "Adventurers come to Frontier towns chasing glory. Most sign on with a Company licensed by the Crown. Today, in the hiring hall at Ridge Camp, you founded one of your own.",
    "note": "Your royal warrant gives you command. Hire heroes, hunt monsters and protect the towns by whatever means you see fit."
  },
  {
    "location": "The Company roll",
    "title": "Gold and glory",
    "text": "Every patrol carries a magic tablet. It records each monster slain and sends word to the royal treasury. After each fight, the gold goes straight to camp.",
    "note": "Hunt monsters and complete quests to make your name. The Crown ranks Companies by glory, measured in total EXP."
  },
  {
    "location": "Verdant Woods",
    "title": "The first contract",
    "text": "The miller lays a broken wagon wheel on your desk. Three claw marks on the rim glow in answer to your tablet. Old hunters know that seal. It belongs to the Wyvern’s Court, a council older than the Kingdom.",
    "note": "Send four heroes to clear the grain road. Bring back materials, forge better gear and follow the seal into the depths."
  }
];

// These are records of existing victories. A player can discover the regions in any order.
const courtRecords = [
  [
    "verdant-woods",
    "The grain road",
    "The first grain wagon reaches Ridge Camp before dawn. At the mill, the driver presses your tablet against the three cuts on the wheel. A line appears beneath the bounty total. “Road reopened. Witnesses, forty households.”"
  ],
  [
    "frostpeak-bastion",
    "The old oath",
    "The hinges of the innermost gate face into the mountain. Beneath the Castellan’s gauntlet lies a soldier’s oath, sworn before the Wyvern’s Court. “We hold this gate so that what sleeps below can never reach the road.”"
  ],
  [
    "sunscar-wastes",
    "Two signatures",
    "A glassmaker holds a shard from the Devourer’s hoard to the sun. It casts the shadow of a treaty. A human hand and a wyvern’s claw signed the same promise. Anyone who builds a road must keep it safe for every traveller."
  ],
  [
    "astral-archive",
    "The summons",
    "On the Unwritten King’s desk lies the Crown’s petition to extend its borders. The last page has been waiting for your tablet. In the margin, three cuts begin to glow. “Let the Company that kept the road come forward and speak.”"
  ]
];

const onboardingSteps = [
  {
    title: "Into the woods",
    text: "Command from Ridge Camp. Send four heroes into Verdant Woods to reopen the grain road. Cull the Verge asks for six kills across as many patrols as you need.",
    points: [
      "Entry costs 25–50 Quest Energy. Each search or Hunt costs 1. Recover 200 per hour, even offline. Exit secures bonus XP.",
      "After a win, search for the way down or Hunt for extra materials. Every foe in a Hunt starts charged.",
      "Kills and discoveries earn XP. Exit keeps all bonus XP, Run keeps a quarter and defeat keeps only secure XP.",
    ],
  },
  {
    title: "Fight or run",
    text: "Fight plays one round. Heroes act in party order and spend class resources automatically. Most skills need 100. Spells cost 25 Mana and only rests refill it.",
    points: [
      "Armor reduces each hit. Green Shield absorbs the rest before HP. Lose all yellow HP and a hero falls.",
      "Focus marks a foe for single-target skills. Basics follow for one round and gain 12 less Energy if redirected.",
      "The magic tablet pays for kills after each fight. That gold stays safe. Run saves 30% of each pack resource and defeat saves 10%.",
    ],
  },
  {
    title: "Prepare for the next patrol",
    text: "Rest as often as you like between fights. Spend 1 Quest Energy for a short rest or 10 for a long rest. Pick a hero to prepare for the next fight.",
    points: [
      "Each class has three paths. Select a hero at camp to switch paths or swap companions. Field kits unlock discoveries. Battle kits strengthen skills.",
      "Visit the Barracks to change your squad, the Training Hall to learn skills, the Market to trade and the Blacksmith to forge.",
      "Party power sets enemy strength on entry. Deeper floors raise the chance of elite pairs.",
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
      { id: "moss-wolf", name: "Moss Wolf", hp: 30, attack: [5, 8], gold: [8, 12], materials: { hide: 1, iron: 0, fang: 0, ember: 0 }, color: "#95d5b2" },
      { id: "bandit-scout", name: "Bandit Scout", hp: 34, attack: [6, 9], gold: [10, 14], materials: { hide: 0, iron: 1, fang: 0, ember: 0 }, color: "#ffbe0b" },
    ],
  },
  {
    floor: 2,
    enemies: [
      { id: "crypt-spider", name: "Crypt Spider", hp: 40, attack: [7, 11], gold: [12, 18], materials: { hide: 1, iron: 1, fang: 0, ember: 0 }, color: "#90e0ef" },
      { id: "ash-cultist", name: "Ash Cultist", hp: 44, attack: [8, 12], gold: [14, 19], materials: { hide: 0, iron: 2, fang: 0, ember: 0 }, color: "#ef476f" },
    ],
  },
  {
    floor: 3,
    enemies: [
      { id: "wyvern-whelp", name: "Wyvern Whelp", hp: 56, attack: [10, 15], gold: [18, 26], materials: { hide: 1, iron: 2, fang: 1, ember: 0 }, color: "#74c69d" },
      { id: "gloom-knight", name: "Gloom Knight", hp: 62, attack: [11, 16], gold: [20, 28], materials: { hide: 0, iron: 3, fang: 1, ember: 0 }, color: "#cdb4db" },
    ],
  },
  {
    floor: 4,
    enemies: [
      { id: "wyvern-guardian", name: "Wyvern Guardian", hp: 94, attack: [14, 20], gold: [28, 38], materials: { hide: 0, iron: 3, fang: 2, ember: 1 }, color: "#ff7b00", boss: true,
        phase: { threshold: 0.5, name: "Broken Sky", attackMultiplier: 1.08, armor: 0 } },
    ],
  },
];

const allEnemyDefinitions = [
  ...enemiesByFloor.flatMap((floor) => floor.enemies.map((enemy) => ({ ...enemy, regionId: "verdant-woods", depths: [floor.floor] }))),
  ...regionalEnemyDefinitions.map(enemy => ({ ...enemy })),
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
function partyPower(party) {
  let offense = 0, defense = 0;
  for (const hero of party) {
    const meanHit = (hero.attack[0] + hero.attack[1]) / 2;
    offense += meanHit * (1 + hero.criticalChance * 0.5) * (1 + (hero.skillPower - 1) * 0.25) * (1 + (hero.armorPenetration || 0) / 1000);
    defense += hero.maxShield + hero.armor * 4;
  }
  // Five heroes also take a fifth action every round. Price the extra turn
  // independently of current health, so losing a hero cannot weaken the encounter.
  const rating = Math.round(Math.sqrt(offense * defense));
  return party.length === 5 ? Math.round(rating * 1.5) : rating;
}

// These reference parties match a starter squad and typical early regional gear.
// Sublinear scaling leaves most of each upgrade with the player.
const regionPower = { "verdant-woods": 68, "frostpeak-bastion": 115, "sunscar-wastes": 165, "astral-archive": 225 };
function enemyStrength({ regionId, partyPower: power }) {
  const reference = regionPower[regionId] || regionPower["verdant-woods"];
  const ratio = (power || reference) / reference;
  return { hp: Math.max(0.92, ratio ** 0.35), attack: Math.max(0.92, ratio ** 0.24) };
}

function enemyStrengthText(regionId, power) {
  const stats = enemyStrength({ regionId, partyPower: power });
  return `Party power ${power} · Foes at ${Math.round(stats.hp * 100)}% base HP and ${Math.round(stats.attack * 100)}% Attack`;
}

function elitePairChance(floor) {
  return clamp((floor - 1) * 12, 0, 60);
}

const formationTactics = {
  normal: () => "Watch the enemy Energy bars.",
  guard: lead => `${lead} starts guarding. Bypass the block or switch targets.`,
  rush: lead => `${lead} starts one strike from full charge.`,
  wall: () => "Ironbound guards. Watch the Brutal attacker.",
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

function encounterTactic(run) {
  const group = enemyParties[run.regionId]?.[run.floor - 1]?.find(row => row.name === run.enemyParty);
  const title = (group?.elite ? "Elite pair · " : "") + enemyPartyName(run);
  if (run.huntMaterial) return title + (run.enemyParty === glassHunt.name ? " · Glass Hex in round 2." : "") + " · All foes start charged.";
  if (!group || run.turn > 1) return title;
  const lead = getActiveCombatEnemies(run).find(foe => !foe.boss);
  return lead ? title + " · " + formationTactics[group.opening](lead.name) : title;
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
  const traits = group.opening === "wall" ? ["armored", "brutal"]
    : group.opening === "ambush" ? ["brutal", "cunning"] : [];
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
    description: "Craft a sturdy weapon upgrade for the squad.",
    costGold: 45,
    materials: { iron: 3, hide: 1, fang: 0, ember: 0 },
    createItemId: "ironblade",
  },
  {
    id: "forge-wardplate",
    name: "Forge Wardplate",
    description: "Turn monster scraps into durable armor.",
    costGold: 60,
    materials: { iron: 3, hide: 2, fang: 0, ember: 0 },
    createItemId: "wardplate",
  },
  {
    id: "forge-war-band",
    name: "Forge War Band",
    description: "A small charm that sharpens battlefield instincts.",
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
    description: "Heavy training raises the squad's attack range.",
    effect: "Gain +2 attack per rank.",
  },
  {
    id: "bulwark",
    name: "Bulwark",
    maxRank: 2,
    description: "Shield discipline softens enemy blows.",
    effect: "Add 1 Armor before class modifiers per rank.",
  },
  {
    id: "scavenger",
    name: "Scavenger",
    maxRank: 2,
    description: "You know which monster parts and coin pouches to keep.",
    effect: "Gain +10% battle gold and +1 extra material on wins per rank.",
  },
  {
    id: "precision",
    name: "Precision",
    maxRank: 3,
    description: "Measured footwork turns narrow openings into decisive strikes.",
    effect: "Gain +4% critical chance per rank.",
  },
  {
    id: "field-medicine",
    name: "Field Medicine",
    maxRank: 3,
    description: "Frontier medicine keeps the entire squad moving.",
    effect: "Medic skills heal +5% and field recovery repairs +3% HP per rank.",
  },
  {
    id: "adrenaline",
    name: "Adrenaline",
    maxRank: 2,
    description: "Enter every patrol ready to unleash advanced techniques.",
    effect: "Start with +12 class resource per rank. Mana already starts full.",
  },
  {
    id: "executioner",
    name: "Executioner",
    maxRank: 2,
    description: "Exploit failing defenses to close dangerous fights quickly.",
    effect: "Deal +15% damage per rank below 35% enemy HP.",
  },
  {
    id: "pathfinder",
    name: "Pathfinder",
    maxRank: 2,
    description: "Secret routes reveal richer caches and overlooked salvage.",
    effect: "Gain one extra cache material, +15% discovery gold and +4 points of bonus material chance per rank.",
  },
  {
    id: "warden",
    name: "Warden",
    maxRank: 2,
    description: "Perfect shield angles protect the entire formation.",
    effect: "Increase squad Shields and shield recharge by 8% per rank.",
  },
];

const questTemplates = [
  {
    id: "kill-count",
    name: "Cull the Verge",
    description: "The millers need the grain road open. Defeat 6 enemies across any number of patrols.",
    type: "kills",
    target: 6,
    rewardGold: 35,
    rewardMaterials: { hide: 1, iron: 1, fang: 0, ember: 0 },
  },
  {
    id: "deep-delve",
    name: "Into the Dark",
    description: "Reach Dungeon Level 3 in one patrol.",
    type: "floor",
    target: 3,
    rewardGold: 45,
    rewardMaterials: { hide: 0, iron: 2, fang: 1, ember: 0 },
  },
  {
    id: "forge-duty",
    name: "Forge Duty",
    description: "Craft any 2 items at camp.",
    type: "crafts",
    target: 2,
    rewardGold: 30,
    rewardMaterials: { hide: 0, iron: 1, fang: 1, ember: 0 },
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
let formationSlot = 0;
let formationBackup = null;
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
// Selection is an uncommitted UI choice. Keep the object reference so a new
// encounter (even one with identical combat IDs) cannot inherit an order.
const forecastSamples = 60;
const forecastColumns = [];
let previewRoll = null;
let recordingHits = null;
let focusTarget = null;
let focusBasics = false;
let autoBattle = null;
let reforgeSelection = null;
let pinFocus = false;

// Barracks improvements belong to the camp. No individual hero owns these upgrades.
const campImprovements = {
  supplies: ["Pack frames", "Carry 3 Discovery supplies instead of 2.", 2, 140, "hide", 6],
  reserve: ["Reserve cistern", "Raise the Quest Energy limit from 1,000 to 1,100.", 4, 450, "ember", 8],
  relay: ["Signal relay", "Recover 225 Quest Energy per hour instead of 200.", 10, 1000, "rime", 12],
  company: ["Fifth bunk", "Deploy a fifth hero. Five heroes add 50% to their combined power rating for enemy scaling.", 18, 2500, "sunshard", 25],
};
function energyLimit(meta) { return QUEST_ENERGY_CAP + (meta.upgrades?.reserve ? 100 : 0); }
function regenInterval(meta) { return meta.upgrades?.relay ? 16000 : QUEST_REGEN_MS; }
function supplyLimit(meta) { return PATROL_RECOVERY_KITS + (meta.upgrades?.supplies ? 1 : 0); }
function improvementReady(key) {
  if (!Object.hasOwn(campImprovements,key)) return false;
  const {run,meta,player}=app.state;
  const [,,rank,gold,material,count]=campImprovements[key];
  return run.status==="camp" && !meta.upgrades[key] && meta.renown>=rank &&
    meta.totalGold>=gold && player.stashMaterials[material]>=count;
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
  player.stashMaterials[material]-=count;
  meta.upgrades[key]=true;
  reportCampAction(name+" built at Ridge Camp.");
  if(key==="company") return toggleFifth();
  saveAndRender();
}
function toggleFifth() {
  const {player,meta,run}=app.state;
  if(run.status!=="camp" || !meta.upgrades.company) return;
  formationBackup=null;
  const next=player.partyIds.length===5?4:5;
  player.partyIds=normalizePartyIds(player.partyIds,player.leaderId,next);
  player.partySize=next;
  formationSlot=next-1;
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
  board.innerHTML=`<p class="micro-copy">${away?"Trade on return to camp.":"Trade one unit at a time."} Regional ingredients come from patrols.</p>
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
function renderImprovements() {
  const {player,meta,run}=app.state;
  const panel=document.getElementById("facilities");
  panel.innerHTML=`<p class="town-balance">${meta.totalGold} gold · ${meta.renown} Renown</p>`+
    Object.entries(campImprovements).map(([key,[name,desc,rank,gold,item,n]])=>{
      const owned=meta.upgrades[key];
      return `<article class="improvement"><strong>${name}</strong><p>${desc}</p>
        ${owned?"":`<small>${rank} Renown · ${gold} gold · ${sentenceCase(item)} ${player.stashMaterials[item]}/${n}</small>`}
        <button data-improve="${key}" ${improvementReady(key)?"":"disabled"}>${owned?"Built":meta.renown<rank?"Locked":"Build · "+gold+"g"}</button>
        ${key==="company" && owned && run.status==="camp"?`<button data-fifth>Deploy ${player.partySize===5?"four":"five"} heroes</button>`:""}</article>`;
    }).join("");
  panel.querySelectorAll("[data-improve]").forEach(b=>b.onclick=()=>improveCamp(b.dataset.improve));
  panel.querySelector("[data-fifth]")?.addEventListener("click",toggleFifth);
}
function enterBuilding(launcher) {
  if (app.state.run.status!=="camp") return;
  const routes={
    barracks:["fighter","formationGroup","barracksGroup"],training:["fighter","talentsGroup","techniqueGroup"],
    smith:["forge","forgeGroup"],market:["forge","marketGroup"],equipment:["fighter","gearGroup"]
  };
  const [tab,...groups]=routes[launcher.dataset.building];
  activateProgressionTab(tab,launcher,true);
  const panel=document.getElementById("panel-"+tab);
  panel.querySelectorAll("details.drawer-group").forEach(group=>group.open=groups.includes(group.id));
  if(launcher.dataset.building==="training")groups.reverse();
  app.elements.sidebarDrawerTitle.textContent=launcher.querySelector("b")?.textContent || "Equipment";
  const group=document.getElementById(groups[0]);
  group.open=true;
  group.scrollIntoView?.({block:"start"});
  group.querySelector("summary")?.focus({preventScroll:true});
}
function renderTown() {
  const {meta,run,world,player}=app.state;
  const camp=run.status==="camp";
  document.getElementById("campMap").hidden=!camp;
  document.getElementById("campDispatch").hidden=!camp;
  document.getElementById("ledgerOpen").hidden=!app.state.battleHistory?.length && !["combat","encounter"].includes(run.status);
  app.elements.gameLayout.dataset.squad=String(player.partySize);
  if(!camp)return;
  refreshWorldUnlocks();
  const target=regionDefinitions.find(zone=>!meta.regionClears[zone.id]);
  const contract = app.state.quests.find(q => q.id === "kill-count");
  document.getElementById("campObjective").textContent = contract && !contract.completed
    ? `Cull the Verge · ${contract.progress}/${contract.target} foes`
    : target ? "Next · Defeat " + target.boss : "Court summons · Open the Journal";
  const zones=document.getElementById("zoneChoices");
  zones.innerHTML=regionDefinitions.map(zone=>{
    const available=world.unlockedRegionIds.includes(zone.id)&&isRegionPlayable(zone.id);
    const selected=zone.id===world.selectedRegionId;
    return `<button type="button" data-zone="${zone.id}" aria-pressed="${selected}" ${available?"":"disabled"}>
      <strong>${zone.name}</strong><small>${available?(selected?"✓ ":"")+areaEntryFee(zone.id)+" energy":zone.unlockRenown+" Renown"}</small></button>`;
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
    leaderClass: document.getElementById("leaderClass"),
    heroName: document.getElementById("heroName"),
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
    enemyRoster: document.getElementById("enemyRoster"),
    bossWarning: document.getElementById("bossWarning"),
    partyCountLabel: document.getElementById("partyCountLabel"),
    enemyCountLabel: document.getElementById("enemyCountLabel"),
    skillWarning: document.getElementById("skillWarning"),
    roundLabel: document.getElementById("roundLabel"),
    roundSummary: document.getElementById("roundSummary"),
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

for (const button of [app.elements.packReadout, app.elements.trailMeter, app.elements.reportButton, app.elements.enemyForceLabel, app.elements.bossWarning, app.elements.skillWarning]) {
  button.addEventListener("click", () => {
    app.elements.packGroup.open = true;
    app.elements.roundDetails.open = button === app.elements.enemyForceLabel || button === app.elements.bossWarning || button === app.elements.skillWarning;
    activateProgressionTab("patrol", button, true);
    app.elements.sidebarDrawerContent.scrollTop = 0;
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

app.elements.comparePaths.addEventListener("click", comparePaths);
app.elements.armorySet.addEventListener("click", () => {
  const { armorySet } = app.elements;
  armorySet.setAttribute("aria-pressed", String(armorySet.getAttribute("aria-pressed") !== "true"));
  drawArmory();
});
app.elements.confirmEquip.addEventListener("click", () => {
  const { gearPreview, confirmEquip, inventoryPanel } = app.elements;
  if (!gearPreview.open || app.state.run.status !== "camp") return;
  gearPreview.close();
  equipItem(confirmEquip.dataset.itemId);
  restoreActionFocus(inventoryPanel, { action: "previewGear" });
});

app.elements.campNext.addEventListener("click", () => {
  const next = getCampOpportunity();
  if (!next) return;
  const group = document.getElementById(next.group);
  if (next.group === "gearGroup") inventorySlotFilter = "all";
  group.open = true;
  activateProgressionTab(next.tab, app.elements.campNext, true);
  const target = next.target ? group.querySelector(next.target) : group.querySelector("summary");
  target?.focus({ preventScroll: true });
  (target?.closest(".list-item") || group).scrollIntoView({ block: "start" });
  if (next.previewId) previewGear(next.previewId);
});

document.querySelectorAll("[data-jump]").forEach(button=>button.addEventListener("click",()=>{
  const group=document.getElementById(button.dataset.jump);
  group.open=true;
  group.querySelector("summary").focus({preventScroll:true});
  group.scrollIntoView({block:"start"});
}));
document.querySelectorAll("[data-building]").forEach(b=>b.addEventListener("click",()=>enterBuilding(b)));
for(const id of ["recipeSlot","readyRecipes"])document.getElementById(id).addEventListener("change",renderCrafting);
app.elements.setupButton.addEventListener("click", () => {
  document.getElementById("patrolSetup").open = true;
  activateProgressionTab("forge", app.elements.setupButton, true);
  app.elements.sidebarDrawerContent.scrollTop = 0;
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
  if (document.hidden) stopAutoBattle();
});
globalThis.addEventListener?.("pagehide", () => stopAutoBattle());

function createDefaultState() {
  const baseWeapon = createItem("rustblade");
  const baseArmor = createItem("brigandine");
  const baseTrinket = createItem("lucky-charm");
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    meta: {
      totalGold: 30,
      upgrades: {},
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
      leaderId: defaultLeaderId,
      name: partyRoleById.get(defaultLeaderId).name,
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
      partySize: MAX_PARTY_MEMBERS,
      partyIds: [...defaultPartyIds],
      appearances: normalizeRoleSelections(null, appearanceOptions),
      fieldKits: normalizeFieldKits(),
      specializations: normalizeSpecializations(),
      equippedAbilities: ["shield-bash"],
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
      "The squad gathers at camp. A frontier patrol waits beyond the gate.",
      "Tip: Exit after a rich win or when the squad's yellow HP bars run low. Greed is expensive here.",
    ],
  };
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
    xpEvents: 0,
    depthXp: 0,
    floorPatrols: 0,
    floorVictories: 0,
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
    lastOutcome: "No active run.",
  };
}

function normalizePartyIds(ids, leaderId = defaultLeaderId, capacity = MAX_PARTY_MEMBERS) {
  const party = new Set([partyRoleById.has(leaderId) ? leaderId : defaultLeaderId]);
  if (Array.isArray(ids)) {
    for (const id of ids) {
      if (partyRoleById.has(id)) party.add(id);
      if (party.size === capacity) break;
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

function createPatrolParty(player = app.state.player, savedParty = null) {
  const derived = calculateDerivedStats(player);
  const setBonuses = getEquipmentSetBonuses(player);
  const savedById = new Map();
  for (const saved of Array.isArray(savedParty) ? savedParty : []) {
    if (partyRoleById.has(saved?.id) && !savedById.has(saved.id)) savedById.set(saved.id, saved);
  }
  const activeSize = clamp(toSafeInteger(player.partySize, MAX_PARTY_MEMBERS), 1, 5);
  return normalizePartyIds(player.partyIds, player.leaderId, Math.max(4,activeSize)).slice(0, activeSize).map((id, index) => {
    const template = partyRoleById.get(id);
    const saved = savedById.get(id);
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
    return {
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
    };
  });
}

function normalizePatrolEnemies(value, floor, run) {
  if (!Array.isArray(value)) {
    return [];
  }
  const bossFloor = getRegionDepthCount(run.regionId);
  const allowedTemplates = [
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
      .filter((region) => state.meta.renown >= (region.unlockRenown || 0))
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

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultState();
    }
    if (raw.length > MAX_SAVE_CHARACTERS) {
      throw new Error("Stored save exceeds the supported size limit.");
    }
    const state = migrateState(JSON.parse(raw));
    hasJourney = true;
    if (!startupSaveNotice) {
      startupSaveNotice = "Save loaded and verified.";
    }
    return state;
  } catch (error) {
    try {
      if (raw) {
        localStorage.setItem(CORRUPT_SAVE_KEY, raw);
      }
    } catch (backupError) {
      // The fresh save below remains playable even when browser storage is unavailable.
    }
    storageUnavailable = !raw;
    startupSaveNotice = raw
      ? "The previous save could not be read. A backup was kept and a fresh save was started."
      : "Browser storage is unavailable. A temporary fresh save was started; use Export before leaving.";
    return createDefaultState();
  }
}

function migrateState(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Save data must be an object.");
  }
  const state = input;
  const sourceVersion = Number.isInteger(state.schemaVersion) ? state.schemaVersion : 1;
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
  state.meta = { ...fallback.meta, ...(state.meta || {}) };
  state.meta.upgrades=Object.fromEntries(Object.keys(campImprovements).filter(k=>state.meta.upgrades?.[k]===true).map(k=>[k,true]));
  state.meta.questEnergy = clamp(toSafeInteger(state.meta.questEnergy, QUEST_ENERGY_CAP), 0, energyLimit(state.meta));
  state.meta.questTick = Math.max(0, toSafeInteger(state.meta.questTick, Date.now()));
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
  state.meta.regionBestDepths = Object.fromEntries(
    regionDefinitions.map((region) => [region.id, clamp(toSafeInteger(state.meta.regionBestDepths?.[region.id], 0), 0, getRegionDepthCount(region.id))])
  );
  const savedName = state.player?.name;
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
    state.player.equipment[slot] = normalizeItem(state.player.equipment[slot], slot) || fallback.player.equipment[slot];
  });
  state.player.inventory = state.player.inventory
    .slice(0, MAX_INVENTORY_ITEMS)
    .map((item) => normalizeItem(item))
    .filter(Boolean);
  state.player.potions = clamp(toSafeInteger(state.player.potions, 2), 0, 2);
  state.player.partySize = clamp(toSafeInteger(state.player.partySize, MAX_PARTY_MEMBERS), 1, state.meta.upgrades.company ? 5 : 4);
  state.player.partyIds = normalizePartyIds(state.player.partyIds, state.player.leaderId, Math.max(4,state.player.partySize));
  state.player.appearances = normalizeRoleSelections(state.player.appearances, appearanceOptions);
  state.player.fieldKits = normalizeFieldKits(state.player.fieldKits);
  state.player.specializations = normalizeSpecializations(state.player.specializations);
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
        return validRegionIds.has(id) && state.meta.renown >= (region?.unlockRenown || 0);
      })
    : [...fallback.world.unlockedRegionIds];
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
    ...equipmentSlots.map((slot) => state.player.equipment[slot]?.id),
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
  // Keep historical account records, but never carry a retired tier into combat.
  delete state.world.selectedAscensionLevel;
  delete state.run.ascensionLevel;
  state.run.tabletGold = Math.max(0, toSafeInteger(state.run.tabletGold, 0));
  state.run.pendingItems = Array.isArray(state.run.pendingItems)
    ? state.run.pendingItems.slice(0, MAX_PENDING_ITEMS).map((item) => normalizeItem(item)).filter(Boolean)
    : [];
  state.run.kills = Math.max(0, toSafeInteger(state.run.kills, 0));
  state.run.patrolSteps = Math.max(0, toSafeInteger(state.run.patrolSteps, 0));
  state.run.floorPatrols = Math.max(0, toSafeInteger(state.run.floorPatrols, 0));
  state.run.floorVictories = Math.max(0, toSafeInteger(state.run.floorVictories, 0));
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
  state.run.party = createPatrolParty(state.player, state.run.party);
  state.run.restSpent = Math.max(0, toSafeInteger(state.run.restSpent, 0));
  const validPreparation = p => p?.kind === "long" &&
    state.run.party.some(h => h.id === p.role) ? { kind: p.kind, role: p.role } : null;
  state.run.preparation = ["patrol","victory","loot","event"].includes(state.run.status) ? validPreparation(state.run.preparation) : null;
  state.run.openingAid = state.run.status === "combat" && state.run.turn === 1 &&
    ["warden","medic"].includes(state.run.openingAid?.role) ? validPreparation(state.run.openingAid) : null;
  state.run.partyPower = state.run.status === "camp" ? 0 : partyPower(state.run.party);
  const formations = enemyParties[state.run.regionId]?.[state.run.floor - 1];
  const glass = isGlassHuntFloor(state.run) && state.run.enemyParty === glassHunt.name && state.run.huntMaterial === "sunshard";
  if (state.run.status !== "combat" || (!glass && !formations?.some(row => row.name === state.run.enemyParty))) {
    state.run.enemyParty = null;
  }
  state.run.currentEvent = normalizeExpeditionEvent(state.run.currentEvent, state.run, state.player);
  state.run.currentEnemies = normalizePatrolEnemies(state.run.currentEnemies, state.run.floor, state.run);
  // Only the current offer can resolve. Translate pre-tablet Hunts already in combat.
  const hunt = huntForLevel(state.run);
  const activeHunt = hunt && state.run.status === "combat" && state.run.currentEnemies.length === hunt.count;
  const oldHunt = state.run.huntItemId && lootTable.some(item => item.id === state.run.huntItemId);
  state.run.huntMaterial = activeHunt && (oldHunt || state.run.huntMaterial === hunt.key) ? hunt.key : null;
  const wager = state.run.glassWager;
  const won = wager === "won" && state.run.regionId === "sunscar-wastes" &&
    (state.run.floor > 4 || (state.run.floor === 4 && state.run.floorVictories >= 2));
  state.run.glassWager = won ? "won" : glass && activeHunt && ["open", "failed"].includes(wager) ? wager : null;
  // Refresh first contact text from older saves without losing a specialist or Hunt outcome.
  if (state.run.enemyParty && state.run.turn === 1 &&
      String(state.run.lastOutcome).replace(/^Elite pair · /, "").startsWith(state.run.enemyParty + " · ")) {
    state.run.lastOutcome = encounterTactic(state.run);
  }
  delete state.run.huntItemId;
  delete state.run.starterHunt;

  state.run.lastLoot = normalizeLootReveal(state.run.lastLoot);
  state.run.lastCombatReport = normalizeCombatReport(state.run.lastCombatReport);
  const legacyBossClear =
    sourceVersion < SAVE_SCHEMA_VERSION &&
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
    const lifetimeProgress = quest.id === "elite-contract" ? state.meta.elitesDefeated : 0;
    const progress = clamp(Math.max(toSafeInteger(savedQuest.progress, 0), lifetimeProgress), 0, quest.target);
    const completed = Boolean(savedQuest.completed) || Boolean(savedQuest.claimed) || progress >= quest.target;
    return {
      ...quest,
      progress,
      completed,
      claimed: Boolean(savedQuest.claimed) && completed,
    };
  });
  state.log = Array.isArray(state.log)
    ? state.log.filter((entry) => typeof entry === "string").slice(-100).map((entry) => entry.slice(0, MAX_LOG_ENTRY_LENGTH))
    : fallback.log;
  state.campReport = typeof state.campReport === "string" ? state.campReport.slice(0, MAX_LOG_ENTRY_LENGTH) : "";
  state.campHeadline = typeof state.campHeadline === "string" ? state.campHeadline.slice(0, 170) : "";
  syncPlayerState(state);
  return state;
}

function isRunStateConsistent(run, savedFloor, state) {
  const bossFloor = getRegionDepthCount(run.regionId);
  const region = getRegionDefinition(run.regionId);
  if (
    !region?.playable ||
    !state.world.unlockedRegionIds.includes(run.regionId) ||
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
      run.party.length <= (state.meta.upgrades.company ? 5 : 4) &&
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

function saveAndRender() {
  hasJourney = true;
  refreshQuestEnergy(app.state.meta);
  app.state.schemaVersion = SAVE_SCHEMA_VERSION;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(app.state));
    if (storageUnavailable) setSaveStatus("Browser saving resumed.", "success");
    storageUnavailable = false;
  } catch (error) {
    storageUnavailable = true;
    setSaveStatus("Browser storage is unavailable. Export your save before leaving this page.", "error");
  }
  render();
}

function exportSaveData() {
  refreshQuestEnergy(app.state.meta);
  const payload = {
    format: SAVE_EXPORT_FORMAT,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state: app.state,
  };
  app.elements.saveDataField.value = JSON.stringify(payload, null, 2);
  app.elements.saveDataField.focus();
  app.elements.saveDataField.select();
  resetSaveArmed = false;
  setSaveStatus("Export ready. Copy this text and keep it somewhere safe.", "success");
  renderSaveTools();
}

function importSaveData() {
  cancelSaveReset();
  const raw = app.elements.saveDataField.value.trim();
  if (!raw) {
    setSaveStatus("Paste an exported Frontier Saga save before importing.", "error");
    return;
  }
  if (raw.length > MAX_SAVE_CHARACTERS) {
    setSaveStatus("Import failed: save text exceeds the 2,000,000 character safety limit.", "error");
    return;
  }
  const previousState = app.state;
  let previousStoredSave = null;
  let storageSnapshotTaken = false;
  try {
    previousStoredSave = localStorage.getItem(STORAGE_KEY);
    storageSnapshotTaken = true;
    const parsed = JSON.parse(raw);
    const payload = parsed && parsed.format === SAVE_EXPORT_FORMAT ? parsed.state : parsed;
    validateImportedSaveShape(payload);
    const importedState = migrateState(payload);
    importedState.log.push("Save imported successfully. Your adventure is ready.");
    app.state = importedState;
    salvageArmedItemId = null;
    setSaveStatus(`Save imported and verified as schema ${SAVE_SCHEMA_VERSION}.`, "success");
    render();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(importedState));
    hasJourney = true;
    storageUnavailable = false;
    app.elements.saveWarning.hidden = true;
  } catch (error) {
    const needsRepaint = app.state !== previousState;
    app.state = previousState;
    if (storageSnapshotTaken) {
      try {
        if (previousStoredSave === null) {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.setItem(STORAGE_KEY, previousStoredSave);
        }
      } catch (storageError) {
        // The in-memory state is still restored even if browser storage is unavailable.
      }
    }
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
    (key) => !payload[key] || typeof payload[key] !== "object" || Array.isArray(payload[key])
  );
  if (missing.length > 0) {
    throw new Error(`Imported save is incomplete: missing ${missing.join(", ")}.`);
  }
}

function resetSaveData() {
  if (!resetSaveArmed) {
    resetSaveArmed = true;
    setSaveStatus("Reset is armed. Press Confirm Reset to permanently replace this browser save.", "warning");
    renderSaveTools();
    return;
  }
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    resetSaveArmed = false;
    setSaveStatus("Could not clear the browser save. Your journey is unchanged.", "error");
    renderSaveTools();
    return;
  }
  app.state = createDefaultState();
  hasJourney = false;
  startupSaveNotice = "";
  app.elements.saveDataField.value = "";
  resetSaveArmed = false;
  salvageArmedItemId = null;
  setSaveStatus("Save reset. Choose a new party.", "success");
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
  ui.leaderClass.innerHTML = partyRoleTemplates
    .map(({ id }) => `<option value="${id}">${heroClassName(id)}</option>`).join("");
  ui.leaderClass.addEventListener("change", () => {
    const id = ui.leaderClass.value;
    if (!startingParty || !partyRoleById.has(id)) return;
    startingParty.partyIds = leadFormation(startingParty.partyIds, id);
    startingParty.selected = id;
    renderStartingParty();
  });
  ui.heroName.addEventListener("input", () => {
    if (!startingParty) return;
    const id = startingParty.selected;
    startingParty.names[id] = ui.heroName.value;
    const name = normalizeHeroName(ui.heroName.value, id);
    ui.partyPicker.querySelectorAll(`[data-hero-name="${id}"]`).forEach((label) => {
      label.textContent = name;
      label.title = name;
    });
  });
  for (const start of [ui.journeyButton, ui.newJourneyButton, ui.replayButton]) {
    start.addEventListener("click", gameAudio.play);
  }
  ui.journeyButton.addEventListener("click", () => hasJourney ? enterGame() : startPrologue(false));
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
  ui.enterCamp.addEventListener("click", () => {
    if (hasJourney) {
      ui.replaceError.hidden = true;
      ui.replaceJourney.showModal();
    } else {
      commitStartingParty();
    }
  });
  ui.confirmJourney.addEventListener("click", commitStartingParty);
  showTitle();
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
  startingParty = null;
  app.elements.startingRoster.innerHTML = "";
  app.elements.heroProfile.innerHTML = "";
}

function showTitle() {
  stopAutoBattle();
  focusTarget = null;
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
    : "Found a Company. Win glory on the Frontier.";
  ui.journeyButton.textContent = hasJourney ? "Continue" : "New Journey";
  ui.newJourneyButton.hidden = !hasJourney;
  ui.replayButton.hidden = !hasJourney;
  ui.openingWarning.hidden = !storageUnavailable && (hasJourney || !startupSaveNotice);
  ui.openingWarning.textContent = storageUnavailable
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
  ui.storyNext.textContent = !last ? "Next" : storyReplay ? "Title Screen" : "Choose party";
  ui.storySkip.hidden = last;
  ui.storySkip.textContent = storyReplay ? "Title Screen" : "Skip story";
  showOpeningPage(ui.prologue);
  ui.storyNext.focus({ preventScroll: true });
}

function openingBack() {
  if (!app.elements.partyPicker.hidden) showChapter(storyPage);
  else if (storyPage > 0) showChapter(storyPage - 1);
  else showTitle();
}

function finishPrologue() {
  if (storyReplay) {
    showTitle();
    return;
  }
  startingParty ??= {
    partyIds: [...defaultPartyIds], selected: defaultLeaderId, names: {}, banners: {},
    specializations: normalizeSpecializations(),
    appearances: normalizeRoleSelections(null, appearanceOptions),
  };
  app.elements.heroName.value = "";
  showOpeningPage(app.elements.partyPicker);
  renderStartingParty();
  app.elements.pickerHeading.focus({ preventScroll: true });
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
  } else if (!ui.appShell.hidden) {
    if (!ui.campSquad.hidden) drawHeroPortraits(ui.campSquad);
    if (!ui.patrolHud.hidden) drawHeroPortraits(ui.patrolPartyStrip);
    if (!ui.combatHud.hidden) drawHeroPortraits(ui.partyRoster);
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
function leadFormation(ids, leaderId) {
  const next = [...ids];
  const slot = next.indexOf(leaderId);
  if (slot > 0) next[slot] = next[0];
  next[0] = leaderId;
  return next;
}

function heroDossier(current,heroStats,player,run,draft=false) {
  const active=getSpecialization(current.id,player);
  return `<details class="stat-dossier"><summary>Stats &amp; abilities · ${current.skill}</summary>
    ${draft ? `<p>${heroStats.attack.join("–")} Attack · ${heroStats.maxHp} HP · ${heroStats.maxShield} Shield · ${getPatrolArmor(heroStats,run,player)} Armor · ${heroStats.armorPenetration}% Penetration · ${heroStats.energy} ${resourceName(heroStats)}</p>` : ""}
    <p>${active.name} · ${active.description}</p>
    <p>Critical chance ${Math.round(heroStats.criticalChance*100)}% · Skill power ${Math.round(heroStats.skillPower*100)}% · Armor reduction ${armorPercent(getPatrolArmor(heroStats,run,player))}. Shield takes damage first.</p>
    <p>${current.id === "vanguard" ? player.equippedAbilities.map(id=>abilityDefinitions.find(a=>a.id===id)).filter(Boolean).map(a=>a.name+" · "+getAutomatedDoctrineDescription(a)).join("<br>") : current.id === "medic" ? "Spend 78 Care below 72% HP or 100 Care for lighter wounds." : current.id === "arcanist" ? "25 Mana per cast. One basic between spells." : "Spend 100 "+resourceName(heroStats)+" to use "+current.skill+"."}</p>
    <p class="formation-hint"><b>${resourceName(heroStats)} </b> · ${classResources[heroStats.id].rule}</p>
    <p class="formation-hint">Short rest · ${campSkills[heroStats.id].short}<br>Long rest · ${campSkills[heroStats.id].long}<br><b>${campSkills[heroStats.id].name}</b> · ${campSkills[heroStats.id].effect}</p></details>`;
}

function renderStartingParty(focus) {
  const { startingRoster, heroProfile, leaderClass, heroName } = app.elements;
  const { partyIds, selected } = startingParty;
  const leaderId = partyIds[0];
  leaderClass.value = leaderId;
  heroName.placeholder = partyRoleById.get(selected).name;
  heroName.value = startingParty.names[selected] || "";
  const heroLabel = (member) => {
    const name = escapeHtml(rosterName(member.id, startingParty));
    return `<strong dir="auto" data-hero-name="${member.id}" title="${name}">${name}</strong>`;
  };
  const hero = partyRoleById.get(selected);
  const active = partyIds.includes(selected);
  const spec = getSpecialization(selected, startingParty);
  const kit = fieldKitDefinitions[selected][0];
  const preview=createDefaultState();
  Object.assign(preview.player,startingParty,{leaderId:selected,partyIds:[selected],partySize:1});
  const heroStats=createPatrolParty(preview.player)[0];
  const reserveIds = partyRoleTemplates.map(({ id }) => id).filter((id) => !partyIds.includes(id));
  const cards = (ids) => ids.map((id) => {
    const member = partyRoleById.get(id);
    const order = partyIds.indexOf(id) + 1;
    return `<button type="button" class="recruit-card" data-action="inspect" data-choice-id="${id}" aria-pressed="${id === selected}">
      ${heroPortrait(id, startingParty)}
      ${order ? `<span class="turn-badge">${order}</span>` : ""}
      ${heroLabel(member)}<small>${member.role}</small>
      <span class="recruit-build">${getSpecialization(id, startingParty).name}</span></button>`;
  }).join("");
  startingRoster.innerHTML = `
    <h3>Patrol squad <small>Turn order</small></h3>
    <div class="recruit-row">${cards(partyIds)}</div>
    <h3>Reserves <small>Choose a hero to swap in</small></h3>
    <div class="recruit-row">${cards(reserveIds)}</div>`;
  const swap = !active ? `<div class="picker-swap">
    <h4>Who should ${escapeHtml(rosterName(selected,startingParty))} replace?</h4>
    <div>${partyIds.map((id) => `<button type="button" data-action="replace" data-choice-id="${id}" aria-label="Replace ${escapeHtml(rosterName(id,startingParty))} with ${escapeHtml(rosterName(selected,startingParty))}">${escapeHtml(rosterName(id,startingParty))}</button>`).join("")}</div>
  </div>` : "";
  const builds = specializationDefinitions[selected].map((build) => `
    <button type="button" data-action="build" data-choice-id="${build.id}" aria-pressed="${spec.id === build.id}"
      title="${build.style} · ${build.description}">${build.name}</button>`).join("");
  heroProfile.innerHTML = `
    <div class="hero-intro">
      <h3>${heroLabel(hero)} <span>${hero.role}</span></h3>
      <p class="role-story">${classLore[selected]}</p><p><b>${spec.style}</b> · ${spec.description}</p>
    </div>
    <div class="picker-builds" role="group" aria-label="Class path">${builds}</div>
    <div class="picker-looks"><h4>Appearance</h4>${appearanceControls(selected, startingParty)}</div>${bannerPicker(selected, startingParty)}
    ${swap}
    <div class="picker-kit">
      <h4>Patrol opportunity · ${kit.name}</h4>
      <p>${kit.description}</p>
    </div>
    ${heroDossier(hero,heroStats,preview.player,preview.run,true)}`;
  app.elements.pickerHint.textContent = active
    ? "Direct your Company from Ridge Camp. Swap any hero in the Barracks."
    : `${rosterName(selected, startingParty)} is in reserve. Choose who to replace.`;
  drawStartingHero();
  drawHeroPortraits(app.elements.partyPicker, startingParty);
  for (const section of [startingRoster, heroProfile]) {
    section.querySelectorAll("button[data-action]").forEach((button) => {
      button.addEventListener("click", () => handlePickerAction(button.dataset));
      if (focus && button.dataset.action === focus.action && button.dataset.choiceId === focus.choiceId) {
        button.focus({ preventScroll: true });
      }
    });
  }
}

function handlePickerAction({ action, choiceId }) {
  if (!startingParty) return;
  const { partyIds, selected, appearances } = startingParty;
  if (action === "inspect" && partyRoleById.has(choiceId)) {
    startingParty.selected = choiceId;
  } else if (action === "build" && specializationDefinitions[selected].some(({ id }) => id === choiceId)) {
    startingParty.specializations[selected] = choiceId;
  } else if (action === "banner" && Object.hasOwn(standards,choiceId)) {
    startingParty.banners[selected] = choiceId;
  } else if (action === "appearance" && appearanceOptions[selected].some(({ id }) => id === choiceId)) {
    appearances[selected] = choiceId;
  } else if (action === "replace" && !partyIds.includes(selected) && partyIds.includes(choiceId)) {
    partyIds[partyIds.indexOf(choiceId)] = selected;
    renderStartingParty({ action: "inspect", choiceId: selected });
    app.elements.startingRoster.scrollIntoView?.({ block: "nearest" });
    return;
  } else {
    return;
  }
  renderStartingParty({ action, choiceId });
  if (action === "inspect") app.elements.heroProfile.parentElement?.scrollIntoView?.({ block: "nearest" });
}

function heroSpriteKey(id, player = app.state.player) {
  const alternate = isAlternateLook(id, player);
  const spec = getSpecialization(id, player).id;
  if (id === "vanguard") {
    if (spec !== "protection") return `${alternate ? "alt" : "fighter"}:${spec}`;
  } else if (spec !== specializationDefinitions[id][0].id) {
    return `${alternate ? "alt" : "party"}:${spec}`;
  }
  return `${alternate ? "alt" : "party"}:${id}`;
}

function drawStartingHero(timestamp = performance.now()) {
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
  if (!startingParty || (hasJourney && !ui.replaceJourney.open)) return;
  const next = createDefaultState();
  next.player.leaderId = startingParty.partyIds[0];
  next.player.names = rosterNames(startingParty);
  next.player.name = next.player.names[next.player.leaderId];
  next.player.banners = { ...startingParty.banners };
  next.player.partyIds = normalizePartyIds(startingParty.partyIds, next.player.leaderId);
  next.player.specializations = normalizeSpecializations(startingParty.specializations);
  next.player.appearances = normalizeRoleSelections(startingParty.appearances, appearanceOptions);
  // Keep the old journey live until its replacement has been written successfully.
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    storageUnavailable = false;
  } catch (error) {
    if (hasJourney) {
      ui.replaceError.textContent = "Saving failed. Your existing journey is unchanged.";
      ui.replaceError.hidden = false;
      return;
    }
    storageUnavailable = true;
  }
  if (ui.replaceJourney.open) ui.replaceJourney.close();
  app.state = next;
  hasJourney = true;
  formationSlot = 0;
  formationBackup = null;
  salvageArmedItemId = null;
  inventorySlotFilter = "all";
  ui.saveDataField.value = "";
  setSaveStatus(storageUnavailable ? "Export your progress before leaving." : "Journey saved.", storageUnavailable ? "error" : "success");
  enterGame();
}

function enterGame() {
  const ui = app.elements;
  clearPartyDraft();
  ui.opening.hidden = true;
  ui.appShell.hidden = false;
  render();
  refreshSceneAnimation();
  globalThis.scrollTo?.(0, 0);
  const command = [...ui.actionButtons.querySelectorAll("button[data-action]")].find((button) => !button.disabled);
  command?.focus({ preventScroll: true });
}

function openOnboarding() {
  stopAutoBattle();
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
  stopAutoBattle();
  sidebarOpen = true;
  sidebarReturnFocus = launcher || sidebarReturnFocus;
  app.elements.sidebarDrawer.hidden = false;
  app.elements.sidebarScrim.hidden = false;
  document.body.classList.add("sidebar-open");
  updateSidebarModality(true);
  if (moveFocus) {
    app.elements.sidebarCloseButton.focus();
  }
}

function closeSidebarDrawer(restoreFocus = true) {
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
  return globalThis.matchMedia?.("(max-width: 1050px)")?.matches ?? false;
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
  if (document.getElementById("battleLedger").open || app.elements.restMenu.open || app.elements.gearPreview.open || app.elements.pathPreview.open || app.elements.armory.open) return;
  if (!app.elements.opening.hidden && app.elements.onboardingOverlay.hidden && !sidebarOpen) {
    if (app.elements.replaceJourney.open) return;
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
  if (autoBattle && (run !== autoBattle.run || run.status !== "combat" || run.currentEnemies !== autoBattle.enemies ||
      (autoBattle.startedOn !== run.turn && planEnemySkill(run)) ||
      run.currentEnemies.some(foe => foe.boss && foe.phaseTriggered) !== autoBattle.phase || autoBattleRisk(run))) {
    stopAutoBattle(false);
  }
  refreshQuestEnergy(app.state.meta);
  gameAudio.setScene(app.state.run);
  syncDerivedStats();
  renderLabels();
  renderTown();
  renderRouteProgress();
  renderPatrolHud();
  renderCombatHud();
  renderLootReveal();
  renderAbilityActionBar();
  renderActions();
  if (app.state.run.status === "camp") {
    fieldMotion.clear();
    sceneEffects = [];
    renderAllSidebarPanels();
  } else if (sidebarOpen) {
    renderSidebarPanel(activeSidebarPanel);
  }
  drawScene();
}

function renderAllSidebarPanels() {
  ["patrol", "fighter", "forge", "quests", "system"].forEach(renderSidebarPanel);
}

function renderSidebarPanel(panelName) {
  if (panelName === "patrol") {
    renderRoundDetails();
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

function setDockCount(tab, count, description) {
  const button = document.getElementById(`tab-${tab}`);
  button.setAttribute("aria-label", sidebarPanelTitles[tab] + (count ? `, ${count} ${description}` : ""));
  button.dataset.count = count ? String(count) : "";
}

function getCampOpportunity() {
  const { player, run, meta, world, quests } = app.state;
  if (run.status !== "camp") return null;
  if (player.talentPoints > 0 && talentDefinitions.some((talent) => (player.talents[talent.id] || 0) < talent.maxRank)) {
    return { tab: "fighter", group: "talentsGroup", label: "Spend a talent point" };
  }
  const best = player.inventory.reduce((found, item) =>
    compareToEquipped(item) > (found ? compareToEquipped(found) : 0) ? item : found, null);
  if (best) {
    return { tab: "fighter", group: "gearGroup", label: `Compare ${best.name} (+${compareToEquipped(best)})`,
      target: '[data-action="previewGear"]', previewId: best.instanceId };
  }
  if (quests.some((quest) => isQuestUnlocked(quest) && quest.completed && !quest.claimed)) {
    return { tab: "quests", group: "questGroup", label: "Claim a quest reward" };
  }
  if (player.inventory.length < MAX_INVENTORY_ITEMS) {
    const recipe = craftingRecipes.find((entry) => (!entry.unlockRegionId || world.unlockedRegionIds.includes(entry.unlockRegionId))
      && meta.renown >= (entry.unlockRenown || 0) && meta.totalGold >= entry.costGold && hasRecipeMaterials(entry)
      && compareToEquipped(lootTable.find((item) => item.id === entry.createItemId)) > 0);
    if (recipe) return { tab: "forge", group: "forgeGroup", label: "View a forge upgrade", target: `[data-recipe-id="${recipe.id}"]` };
  }
  return null;
}

function bindFocusOrders(container) {
  for (const button of container.querySelectorAll("[data-focus-foe]")) {
    button.addEventListener("click", () => {
      const run = app.state.run;
      const standing = getActiveCombatEnemies(run).filter(enemy => enemy.hp > 0);
      const target = standing.find(enemy => enemy.combatId === button.dataset.focusFoe);
      if (!target || standing.length < 2 || run.status !== "combat") return;
      stopAutoBattle();
      focusTarget = target === focusTarget ? null : target;
      focusBasics = Boolean(focusTarget);
      const fromForecast = container === app.elements.roundDetails;
      pinFocus = fromForecast && Boolean(focusTarget);
      if (fromForecast) closeSidebarDrawer(false);
      renderCombatHud();
      if (sidebarOpen && activeSidebarPanel === "patrol") renderRoundDetails();
      drawScene();
      const buttons = app.elements.enemyRoster.querySelectorAll("[data-focus-foe]");
      const next = [...buttons].find(candidate => candidate.dataset.focusFoe === target.combatId);
      if (next?.offsetWidth) next.focus({ preventScroll: true });
      else app.elements.enemyForceLabel.focus();
    });
  }
}

function bossForecastMarkup(enemy, forecast) {
  const { move, hits, next, phase, hint } = forecast.boss;
  const line = hits.map(hit => `<span>${escapeHtml(hit.name)} <b>${hit.min}–${hit.max}</b></span>`).join("");
  const second = enemy.phase;
  const change = `+${Math.round((second.attackMultiplier - 1) * 100)}% attack${second.armor ? ` · +${second.armor} Armor` : ""}`;
  const opener = bossPatterns[enemy.id].moves[1][0].name;
  return `<div class="boss-forecast" data-boss="${enemy.id}">
    <strong>${move.name}${forecast.charged ? " · Charged ×1.55" : ""}</strong>
    <p>Targets ${bossTargetLabels[move.aim]} at the start of the round. Ties follow formation order.</p>
    <div>${line}</div>
    <p>${hint}.${move.siphon ? " The boss can steal up to 4% of its maximum HP." : ""}${move.drain === 12 ? " Each unshielded hero loses 12 Energy." : ""}</p>
    <p>${phase ? `${second.name} · ${change}. Next comes ${next.name}.` :
      `Next comes ${next.name}. If ${escapeHtml(enemy.name)} survives at ${Math.floor(enemy.maxHp * second.threshold)} HP or less, ${second.name} begins (${change}). ${opener} replaces the following move.`}</p>
    <details><summary>Both phases and counters</summary>${bossPatternNotes(enemy)}</details>
  </div>`;
}

function renderRoundDetails() {
  const { run, campReport } = app.state;
  const { lastReport, roundDetails } = app.elements;
  lastReport.hidden = run.status !== "camp" || !campReport;
  lastReport.textContent = campReport;
  const outlook = getRoundOutlook(run);
  roundDetails.hidden = !outlook.enemies.length;
  if (roundDetails.hidden) {
    roundDetails.open = false;
    return;
  }
  const enemies = getActiveCombatEnemies(run);
  const losses = estimateRoundDamage(run.party,enemies);
  const special = outlook.enemies.find(foe => foe.boss);
  const caster = outlook.enemies.find(foe => foe.skill);
  const skill = caster?.skill;
  const rows = outlook.enemies.map((foe) => {
    const actor = enemies.find((enemy) => (enemy.combatId || enemy.id) === foe.id);
    const effects = actor.statuses.map(({id, turns, potency}) => `${id === "vulnerable" ? "Exposed" : id === "sundered" ? "Sundered −" + potency + " Armor" : sentenceCase(id)} ×${turns}`).join(" · ");
    const guarding = getEnemyIntent(actor).tone === "guard";
    const order = outlook.enemies.length > 1 && actor.combatId ? `<button type="button" data-focus-foe="${escapeHtml(foe.id)}"
      aria-label="Focus ${escapeHtml(foe.name)} #${enemies.indexOf(actor) + 1}" aria-pressed="${actor === focusTarget}">${actor === focusTarget ? "Cancel" : "Focus"}</button>` : "";
    return `<li><div class="forecast-foe">${escapeHtml(foe.name)} #${enemies.indexOf(actor) + 1}${foe.skill ? " · " + foe.skill.name : ""}${foe.charged ? " · Charged" : ""}
      <small>${actor.energy} Energy</small>
      <div class="forecast-bars">${combatLifeBars(actor, foe.name, losses.get(actor))}</div>
      ${guarding ? "<small>Blocking · ordinary hits halved</small>" : ""}
      <small>Armor ${armorAfterReduction(actor)} · ${armorPercent(armorAfterReduction(actor))} reduction · ${enemyPenetration(actor, run)}% Armor Pen.</small>
      ${effects ? `<small>${escapeHtml(effects)}</small>` : ""}</div>
      <strong>${foe.min === foe.max ? foe.max : foe.min + "–" + foe.max}</strong>${order}</li>`;
  });
  roundDetails.innerHTML = `<summary>Enemy forecast · Round ${run.turn}</summary>
    <p><b>${escapeHtml(encounterTactic(run))}</b></p>
    <p>Stripes show estimated damage taken next round. The numbers on the right show what each foe can deal if it survives.</p>
    ${skill ? `<div class="skill-forecast">
      <strong>${skill.name} · ${escapeHtml(skill.source)} → ${escapeHtml(skill.aim)}</strong>
      <p>${skill.effect}. ${skill.counter}</p>
      <button type="button" data-focus-foe="${escapeHtml(caster.id)}" aria-pressed="${focusTarget?.combatId === caster.id}">${focusTarget?.combatId === caster.id ? "Cancel focus" : "Focus " + escapeHtml(skill.source)}</button>
    </div>` : ""}
    ${special ? bossForecastMarkup(enemies.find(enemy => enemy.boss), special) : ""}
    <ul>${rows.join("")}</ul>
    <p>Up to ${outlook.maxIncoming} total strike damage if all attack. Your skills can prevent hits.${outlook.scorch ? ` Scorch can add ${outlook.scorch} damage per surviving hero.` : ""}</p>
    <p>Heroes act first. ${skill ? "Defeat the caster to interrupt. Unmarked strikes target a random hero." : special ? "Only escorts pick random targets. The boss range above totals its marked hits." : "Surviving foes pick random targets."} Hit ranges include Armor, regional effects and possible boss phases.</p>
    ${outlook.enemies.length > 1 ? `<p>Focus directs single-target skills until the foe falls or you cancel. Basics follow for one round. Each redirected hero gains ${FOCUS_ENERGY_COST} less Energy. Healing and group attacks stay automatic.</p>` : ""}
    <p>Armor reduces damage before Shield and HP. Sunder lowers Armor for the squad. Armor Pen. ignores a share of what remains.</p>
    <p>Hero resources carry between fights. Most skills trigger at 100. Quest Energy pays for travel and rest.</p>
    ${run.party.map(h => `<p><b>${escapeHtml(h.role)} · ${resourceName(h)} ${h.energy}/100</b> · ${classResources[h.id].rule}</p>`).join("")}`;
  bindFocusOrders(roundDetails);
}

function regionCue(run) {
  if (run.regionId === "frostpeak-bastion") return `Cold ${run.regionalState.cold}/4`;
  if (run.regionId === "sunscar-wastes") return `Heat ${run.regionalState.heat}/5`;
  if (run.regionId === "astral-archive") return getActiveAstralLaw(run)?.name || "";
  return "";
}

function renderLabels() {
  const { run, meta, player } = app.state;
  app.elements.saveWarning.hidden = !storageUnavailable;
  if (storageUnavailable) {
    app.elements.saveWarning.textContent = "Progress could not be saved. Open Options and export your save before leaving.";
  }
  const packSummary = describePack(captureRunLoot());
  const viewMode = getViewMode(run.status);
  if (document.body?.dataset) {
    document.body.dataset.gameMode = viewMode;
  }
  if (app.elements.gameLayout?.dataset) {
    app.elements.gameLayout.dataset.mode = viewMode;
  }
  app.elements.missionEventLabel.textContent = {
    camp: "Camp Briefing",
    patrol: "Patrol Report",
    discovery: "Discovery",
    combat: "Next Round",
    loot: "After Battle",
    complete: "Frontier Conquered",
    dead: "Patrol Lost",
  }[viewMode] || "Current Event";
  const activeRegion = getRegionDefinition(run.status === "camp" ? app.state.world.selectedRegionId : run.regionId);
  app.elements.regionTitle.textContent = viewMode==="camp" ? "Ridge Camp" : activeRegion?.name || "Verdant Woods";
  if (viewMode === "patrol") {
    app.elements.missionEventLabel.textContent = activeRegion?.depthNames?.[run.floor - 1] || "Patrol Report";
  }
  const inCamp = viewMode === "camp";
  app.elements.floorLabel.textContent = inCamp ? "Safe zone" : `Level ${run.floor}`;
  app.elements.runStateLabel.textContent = inCamp ? "" : ` · ${regionCue(run) || sentenceCase(viewMode)}`;
  app.elements.setupButton.hidden = !inCamp;
  app.elements.entryLabel.textContent = inCamp ? activeRegion.name : "Entry " + areaEntryFee(activeRegion.id);

  app.elements.packReadout.hidden = inCamp || viewMode === "dead";
  app.elements.packLabel.textContent = viewMode === "complete" ? "To bank" : "At risk";
  app.elements.packReadout.title = "Inspect the patrol pack and return options";
  app.elements.packTotals.textContent = describePack(captureRunLoot());
  app.elements.playerLevelLabel.textContent = `Level ${player.level}`;
  app.elements.xpLabel.textContent = player.level === 99 ? "Max level" : `${player.xp} / ${levelCost(player)} XP`;
  app.elements.xpBar.style.width = player.level === 99 ? "100%" : `${clamp(player.xp / levelCost(player) * 100, 0, 100)}%`;
  app.elements.resourceLabel.textContent = `${meta.totalGold} Gold`;
  app.elements.headerRenown.textContent = `${meta.renown} Renown`;
  const gearScore = calculateGearScore(player.equipment);
  app.elements.gearScoreLabel.textContent = `Gear Score ${gearScore}`;
  app.elements.gearScoreLabel.setAttribute("aria-label", `Gear Score ${gearScore}`);
  app.elements.inventoryMeta.textContent = run.status === "camp"
    ? `Stored ${player.inventory.length}`
    : `${packSummary} · Stored ${player.inventory.length}`;
  app.elements.talentPointLabel.textContent = `${player.talentPoints} ${player.talentPoints === 1 ? "point" : "points"}`;
  const readyQuests = app.state.quests.filter((quest) => isQuestUnlocked(quest) && quest.completed && !quest.claimed).length;
  setDockCount("quests", readyQuests, "quest rewards available at camp");
  setDockCount("fighter", player.talentPoints, "unspent talent points");
  app.elements.questMeta.textContent = `${readyQuests} ready`;
  app.elements.forgeAvailability.textContent = run.status === "camp" ? "Available" : "Camp only";
  app.elements.forgeAvailability.classList.toggle("emerald", run.status === "camp");
  app.elements.forgeAvailability.classList.toggle("red", run.status !== "camp");
  app.elements.schemaLabel.textContent = `Schema ${SAVE_SCHEMA_VERSION}`;
  const opportunity = getCampOpportunity();
  app.elements.campLinks.hidden = !inCamp || !(app.state.campReport || opportunity);
  app.elements.campNext.hidden = !opportunity;
  app.elements.campNext.textContent = opportunity ? `${opportunity.label} ›` : "";
  app.elements.reportButton.hidden = !app.state.campReport;
  if (inCamp && app.state.campReport) app.elements.missionEventLabel.textContent = "Patrol result";
  app.elements.encounterText.textContent = buildEncounterText();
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
  return "+1 in " + Math.max(1, Math.ceil((meta.questTick + regenInterval(meta) - Date.now()) / 1000)) + "s";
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
    if (before < needed && meta.questEnergy >= needed) renderActions();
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

function renderPatrolHud() {
  const { run } = app.state;
  renderTrailMeter(run);
  const inCamp = run.status === "camp";
  app.elements.campSquad.hidden = !inCamp;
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
  app.elements.descentChanceLabel.textContent = run.floor >= getRegionDepthCount(run.regionId)
    ? "Boss level"
    : chance ? `${Math.round(chance * 100)}% descent chance` : "Win a fight to unlock descent";
  app.elements.patrolWinsLabel.textContent = `${run.floorVictories} win${run.floorVictories === 1 ? "" : "s"} here`;
  app.elements.recoveryLabel.textContent = run.preparation ? campSkills[run.preparation.role].name : "Rest · 1 / 10 QE";
  app.elements.patrolPartyStrip.innerHTML = run.party.map((member) => {
    const health = Math.round(member.hp / Math.max(1, member.maxHp) * 100);
    const shield = Math.round(member.shield / Math.max(1, member.maxShield) * 100);
    const maxEnergy = Math.max(1, member.maxEnergy || COMBAT_ENERGY_MAX);
    const energy = Math.round((member.energy || 0) / maxEnergy * 100);
    return `
      <span class="patrol-member ${member.hp <= 0 ? "is-downed" : ""}" role="group" aria-label="${escapeHtml(`${member.name}, ${member.shield} of ${member.maxShield} Shield, ${member.hp} of ${member.maxHp} HP, ${member.energy || 0} of ${maxEnergy} ${resourceName(member)}`)}" title="${escapeHtml(`${member.name}: ${member.shield}/${member.maxShield} shield, ${member.hp}/${member.maxHp} HP, ${member.energy || 0}/${maxEnergy} ${resourceName(member)}`)}">
        ${heroPortrait(member.id)}
        <i class="patrol-member-condition" aria-hidden="true"><em style="width:${shield}%"></em><em style="width:${health}%"></em><em style="width:${energy}%"></em></i>
        <small>${escapeHtml(member.name)}</small><b class="hp-value">${member.hp ? `${member.hp}/${member.maxHp}` : "Down"}</b>
      </span>`;
  }).join("");
  drawHeroPortraits(app.elements.patrolPartyStrip);
}

function renderCombatHud() {
  const { run } = app.state;
  const enemies = getActiveCombatEnemies(run);
  const party = run.party.length ? run.party : createPatrolParty(app.state.player);
  const inCombat = ["encounter", "combat"].includes(run.status) && enemies.length > 0;
  if (!inCombat || !enemies.includes(focusTarget) || !focusTarget?.hp || enemies.filter(foe => foe.hp > 0).length < 2) {
    focusTarget = null;
    focusBasics = false;
    pinFocus = false;
  }
  app.elements.combatHud.hidden = !inCombat;
  app.elements.bossWarning.hidden = true;
  app.elements.combatTip.hidden = !inCombat;
  app.canvas.setAttribute("aria-describedby", inCombat ? "encounterText combatTip" : "encounterText");
  if (!inCombat) {
    app.elements.combatTip.textContent = "";
    app.elements.enemyStatusDock.scrollTop = 0;
    return;
  }
  const livingParty = party.filter((member) => member.hp > 0).length;
  const livingEnemies = enemies.filter((enemy) => enemy.hp > 0).length;
  app.elements.partyCountLabel.textContent = `${livingParty} of ${party.length} standing`;
  const outlook = getRoundOutlook(run);
  app.elements.enemyCountLabel.textContent = `${livingEnemies} of ${enemies.length} active` + (outlook.charged ? ` · ${outlook.charged} charged` : "");
  const forecast = outlook.enemies.find(foe => foe.boss);
  if (forecast) {
    const { phase, move, hits, hint, id } = forecast.boss;
    const banner = app.elements.bossWarning;
    const targets = move.aim === "everyone" ? "Whole squad" : hits.map(hit => hit.name).join(" + ");
    const phaseText = phase ? enemies.find(enemy => enemy.boss).phase.name : "Phase I";
    const action = `${move.name}${forecast.charged ? " ×1.55" : ""}`;
    banner.hidden = false;
    banner.dataset.boss = id;
    banner.setAttribute("aria-label", `${phaseText}. ${action} targets ${targets}. ${hint}. Open boss forecast.`);
    banner.innerHTML = `<span class="boss-phase">${phase ? "II" : "I"}<span>${phase ? phaseText : "Opening"}</span></span>
      <strong>${action}</strong><span class="boss-aim">→ ${escapeHtml(targets)}</span>
      <span class="boss-counter">${hint}</span><b aria-hidden="true">›</b>`;
  }
  const losses = estimateRoundDamage(party, enemies);
  app.elements.partyRoster.innerHTML = party.map(member => combatantCardMarkup(member, "party", run.lastCombatReport,
    null, false, forecast?.boss.hits.find(hit => hit.id === member.id), losses.get(member))).join("");
  drawHeroPortraits(app.elements.partyRoster);
  // Prioritize danger in the single visible row without changing turn order.
  const threats = enemies.map((enemy) => ({
    enemy, hit: outlook.enemies.find((foe) => foe.id === (enemy.combatId || enemy.id)),
  })).sort((a, b) => (pinFocus ? Number(b.enemy === focusTarget) - Number(a.enemy === focusTarget) : 0)
    || Number(!!b.hit?.boss) - Number(!!a.hit?.boss) || Number(!!b.hit?.skill) - Number(!!a.hit?.skill)
    || Number(!!b.hit?.charged) - Number(!!a.hit?.charged) || (b.hit?.max || 0) - (a.hit?.max || 0));
  app.elements.enemyRoster.innerHTML = threats.map(({ enemy, hit }) =>
    combatantCardMarkup(enemy, "enemy", run.lastCombatReport, hit, livingEnemies > 1, null, losses.get(enemy))).join("");
  bindFocusOrders(app.elements.enemyRoster);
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
    warning.setAttribute("aria-label", move.name + " · Open counter and Focus options");
  }
  app.elements.roundLabel.textContent = focusTarget ? "Focus" : report ? `Round ${Math.max(1, run.turn - 1)}` : "Contact";
  const contact = run.turn === 1 && typeof run.lastOutcome === "string" ? run.lastOutcome.slice(0, 180) : "";
  app.elements.roundSummary.textContent = focusTarget
    ? `${formatEnemyName(focusTarget)} · ${focusTarget.shield} Shield + ${focusTarget.hp} HP · ${focusBasics ? "Skills + basics · −12 Energy on redirected basics" : "Skills only"} · Tap to cancel.`
    : move ? `${move.source} → ${move.aim} · ${move.effect}`
    : report?.summary || contact || (livingEnemies > 1 ? "Tap a foe to focus skills and this round’s basics." : "Your squad acts first.");
  const retreat = previewPatrolReturn("retreat");
  const haul = describePack(retreat);
  app.elements.combatTip.textContent = haul === "Empty" && !retreat.xp
    ? "Run would bring nothing home."
    : `Run keeps ${haul === "Empty" ? "" : haul + " · "}${retreat.xp} XP`;
}

function combatantCardMarkup(actor, side, report, forecast = null, canFocus = false, threat = null, loss = null) {
  const actorId = side === "enemy" ? actor.combatId || actor.id : actor.id;
  const damage = side === "enemy" ? report?.outgoing?.[actorId] : report?.incoming?.[actorId];
  const skill = report?.skills?.find((entry) => entry.actorId === actorId);
  const title = side === "enemy" ? formatEnemyName(actor) : actor.name;
  const baseSubtitle = side === "enemy" ? (actor.boss ? "Boss" : actor.eliteTraitId ? "Elite" : "Hostile") : actor.role;
  const conditions = side === "enemy"
    ? [getEnemyIntent(actor).tone === "guard" ? "Blocking" : "", getStatus(actor.statuses, "vulnerable") ? "Exposed" : "", getStatus(actor.statuses, "bleed") ? "Bleed" : "",
       getStatus(actor.statuses, "sundered") ? "Sundered" : "", getStatus(actor.statuses, "poison") ? "Poison" : "", getStatus(actor.statuses, "weakened") ? "Weak" : ""].filter(Boolean)
    : [app.state.run.lastCombatReport?.hexTarget === actor.id ? "Hexed" : "",
       actor.id === app.state.player.leaderId && getStatus(app.state.run.playerStatuses, "frail") ? "Frail" : ""].filter(Boolean);
  const strike = threat ? `◆ ${threat.min}–${threat.max}${threat.counter ? " · Reduced" : ""}`
    : forecast?.skill ? `${forecast.charged ? "Charged · " : ""}${forecast.skill.name} ${forecast.min}–${forecast.max}`
    : forecast ? `${forecast.charged ? "Charged" : "Hit"} ${forecast.min}–${forecast.max}` : "";
  const subtitle = actor.hp <= 0 ? "Down" : [strike, ...conditions].filter(Boolean).join(" · ") || baseSubtitle;
  const maxEnergy = Math.max(1, actor.maxEnergy || COMBAT_ENERGY_MAX);
  const portraitSource = side === "enemy" ? getCombatantPortraitSource(actor, side) : "";
  const portrait = side === "party" ? portraitCanvas(actor.id)
    : `<span class="unit-glyph">${actor.boss ? "◆" : "◇"}</span>
      ${portraitSource ? `<img class="unit-portrait-image" src="${escapeHtml(portraitSource)}" alt="" decoding="async" onerror="this.hidden=true">` : ""}`;
  return `
    <article class="unit-card ${side}-unit ${actor.hp <= 0 ? "is-downed" : threat ? "is-marked" : forecast?.charged ? "is-charged" : ""}" data-member="${escapeHtml(actorId)}" data-look="${side === "party" && isAlternateLook(actorId) ? "alt" : "original"}" aria-label="${escapeHtml(title)}, ${Math.max(0, actor.shield || 0)} shield, ${Math.max(0, actor.hp)} HP, ${Math.max(0, actor.energy || 0)} ${resourceName(actor)}${threat ? `, boss target, ${threat.min} to ${threat.max} incoming` : strike ? ", " + strike : ""}">
      ${canFocus && actor.combatId && actor.hp > 0 ? `<button type="button" class="focus-order" aria-pressed="${actor === focusTarget}"
        data-focus-foe="${escapeHtml(actorId)}" aria-label="Focus ${escapeHtml(title)} #${app.state.run.currentEnemies.indexOf(actor) + 1}, ${strike}. Redirected basic attacks gain ${FOCUS_ENERGY_COST} less Energy."
        title="Focus single-target skills and one round of basics · ${FOCUS_ENERGY_COST} less Energy per redirected hero">◎</button>` : ""}
      ${damage ? `<span class="damage-number ${side === "enemy" ? "outgoing-damage" : "incoming-damage"}" aria-hidden="true">-${damage}</span>` : ""}
      <span class="unit-portrait-frame" aria-hidden="true">${portrait}</span>
      <div class="unit-readout">
        <div class="unit-heading">
          <span><strong title="${escapeHtml(title)}">${escapeHtml(title)}</strong><small class="${skill && !strike ? "skill-flash" : ""}" title="${escapeHtml(subtitle)}">${escapeHtml(strike ? subtitle : skill?.label || subtitle)}</small></span>
        </div>
        ${combatLifeBars(actor, title, loss)}
        ${combatResourceBarMarkup(side === "party" ? resourceName(actor) : "Energy", actor.energy || 0, maxEnergy, "energy", title)}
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
  return combatResourceBarMarkup("Shield", actor.shield || 0, actor.maxShield, "shield", title, loss?.shield)
    + combatResourceBarMarkup("HP", actor.hp, actor.maxHp, "hp", title, loss?.hp);
}

function combatResourceBarMarkup(label, value, max, tone, owner = "Combatant", expected = 0) {
  const safeMax = Math.max(1, toSafeInteger(max, 1));
  const safeValue = clamp(toSafeInteger(value, 0), 0, safeMax);
  const percent = safeValue / safeMax * 100;
  const loss = clamp(expected, 0, safeValue);
  const estimate = loss > 0 ? ` · Expected loss next round · ${loss < 1 ? "under 1" : "about " + Math.round(loss)} ${label}` : "";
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
  const finishers = run.lastCombatReport?.skills
    .filter((skill) => skill.label !== "Critical" && run.party.some((member) => member.id === skill.actorId))
    .map((skill) => skill.label) || [];
  app.elements.lootSubtitle.textContent = glassWagerReceipt(loot.wagerResult) || run.lastCombatReport?.highlight || (finishers.length
    ? `Final round · ${finishers.join(" · ")}`
    : "Gold paid to camp. Exit secures your bonus XP and materials.");
  const materialCards = Object.entries(loot.materials || {})
    .filter(([, amount]) => amount > 0)
    .map(([material, amount]) => `<span class="loot-card material-loot"><small>Material</small><strong>+${amount} ${sentenceCase(material)}</strong></span>`);
  const itemCards = (loot.items || []).map((item) => `
    <span class="loot-card gear-loot ${rarityColors[item.rarity] || "rarity-common"}">
      <small>${escapeHtml(item.rarity)} ${escapeHtml(sentenceCase(item.slot))}</small>
      <strong>${escapeHtml(item.name)}</strong>
      <em>${formatItemComparison(item)}</em>
    </span>`);
  app.elements.lootCards.innerHTML = [
    `<span class="loot-card gold-loot"><small>${loot.tabletPaid ? "Tablet · safe" : "Pack"}</small><strong>+${loot.gold} Gold</strong></span>`,
    ...materialCards,
    ...itemCards,
  ].join("");
  const overflow = run.pendingItems.length + app.state.player.inventory.length - MAX_INVENTORY_ITEMS;
  app.elements.lootPackValue.hidden = overflow <= 0;
  app.elements.lootPackValue.textContent = overflow > 0 ? `${overflow} excess gear will be salvaged on return.` : "";
}

function presetLineup(preset, player) {
  const classes = preset.lineup.map(([role]) => role);
  return leadFormation(classes, player.leaderId).map((id) =>
    preset.lineup.find(([role]) => role === id) || [id, player.specializations[id], player.fieldKits[id]]);
}

function formationPresetMarkup(player) {
  const undo = formationBackup?.player === player
    ? '<button type="button" data-action="undoLineup">Restore previous squad</button>' : "";
  return `<div class="suggested-lineups">
    <details>
      <summary>Try a lineup</summary>
      <p class="formation-hint">Keep the first hero in position. Selecting one applies its paths and kits.</p>
      ${formationPresets.map((preset) => {
        const { id, name, summary } = preset;
        const lineup = presetLineup(preset, player);
        const names = lineup.slice(1).map(([role]) => escapeHtml(rosterName(role,player)));
        const specs = lineup.map(([role, spec]) => specializationDefinitions[role].find((choice) => choice.id === spec).name);
        return `<button type="button" data-action="applyLineup" data-choice-id="${id}">
          <strong>${name} · ${names.join(", ")}</strong>${summary}<small>${specs.join(" · ")}</small>
        </button>`;
      }).join("")}
    </details>${undo}
  </div>`;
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
  const reserve = partyRoleTemplates.filter((hero) => !party.includes(hero.id));
  const portrait = (hero) => heroPortrait(hero.id);
  const equipped = (selected) => `aria-pressed="${selected}" ${editable ? "" : "disabled"}`;
  const slots = party.map((id, slot) => {
    const hero = partyRoleById.get(id);
    return `<button type="button" data-action="selectSlot" data-slot="${slot}" aria-pressed="${slot === formationSlot}">
      ${portrait(hero)}<strong>${escapeHtml(rosterName(id,player))}</strong><small>${getSpecialization(id).name}</small></button>`;
  }).join("");
  const reorder = editable ? `<div class="turn-order">
    <button type="button" class="browse-reserves" aria-controls="reserveList">Swap</button>
    <button type="button" data-action="moveHero" data-slot="-1" aria-label="Act earlier" ${formationSlot === 0 ? "disabled" : ""}>‹<span> Earlier</span></button>
    <button type="button" data-action="moveHero" data-slot="1" aria-label="Act later" ${formationSlot >= party.length - 1 ? "disabled" : ""}><span>Later </span>›</button>
  </div>` : "";
  const reserves = editable ? `
    <h4>Swap ${escapeHtml(rosterName(current.id,player))} with</h4>
    <div id="reserveList" class="reserve-list">${reserve.map((hero) => `
      <button type="button" data-action="swapHero" data-choice-id="${hero.id}">
        ${portrait(hero)}<span><strong>${escapeHtml(rosterName(hero.id,player))} · ${hero.role}</strong><small>${hero.skill}</small></span>
      </button>`).join("")}</div>` : "";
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
      ? "Heroes act from left to right. Select one to switch paths or swap a companion."
      : "Select a hero to inspect their path. Return to camp to make changes."}</p>
    <div class="formation-slots">${slots}</div>
    <div class="hero-detail">
      <canvas class="squad-model" width="320" height="340" aria-hidden="true"></canvas>
      <div><h3>${current.role}</h3><small>${active.name} · ${current.skill}</small>
        <div class="hero-baseline" aria-label="Patrol starting stats">
          <span>${heroStats.attack.join("–")} Attack</span><span>${heroStats.maxShield} Shield</span>
          <span>${heroStats.maxHp} HP</span><span>${heroStats.energy} ${resourceName(heroStats)}</span>
          <span>${getPatrolArmor(heroStats, { boons: [], playerStatuses: [] })} Armor</span><span>${heroStats.armorPenetration}% Pen.</span>
        </div>${reorder}
      </div>
    </div>
    <p class="formation-hint">${classLore[current.id]}</p>
    ${editable ? `<div class="rename-row"><label>Hero name<input type="text" maxlength="32" autocomplete="off" data-name-input value="${escapeHtml(rosterName(current.id,player))}"></label><button type="button" data-action="renameHero">Rename</button></div>
    ${bannerPicker(current.id,player)}<div class="camp-looks"><h4>Appearance</h4>${appearanceControls(current.id, player)}</div>` : ""}
    ${heroDossier(current,heroStats,player,run)}
    <h4>Class path <button type="button" data-action="comparePaths" aria-haspopup="dialog">Compare paths ⤢</button></h4>
    <div class="spec-list">${builds}</div>${gear}${reserves}
    ${editable && formationSlot === 0 ? formationPresetMarkup(player) : ""}`;
  bindActionButtons(panel);
  drawSquadModel(panel, current.id);
  if (activeSidebarPanel === "fighter") drawHeroPortraits(panel);
  panel.querySelectorAll(".browse-reserves").forEach((button) => {
    button.addEventListener("click", () => {
      const list = panel.querySelector(".reserve-list");
      list.querySelector("button").focus({ preventScroll: true });
      list.scrollIntoView({ block: "center" });
    });
  });
}

function handleFormationAction({ action, choiceId, slot }) {
  const { player, run } = app.state;
  const party = player.partyIds;
  const roleId = party[formationSlot];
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
    player.names[roleId]=normalizeHeroName(input.value,roleId);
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
  if (action === "undoLineup" && formationBackup?.player === player) {
    Object.assign(player, formationBackup.loadout);
    formationBackup = null;
    formationSlot = 0;
    saveAndRender();
    return;
  }
  if (action === "applyLineup") {
    const preset = formationPresets.find((entry) => entry.id === choiceId);
    if (!preset) return;
    const loadout = {
      names: player.names, name: player.name, leaderId: player.leaderId,
      partyIds: [...party], partySize: player.partySize,
      fieldKits: { ...player.fieldKits }, specializations: { ...player.specializations },
    };
    formationBackup = { player, loadout };
    formationSlot = 0;
    const lineup = presetLineup(preset, player);
    const ids = lineup.map(([role]) => role);
    if (party.length===5) ids.push(party.find(id=>!ids.includes(id)));
    player.partyIds = ids;
    for (const [role, spec, kit] of lineup) {
      player.specializations[role] = spec;
      player.fieldKits[role] = kit || fieldKitDefinitions[role][0].id;
    }
  } else if (action === "swapHero" && partyRoleById.has(choiceId) && !party.includes(choiceId)) {
    party[formationSlot] = choiceId;
  } else if (action === "moveHero" && Math.abs(Number(slot)) === 1) {
    const next = formationSlot + Number(slot);
    if (next < 0 || next >= party.length) return;
    [party[formationSlot], party[next]] = [party[next], party[formationSlot]];
    formationSlot = next;
  } else if (action === "specialize" && specializationDefinitions[roleId].some((spec) => spec.id === choiceId)) {
    player.specializations[roleId] = choiceId;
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
    ["Shield", `${leader.shield}/${leader.maxShield}`, "Absorbs damage before HP", false],
    ["Armor Pen.", leader.armorPenetration + "%", "Share ignored after Sunder", false],
    ["Discovery supplies", `${recoveryKits}`, run.status === "camp" ? "Discovery trades" : "For Discovery trades", true],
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
  if (!sidebarOpen || activeSidebarPanel !== "fighter") return;
  const ui = app.elements;
  if (ui.armory.open) drawArmory();
  const { player } = app.state;
  drawSquadModel(ui.formationPanel, player.partyIds[formationSlot]);
  drawSquadModel(ui.equipmentPanel, player.leaderId);
  if (!ui.gearPreview.open) return;
  const item = player.inventory.find(({ instanceId }) => instanceId === ui.confirmEquip.dataset.itemId);
  if (!item) return;
  drawHeroPreview(ui.wornModel, player.leaderId, player);
  drawHeroPreview(ui.trialModel, player.leaderId, {
    ...player, equipment: { ...player.equipment, [item.slot]: item },
  });
}

function previewGear(instanceId) {
  const ui = app.elements;
  const { player, run } = app.state;
  const item = player.inventory.find((entry) => entry.instanceId === instanceId);
  if (!item) return;
  const worn = player.equipment[item.slot];
  ui.wornLabel.innerHTML = gearIcon(worn.id) + escapeHtml(worn.name);
  ui.trialLabel.innerHTML = gearIcon(item.id) + escapeHtml(item.name);
  ui.gearStats.innerHTML = gearComparisonMarkup(item, getActiveEquipmentSets());
  ui.confirmEquip.dataset.itemId = item.instanceId;
  ui.confirmEquip.disabled = run.status !== "camp";
  ui.confirmEquip.textContent = run.status === "camp" ? "Equip" : "Equip at camp";
  ui.gearPreview.showModal();
  redrawSquadPreviews();
}

// Try on templates without instantiating loot, rolling affixes or mutating
// the player. The normal inventory comparison remains the only way to equip.
function drawArmory() {
  const { armory, armoryName, armoryModel, armorySet, armoryChoices } = app.elements;
  const { player } = app.state;
  const id = armory.dataset.armor;
  const current = player.equipment.armor.id === id;
  const armor = current ? player.equipment.armor : lootTable.find(item => item.id === id);
  const equipment = { ...player.equipment, armor };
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
  drawHeroPreview(armoryModel, player.leaderId, { ...player, equipment });
}

function openArmory() {
  const { armory, armoryChoices, armorySet } = app.elements;
  const { player } = app.state;
  armory.dataset.armor = player.equipment.armor.id;
  armorySet.setAttribute("aria-pressed", "false");
  const key = heroSpriteKey(player.leaderId, player);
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
  const { equipment, leaderId, name } = app.state.player;
  const activeSets = getActiveEquipmentSets();
  const setProgress = activeSets.filter((set) => set.pieces > 0);
  const setOverview = `
    <div class="list-item set-overview">
      <div class="item-meta ability-heading"><strong>Equipment Sets</strong><span>${setProgress.filter((set) => set.activeBonuses.length > 0).length} active</span></div>
      ${setProgress.length
        ? setProgress.map((set) => `
            <div class="set-progress-row">
              <span><strong>${set.name}</strong> ${set.pieces}/${set.itemIds.length}</span>
              <small>${set.bonuses.map((bonus) => `<span class="${set.pieces >= bonus.pieces ? "set-bonus-active" : "set-bonus-locked"}">${bonus.pieces}-piece ${escapeHtml(normalizeUiCopy(getAutomatedSetBonusDescription(set, bonus)))}</span>`).join("")}</small>
            </div>`).join("")
        : "<p>Equip two matching relics to awaken a set bonus.</p>"}
    </div>`;
  const model = `<div class="hero-detail">
    <canvas class="squad-model" width="320" height="340" aria-hidden="true"></canvas>
    <div><h3 dir="auto">${escapeHtml(name)}</h3><small>${partyRoleById.get(leaderId).role} · ${getSpecialization(leaderId).name}</small>
    <p>The first hero displays shared gear. Its bonuses apply to the whole squad.</p>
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
    return "Shield techniques grant +12 squad Energy.";
  }
  if (set.id === "living-index" && bonus.pieces === 2) {
    return "+4 Insight and +10% automatic healing.";
  }
  return bonus.description;
}

function renderAbilities() {
  const { player, run } = app.state;
  const inCamp = run.status === "camp";
  const fighterActive = player.partyIds.slice(0, player.partySize).includes("vanguard");
  app.elements.techniqueHint.textContent = fighterActive
    ? "The Fighter uses up to three techniques in order at full Fury. Other heroes use their own class skills."
    : "Your Fighter is in reserve. Equipped techniques stay ready until the Fighter joins the party.";
  app.elements.abilityMeta.textContent = `${player.equippedAbilities.length} of ${MAX_EQUIPPED_ABILITIES}`;
  app.elements.abilityPanel.innerHTML = abilityDefinitions
    .map((ability) => {
      const unlocked = player.level >= ability.unlockLevel;
      const equipped = player.equippedAbilities.includes(ability.id);
      const full = !equipped && player.equippedAbilities.length >= MAX_EQUIPPED_ABILITIES;
      const canToggle = inCamp && unlocked && !full;
      const buttonLabel = equipped ? "Unequip" : "Equip";
      const availability = !unlocked
        ? `Unlocks at Level ${ability.unlockLevel}.`
        : !inCamp
          ? "Available at Camp."
          : full
            ? "Technique slots are full."
            : equipped
              ? "Equipped."
              : "Ready to equip.";
      return `
        <div class="list-item ability-item ${equipped ? "is-selected" : ""} ${unlocked ? "" : "is-locked"}">
          <div class="item-meta ability-heading">
            <strong>${ability.name}</strong>
            <span>${sentenceCase(ability.kind)} technique</span>
          </div>
          <p>${escapeHtml(getAutomatedDoctrineDescription(ability))}</p>
          <div class="tag-row">${getAutomatedDoctrineTags(ability).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
          <small class="availability-copy">${escapeHtml(availability)}</small>
          <button class="action-button ${equipped ? "defensive" : canToggle ? "primary" : "secondary"}" data-action="toggleAbility" data-ability-id="${ability.id}" ${canToggle ? "" : "disabled"}>${buttonLabel}</button>
        </div>
      `;
    })
    .join("");
  bindActionButtons(app.elements.abilityPanel);
}

function getAutomatedDoctrineDescription(ability) {
  return {
    "shield-bash": "Bypass a block and Expose the target. Armor still applies.",
    rend: "A light cut that leaves a damaging Bleed for three rounds.",
    rally: "Restores HP and Shield to the most injured ally.",
    riposte: "Recharges Shields across the standing squad.",
    execute: "A crushing hit that surges against targets below 35% HP.",
    "war-cry": "Strikes, Exposes the hostile force, and accelerates squad Energy.",
    whirlwind: "Sweeps up to three hostiles with amplified damage.",
    aegis: "Recharges Shields across the standing squad.",
    "second-wind": "Restores HP and Shield to the most injured ally.",
    hamstring: "Drains hostile Energy and Weakens its next two attacks.",
    sunder: "Bypass a block. Expose the target and reduce its Armor by 3 for 3 rounds. Refreshes on repeat.",
    reckoning: "A desperate strike that grows stronger as the Vanguard loses HP.",
  }[ability.id] || ability.description;
}

function getAutomatedDoctrineTags(ability) {
  return {
    "shield-bash": ["Bypass block", "Expose"],
    rend: ["Bleed"],
    rally: ["Healing", "Shield"],
    riposte: ["Squad Shield"],
    execute: ["Finisher"],
    "war-cry": ["Expose Force", "Energy"],
    whirlwind: ["Three Targets"],
    aegis: ["Squad Shield"],
    "second-wind": ["Healing", "Shield"],
    hamstring: ["Weaken", "Energy Drain"],
    sunder: ["Bypass block", "Armor reduction", "Expose"],
    reckoning: ["Missing HP", "Finisher"],
  }[ability.id] || ability.tags.map((tag) => sentenceCase(tag));
}

function renderInventory() {
  const { inventory, stashMaterials } = app.state.player;
  const { run } = app.state;
  const inCamp = run.status === "camp";
  const activeSets = getActiveEquipmentSets();
  const showFilters = inventory.length > equipmentSlots.length;
  if (!showFilters) inventorySlotFilter = "all";
  const visibleGear = inventory
    .filter((item) => inventorySlotFilter === "all" || item.slot === inventorySlotFilter)
    .map((item) => ({ item, difference: compareToEquipped(item) }))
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
        .map(({ item, difference }) => {
          const salvageReward = getSalvageReward(item);
          const salvageArmed = salvageArmedItemId === item.instanceId;
          return `
            <div class="list-item">
              <strong class="inventory-name ${rarityColors[item.rarity]}">${gearIcon(item.id)}${escapeHtml(item.name)}</strong>
              ${gearComparisonMarkup(item, activeSets)}
              <div class="item-meta inventory-status"><span>${inCamp ? "Ready to manage" : "Available at Camp"}</span><span>Salvage: ${formatSalvageReward(salvageReward)}</span></div>
              <div class="item-actions stored-gear">
                <button class="action-button secondary" data-action="previewGear" data-item-id="${item.instanceId}" aria-label="Preview ${escapeHtml(item.name)}">Preview</button>
                <button class="action-button ${difference > 0 && inCamp ? "safe" : "secondary"}" data-action="equip" data-item-id="${item.instanceId}" aria-label="Equip ${escapeHtml(item.name)}" ${inCamp ? "" : "disabled"}>
                  Equip
                </button>
                <button class="action-button ${salvageArmed ? "alert" : "secondary"}" data-action="salvage" data-item-id="${item.instanceId}" aria-label="${salvageArmed ? "Confirm Salvage" : "Salvage"} ${escapeHtml(item.name)}" ${inCamp ? "" : "disabled"}>
                  ${salvageArmed ? "Confirm Salvage" : "Salvage"}
                </button>
              </div>
            </div>
          `;
        })
        .join("")
    : inventory.length
      ? `<div class="empty-state">No stored gear in this slot. Choose All to see the rest.</div>`
      : `<div class="empty-state">Forge equipment at camp with gold and the materials you bring home.</div>`;
  const pendingMarkup =
    run.status === "camp"
      ? ""
      : `
        <div class="list-item pending-loot">
          <strong>Crafting materials at risk</strong>
          <p>${escapeHtml(formatRunMaterials(run.pendingMaterials))}</p>
          <p>Magic tablet · ${run.tabletGold} gold already paid</p>

          <div class="item-meta">
            <span>${run.status === "complete" ? "Bank the full pack with Return Victorious" : "Bank the full pack on Exit"}</span>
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

function reforgeItems() {
  const { equipment, inventory } = app.state.player;
  return [...Object.values(equipment), ...inventory].filter(item => reforgeCost(item));
}

function eligibleReforgeTraits(item) {
  return affixDefinitions.filter(trait=>!item.affixIds.includes(trait.id));
}

function renderReforge() {
  const panel = app.elements.reforgePanel;
  const items = reforgeItems();
  panel.hidden = !items.length || app.state.run.status !== "camp";
  if (panel.hidden) {
    panel.innerHTML = "";
    return;
  }
  const { player, meta } = app.state;
  const item = items.find(entry => entry.instanceId === reforgeSelection)
    || items.find(entry => entry.reforge) || items[0];
  reforgeSelection = item.instanceId;
  const { key, gold, amount } = reforgeCost(item);
  const owned = player.stashMaterials[key];
  const canPay = meta.totalGold >= gold && owned >= amount;
  const offer = item.reforge;
  const options = items.map((entry, i) => {
    const location = player.equipment[entry.slot] === entry ? "Worn" : "Bag " + (player.inventory.indexOf(entry) + 1);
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
  panel.innerHTML = `<div class="list-item reforge-card">
    <strong>Reforge a bonus</strong>
    <select aria-label="Gear to reforge">${options}</select>
    <small>${escapeHtml(item.name)} · ${formatBonuses(item)}</small>
    ${offer ? `<p>Paid. Choose one replacement or keep the original. No refund.</p>
      ${traitButton(offer.original, true)}${offer.options.map(id => traitButton(id)).join("")}`
      : `<p>Pay ${gold} gold and ${amount} ${material} to reroll one bonus. Choose from two new bonuses or keep yours.</p>
        <small>Owned · ${meta.totalGold} gold · ${owned} ${material}</small>
        <details class="stat-dossier"><summary>Possible bonuses</summary>
          <p>Only the selected bonus can change. The smith draws two different options from this list.</p>
          ${eligibleReforgeTraits(item).map(trait=>`<p><b>${trait.name}</b> · ${formatBonuses(trait.stats)}</p>`).join("")}
        </details>
        ${item.affixIds.map(id => traitButton(id)).join("")}`}
    </div>`;
  const select = panel.querySelector("select");
  select?.addEventListener("change", () => {
    reforgeSelection = items[Number(select.value)]?.instanceId;
    renderReforge();
    panel.querySelector("select")?.focus();
  });
  bindActionButtons(panel);
}

function reforgeTrait({ action, itemId, choiceId }) {
  if (app.state.run.status !== "camp") return;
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
    Object.assign(item, buildItemInstance(template, item.instanceId, ids, item.itemLevel));
    delete item.reforge;
    syncDerivedStats({ preserveHealthRatio: true });
    reportCampAction(`${choiceId === offer.original ? "Kept" : "Reforged"} ${item.name}.`);
  } else return;
  reforgeSelection = itemId;
  saveAndRender();
}

function renderCrafting() {
  renderReforge();
  const inCamp = app.state.run.status === "camp";
  const inventoryHasRoom = app.state.player.inventory.length < MAX_INVENTORY_ITEMS;
  const activeSets = getActiveEquipmentSets();
  const slot=document.getElementById("recipeSlot").value||"all";
  const readyOnly=document.getElementById("readyRecipes").checked;
  const ready=r=>inCamp && inventoryHasRoom && app.state.meta.renown>=(r.unlockRenown||0)
    && hasRecipeMaterials(r) && app.state.meta.totalGold>=r.costGold;
  const visibleRecipes = craftingRecipes.filter(r=>
    (!r.unlockRegionId || app.state.world.unlockedRegionIds.includes(r.unlockRegionId)) &&
    (slot==="all" || lootTable.find(t=>t.id===r.createItemId)?.slot===slot) && (!readyOnly||ready(r)))
    .sort((a,b)=>Number(ready(b))-Number(ready(a)));
  app.elements.craftingPanel.innerHTML = visibleRecipes
    .map((recipe) => {
      const renownUnlocked = app.state.meta.renown >= (recipe.unlockRenown || 0);
      const canCraft = inCamp && inventoryHasRoom && renownUnlocked && hasRecipeMaterials(recipe) && app.state.meta.totalGold >= recipe.costGold;
      const item = lootTable.find((entry) => entry.id === recipe.createItemId);
      const costs = Object.entries({ gold: recipe.costGold, ...recipe.materials })
        .filter(([, required]) => required > 0)
        .map(([key, required]) => {
          const owned = key === "gold" ? app.state.meta.totalGold : app.state.player.stashMaterials[key];
          return `<span${owned < required ? ' class="is-short"' : ""}>${sentenceCase(key)} ${owned}/${required}</span>`;
        })
        .join(" · ");
      const availability = !renownUnlocked
        ? `Requires ${recipe.unlockRenown} Renown.`
        : !inCamp
          ? "Available at Camp."
          : !inventoryHasRoom
            ? "Inventory full; salvage gear first."
            : !hasRecipeMaterials(recipe)
              ? "Missing materials."
              : app.state.meta.totalGold < recipe.costGold
                ? "Not enough Gold."
                : "Ready to craft.";
      return `
        <div class="list-item">
          <strong class="${rarityColors[item.rarity]}">${escapeHtml(recipe.name)}</strong>
          ${gearComparisonMarkup(item, activeSets)}
          ${rarityOrder.indexOf(item.rarity) >= 2 ? "<small>Base stats shown. Bonus traits roll when forged.</small>" : ""}
          <div class="recipe-costs"><small>Owned / required</small> ${costs}</div>
          <small class="availability-copy">${availability}</small>
          <button class="action-button ${canCraft ? "primary" : "secondary"}" data-action="craft" data-recipe-id="${recipe.id}" aria-label="Craft ${escapeHtml(item.name)}" ${canCraft ? "" : "disabled"}>
            Craft
          </button>
        </div>
      `;
    })
    .join("");
  if(!visibleRecipes.length) app.elements.craftingPanel.innerHTML = '<p class="empty-state">No matching recipes. Show all slots or clear Ready to forge.</p>';
  bindActionButtons(app.elements.craftingPanel);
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
  details.innerHTML = inCamp ? "" : patrolDetailsMarkup(run, app.elements.runSummaryHint.textContent);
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
        ["Discoveries", meta.eventsResolved],
        ["Retreats", meta.retreats],
        ["Boss Clears", meta.victories],
        ["Deaths", meta.deaths],
      ]
    : [
        ["Squad", `${run.party.filter((member) => member.hp > 0).length} of ${run.party.length} standing`],
        ["Discovery supplies", `${run.recoveryKits} left`],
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
    const equipped = app.state.player.equipment[item.slot];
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

function heatDamageBonus(heat) {
  return heat > 0 ? heat * HEAT_DAMAGE_PER_STACK + getEquipmentSetBonusValue("heatDamageBonus") : 0;
}

function patrolPressureText(run) {
  if (run.regionId === "frostpeak-bastion") {
    return `Cold reduces healing by ${run.regionalState.cold * 10}%. Shield recharge is unaffected.`;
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
  const descent = run.floor >= getRegionDepthCount(run.regionId) ? "Boss level"
    : `${Math.round(getPatrolDescentChance(run) * 100)}% descent chance`;
  const pace = trailPace(run);
  const reserve = `<span data-quest-points>${pace.remaining}</span>/${pace.capacity} · <span data-quest-clock>${questCountdown(app.state.meta)}</span>`;
  const pressure = patrolPressureText(run);
  const hunt = getHuntOffer(run);
  const depthText = `Level ${run.floor} · ${elitePairChance(run.floor)}% chance of an elite pair`;
  const prize = hunt && `<p><b>Hunt · ${escapeHtml(hunt.name)}</b>
    <br>Fight ${hunt.count} charged foes for one search. Pack these extra materials on victory.${hunt.group
      ? "<br>Glass Vow · Focus the Mirage Adept by round 2 to interrupt Glass Hex. It blocks one Shield gain in round 3. Choose Hunt to see the optional wager." : ""}</p>`;

  const row = (label, pace) => `<tr><th scope="row">${label}</th><td>+${pace.gold}%</td>
    <td>+${pace.drops} pts</td><td>+${pace.danger}%</td></tr>`;
  return `<details class="pack-fold trail-breakdown">
    <summary>Quest Energy · ${reserve}</summary>
    <p>${escapeHtml(route.filter(Boolean).join(" · "))}</p>
    <p>${escapeHtml(descent)} · ${escapeHtml(run.kills)} defeated</p>
    <p>${depthText}</p>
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
  const banked = `<p class="pack-banked">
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

function renderQuests() {
  const {totalXp = 0, regionClears = {}} = app.state.meta;
  const records = courtRecords.filter(([zone]) => regionClears[zone] > 0);
  document.getElementById("companyGlory").textContent = totalXp.toLocaleString("en-US") + " EXP";
  document.getElementById("warrantRecord").innerHTML = `
    <p>The Crown authorizes your Company to hunt monsters and protect the Frontier. You command from Ridge Camp. Choose your heroes and decide when to bring them home.</p>
    <p><b>Glory</b> is total EXP across all levels. Kills and Discoveries earn EXP on patrol. Claim quest rewards below. Renown opens roads and upgrades. This local playtest records your score offline.</p>
    <h4>Wyvern’s Court · ${records.length}/4 records</h4>
    ${records.map(([zone,title,story]) => `<p><b>${getRegionDefinition(zone).name} · ${title}</b><br>${story}</p>`).join("")}
    ${records.length < 4 ? "<p>Defeat each regional boss to reveal another record on the tablet.</p>" : ""}
    <a href="docs/guide/index.html#lore" target="_blank" rel="noopener">Optional tale · Nera and the lost wagons ↗</a>`;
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
    const status = player.equipment[item.slot]?.id === id ? "Equipped"
      : player.inventory.some(t => t.id === id) ? "In inventory"
      : missing.length ? "Need " + missing.join(", ")
      : player.inventory.length >= MAX_INVENTORY_ITEMS ? "Make inventory space" : "Ready to forge";
    return `<small>${item.name} · ${status}</small>`;
  });
  return `<p><strong>First climb</strong> · Enter now or take Verdant Hunts for Iron and Ember.
    Exit and forge two Wyvern Ward pieces for +2 Attack and +1 Armor.</p>${rows.join("")}`;
}

function frostpeakRestHint(run) {
  if (run.regionId !== "frostpeak-bastion" || ![3,4].includes(run.floor) ||
      !["loot","patrol","victory"].includes(run.status) || run.party.some(h => h.hp <= 0)) return "";
  const mage = run.party.find(h => h.id === "arcanist");
  if (mage && mage.energy < 25) return `${mage.energy} Mana · +25 Mana and Shield repair for 1 energy.`;
  return run.floor === 3 && run.floorVictories && run.party.some(h => h.shield < h.maxShield)
    ? "Repair Shields before level 4 · 1 energy" : "";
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
          ? `Requires ${region.unlockRenown} Renown`
          : !playable
            ? "Region unavailable"
            : !inCamp
              ? "Available at Camp"
              : "Select Region";
      return `
        <div class="list-item world-item ${selected ? "is-selected" : ""} ${unlocked ? "" : "is-locked"}" style="--view:url('${escapeHtml(region.sceneByDepth[1])}')">
          <div class="item-meta ability-heading"><strong>${region.name}</strong><span>${areaEntryFee(region.id)} Quest Energy · ${region.subtitle}</span></div>
          <p>${escapeHtml(normalizeUiCopy(region.mechanic))}</p>
          <small>${enemyStrengthText(region.id, power)}</small>
          <small>${regionalRewards(region.id)}</small>
          ${inCamp && unlocked && region.id === "frostpeak-bastion" && !meta.regionClears[region.id] ? frostpeakReadiness() : ""}
          <small>Elite pairs · 0% at entry → ${elitePairChance(region.floors)}% on the boss floor</small>
          <div class="item-meta"><span>${region.floors} levels</span><span>Boss: ${region.boss}</span></div>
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
        return codexLockedMarkup("Unknown Equipment", "Find this item during a patrol to reveal its record.");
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
        return codexLockedMarkup("Unknown Discovery", "Encounter this event to preserve its account.");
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
        return codexLockedMarkup("Unknown Law", "Win an Astral encounter under this Law to transcribe it.");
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
    regionalEffect = `<span class="effect-chip regional-effect" title="Healing reduced by ${cold * 10}%.">Cold ${cold} of 4</span>`;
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
    "guardian-oath": "+12% Shield",
  }[boon.id] || "Active";
}

function getAutomatedBoonDescription(boon) {
  return {
    "keen-edge": "+3 squad Attack.",
    "stone-skin": "+2 squad Armor.",
    "quick-blood": "+8% squad critical chance.",
    "deep-reserves": "+10 automatic healing.",
    "scavenger-luck": "+15% bonus material chance.",
    "guardian-oath": "+12% squad Shield recharge.",
  }[boon.id] || boon.description;
}

// A session belongs to one encounter. Never advance a patrol, retreat or spend a kit.
function autoBattleRisk(run) {
  const outlook = getRoundOutlook(run);
  if (outlook.charged) return "Charged foe";
  const standing = run.party.filter(hero => hero.hp > 0);
  if (standing.some(hero => hero.hp <= hero.maxHp * 0.35)) return "Low HP";
  const strikes = outlook.enemies.filter(foe => !foe.boss && !foe.skill?.hits.length).reduce((sum, foe) => sum + foe.max, 0);
  const boss = outlook.enemies.find(foe => foe.boss)?.boss;
  for (const hero of standing) {
    const hit = boss?.hits.find(target => target.id === hero.id);
    const aimed = outlook.enemies.find(foe => foe.skill)?.skill.hits.find(h => h.id === hero.id);
    if (strikes + (aimed?.max || 0) + (hit?.max || 0) + outlook.scorch >= hero.hp + hero.shield) return "Lethal risk";
  }
  return "";
}

function stopAutoBattle(refresh = true) {
  if (!autoBattle) return;
  globalThis.clearTimeout?.(autoBattle.timer);
  autoBattle = null;
  if (refresh) renderActions();
}

function toggleAutoBattle() {
  if (autoBattle) return stopAutoBattle();
  const { run } = app.state;
  if (run.status !== "combat" || document.hidden || sidebarOpen || autoBattleRisk(run)) return;
  const enemies = run.currentEnemies;
  const session = { run, enemies, startedOn: run.turn, phase: enemies.some(foe => foe.boss && foe.phaseTriggered) };
  autoBattle = session;
  function advance() {
    if (autoBattle !== session) return;
    if (document.hidden || sidebarOpen || app.state.run !== run || run.status !== "combat" ||
        run.currentEnemies !== enemies || autoBattleRisk(run)) return stopAutoBattle();
    fightPatrolRound();
    if (autoBattle === session) session.timer = setTimeout(advance, 1550);
  }
  session.timer = setTimeout(advance, 850);
  renderActions();
}

function renderActions() {
  const { run } = app.state;
  const focusedAction = typeof app.elements.actionButtons.contains === "function" && app.elements.actionButtons.contains(document.activeElement)
    ? document.activeElement?.dataset?.action || null
    : null;
  let actions = [];
  const { meta } = app.state;
  if (run.status === "camp") {
    const fee = areaEntryFee(app.state.world.selectedRegionId);
    const low = meta.questEnergy <= fee;
    actions = [
      buttonMarkup("descend", "Begin Patrol",
        `${low ? "Need " + (fee + 1) : "Entry " + fee} · <span data-quest-points>${meta.questEnergy}</span>/${energyLimit(meta)} Quest Energy · <span data-quest-clock>${questCountdown(meta)}</span>`, "primary", low),
    ];
  } else if (run.status === "patrol" || run.status === "loot" || run.status === "victory") {
    const huntBoss = run.floor >= getRegionDepthCount(run.regionId);
    const hunt = getHuntOffer(run);
    actions = [
      buttonMarkup("patrol", "Continue Patrol", trailPace(run).remaining
        ? (huntBoss ? "Track boss · 1 energy" : "Search · 1 energy")
        : "Wait for 1 Quest Energy", "primary", !meta.questEnergy),
      ...(hunt ? [buttonMarkup("hunt", `Hunt · ${escapeHtml(hunt.name)}`,
        `${hunt.count} charged${hunt.group ? " · Wager available" : " foes"} · 1 energy`, "hunt", !meta.questEnergy)] : []),

      buttonMarkup("fieldRecover", "Rest", frostpeakRestHint(run) || "Short 1 · Long 10 Quest Energy", "defensive", !meta.questEnergy),
      buttonMarkup("exitPatrol", "Exit", hasPatrolProgress(run) ? `Bank pack · ${getPatrolXp(run, "exit")} XP` : "Entry fee spent", "safe"),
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
    actions.push(buttonMarkup("exitPatrol", "Exit", hasPatrolProgress(run) ? `Bank pack · ${getPatrolXp(run, "exit")} XP` : "Entry fee spent", "safe"));
  } else if (run.status === "encounter" || run.status === "combat") {
    const risk = autoBattleRisk(run);
    const savedGear = run.pendingItems.length
      ? `Keep ${previewPatrolReturn("retreat").items.length} gear · Defeat saves ${previewPatrolReturn("defeat").items.length}`
      : "Save 30% of materials";
    actions = [
      buttonMarkup("fight", "Fight", `Play round ${run.turn}`, "primary"),
      buttonMarkup("autoFight", autoBattle ? "Pause" : "Auto", autoBattle ? "In battle" : risk || "This fight",
        autoBattle ? "safe" : "defensive", !autoBattle && (!!risk || run.status !== "combat")),
      buttonMarkup("run", "Run", savedGear, "alert"),
    ];
  } else if (run.status === "complete") {
    actions = [buttonMarkup("complete", "Return Victorious", "Bank all materials", "safe")];
  } else if (run.status === "dead") {
    actions = [buttonMarkup("recover", "Recover at Camp", "Regain footing before another patrol", "secondary")];
  }
  app.elements.actionButtons.innerHTML = actions.join("");
  app.elements.actionButtons.classList.toggle("combat-actions", run.status === "encounter" || run.status === "combat");
  app.elements.actionButtons.classList.toggle("event-actions", run.status === "event");
  app.elements.actionButtons.classList.toggle("patrol-actions", ["patrol", "loot", "victory"].includes(run.status));
  bindActionButtons(app.elements.actionButtons);
  if (focusedAction) {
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

const actionFocusKeys = ["action", "slot", "itemId", "talentId", "abilityId", "recipeId", "questId", "regionId", "eventId", "choiceId", "lawId"];

function captureActionFocus(button) {
  return Object.fromEntries(
    actionFocusKeys
      .filter((key) => button.dataset[key] !== undefined)
      .map((key) => [key, button.dataset[key]])
  );
}

function restoreActionFocus(container, token) {
  if (container === app.elements.formationPanel && ["swapHero", "moveHero", "applyLineup", "undoLineup"].includes(token.action)) {
    container.querySelector('[data-action="selectSlot"][aria-pressed="true"]')?.focus();
    app.elements.sidebarDrawerContent.scrollTop = 0;
    return;
  }
  const candidates = [...container.querySelectorAll("button[data-action]")];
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
  if (action !== "autoFight") stopAutoBattle(false);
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
  if (["selectSlot", "swapHero", "moveHero", "specialize", "selectKit", "applyLineup", "undoLineup", "appearance", "banner", "renameHero"].includes(action)) {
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
    equipItem(event.currentTarget.dataset.itemId);
    return;
  }
  if (action === "salvage") {
    salvageItem(event.currentTarget.dataset.itemId);
    return;
  }
  if (action === "craft") {
    craftItem(event.currentTarget.dataset.recipeId);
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
    hunt: chooseHunt,
    fieldRecover: openRestMenu,
    exitPatrol,
    autoFight: toggleAutoBattle,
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
    hunt: "◆",
    fieldRecover: "✚",
    exitPatrol: "↩",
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
  return `
    <button class="action-button action-card event-choice ${disabled ? "secondary" : risky ? "alert" : "primary"}" data-action="eventChoice" data-event-id="${expeditionEvent.id}" data-choice-id="${choice.id}" ${disabled ? "disabled" : ""}>
      <span class="action-glyph" aria-hidden="true">${risky ? "!" : "?"}</span>
      <span class="action-label">${escapeHtml(copy.label)}</span>
      <span class="action-detail">${escapeHtml(copy.detail)}</span>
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
  if (choice.effects?.pendingGold > 0) {
    const gold = getDiscoveryGold(choice.effects.pendingGold);
    detail = detail.replace(/\b\d+(?=g\b| (?:pending )?gold\b)/, String(gold));
  }
  if (choice.effects?.charged) detail += " All enemies start at full Energy.";
  if (choice.effects?.focus) {
    detail = detail.replace(new RegExp(`\\b${choice.effects.focus} Energy\\b`, "g"), `${choice.effects.focus * COMBAT_ENERGY_GAIN} Energy`);
  }
  if (choice.effects?.healPercent) {
    detail = detail.replace(/\b(?:restore|heal) (\d+)%(?: HP)?/gi, "Vanguard restores $1% HP");
  }
  if (choice.effects?.damagePercent) {
    detail = detail.replace(/\bLose (\d+)% HP\b/g, "Vanguard takes $1% of max HP as damage, Shield first");
  }
  if (choice.effects?.damage) {
    detail = detail
      .replace(/\bSuffer (\d+) damage\b/g, "Vanguard takes $1 damage, Shield first")
      .replace(/\bsuffer (\d+) damage\b/g, "Vanguard takes $1 damage, Shield first")
      .replace(/\blose (\d+) HP\b/gi, "Vanguard takes $1 damage, Shield first");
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
  if (app.state.run.status !== "camp") {
    return;
  }
  refreshWorldUnlocks();
  normalizeWorldSelections(app.state);
  const fee = areaEntryFee(app.state.world.selectedRegionId);
  if (!spendQuestEnergy(fee, fee + 1)) return;
  formationBackup = null;
  salvageArmedItemId = null;
  const selectedRegion = getRegionDefinition(app.state.world.selectedRegionId);
  app.state.log.push(`A new patrol deploys into ${selectedRegion?.name || "Verdant Woods"}.`);
  meta.runs += 1;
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
    currentEnemy: null,
    focus: clamp(1 + (player.talents.adrenaline || 0), 1, MAX_FOCUS),
    lastOutcome: meta.runs === 1
      ? "The grain wagons are waiting. Continue Patrol to search the road. Each victory brings your Company closer to the Wyvern Guardian."
      : "The squad is ready. Search for the first encounter or a hidden cache.",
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
    <p>Six charged enemies guard the shards. Focus the Mirage Adept to stop Glass Hex.</p>
    <h3>Hunt</h3><p>Win to pack <strong>4 extra Sunshard</strong>.</p>
    <h3>Wager</h3><p>Defeat the Adept by the end of round 2 and win with everyone standing.
      Pack the same 4 shards and earn <strong>+${GLASS_WAGER_XP} bonus XP</strong>. Exit to bank it.</p>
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

function continuePatrol() {
  const { run } = app.state;
  if (!["patrol", "loot", "victory"].includes(run.status)) return;
  const descentChance = getPatrolDescentChance(run);
  if (!spendPatrolSearch(run)) return;
  const bossFloor = getRegionDepthCount(run.regionId);

  if (run.floor < bossFloor && run.floorVictories > 0 && Math.random() < descentChance) {
    descendPatrolLevel(run);
    saveAndRender();
    return;
  }

  if (run.floor >= bossFloor) {
    if (run.floorPatrols >= 2 || Math.random() < 0.62) {
      spawnPatrolEncounter(run, null, true);
    } else {
      run.lastOutcome = "A massive signal moves beneath the ruins. The squad tightens formation and follows the tracks.";
      app.state.log.push(`Level ${run.floor}: the regional boss is close, but the scanner cannot lock it yet.`);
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
  run.pendingMaterials[material] += amount;
  run.lastOutcome = `Quiet cache · ${amount} ${sentenceCase(material)} for the forge. No route down yet.`;
  app.state.log.push(run.lastOutcome);

  saveAndRender();
}

function startPatrolDiscovery(run = app.state.run, specialist = false) {
  const discovery = rollExpeditionEvent(run, specialist);
  if (!discovery) {
    return false;
  }
  run.status = "event";
  run.currentEvent = discovery;
  run.currentEnemy = null;
  run.currentEnemies = [];
  const event = getCurrentEventDefinition();
  run.lastOutcome = `Patrol discovery on Level ${run.floor}: ${event?.name || "an unknown signal"}.`;
  app.state.log.push(run.lastOutcome);
  saveAndRender();
  return true;
}

function descendPatrolLevel(run) {
  const previousFloor = run.floor;
  run.floor += 1;
  run.floorPatrols = 0;
  run.floorVictories = 0;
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
  run.recoveryKits = Math.min(supplyLimit(app.state.meta), run.recoveryKits + 1);
  run.lastOutcome = `Route found from Level ${previousFloor} to Level ${run.floor}. ${run.floor === getRegionDepthCount(run.regionId) ? "The regional boss is close." : "Stronger enemies await."}`;
  app.state.log.push(run.lastOutcome);
  triggerSceneEffect("descent", run.floor);
}

function getPatrolEncounterSize(run, forcedCount = null, bossFight = false) {
  if (forcedCount !== null) {
    return clamp(toSafeInteger(forcedCount, 1), 1, MAX_ENEMIES_PER_FIGHT);
  }
  const regionTier = Math.max(1, regionDefinitions.findIndex((entry) => entry.id === run.regionId) + 1);
  const pressure = run.floor + Math.floor(run.floorVictories / 2) + Math.floor((regionTier - 1) / 2);
  const spread = Math.max(1, Math.min(4, run.floor));
  const rolled = pressure + randomBetween(0, spread);
  // The Castellan takes one of the seven slots. Fixed encounters returned above keep their roster.
  const cap = run.regionId === "frostpeak-bastion" && run.floor >= 4 ? 7 : MAX_ENEMIES_PER_FIGHT;
  return clamp(bossFight ? Math.max(3, rolled + 1) : rolled, 1, cap);
}

function spawnPatrolEncounter(run = app.state.run, forcedCount = null, forceBoss = false, opening = null) {
  const bossFloor = getRegionDepthCount(run.regionId);
  const bossFight = forceBoss || run.floor >= bossFloor;
  const size = getPatrolEncounterSize(run, forcedCount, bossFight);
  const rawEnemies = rollEnemyParty(run, size, bossFight, bossFight ? null : opening?.hunt?.group);
  run.currentEnemies = normalizePatrolEnemies(rawEnemies, run.floor, run);
  const groupAttackScale = clamp(0.9 - Math.max(0, size - 1) * 0.035, 0.58, 0.9);
  run.currentEnemies.forEach((enemy) => {
    enemy.patrolAttackScale = groupAttackScale;
    enemy.attack = enemy.attack.map((value) => Math.max(1, Math.round(value * groupAttackScale)));
  });
  run.currentEnemy = run.currentEnemies[0] || null;
  run.party = createPatrolParty(app.state.player, run.party);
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
    run.lastOutcome = opening && !bossFight ? applySpecialistOpening(run, opening) : "";
    if (run.lastOutcome && !opening.charged) {
      const cue = { ranger: "bow", arcanist: "storm", warden: "ward", medic: "heal",
        duelist: "blade", cantor: "song", alchemist: "potion" }[opening.role];
      if (cue) gameAudio.sound(null, cue);
    }
  }
  applyCampOpening(run);
  const tactic = encounterTactic(run);
  app.state.log.push(`Dungeon Level ${run.floor} · ${tactic}`);
  if (!run.lastOutcome) run.lastOutcome = tactic;
  if (run.lastOutcome && run.lastOutcome !== tactic) app.state.log.push(run.lastOutcome);
  if (!reduceMotion) fieldMotion.travel(run);
  saveAndRender();
}

function applySpecialistOpening(run, { role, charged }) {
  const enemies = run.currentEnemies;
  const standing = run.party.filter((ally) => ally.hp > 0);
  const name = standing.find((member) => member.id === role)?.name || partyRoleById.get(role)?.name;
  if (charged) {
    enemies.forEach((enemy) => { enemy.energy = enemy.maxEnergy; });
    return `${name} raised the alarm. All foes start charged.`;
  }
  switch (role) {
    case "vanguard":
      enemies.forEach(enemy=>addEnemyStatus(enemy,"sundered",4,3));
      gainPatrolEnergy(standing.find(h=>h.id==="vanguard"),24,run);
      return `${name} breached the gate. All foes lose 3 Armor for three rounds. +24 Fury.`;
    case "ranger":
      enemies.forEach((enemy) => {
        enemy.energy = 0;
        absorbDamage(enemy, Math.round(enemy.maxHp * 0.15), 1);
      });
      return `${name}’s ambush hit every foe. Enemy Energy is empty.`;
    case "warden":
      standing.forEach((ally) => {
        ally.shield = ally.maxShield;
        gainPatrolEnergy(ally, 16, run);
      });
      return `${name} restored Shields and rallied the squad.`;
    case "arcanist":
      enemies.forEach((enemy) => {
        enemy.shield = 0;
        addEnemyStatus(enemy, "vulnerable", 3);
      });
      return `${name} shattered every enemy Shield. All foes are Exposed.`;
    case "medic": {
      const ally = run.party.reduce((a, b) => a.hp / a.maxHp <= b.hp / b.maxHp ? a : b);
      const down = ally.hp === 0;
      const heal = Math.min(ally.maxHp - ally.hp, Math.round(ally.maxHp * 0.45 * getRegionalHealingMultiplier(run)));
      ally.hp += heal;
      const energy = gainPatrolEnergy(ally, 30, run);
      syncLeaderHealthFromParty(run.party);
      const action = ally.id === role ? "tended their wounds" : `${down ? "revived" : "treated"} ${ally.name}`;
      return `${name} ${action}. +${heal} HP · +${energy} Energy`;
    }
    case "duelist": {
      const target = enemies.reduce((a, b) => a.maxHp >= b.maxHp ? a : b);
      const wound = absorbDamage(target, Math.round(target.maxHp * 0.4), 1);
      return `${name} struck ${formatEnemyName(target)} for ${wound} damage, Shield first.`;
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
  const roster = [...run.party,...run.currentEnemies];
  const label = h => h.combatId ? formatEnemyName(h)+" #"+(run.currentEnemies.indexOf(h)+1) : h.name;
  return (actor, resolve, environmental="Conditions") => {
    const skillIndex = report.skills.length;
    const before = roster.map(h=>[h.hp,h.shield]);
    const hostile=!!actor?.combatId;
    const fallback=hostile && isPatrolStrikeCharged(actor) ? "Charged hit" : "Basic attack";
    const hits=[];
    recordingHits=hits;
    try { animate(actor,resolve); } finally { recordingHits=null; }
    const source=actor?label(actor):environmental;
    const action=actor?(report.skills[skillIndex]?.label || fallback):"";
    for(const hit of hits) {
      rows.push({source,hostile,target:label(hit.target),action:hit.reason||action,hp:-hit.hp,shield:-hit.shield});
    }
    roster.forEach((h,i)=>{
      let hp=h.hp-before[i][0],shield=h.shield-before[i][1];
      for(const hit of hits)if(hit.target===h){hp+=hit.hp;shield+=hit.shield;}
      if(hp || shield)rows.push({source,hostile,target:label(h),action,hp,shield});
    });
  };
}
function cleanBattleHistory(history) {
  if(!Array.isArray(history))return [];
  const text=v=>typeof v==="string"?v.slice(0,96):"";
  const amount=v=>clamp(toSafeInteger(v,0),-999999,999999);
  return history.slice(-40).filter(r=>Array.isArray(r?.rows)).map(r=>({
    turn:clamp(toSafeInteger(r.turn,1),1,99999),summary:text(r.summary),
    rows:r.rows.slice(0,90).filter(Boolean).map(e=>({source:text(e.source),target:text(e.target),
      action:text(e.action),hostile:e.hostile===true,hp:amount(e.hp),shield:amount(e.shield)}))
  }));
}
function openBattleLedger() {
  stopAutoBattle();
  const history=app.state.battleHistory||[];
  const delta=(n,kind)=>n?`<span class="${n>0?"gain":kind}">${n>0?"+":"−"}${Math.abs(n)} ${kind==="life"?"HP":"Shield"}</span>`:"";
  const list=history.slice().reverse().map((round,i)=>{
    const rows=round.rows.map(row=>{
      const total=-row.hp-row.shield;
      return `<li class="${row.hostile?"hostile":"friendly"}">
        <div><strong>${escapeHtml(row.source)}</strong> <span aria-hidden="true">→</span> ${escapeHtml(row.target)}
          <small>${escapeHtml(row.action||"Field effect")}</small></div>
        <div class="impact"><b>${total>0?total+" damage":"+"+(-total)+" restored"}</b>
          <small>${delta(row.shield,"ward")} ${delta(row.hp,"life")}</small></div></li>`;
    }).join("");
    return `<details ${i?"":"open"}><summary>Round ${round.turn} <small>${escapeHtml(round.summary)}</small></summary>
      <ul>${rows||"<li>No HP or Shield changed.</li>"}</ul></details>`;
  }).join("");
  document.getElementById("ledgerBody").innerHTML=`<p>Latest battle · Actual HP and Shield changes · Last 40 rounds</p>`+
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
  const actors = [...party, ...enemies];
  const losses = new Map(actors.map(actor => [actor, { hp: 0, shield: 0 }]));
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
      const copies = [...run.party, ...run.currentEnemies];
      recordingHits = [];
      resolvePatrolExchange(run, { outgoing: {}, incoming: {}, skills: [] }, simulate, focusBasics ? focusTarget : null);
      for (const {target, hp, shield} of recordingHits) {
        const loss = losses.get(actors[copies.indexOf(target)]);
        loss.hp += hp;
        loss.shield += shield;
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
  }
  return losses;
}

function resolvePatrolExchange(run, report, record, priority) {
  const skill = planEnemySkill(run);
  const plan = planBossMove(run.currentEnemies.find(foe => foe.boss && foe.hp > 0), run.party);
  record(null, () => applyPatrolEnemyOngoingEffects(run.currentEnemies, report));

  run.party.filter((member) => member.hp > 0).forEach((member) => {
    const livingEnemies = run.currentEnemies.filter((enemy) => enemy.hp > 0);
    if (livingEnemies.length === 0) {
      return;
    }
    record(member, () => {
      const from = report.skills.length;
      resolvePatrolPartyAction(member, livingEnemies, run.party, report, priority);
      if (member.id !== "cantor" && report.skills.slice(from).some(s => s.label !== "Critical")) {
        gainPatrolEnergy(run.party.find(h => h.id === "cantor" && h.hp > 0), 10, run);
      }
    });
  });

  // A boss always answers first. Older imports may list escorts before their
  // boss, which would otherwise let them remove a forecast Shield mid-volley.
  const attackers = plan ? [plan.enemy, ...run.currentEnemies.filter(foe => foe !== plan.enemy)] : run.currentEnemies;
  attackers.forEach((enemy) => {
    if (enemy.hp <= 0) {
      return;
    }
    const livingParty = run.party.filter((member) => member.hp > 0);
    if (livingParty.length === 0) {
      return;
    }
    record(enemy, () => resolvePatrolEnemyAction(enemy, livingParty, report, plan, skill?.caster === enemy ? skill : null));
  });

  if (skill?.caster.hp <= 0) report.skillResult = skill.name + " interrupted";
  // Rally must never turn another enemy's forecast basic hit into a charged one.
  if (skill?.kind === "rally" && skill.caster.hp > 0 && run.party.some(hero => hero.hp > 0)) {
    resolveEnemySkill(skill, report);
  }
  record(null, () => applyPatrolRegionalPressure(run, report), "Scorch");
  if (run.openingAid) record(null, () => resolveOpeningAid(run, report), "Preparation");
}

function fightPatrolRound() {
  const { run } = app.state;
  if (!["encounter", "combat"].includes(run.status) || !ensurePatrolCombatState(run)) {
    return;
  }
  run.status = "combat";
  const report = { outgoing: {}, incoming: {}, skills: [], summary: "" };
  sceneEffects = [];
  const priority = focusBasics ? focusTarget : null;
  focusBasics = false;
  const rows=[];
  const animate = reduceMotion && !gameAudio.effectsActive() ? (_, resolve) => resolve() : fieldMotion.beginRound(run, report);
  const record=ledgerRecorder(run,report,animate,rows);
  resolvePatrolExchange(run, report, record, priority);
  tickPlayerStatusesAfterEnemyTurn(run);
  syncLeaderHealthFromParty(run.party);
  const outgoingTotal = Object.values(report.outgoing).reduce((total, value) => total + value, 0);
  const incomingTotal = Object.values(report.incoming).reduce((total, value) => total + value, 0);
  const livingEnemies = run.currentEnemies.filter((enemy) => enemy.hp > 0);
  const livingParty = run.party.filter((member) => member.hp > 0);
  if (run.glassWager === "open" && (livingParty.length < run.party.length ||
      (run.turn >= 2 && livingEnemies.some(e => e.id === "mirage-adept")))) {
    run.glassWager = "failed";
    report.highlight = "Wager lost · regular rewards only";
  }
  report.summary = `${outgoingTotal} dealt · ${incomingTotal} taken · ${livingEnemies.length} hostile${livingEnemies.length === 1 ? "" : "s"} left`;
  if (report.skillResult) report.summary += ` · ${report.skillResult}`;
  if (report.bossResult) report.summary += ` · ${report.bossResult}`;
  if (report.highlight) report.summary += ` · ${report.highlight}`;
  if (report.focusCount) report.summary += ` · ${report.focusCount} redirected`;
  run.lastCombatReport = report;
  app.state.battleHistory=(app.state.battleHistory||[]).slice(-39);
  app.state.battleHistory.push({turn:run.turn,summary:report.summary,rows});
  run.turn += 1;
  run.currentEnemy = livingEnemies[0] || null;
  app.state.log.push(`Combat round ${run.turn - 1}: ${report.summary}`);
  const timeline = fieldMotion.read(run, performance.now());
  if (timeline) gameAudio.sound(timeline);
  if (reduceMotion) fieldMotion.clear();
  const exchange = reduceMotion ? null : timeline;
  const impact = bucket => exchange?.cues?.find(cue => cue.damage && bucket[cue.target])?.at ?? 0;
  if (outgoingTotal > 0) triggerSceneEffect("enemy-hit", outgoingTotal, impact(report.outgoing));
  if (incomingTotal > 0) triggerSceneEffect("player-hit", incomingTotal, impact(report.incoming));

  if (livingParty.length === 0) {
    handlePatrolPartyDeath();
    return;
  }
  if (livingEnemies.length === 0) {
    winPatrolEncounter(run.currentEnemies);
    return;
  }
  saveAndRender();
}

function lowestNonManaMeter(party) {
  return party.filter(h => h.hp > 0 && h.id !== "arcanist").sort((a, b) => a.energy - b.energy)[0];
}

function mostInjuredAlly(party) {
  return party.filter((ally) => ally.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
}

function healAlly(member, ally, ratio, kitBonus = 0, bonusScale = 1) {
  const baseHeal = ratio ? ally.maxHp * (ratio + member.healingBonus * bonusScale) + getRunBoonValue("potionHeal") : 0;
  const base = baseHeal + kitBonus;
  const heal = Math.min(ally.maxHp - ally.hp, Math.max(1, Math.round(base * getRegionalHealingMultiplier())));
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
    report.highlight ||= `${member.name} broke ${enemy.name}’s charge`;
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
    recordPatrolDamage(report.outgoing, target.combatId, applyLayeredDamage(target, raw, false, member.armorPenetration));
  };
  const standing = party.filter((ally) => ally.hp > 0);
  let heal = 0;
  let skillLabel = member.skill;
  if (member.id === "warden") {
    const shieldEnergy = getEquipmentSetBonusValue("braceFocusBonus") * 12;
    const base = spec === "sentinel" ? 0.75 : spec === "tempest" ? 0.25 : 0.42;
    const ratio = base + member.shieldBonus + (member.skillPower - 1) * 0.5 + getRunBoonValue("braceReduction");
    const allies = spec === "sentinel" ? [member] : standing;
    if (spec === "sentinel") {
      const other = standing.filter(hero => hero !== member);
      if (other.length) allies.push(mostInjuredAlly(other));
      skillLabel = other.length ? "Shield Cover · " + allies[1].name : "Shield Cover";
    }
    allies.forEach((ally) => {
      const shield = Math.max(3, Math.round(ally.maxShield * ratio)) + (combatKit ? 2 : 0);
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
      if (exposed) report.highlight = `Ember exploited Exposure on ${target.name}`;
    } else if (spec === "frost") {
      skillLabel = "Frost Ward";
      for (const hero of standing) restoreCombatShield(hero, Math.max(1, Math.round(hero.maxShield * .25)), report);
      enemies.slice(0, 2).forEach((target) => {
        strike(target, power * 0.85);
        if (target.hp > 0) addEnemyStatus(target, "weakened", 2);
      });
    } else {
      enemies.slice(0, 3).forEach((target) => strike(target, power * 1.05));
    }
  } else if (member.id === "ranger") {
    const targets = spec === "falconer" ? enemies.slice(0, 2)
      : [marked || strongestPatrolEnemy(enemies)];
    const scale = spec === "stalker" ? 1.65 : spec === "falconer" ? 0.75 : 1.12;
    targets.forEach((target) => {
      strike(target, scale * member.skillPower);
      if (target.hp <= 0) return;
      if (spec === "stalker") addEnemyStatus(target, "bleed", 3, Math.max(2, Math.round(member.attack[1] * 0.22)));
      else addEnemyStatus(target, "vulnerable", spec === "falconer" ? 2 : 3);
      if (combatKit) drainEnemyCharge(target, 24, member, report);
    });
  } else if (member.id === "duelist") {
    const targets = spec === "dancer" ? enemies.slice(0, 3)
      : [marked || (spec === "fencer" ? enemies.reduce((a, b) => a.energy >= b.energy ? a : b) : choosePatrolTarget(enemies))];
    targets.forEach((target) => {
      const scale = spec === "dancer" ? 0.85 : spec === "fencer" ? 1.3 : target.hp <= target.maxHp * 0.5 ? 2.15 : 1.25;
      strike(target, scale * member.skillPower);
      if (spec === "fencer") drainEnemyCharge(target, 45, member, report);
    });
    if (targets.some((target) => target.hp <= 0)) {
      gainPatrolEnergy(member, (spec === "dancer" ? 10 : 0) + (combatKit ? 24 : 0));
    }
  } else if (member.id === "cantor") {
    const allies = standing.filter((ally) => ally !== member && ally.id !== "arcanist").sort((a, b) => a.energy - b.energy);
    const charge = spec === "skald" ? 45 : spec === "hymnist" ? 12 : 24;
    const targets = spec === "skald" ? allies.slice(0, 1) : allies;
    targets.forEach((ally) => {
      const gained = gainPatrolEnergy(ally, charge + (combatKit ? 6 : 0));
      if (gained && ally.energy === ally.maxEnergy) {
        report.highlight ||= `${member.name} filled ${ally.name}’s ${resourceName(ally)}`;
      }
    });
    if (spec === "hymnist") {
      standing.forEach((ally) => { restoreCombatShield(ally, Math.round(ally.maxShield * 0.2), report); });
    }
    strike(marked || choosePatrolTarget(enemies), spec === "skald" ? 1.55 : 1);
  } else if (member.id === "alchemist") {
    const potency = Math.max(2, Math.round((member.attack[0] + member.attack[1]) * 0.11));
    if (spec === "venom") {
      const target = marked || strongestPatrolEnemy(enemies);
      strike(target, 1.1 * member.skillPower);
      if (target.hp > 0) addEnemyStatus(target, "poison", 3, 2 * potency);
      if (combatKit) heal = healAlly(member, mostInjuredAlly(party), 0, 3);
    } else {
      if (spec === "apothecary") strike(marked || choosePatrolTarget(enemies), 0.9 * member.skillPower);
      else enemies.slice(0, 2).forEach((target) => {
        strike(target, 0.7 * member.skillPower);
        if (target.hp > 0) addEnemyStatus(target, "poison", 2, potency);
      });
      heal = healAlly(member, mostInjuredAlly(party), spec === "apothecary" ? 0.22 : 0.1, combatKit ? 3 : 0);
    }
  }
  report.skills.push({ actorId: member.id, label: heal ? `${member.skill} +${heal}` : skillLabel });
}

function resolvePatrolPartyAction(member, enemies, party, report, priority = null) {
  // Mana persists between fights, including the basic action between casts.
  const mage = member.id === "arcanist";
  if (mage && member.energy >= 25 && !member.spellRecovery) {
    member.energy -= 25;
    member.spellRecovery = true;
    resolveCompanionSkill(member, enemies, party, report);
    return;
  }
  if (mage) member.spellRecovery = false;
  // Sable can spend 78 Care early, or hold a full charge until someone is hurt.
  if (member.id === "medic" && member.energy >= 78) {
    const ally = mostInjuredAlly(party);
    const urgent = ally.hp < ally.maxHp * 0.72;
    if (urgent || (member.energy >= COMBAT_ENERGY_MAX && ally.hp < ally.maxHp)) {
      const spec = getSpecialization(member.id).id;
      const ratio = spec === "lifebloom" ? 0.12 : spec === "surgeon" ? 0.21 : urgent ? 0.28 : 0.2;
      const patients = spec === "lifebloom" ? party.filter((hero) => hero.hp > 0 && hero.hp < hero.maxHp) : [ally];
      const heal = patients.reduce((total, hero) => total + healAlly(member, hero, ratio, hasCombatKit(member.id) ? 4 : 0, spec === "lifebloom" ? 0.25 : 1), 0);
      if (urgent && spec === "triage") restoreCombatShield(ally, Math.max(4, Math.round(ally.maxShield * 0.35)), report);
      member.energy -= urgent ? 78 : COMBAT_ENERGY_MAX;
      if (spec === "surgeon") {
        const recipient = ally.id === "arcanist" ? lowestNonManaMeter(party) : ally;
        gainPatrolEnergy(recipient, 32);
      }
      report.skills.push({ actorId: member.id, label: `${member.skill} +${heal}` });
      return;
    }
  } else if (!mage && member.energy >= COMBAT_ENERGY_MAX) {
    member.energy = 0;
    if (member.id !== "vanguard") {
      resolveCompanionSkill(member, enemies, party, report);
      return;
    }
    const equipped = app.state.player.equippedAbilities
      .map((id) => abilityDefinitions.find((entry) => entry.id === id))
      .filter(Boolean);
    const { run } = app.state;
    const ability = equipped[run.doctrineIndex] || null;
    resolveAutomatedDoctrine(member, ability, enemies, party, report);
    if (getSpecialization("vanguard").id==="fury") gainPatrolEnergy(member,10);
    if (equipped.length) {
      run.doctrineIndex = (run.doctrineIndex + 1) % equipped.length;
    }
    return;
  }

  const stance = member.id === "vanguard" ? getSpecialization(member.id).id : null;
  const hits = stance === "fury" ? 2 : 1;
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
    let raw = rollPatrolMemberAttack(member);
    const openingStrike = stance === "arms" && target.hp === target.maxHp;
    if (openingStrike) raw *= 1.15;
    if (stance === "fury") raw *= 0.55;
    if (stance === "protection") raw *= 0.85;
    if ((previewRoll ? previewRoll() : Math.random()) < critChance) {
      raw *= 1.5;
      critical = true;
    }
    const damage = applyLayeredDamage(target, raw, false, member.armorPenetration);
    if (openingStrike && target.hp > 0) addEnemyStatus(target, "sundered", 2, 3);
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
  gainPatrolEnergy(member, baseGain - (redirected ? FOCUS_ENERGY_COST : 0));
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
    const shieldEnergy = getEquipmentSetBonusValue("braceFocusBonus") * 12;
    const oathguard = member.id === "vanguard" && getSpecialization(member.id).id === "protection";
    party.filter((ally) => ally.hp > 0).forEach((ally) => {
      const base = oathguard ? (ally === member ? 0.5 : 0.24) : 0.34;
      restoreCombatShield(ally, Math.max(3, Math.round(ally.maxShield * (base + member.shieldBonus + (member.skillPower - 1) * 0.5 + getRunBoonValue("braceReduction")))), report);
      gainPatrolEnergy(ally, shieldEnergy);
    });
    report.skills.push({ actorId: member.id, label });
    return;
  }
  if (tags.has("multi-hit") || ability?.id === "whirlwind") {
    enemies.filter((enemy) => enemy.hp > 0).slice(0, 3).forEach((target) => {
      const raw = Math.round(rollPatrolMemberAttack(member) * 1.12);
      recordPatrolDamage(report.outgoing, target.combatId, applyLayeredDamage(target, raw, false, member.armorPenetration));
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
  const raw = Math.round(rollPatrolMemberAttack(member) * multiplier * member.skillPower);
  const piercesGuard = ["shield-bash", "sunder"].includes(ability?.id)
    || ability?.id === "reckoning" && member.hp / Math.max(1, member.maxHp) <= 0.3;
  recordPatrolDamage(report.outgoing, target.combatId, applyLayeredDamage(target, raw, piercesGuard, member.armorPenetration));
  if (target.hp > 0 && ["shield-bash", "sunder"].includes(ability?.id)) {
    addEnemyStatus(target, "vulnerable", 3, 1);
  }
  if (target.hp > 0 && ability?.id === "rend") {
    const bleed = Math.max(2, Math.round((member.attack[0] + member.attack[1]) * 0.16));
    addEnemyStatus(target, "bleed", 3, bleed);
  }
  if (ability?.id === "sunder") {
    if (target.hp > 0) addEnemyStatus(target, "sundered", 3, 3);
  }
  if (ability?.id === "hamstring") {
    drainEnemyCharge(target, 35, member, report);
    if (target.hp > 0) {
      addEnemyStatus(target, "weakened", 2, 1);
    }
  }
  if (ability?.id === "war-cry") {
    enemies.filter((enemy) => enemy.hp > 0).forEach((enemy) => addEnemyStatus(enemy, "vulnerable", 3, 1));
    party.filter((ally) => ally.hp > 0).forEach((ally) => {
      gainPatrolEnergy(ally, 12);
    });
  }
  report.skills.push({ actorId: member.id, label });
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
    return plan(seer, "mend", "Rime Mend", target, "Heal 10% of maximum HP", "Finish the Revenant or focus the Seer.");
  }
  const adept = find("mirage-adept");
  if (adept) return plan(adept, "hex", "Glass Hex", vulnerable[0], "Block the next Shield gain in round 3", "Focus the Adept. Healing still works.");
  const herald = find("ash-cultist", "devourer-herald", "void-illuminator");
  if (herald) {
    const ally = foes.filter(e => e !== herald).sort((a,b) => b.energy - a.energy)[0];
    return plan(herald, "rally", "Battle Cry", ally, "+24 Energy after enemy attacks", "Drain the ally’s Energy or defeat either foe.");
  }
  const thief = find("crypt-spider", "glass-scorpion", "royal-redactor");
  if (thief) return plan(thief, "drain", "Energy Siphon", charged, "Lose up to 20 Energy if HP is lost", "Shield the target or focus the attacker.", [charged]);
  const twin = find("sand-wraith", "theorem-serpent");
  if (twin && party.length >= 2) {
    const pair = vulnerable.slice(-2);
    return plan(twin, "split", "Twin Strike", pair[0], "Two hits at 65% power, one per target", "Weaken the attacker or replenish both Shields.", pair);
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
  const { caster, target, targets, kind, name, effect, counter } = skill;
  const label = actor => actor.combatId ? actor.name + " #" + (run.currentEnemies.indexOf(actor) + 1) : actor.name;
  const aim = targets.length ? targets.map(label).join(" + ") : label(target);
  const hits = targets.map(hero => {
    const damage = attack => patrolStrikeDamage(caster, attack, getPatrolArmor(hero, run, player), run, skillScale(skill, run));
    return { id: hero.id, min: damage(caster.attack[0]), max: damage(caster.attack[1]) };
  });
  return { name, aim, effect, counter, hits, source: label(caster) };
}

function skillScale(skill, run) {
  if (skill.kind === "split") return 0.65;
  if (skill.kind === "pack" && run.currentEnemies.some(e => e !== skill.caster && e.id === "moss-wolf" && e.hp > 0)) return 1.25;
  return 1;
}

function restoreCombatShield(ally, amount, report) {
  if (amount <= 0 || ally.shield >= ally.maxShield) return;
  // The previous round's report expires when the current round settles.
  if (!report.hexBlocked && app.state.run.lastCombatReport?.hexTarget === ally.id) {
    report.hexBlocked = true;
    report.highlight ||= "Glass Hex blocked " + ally.name + "’s Shield";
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
  const enemies = getActiveCombatEnemies(run).filter((enemy) => enemy.hp > 0).map((enemy) => {
    const [low, high] = enemy.attack;
    // The squad can trigger a phase before this boss retaliates.
    const ceiling = enemy.boss && enemy.phase && !enemy.phaseTriggered
      ? bossPhaseAttack(high, enemy.phase) : high;
    const plan = planBossMove(enemy, run.party);
    const boss = plan && previewBossMove(plan, ceiling, run, player);
    const skill = planned?.caster === enemy ? enemySkillPreview(planned, run, player) : null;
    const hits = boss?.hits || skill?.hits;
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

function resolvePatrolEnemyAction(enemy, party, report, plan = null, skill = null) {
  if (enemy.boss && bossPatterns[enemy.id]) {
    const move = plan?.enemy === enemy ? plan : planBossMove(enemy, party);
    resolveBossMove(move, party, report);
    return;
  }
  const targets = skill?.targets.length ? skill.targets : [party[randomBetween(0, party.length - 1)]];
  const attack = randomBetween(enemy.attack[0], enemy.attack[1]);
  const scale = skill ? skillScale(skill, app.state.run) : 1;
  const hpBefore = skill?.target.hp;
  if (isPatrolStrikeCharged(enemy)) {
    report.skills.push({ actorId: enemy.combatId, label: enemy.boss ? "Boss Strike" : "Power Strike" });
  }
  for (const target of targets) {
    if (target.hp <= 0) continue;
    const raw = patrolStrikeDamage(enemy, attack, getPatrolArmor(target), app.state.run, scale);
    hitPatrolHero(target, party, report, raw);
  }
  if (skill && skill.kind !== "rally") resolveEnemySkill(skill, report, hpBefore);
  finishHostileAction(enemy);
}

function hitPatrolHero(target, party, report, raw) {
  // Oathguard spends only the Fighter's available Shield. Diverted damage
  // counts once in the round report and still breaks a flawless boss clear.
  let diverted = 0;
  if (target.id !== "vanguard" && getSpecialization("vanguard").id === "protection") {
    const fighter = party.find((ally) => ally.id === "vanguard" && ally.hp > 0 && ally.shield > 0);
    if (fighter) {
      diverted = Math.min(fighter.shield, Math.ceil(raw * (target.hp < target.maxHp / 2 ? 0.4 : 0.25)));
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
      app.state.log.push(`Frostpeak Cold rises to ${run.regionalState.cold}/4; squad healing is ${run.regionalState.cold * 10}% weaker.`);
    }
    return;
  }
  if (run.regionId !== "sunscar-wastes") {
    return;
  }
  const { previousHeat, heat, scorch } = nextSunscarPressure(run);
  run.regionalState.heat = heat;
  if (heat > previousHeat) {
    app.state.log.push(`Sunscar Heat rises to ${heat}/5; squad damage and hostile gold increase.`);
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

function applyLayeredDamage(target, rawDamage, piercesGuard = false, penetration = 0) {
  let damage = Math.max(1, Math.round(rawDamage));
  if (target.combatId) {
    const law = getActiveAstralLaw();
    if (target.hp / Math.max(1, target.maxHp) <= 0.35) {
      damage = Math.max(1, Math.round(damage * (1 + (app.state.player.talents.executioner || 0) * 0.15)));
    }
    damage = Math.max(1, Math.round(damage * (Number(law?.playerDamageMultiplier) || 1)));
    if (app.state.run.regionId === "sunscar-wastes") {
      const heat = clamp(toSafeInteger(app.state.run.regionalState?.heat, 0), 0, 5);
      damage = Math.max(1, Math.round(damage * (1 + heatDamageBonus(heat))));
    }
    if (target.boss) {
      damage = Math.max(1, Math.round(damage * (1 + getEquipmentSetBonusValue("bossDamageBonus"))));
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
  const dealt = absorbDamage(target, damage);
  if (target.combatId) maybeTriggerBossPhase(target);
  return dealt;
}

// Environmental hazards skip Armor. Opening moves cannot kill.
function absorbDamage(target, damage, minimumHp = 0) {
  const shieldDamage = Math.min(Math.max(0, target.shield || 0), damage);
  target.shield = Math.max(0, (target.shield || 0) - shieldDamage);
  const hpDamage = Math.min(Math.max(0, target.hp - minimumHp), damage - shieldDamage);
  target.hp = Math.max(0, target.hp - hpDamage);
  if(hpDamage||shieldDamage)recordingHits?.push({target,hp:hpDamage,shield:shieldDamage});
  return shieldDamage + hpDamage;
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
    randomBetween(enemy.gold[0], enemy.gold[1]) * (enemy.boss ? 1 : 0.62) *
    (1 + scavengerRank * 0.1) * (Number(enemy.rewardMultiplier) || 1) *
    getRegionalRewardMultiplier(run) * (1 + trailPace(run).gold / 100)
  );
}

function payPartialEncounter(run) {
  if (!["combat", "encounter"].includes(run.status)) return;
  const slain = run.currentEnemies.filter(enemy => enemy.hp <= 0);
  const rank = app.state.player.talents.scavenger || 0;
  payTablet(slain.reduce((sum, enemy) => sum + bountyFor(enemy, run, rank), 0), slain.length);
}

function winPatrolEncounter(defeatedEnemies) {
  const { run, player, meta } = app.state;
  if (!Array.isArray(defeatedEnemies) || defeatedEnemies.length === 0 || !["encounter", "combat"].includes(run.status)) {
    return;
  }
  const materials = normalizeMaterialMap({}, createCampState().pendingMaterials);
  const scavengerRank = player.talents.scavenger || 0;
  let gold = 0;
  let boss = null;
  defeatedEnemies.forEach((enemy) => {
    gold += bountyFor(enemy, run, scavengerRank);

    Object.entries(enemy.materials || {}).forEach(([material, amount]) => {
      materials[material] = (materials[material] || 0) + Math.max(0, Math.ceil(amount * (enemy.boss ? 1 : 0.55)));
    });
    run.kills += 1;
    run.depthXp += run.floor - 1;
    progressAchievement("first-blood", 1);
    updateQuestProgress("kills", 1, true, { regionId: run.regionId, enemyId: enemy.id, boss: Boolean(enemy.boss) });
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
  run.huntMaterial = null;
  run.floorVictories += 1;
  const guaranteed = boss || defeatedEnemies.some(enemy => enemy.eliteTraitId) || run.floorVictories % 3 === 0;
  if (guaranteed || rollBonusMaterial(run.floor)) {
    const keys = Object.keys(materials).filter(key => materials[key] > 0);
    const bonus = keys.length ? keys[randomBetween(0, keys.length - 1)] : "iron";
    materials[bonus] += 1;
  }
  mergeMaterials(run.pendingMaterials, materials);

  if (boss) {
    const region = getRegionDefinition(run.regionId);
    const bossGold = Math.max(0, toSafeInteger(region?.bossCacheGold, BOSS_CLEAR_GOLD_BONUS));
    if (!run.bossRewardGranted) {
      gold += bossGold;
      run.bossRewardGranted = true;
    }
    run.bossDefeated = true;
    run.status = "complete";
    run.lastOutcome = `${region?.name || "Frontier"} conquered. The tablet has paid the boss bounty.`;
    if (boss.id === "wyvern-guardian") progressAchievement("guardian-fallen", 1);
    if (boss.id === "rimebound-castellan") progressAchievement("white-siege", 1);
    if (boss.id === "gilded-devourer") progressAchievement("glass-pilgrim", 1);
    if (boss.id === "unwritten-king") progressAchievement("living-index", 1);
    if (run.flawlessBoss) progressAchievement("untouched", 1);
  } else {
    run.status = "loot";
    run.lastOutcome = `Battle won. The tablet paid ${gold} gold. Packed ${formatRunMaterials(materials)}.`;
  }
  payTablet(gold, defeatedEnemies.length);
  if (wagerResult) app.state.log.push(glassWagerReceipt(wagerResult));
  run.lastLoot = {
    wagerResult,
    tabletPaid: true,
    gold,
    materials,
    items: [],
    defeatedCount: defeatedEnemies.length,
    enemyNames: defeatedEnemies.map((enemy) => formatEnemyName(enemy)).slice(0, MAX_ENEMIES_PER_FIGHT),
    boss: Boolean(boss),
  };
  run.currentEnemies = [];
  run.currentEnemy = null;
  run.turn = 1;
  app.state.log.push(`Materials recovered · ${formatRunMaterials(materials)}.`);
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
  const ratio = ((long ? 0.75 : 0.15) + (has("medic") ? long ? 0.1 : 0.04 : 0)
    + (player.talents["field-medicine"] || 0) * 0.03 + calculateDerivedStats(player).intelligence * 0.005) * multiplier;
  const meters = participating.filter(h => h.id !== "arcanist");
  const lowest = [...meters].sort((a,b) => a.energy - b.energy)[0];
  for (const h of participating) {
    const ceiling = long ? h.maxHp : Math.ceil(h.maxHp * 0.65);
    h.hp = h.hp === 0 && has("alchemist") ? h.maxHp :
      Math.max(h.hp, Math.min(ceiling, h.hp + Math.ceil(h.maxHp * ratio - 1e-9)));
    const repair = has("warden") ? 0.5 : 0.4;
    h.shield = long ? h.maxShield : Math.min(h.maxShield, h.shield + Math.ceil(h.maxShield * repair));
    if (h.id === "arcanist") {
      if (long) h.spellRecovery = false;
      h.energy = long ? h.maxEnergy : Math.min(h.maxEnergy, h.energy + 25);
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
  const changed = party.some((h,i) => ["hp","shield","energy","spellRecovery"].some(key => h[key] !== run.party[i][key]))
    || Boolean(cleanse && getStatus(run.playerStatuses, "frail")) || (run.regionId === "frostpeak-bastion" && cold !== run.regionalState.cold);
  return { party, participating, cold, long, cleanse, cost: restCosts[kind], changed };
}

function recoverPatrolParty(kind = "short", role = null) {
  const { run } = app.state;
  const plan = fieldRestPlan(kind, run);
  if (!plan || (!plan.long && role !== null)) return false;
  const leader = plan.long ? plan.party.find(h => h.id === (role ?? plan.party[0].id)) : null;
  if (plan.long && !leader) return false;
  if (!plan.changed && (!leader || run.preparation?.role === leader.id)) return false;
  if (!spendQuestEnergy(plan.cost)) return false;
  run.restSpent = (run.restSpent || 0) + plan.cost;
  if (leader) run.preparation = { kind, role: leader.id };
  let restored = 0;
  plan.party.forEach(({hp, shield, energy, spellRecovery}, i) => {
    restored += hp - run.party[i].hp;
    Object.assign(run.party[i], { hp, shield, energy, spellRecovery });
  });
  if (run.regionId === "frostpeak-bastion") run.regionalState.cold = plan.cold;
  if (plan.cleanse) run.playerStatuses = run.playerStatuses.filter(s => s.id !== "frail");
  syncLeaderHealthFromParty(run.party);
  run.status = "patrol";
  run.lastLoot = null;
  run.lastOutcome = `${plan.long ? "Long" : "Short"} rest · −${plan.cost} Quest Energy · +${restored} HP` +
    (leader ? ` · ${leader.name} prepared ${campSkills[leader.id].name}.` : "");
  app.state.log.push(run.lastOutcome);
  if (restored) triggerSceneEffect("heal", restored);
  gameAudio.sound(null, restored ? "heal" : "ward");
  saveAndRender();
  return true;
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
    const nextAction = !mage ? "" : mage.hp <= 0 ? "Fallen" : mage.spellRecovery ? "Basic attack first"
      : mage.energy < 25 ? "Needs 25 Mana" : "Spell ready";
    dialog.innerHTML = `
      <header><h2 id="restTitle">Make camp</h2><span>${balance} Quest Energy</span></header>
      <div class="rest-tabs">${["short", "long"].map(k => `<button type="button" data-rest="${k}" aria-pressed="${k === kind}">${k === "short" ? "Short" : "Long"} rest · ${restCosts[k]}</button>`).join("")}</div>
      <p>${long ? "Revive fallen allies. +75% HP, full Shields, +48 to non-Mana meters. Clear Frail and remove 2 Cold." : "Standing heroes gain 15% HP up to 65% and 40% Shield. Long rests revive fallen allies."}</p>
      <table><thead><tr><th>After rest</th><th>HP</th><th>Shield</th><th>Resource</th></tr></thead>
      <tbody>${party.map((h,i) => `<tr><th>${escapeHtml(h.role)}</th>${["hp","shield","energy"].map(key => `<td>${key === "energy" ? resourceName(h) + " " : ""}${run.party[i][key] === h[key] ? h[key] : `${run.party[i][key]} → <b>${h[key]}</b>`}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <p>${mage ? `Arcanist · <b>${nextAction}</b><br>` : ""}XP per energy on Exit · ${(xp / spent).toFixed(2)} → <b>${(xp / (spent + cost)).toFixed(2)}</b></p>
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
      confirm.disabled = unchanged || app.state.meta.questEnergy < cost;
      confirm.textContent = unchanged ? "No recovery needed" : confirm.disabled ? `Need ${cost} Quest Energy` : `Rest for ${cost} Quest Energy`;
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
      dialog.querySelector("header span").textContent = app.state.meta.questEnergy + " Quest Energy";
      update();
    };
    update();
  };
  draw("short");
  dialog.showModal();
}

function applyCampOpening(run) {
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
    addEnemyStatus(target, "sundered", 4, 3);
  } else if (role === "duelist") {
    addEnemyStatus(strongestPatrolEnemy(foes), "vulnerable", 4);
  } else if (role === "arcanist") {
    for (const foe of foes) foe.shield -= Math.ceil(foe.shield * 0.6);
  } else if (role === "ranger") {
    for (const foe of foes) foe.energy = Math.max(0, foe.energy - 35);
  } else if (role === "cantor") {
    for (const ally of run.party) if (ally.hp > 0) gainPatrolEnergy(ally, 30, run);
  } else if (role === "alchemist") {
    const potency = Math.max(2, Math.round((leader.attack[0] + leader.attack[1]) * 0.11));
    const ranked = [...foes].sort((a,b) => (b.hp + b.shield) - (a.hp + a.shield));
    for (const foe of ranked.slice(0, 3)) addEnemyStatus(foe, "poison", 2, potency);
  }
  run.lastOutcome = [run.lastOutcome, campSkills[role].name + " · " + campSkills[role].effect].filter(Boolean).join(" ");
}

function resolveOpeningAid(run, report) {
  const prep = run.openingAid;
  if (!prep) return;
  run.openingAid = null;
  const survivors = run.party.filter(h => h.hp > 0);
  if (!survivors.length) return;
  if (prep.role === "warden") {
    for (const h of survivors) restoreCombatShield(h, Math.ceil(h.maxShield * 0.5), report);
  } else {
    for (const h of survivors) h.hp = Math.min(h.maxHp, h.hp + Math.ceil(h.maxHp * 0.2 * getRegionalHealingMultiplier(run)));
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
  const bossDown = run.status === "complete" || partial.some(enemy => enemy.boss);
  // Keep the save counter in whole floor steps. Round once per settlement,
  // including unfinished fights, before applying the retreat penalty.
  const depth = (run.depthXp || 0) + partial.length * (run.floor - 1) + (bossDown ? BOSS_KILL_XP : 0);
  const bonus = 4 * (kills + events) + Math.round(depth * (depthXpRates[run.regionId] || 1))
    + (run.glassWager === "won" ? GLASS_WAGER_XP : 0);
  return secure + (result === "defeat" ? 0 : result === "retreat" ? Math.floor(bonus / 4) : bonus);
}

function exitPatrol() {
  const { run, meta, player } = app.state;
  if (!["patrol", "loot", "victory", "event"].includes(run.status)) {
    return;
  }
  const floor = run.floor;
  if (hasPatrolProgress(run)) {
    const xp = getPatrolXp(run, "exit");
    const resolution = bankRunLoot(1);
    meta.extractions += 1;
    progressAchievement("safe-hands", meta.extractions, true);
    updateQuestProgress("extractions", 1, true, { regionId: run.regionId, floor });
    const progress = grantXp(xp);
    app.state.campHeadline = `Banked ${describePack(resolution.totals, "no loot")} · +${xp} XP`;
    app.state.campReport = `Safe exit from Level ${floor}. ${progress} Banked ${formatResolvedLoot(resolution.kept)}.${formatInventoryOverflowSuffix(resolution)}`;
    app.state.campReport += trailReceipt(run, xp);
  } else {
    app.state.campReport = "Patrol cancelled. The squad returned to camp without earning XP or a safe exit." + trailReceipt(run, 0);
    app.state.campHeadline = "Patrol cancelled. No rewards earned.";
  }
  app.state.log.push(app.state.campReport);
  app.state.run = createCampState();
  player.hp = Math.max(player.hp, Math.ceil(player.maxHp * 0.35));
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
  app.state.campHeadline = `Retreated · Kept ${describePack(resolution.totals, "no loot")} · +${earnedXp} XP`;
  app.state.campReport = `Retreated from Level ${floor}. ${progress}Recovered ${formatResolvedLoot(resolution.kept)}.${formatLostGearSuffix(resolution.lostItems)}${formatInventoryOverflowSuffix(resolution)}`;
  app.state.campReport += trailReceipt(run, earnedXp);
  app.state.log.push(app.state.campReport);
  app.state.run = createCampState();
  player.hp = Math.max(player.hp, Math.ceil(player.maxHp * 0.35));
  saveAndRender();
}

function handlePatrolPartyDeath() {
  const { run, meta, player } = app.state;
  if (run.status === "dead" || run.status === "camp") return;
  const floor = run.floor;
  const xp = getPatrolXp(run, "defeat");
  if (xp) grantXp(xp);
  payPartialEncounter(run);
  const resolution = bankRunLoot(0.1);
  meta.deaths += 1;
  run.status = "dead";
  run.currentEnemies = [];
  run.currentEnemy = null;
  run.lastLoot = null;
  run.lastOutcome = `Squad lost on Level ${floor}. Recovery crews saved ${formatResolvedLoot(resolution.kept)}. +${xp} XP.${formatInventoryOverflowSuffix(resolution)}`;
  run.lastOutcome += trailReceipt(run, xp);
  app.state.campReport = run.lastOutcome;
  app.state.campHeadline = `Defeat · Kept ${describePack(resolution.totals, "no loot")} · +${xp} XP`;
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
    !app.state.world.unlockedRegionIds.includes(region.id)
  ) {
    return;
  }
  app.state.world.selectedRegionId = region.id;
  app.state.campReport = "";
  app.state.campHeadline = "";
  app.state.log.push(`${region.name} is selected as the next patrol.`);
  saveAndRender();
}


function getRegionDefinition(regionId) {
  return regionDefinitions.find((region) => region.id === regionId) || regionDefinitions[0] || null;
}

function isRegionPlayable(regionId) {
  return Boolean(getRegionDefinition(regionId)?.playable);
}

function refreshWorldUnlocks() {
  regionDefinitions.forEach((region) => {
    if (app.state.meta.renown >= (region.unlockRenown || 0) && !app.state.world.unlockedRegionIds.includes(region.id)) {
      app.state.world.unlockedRegionIds.push(region.id);
    }
  });
}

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
  app.state.meta.renown += definition.rewardRenown || 0;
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
    app.state.log.push("War Cry shatters the enemy's composure and extends Exposed.");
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
    app.state.log.push(`Aegis locks shield and stance together. ${player.name} Braces and gains lasting Fortify.`);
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
    damage = Math.max(1, Math.round(damage * (1 + heatDamageBonus(heat))));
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
    app.state.log.push(`${formatEnemyName(enemy)} enters ${phase.name || "a final phase"}. Attack +${Math.round((phase.attackMultiplier - 1) * 100)}%${phase.armor ? ` · Armor +${phase.armor}` : ""}.`);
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
    run.lastOutcome = "The blow passes. Read the next intent and answer it.";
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
      app.state.log.push(`Your brace vents the desert furnace. Heat falls to ${run.regionalState.heat}/5.`);
    } else {
      app.state.log.push("Your brace keeps the desert Heat from rising.");
    }
    return 0;
  }
  run.regionalState.heat = Math.min(5, previousHeat + 1);
  if (run.regionalState.heat > previousHeat) {
    app.state.log.push(`Sunscar Heat rises to ${run.regionalState.heat}/5. Your attacks and enemy gold grow stronger.`);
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
  if (!member || member.id === "arcanist" || amount <= 0) {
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

function addEnemyStatus(enemy, id, turns, potency = 1) {
  enemy.statuses = normalizeStatuses(enemy.statuses, ENEMY_STATUS_IDS);
  addOrRefreshStatus(
    enemy.statuses,
    id,
    turns + getAstralStatusDurationBonus() + getEquipmentSetBonusValue("statusDurationBonus"),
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
  player.hp = Math.max(player.hp, Math.ceil(player.maxHp * 0.35));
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
    app.state.log.push(`Night wind over the next ridge cools Heat to ${run.regionalState.heat}/5.`);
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
    run.lastOutcome = `A discovery interrupts the descent: ${event.name}.`;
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

function rollExpeditionEvent(run, specialist = false) {
  const eligible = specialist
    ? specialistEventDefinitions.filter((event) => canUseSpecialist(event, run, app.state.player))
    : expeditionEventDefinitions.filter((event) => !event.specialist && (!event.regionId || event.regionId === run.regionId));
  if (eligible.length === 0) return null;
  const unvisited = eligible.filter((event) => !run.eventsResolved.includes(event.id));
  const pool = unvisited.length > 0 ? unvisited : eligible;
  const event = pool[randomBetween(0, pool.length - 1)];
  return event ? { id: event.id } : null;
}

function getCurrentEventDefinition() {
  const { run, player } = app.state;
  const event = expeditionEventDefinitions.find((entry) => entry.id === run.currentEvent?.id);
  if (!event?.specialist) return event || null;
  if (!canUseSpecialist(event, run, player)) return null;
  return { ...event, text: personalizeDiscoveryText(event.text, player) };
}

function canResolveEventChoice(choice) {
  const effects = choice.effects || {};
  const availableRecovery = app.state.run.party.length > 0 ? app.state.run.recoveryKits : app.state.player.potions;
  if ((effects.potion || 0) < 0 && availableRecovery < Math.abs(effects.potion)) {
    return false;
  }
  if ((effects.pendingGold || 0) < 0 && app.state.run.pendingGold < Math.abs(effects.pendingGold)) {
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
  const effects = choice.effects || {};
  if (effects.lawChoice && run.regionId === "astral-archive" && !selectedLawId) {
    run.currentEvent = { id: event.id, choosingLaw: true, pendingChoiceId: choice.id };
    run.lastOutcome = "The Archive opens six impossible margins. Choose which Law will govern the next encounter.";
    app.state.log.push(run.lastOutcome);
    saveAndRender();
    return;
  }
  if (effects.healPercent) {
    const restored = Math.max(1, Math.round(leader.maxHp * effects.healPercent * getRegionalHealingMultiplier(run)));
    leader.hp = Math.min(leader.maxHp, leader.hp + restored);
  }
  if (effects.damagePercent) {
    absorbDamage(leader, Math.max(1, Math.round(leader.maxHp * effects.damagePercent)));
  }
  if (effects.damage) {
    absorbDamage(leader, effects.damage);
  }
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
    meta.renown += effects.renown;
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
  const copy = getPatrolEventChoiceCopy(choice);
  app.state.log.push(`${event.name}: ${copy.label}. ${copy.detail}`);
  run.currentEvent = null;
  if (patrolPartyActive) {
    if (run.party.every((member) => member.hp <= 0)) {
      handlePatrolPartyDeath();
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
  run.lastOutcome = `${event.name} fades behind you. ${formatEnemyName(run.currentEnemy)} waits ahead.`;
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
  player.hp = Math.max(player.hp, Math.ceil(player.maxHp * 0.35));
  saveAndRender();
}

function completeDungeon() {
  const { run, meta, player } = app.state;
  if (run.status !== "complete") {
    return;
  }
  const floor = run.floor;
  const regionId = run.regionId;
  const xp = getPatrolXp(run, "clear");
  const region = getRegionDefinition(regionId);
  const regionTier = Math.max(1, regionDefinitions.findIndex((entry) => entry.id === regionId) + 1);
  const resolution = bankRunLoot();
  meta.extractions += 1;
  meta.victories += 1;
  meta.regionClears[regionId] = (meta.regionClears[regionId] || 0) + 1;
  const clearRenown = regionTier;
  meta.renown += clearRenown;
  refreshWorldUnlocks();
  progressAchievement("safe-hands", meta.extractions, true);
  updateQuestProgress("clears", 1, true, { regionId, floor });
  const progress = grantXp(xp);
  app.state.campHeadline = `Boss defeated · ${describePack(resolution.totals)} · +${xp} XP · +${clearRenown} Renown`;
  app.state.campReport = `${region?.name || "Dungeon"} conquered. ${progress} Banked ${formatResolvedLoot(resolution.kept)} and gained ${clearRenown} Renown.${formatInventoryOverflowSuffix(resolution)}`;
  app.state.campReport += trailReceipt(run, xp);
  app.state.log.push(app.state.campReport);
  app.state.run = createCampState();
  player.hp = Math.max(player.hp, Math.ceil(player.maxHp * 0.35));
  saveAndRender();
}

function recoverAtCamp() {
  const { player } = app.state;
  app.state.run = createCampState();
  player.hp = Math.ceil(player.maxHp * 0.6);
  player.potions = 2;
  app.state.log.push("You wake in camp with most of your run gone, but the road is still open.");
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
    getRegionalRewardMultiplier(run)
  );
  payTablet(goldGain, 1);
  collectMaterials(enemy.materials);
  if (scavengerRank > 0) {
    const bonusKey = ["hide", "iron", "fang", "ember"].find((key) => enemy.materials[key] > 0) || "iron";
    run.pendingMaterials[bonusKey] += scavengerRank;
  }
  run.kills += 1;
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

function equipItem(instanceId) {
  if (app.state.run.status !== "camp") {
    return;
  }
  const { inventory, equipment } = app.state.player;
  const previousMaxHp = app.state.player.maxHp;
  const index = inventory.findIndex((item) => item.instanceId === instanceId);
  if (index === -1) {
    return;
  }
  const item = inventory.splice(index, 1)[0];
  const replaced = equipment[item.slot];
  equipment[item.slot] = item;
  inventory.push(replaced);
  salvageArmedItemId = null;
  reportCampAction(`Equipped ${item.name}. ${replaced.name} returned to inventory.`);
  syncDerivedStats({ preserveHealthRatio: true, previousMaxHp });
  saveAndRender();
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
    reportCampAction("Choose your pending bonus in Forge before salvaging.");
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

function craftItem(recipeId) {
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
  const template = lootTable.find(item => item.id === recipe.createItemId);
  const item = createItem(recipe.createItemId, {
    rollAffixes: rarityOrder.indexOf(template.rarity) >= 2, floor: Math.max(1, rarityOrder.indexOf(template.rarity) * 2),
  });
  addInventoryItems([item], "Crafted gear");
  app.state.meta.itemsCrafted += 1;
  progressAchievement("master-smith", app.state.meta.itemsCrafted, true);
  reportCampAction(`Crafted ${item.name}. Open Squad to equip it.`);
  updateQuestProgress("crafts", 1, true, { regionId: recipe.unlockRegionId || "verdant-woods", recipeId: recipe.id, itemId: recipe.createItemId });
  saveAndRender();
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
  reportCampAction(`Rewards claimed for ${quest.name}.`);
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
      app.state.log.push(`Quest complete: ${quest.name}. Claim the reward from camp.`);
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
    app.state.log.push(`Level up! ${player.name} reaches level ${player.level} and gains 1 talent point.`);
  }
  if (player.level === 99) player.xp = 0;
  const levels = player.level - initialLevel;
  if (levels > 0) {
    syncDerivedStats();
    player.hp = player.maxHp;
    app.state.log.push("Level growth grants +1 Strength, +1 Vitality, +8 max HP, and a full repair.");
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
  Object.entries(materials).forEach(([key, value]) => {
    if (!Object.prototype.hasOwnProperty.call(app.state.run.pendingMaterials, key)) {
      app.state.run.pendingMaterials[key] = 0;
    }
    app.state.run.pendingMaterials[key] += Number(value) || 0;
  });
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
  Object.entries(source || {}).forEach(([key, value]) => {
    if (!Object.prototype.hasOwnProperty.call(target, key)) {
      target[key] = 0;
    }
    target[key] += Number(value) || 0;
  });
}

function getSalvageReward(item) {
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

function calculateDerivedStats(player) {
  const setBonuses = getEquipmentSetBonuses(player);
  const bonus = equipmentSlots.reduce(
    (acc, slot) => {
      const item = player.equipment[slot];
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
    armorPenetration: player.equipment.weapon.armorPenetration || 0,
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

function getActiveEquipmentSets(player = app.state.player) {
  const equippedIds = new Set(equipmentSlots.map((slot) => player.equipment?.[slot]?.id).filter(Boolean));
  return equipmentSetDefinitions.map((set) => {
    const pieces = set.itemIds.reduce((count, itemId) => count + Number(equippedIds.has(itemId)), 0);
    return {
      ...set,
      pieces,
      activeBonuses: set.bonuses.filter((bonus) => pieces >= bonus.pieces),
    };
  });
}

function getEquipmentSetBonuses(player = app.state.player) {
  return getActiveEquipmentSets(player).reduce((totals, set) => {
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

function getEquipmentSetBonusValue(key, player = app.state.player) {
  return Number(getEquipmentSetBonuses(player)[key]) || 0;
}

function syncPlayerState(state) {
  const derived = calculateDerivedStats(state.player);
  state.player.maxHp = derived.maxHp;
  state.player.hp = clamp(toSafeInteger(state.player.hp, derived.maxHp), 0, derived.maxHp);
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
    clamp(toSafeInteger(item.itemLevel, 1), 1, 99)
  );
  const offer = item.reforge;
  if (reforgeCost(normalized) && affixIds.includes(offer?.original) &&
      Array.isArray(offer.options) && offer.options.length === 2 && new Set(offer.options).size === 2 &&
      offer.options.every(id => validAffixIds.has(id) && !affixIds.includes(id))) {
    normalized.reforge = { original: offer.original, options: [...offer.options] };
  }
  return normalized;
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
  assertUniqueIds("affixes", affixDefinitions);
  assertUniqueIds("achievements", achievementDefinitions);
  assertUniqueIds("boons", boonDefinitions);
  assertUniqueIds("elite traits", eliteTraitDefinitions);
  assertUniqueIds("events", expeditionEventDefinitions);
  assertUniqueIds("laws", astralLawDefinitions);
  assertUniqueIds("quests", questTemplates);
  assertUniqueIds("regional enemies", regionalEnemyDefinitions);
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
    ...(partyRoleById.has(value.hexTarget) ? { hexTarget: value.hexTarget } : {}),
    ...(typeof value.bossResult === "string" ? { bossResult: value.bossResult.slice(0, 100) } : {}),
    ...(typeof value.highlight === "string" && value.highlight ? { highlight: value.highlight.slice(0, 100) } : {}),
    ...(value.focusCount ? { focusCount: clamp(toSafeInteger(value.focusCount, 0), 0, 5) } : {}),
  };
}

function normalizeExpeditionEvent(value, run, player) {
  if (!value || typeof value !== "object" || typeof value.id !== "string") {
    return null;
  }
  const event = expeditionEventDefinitions.find((entry) => entry.id === value.id);
  if (!event || (event.specialist && !canUseSpecialist(event, run, player))) {
    return null;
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

function formatItemComparison(item) {
  const difference = compareToEquipped(item);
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

function compareToEquipped(item) {
  return itemRetentionValue(item) - itemRetentionValue(app.state.player.equipment[item.slot]);
}

function gearComparisonMarkup(item, activeSets) {
  const equipped = app.state.player.equipment[item.slot];
  const score = compareToEquipped(item);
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
  return `
    <div class="item-meta">
      <span>${item.rarity} ${sentenceCase(item.slot)}</span>
      <span>${formatBonuses(item)}</span>
    </div>
    <div class="gear-comparison">
      <div class="gear-score"><span class="${score > 0 ? "is-gain" : score < 0 ? "is-loss" : ""}">${formatItemComparison(item)}</span> vs ${escapeHtml(equipped.name)}</div>
      <div class="gear-deltas">${changes || "Same item stats"}</div>
      ${setChanges}
    </div>`;
}

function buildEncounterText() {
  const { run } = app.state;
  if (run.status === "camp") {
    const region = getRegionDefinition(app.state.world.selectedRegionId);
    const boss = region.boss.startsWith("The ") ? region.boss : `the ${region.boss}`;
    if (app.state.campReport) return app.state.campHeadline || app.state.campReport.split(". ")[0];
    if (!app.state.meta.runs) return "Search for 1 Quest Energy. Go deeper for more XP or Exit to secure your bonus.";
    if (region.id === "frostpeak-bastion" && !app.state.meta.regionClears[region.id]) {
      return "First climb · Check Wyvern Ward recipes under Regions or begin now.";
    }
    return `Track ${boss} on Level ${getRegionDepthCount(region.id)}. Select a hero to switch paths.`;
  }
  if (run.status === "patrol") {
    return run.lastOutcome || `The squad is patrolling Dungeon Level ${run.floor}.`;
  }
  if (run.status === "loot") {
    const down = run.party.filter((member) => member.hp <= 0).length;
    if (down) return `${down} down. Long rest for 10 Quest Energy to revive allies, or Exit to bank your haul.`;
    const chance = Math.round(getPatrolDescentChance(run) * 100);
    if (getHuntOffer(run)) return `Search · ${chance}% to descend. Hunt · stay here for guaranteed materials on victory. Exit · ${getPatrolXp(run, "exit")} XP.`;
    return `${chance}% chance to descend. Exit secures ${getPatrolXp(run, "exit")} XP and your pack.`;
  }
  if (run.status === "event") {
    const expeditionEvent = getCurrentEventDefinition();
    if (!expeditionEvent) return "The patrol pauses at an uncertain fork in the road.";
    const prompt = `${expeditionEvent.name}: ${expeditionEvent.text}`;
    return run.party.length ? `${prompt} Both choices lead to combat.` : prompt;
  }
  if (run.status === "victory" || run.status === "complete" || run.status === "dead") {
    return run.lastOutcome;
  }
  const outlook = getRoundOutlook(run);
  const scorch = outlook.scorch ? ` Scorch may add ${outlook.scorch} per hero.` : "";
  return `Up to ${outlook.maxIncoming} squad damage if ${outlook.enemies.length === 1 ? "the foe strikes" : "all foes strike"}.${scorch}`;
}

function buildCanvasLabel() {
  const { run, player } = app.state;
  if (run.status === "camp") {
    const region = getRegionDefinition(app.state.world.selectedRegionId);
    return `The frontier squad rests at camp, preparing a patrol in ${region?.name || "Verdant Woods"}.`;
  }
  if (run.status === "patrol") {
    return `The squad patrols Dungeon Level ${run.floor}. Pack: ${describePack(captureRunLoot())}. The tablet has paid ${run.tabletGold} gold.`;
  }
  if (run.status === "event") {
    const expeditionEvent = getCurrentEventDefinition();
    return `The squad discovers ${expeditionEvent?.name || "an unknown signal"} on Dungeon Level ${run.floor}.`;
  }
  if (["encounter", "combat"].includes(run.status)) {
    const enemies = getActiveCombatEnemies(run);
    const livingParty = run.party.filter((member) => member.hp > 0).length;
    const livingEnemies = enemies.filter((enemy) => enemy.hp > 0).length;
    return `${enemyPartyName(run)} · ${livingParty} squad members face ${livingEnemies} hostile${livingEnemies === 1 ? "" : "s"} on Dungeon Level ${run.floor}. Green bars are shields, yellow bars are HP, and blue bars are energy.`;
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
  const attackMultiplier = strength.attack * (trait?.attackMultiplier || 1);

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

function buildItemInstance(template, instanceId, affixIds = [], itemLevel = 1) {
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
  const prefix = affixes.map((affix) => affix.name).join(" ");
  return {
    ...template,
    ...stats,
    name: prefix ? `${prefix} ${template.name}` : template.name,
    baseName: template.name,
    affixIds: affixes.map((affix) => affix.id),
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
      if (record.status === "ready" && !document.hidden && sceneIsVisible) {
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

// Bake just the raised blade into a disposable sprite so both the static preview
// and the articulated hand use the same pixels. No pixel reads (works on file://).
function withEquippedBlade(layout, weapon) {
  const socket = bladeSockets[layout.key];
  if (!socket || !document.createElement || !getReadyRasterAsset(combatantAssets, "gear:weapon")) return layout;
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

    traceBlade();
    context.rect(-55, -2, 110, 104);
    context.clip("evenodd");
    context.drawImage(layout.image, srcX, srcY, w, h, -50 * w / h, 0, 100 * w / h, 100);
    // Keep the three path previews, an alternate look and an inventory trial.
    if (bladeModels.size >= 5) bladeModels.delete(bladeModels.keys().next().value);
    bladeModels.set(key, image);
  }
  return { ...layout, image, frame: null, heldWeapon: true };
}

function drawHero(context, layout, id, player, flash = false, pose = null) {
  const anchor = heroArt.anchors[layout.key];
  if (!anchor) return drawRasterCombatant(context, layout, flash);
  if (player.partyIds[0] === id) {
    layout = bodyArmor.dress(layout, player.equipment?.armor);
    layout = withEquippedBlade(layout, player.equipment?.weapon.id ?? "rustblade");
  }
  if (pose) {
    drawGroundShadow(context, layout.x + layout.width / 2, layout.y + layout.height - 3,
      layout.width * 0.52, layout.height * 0.074);
    return heroMotion.draw(context, layout, id, pose,
      local => drawBackGear(context, local, id, player, anchor),
      local => drawFrontGear(context, local, id, player, anchor));
  }
  drawBackGear(context, layout, id, player, anchor);
  if (!drawRasterCombatant(context, layout, flash)) return false;
  drawFrontGear(context, layout, id, player, anchor);
  return true;
}

function drawBackGear(context, layout, id, player, [sx, sy]) {
  // Both Oathguard frames already carry a sword and shield.
  if (player.partyIds[0] !== id || layout.heldWeapon || ["party:vanguard", "alt:vanguard"].includes(layout.key)) return;
  const weapon = player.equipment?.weapon.id ?? "rustblade";
  // Leave space for the spell in an Arcanist’s hand.
  const [x, y, size, degrees] = id === "arcanist" ? [sx - 1, 26, 40, 37]
    : [sx - 9, Math.max(22, sy - 2), 44, 0];
  context.save();
  context.translate(layout.x + layout.width / 2 + layout.height * x / 100, layout.y + layout.height * y / 100);
  context.rotate(degrees * Math.PI / 180);
  drawWornItem(context, { x: -layout.width / 2, y: 0, width: layout.width, height: layout.height }, weapon, 0, 0, size);
  context.restore();
}

function drawFrontGear(context, layout, id, player, anchor) {
  const [sx, sy, tx, ty, kx, ky] = anchor;
  const leader = player.partyIds[0] === id;
  const gear = player.equipment;
  if (leader) {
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
    ? startingParty && !app.elements.partyPicker.hidden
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

function drawScene(timestamp = performance.now()) {
  const context = app.canvas.getContext("2d");
  const { run } = app.state;
  const height = SCENE_LOGICAL_HEIGHT;
  const scale = app.canvas.height / height;
  const width = app.canvas.width / scale;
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

  const squad = inCamp ? app.state.player.partyIds.slice(0, app.state.player.partySize).map((id) => partyRoleById.get(id))
    : run.party?.length ? run.party : [{ id: app.state.player.leaderId }];
  const living = squad.filter((member) => member.hp !== 0).slice(0, 5);
  const exchange = reduceMotion ? null : fieldMotion.read(run, timestamp);
  const hostiles = combat ? getActiveCombatEnemies(run).filter((enemy) => enemy.hp > 0) : [];
  const formation = formationSlots(living, hostiles, width, combat);
  if(inCamp){
    const step=Math.min(115,width/(living.length+3));
    for (const slot of formation){
      const index=living.indexOf(slot.actor);
      slot.x=width/2+((living.length-1)/2-index)*step;
      slot.y=index%2?320:342;
      slot.w=step*0.93;
      slot.h=index%2?116:128;
    }
  }
  const initial = exchange ? formationSlots(exchange.heroes, exchange.foes, width, true) : formation;
  fieldMotion.place(context, initial, formation, exchange, timestamp, reduceMotion, focusTarget);
  if (!app.elements.lootReveal.hidden) {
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
