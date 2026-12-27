// Portraits, combat and the field gallery share these exact atlas frames.
const heroArt = (() => {
  const sources = {};
  const frames = {};
  sources["cuirass:male"] = "assets/art/gear-body-male.png";
  sources["cuirass:female"] = "assets/art/gear-body-female.png";
  // Look keys are save-stable. The original gender varies by class.
  function sheet(file, rects) {
    for (const [key, frame] of Object.entries(rects)) {
      sources[key] = file;
      frames[key] = frame;
    }
  }
  sheet("assets/art/warden-paths.png", {
    "alt:sentinel": [646, 20, 529, 585],
    "alt:tempest": [646, 648, 555, 584],
  });
  sheet("assets/art/arcanist-paths.png", {
    "party:ember": [42, 11, 519, 593],
    "party:frost": [41, 638, 531, 600],
  });
  sheet("assets/art/medic-paths.png", {
    "alt:lifebloom": [668, 21, 559, 597],
    "alt:surgeon": [691, 648, 526, 597],
  });
  sheet("assets/art/ranger-paths.png", {
    "party:falconer": [48, 16, 479, 595],
    "party:stalker": [47, 671, 543, 569],
  });
  sheet("assets/art/duelist-paths.png", {
    "alt:fencer": [666, 24, 436, 583],
    "alt:dancer": [641, 641, 516, 601],
  });
  sheet("assets/art/cantor-paths.png", {
    "party:skald": [28, 10, 518, 602],
    "party:hymnist": [30, 636, 483, 606],
  });
  sheet("assets/art/alchemist-paths.png", {
    "alt:venom": [648, 8, 473, 605],
    "alt:apothecary": [665, 634, 457, 613],
  });

  sheet("assets/art/female-twinfang.png", {
    "alt:fury": [61, 3, 1075, 1245],
  });
  sheet("assets/art/female-dancer.png", {
    "party:dancer": [59, 3, 1122, 1231],
  });
  sheet("assets/art/female-ember.png", {
    "alt:ember": [2, 5, 1116, 1353],
  });
  sheet("assets/art/female-medic.png", {
    "party:medic": [117, 23, 422, 716],
    "party:lifebloom": [723, 28, 605, 713],
    "party:surgeon": [1443, 23, 530, 719],
  });
  sheet("assets/art/female-arcanist.png", {
    "alt:arcanist": [57, 43, 698, 847],
    "alt:frost": [921, 31, 738, 857],
  });
  sheet("assets/art/female-warden.png", {
    "party:warden": [33, 32, 543, 695],
    "party:sentinel": [686, 32, 603, 695],
    "party:tempest": [1387, 32, 614, 695],
  });
  sheet("assets/art/female-duelist.png", {
    "party:duelist": [112, 14, 597, 891],
    "party:fencer": [949, 14, 641, 891],
  });
  sheet("assets/art/female-ranger.png", {
    "alt:ranger": [44, 18, 533, 720],
    "alt:falconer": [728, 18, 526, 720],
    "alt:stalker": [1407, 50, 590, 686],
  });
  sheet("assets/art/female-fighter.png", {
    "alt:arms": [52, 25, 760, 867],
    "alt:vanguard": [922, 25, 672, 867],
  });
  sheet("assets/art/female-alchemist.png", {
    "party:alchemist": [71, 23, 517, 723],
    "party:venom": [727, 23, 515, 721],
    "party:apothecary": [1433, 23, 511, 723],
  });
  sheet("assets/art/female-cantor.png", {
    "alt:cantor": [41, 27, 527, 713],
    "alt:skald": [693, 27, 596, 713],
    "alt:hymnist": [1412, 27, 530, 713],
  });

  // Row-major tile IDs. Keep independent of drop weights and the order of a player's inventory.
  const tiles = new Map();
  function gearSheet(slot, ids) {
    sources[`gear:${slot}`] = `assets/art/gear-${slot}.png`;
    ids.forEach((id, index) => tiles.set(id, { slot, column: index % 4, row: Math.floor(index / 4) }));
  }
  gearSheet("weapon", [
    "rustblade", "ironblade", "wyvern-edge", "rimesteel-sabre",
    "bastion-halberd", "white-siege-blade", "castellans-edge", "dune-knife",
    "glassfalchion", "noon-edge", "devourers-fang", "comet-quill",
    "redactors-blade", "marginalia-lance", "null-serif", "kings-last-word",
  ]);
  gearSheet("armor", [
    "brigandine", "wardplate", "guardian-mail", "snowguard-coat",
    "oathplate", "white-siege-mail", "avalanche-mantle", "caravan-scale",
    "mirage-wrap", "pilgrim-carapace", "juggernaut-shell", "vellum-ward",
    "cataloguer-mantle", "midnight-binding", "censored-plate", "unwritten-regalia",
  ]);
  gearSheet("trinket", [
    "lucky-charm", "war-band", "hero-signet", "iceglass-charm",
    "winter-sigil", "white-siege-seal", "glacier-heart", "sun-dial",
    "brass-orbit", "mirage-prism", "crown-of-noon", "star-index",
    "orbiting-bookmark", "theorem-lens", "living-footnote", "crownless-seal",
  ]);
  gearSheet("kit", [
    "folding-barricade", "pulse-coil", "rune-prism", "prism",
    "rescue-satchel", "mend-wrap", "trail-lens", "dusk-lens",
    "challenge-token", "tempo-sash", "echo-pipe", "brass-reed",
    "still-flask", "bloom-vial", "breach-bar", "sword-knot",
  ]);

  // X from the sprite center, Y from the top, in hundredths of its height.
  // Shoulder, cloak clasp and belt. The two looks have different proportions and stances.
  const anchors = {
    "fighter:arms": [-14, 22, -6, 20, -5, 46],
    "alt:arms": [-9, 26, 2, 23, 1, 46],
    "fighter:fury": [-7, 24, 0, 22, 1, 46],
    "alt:fury": [1, 24, 9, 23, 0, 46],
    "party:vanguard": [-10, 24, -1, 21, -3, 46],
    "alt:vanguard": [-7, 25, 2, 23, -2, 46],
    "party:warden": [-8, 24, 0, 23, -1, 46],
    "alt:warden": [-6, 25, 4, 21, -5, 48],
    "party:sentinel": [-5, 22, 3, 21, -1, 46],
    "alt:sentinel": [-8, 24, 1, 21, 0, 46],
    "party:tempest": [-7, 24, 1, 23, 1, 46],
    "alt:tempest": [-9, 24, 0, 21, -2, 46],
    "party:arcanist": [-5, 23, 3, 22, -2, 46],
    "alt:arcanist": [1, 23, 12, 19, 9, 43],
    "party:ember": [-3, 24, 6, 22, 1, 46],
    "alt:ember": [1, 23, 9, 19, 10, 39],
    "party:frost": [-4, 24, 6, 23, 1, 47],
    "alt:frost": [-4, 23, 6, 22, 1, 44],
    "party:medic": [-9, 22, 4, 22, 9, 48],
    "alt:medic": [-8, 25, -1, 24, 8, 49],
    "party:lifebloom": [-6, 23, 4, 21, -5, 45],
    "alt:lifebloom": [-7, 24, 1, 22, -8, 50],
    "party:surgeon": [-7, 22, 4, 21, -7, 48],
    "alt:surgeon": [-6, 24, 2, 23, 11, 47],
    "party:ranger": [-6, 25, 5, 21, -1, 46],
    "alt:ranger": [-3, 23, 5, 21, 3, 44],
    "party:falconer": [-6, 25, 3, 21, 0, 46],
    "alt:falconer": [-5, 24, 3, 22, 2, 43],
    "party:stalker": [-10, 25, 3, 23, -7, 49],
    "alt:stalker": [-3, 24, 5, 22, -4, 42],
    "party:duelist": [1, 23, 11, 21, 9, 41],
    "alt:duelist": [1, 23, 10, 20, 8, 43],
    "party:fencer": [-4, 23, 4, 21, 3, 43],
    "alt:fencer": [-1, 24, 8, 21, 7, 45],
    "party:dancer": [7, 23, 19, 22, 12, 45],
    "alt:dancer": [1, 28, 10, 26, 8, 46],
    "party:cantor": [-8, 22, 0, 20, -8, 51],
    "alt:cantor": [-6, 24, 11, 22, -6, 54],
    "party:skald": [-7, 24, 4, 23, -2, 51],
    "alt:skald": [-6, 24, 5, 22, -1, 53],
    "party:hymnist": [-2, 24, 7, 21, -3, 50],
    "alt:hymnist": [-4, 24, 4, 23, 7, 46],
    "party:alchemist": [-2, 25, 9, 24, 3, 49],
    "alt:alchemist": [-5, 27, 7, 24, -2, 49],
    "party:venom": [0, 26, 11, 24, 4, 47],
    "alt:venom": [-4, 26, 6, 25, 2, 46],
    "party:apothecary": [-4, 24, 5, 23, 2, 48],
    "alt:apothecary": [-1, 25, 8, 23, 2, 45],
  };

  // Face centers for the small portraits, in the same units as the mounts.
  const faces = {
    "fighter:arms": [1, 10],
    "fighter:fury": [12, 10],
    "party:vanguard": [7, 10],
    "alt:warden": [9, 8],
    "alt:sentinel": [8, 8],
    "alt:tempest": [6, 8],
    "party:arcanist": [9, 12],
    "party:ember": [11, 10],
    "party:frost": [11, 11],
    "alt:medic": [8, 9],
    "alt:lifebloom": [6, 9],
    "alt:surgeon": [5, 9],
    "party:ranger": [10, 10],
    "party:falconer": [10, 10],
    "party:stalker": [12, 11],
    "alt:duelist": [14, 8],
    "alt:fencer": [14, 8],
    "alt:dancer": [13, 12],
    "party:cantor": [7, 8],
    "party:skald": [9, 9],
    "party:hymnist": [12, 10],
    "alt:alchemist": [10, 10],
    "alt:venom": [12, 11],
    "alt:apothecary": [11, 11],
    "alt:fury": [15, 13],
    "party:dancer": [14, 12],
    "alt:ember": [13, 10],
    "party:medic": [2, 10],
    "party:lifebloom": [5, 10],
    "party:surgeon": [5, 10],
    "alt:arcanist": [13, 10],
    "alt:frost": [6, 11],
    "party:warden": [9, 10],
    "party:sentinel": [10, 10],
    "party:tempest": [7, 10],
    "party:duelist": [12, 10],
    "party:fencer": [9, 10],
    "alt:ranger": [10, 10],
    "alt:falconer": [8, 10],
    "alt:stalker": [12, 12],
    "alt:arms": [2, 13],
    "alt:vanguard": [8, 12],
    "party:alchemist": [9, 13],
    "party:venom": [11, 13],
    "party:apothecary": [9, 13],
    "alt:cantor": [6, 9],
    "alt:skald": [9, 9],
    "alt:hymnist": [9, 9],
  };
  return { sources, frames, anchors, faces, tiles };
})();
