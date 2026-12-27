// Enemy rigs are authored against the full transparent source rectangles.
// Each joint rotates a rigid piece about its hinge. No pixels are resampled
// to fit a different shape, and there is no per-frame readback of the PNG.
const enemyMotion = (() => {
  // Degrees of idle swing, anticipation, extension, recoil and idle frequency.
  const moves = {
    blade:  [3.1, 22, -19, -9, 2.35],
    lance:  [2.0, -9, 12, -8, 2.1],
    hammer: [2.0, 25, -15, -8, 1.75],
    staff:  [2.6, 9, -14, 5, 1.8],
    shield: [1.8, -6, 7, 5, 2.1],
    fist:   [2.7, -8, 12, -6, 2.0],
    claw:   [4.6, 10, -14, -8, 3.7],
    head:   [2.3, -8, 6, -6, 2.65],
    foot:   [3.2, -6, 12, 6, 4.5],
    tail:   [5.0, -8, 12, 8, 2.15],
    sting:  [4.5, 12, -20, 10, 2.2],
    wing:   [10, -9, 14, 6, 6],
    flap:   [14, -10, 16, 9, 7],
    pages:  [4.0, 9, -13, 6, 1.55],
    maw:    [3.3, 8, -14, 7, 2.9],
  };

  // All coordinates are percentages of width and height. The collar is the
  // overlap kept under a moving joint to hide the seam at maximum extension.
  function joint(motion, x, y, polygon, dx = -2, dy = 0) {
    const socket = [];
    for (let i = 0; i < polygon.length; i += 2) {
      const distance = Math.hypot(polygon[i] - x, polygon[i + 1] - y);
      const overlap = Math.max(0, Math.min(1, (35 - distance) / 12));
      socket.push(polygon[i] + overlap * dx, polygon[i + 1] + overlap * dy);
    }
    return { motion: moves[motion], x, y, polygon, socket };
  }

  const rigs = {
    "moss-wolf": [
      joint("head", 26, 48, [0,0, 33,0, 33,40, 26,55, 15,75, 0,75]),
      joint("tail", 81, 39, [72,15, 100,15, 100,100, 59,100, 74,81, 83,69, 80,46], 2),
    ],
    "bandit-scout": [
      joint("blade", 28, 48, [0,15, 32,35, 34,51, 29,60, 0,59]),
      joint("shield", 77, 41, [75,27, 88,29, 98,42, 98,56, 83,54, 70,43], 2),
    ],
    "crypt-spider": [
      joint("foot", 12, 41, [0,8, 22,30, 16,43, 10,59, 4,81, 0,81]),
      joint("foot", 51, 60, [46,54, 54,55, 52,67, 48,81, 45,100, 31,100, 42,77], 0, 3),
      joint("claw", 87, 44, [81,34, 100,38, 100,87, 90,88, 84,63, 82,51], 1, 3),
    ],
    "ash-cultist": [
      joint("staff", 30, 46, [0,0, 33,0, 34,51, 39,69, 0,69]),
      joint("fist", 83, 24, [70,0, 100,0, 100,40, 80,34, 77,24], 2, -1),
    ],
    "wyvern-whelp": [
      joint("wing", 55, 53, [42,55, 43,42, 45,0, 100,0, 100,36, 79,53, 59,61], 1, -2),
      joint("tail", 86, 83, [79,43, 100,42, 100,93, 82,91, 77,81, 84,72, 79,65, 79,47], 2),
    ],
    "gloom-knight": [
      joint("blade", 35, 64, [0,38, 31,54, 41,66, 27,91, 0,100]),
      joint("shield", 78, 42, [76,11, 100,10, 100,83, 81,67, 74,39], 2),
    ],
    "wyvern-guardian": [
      joint("wing", 57, 51, [52,18, 100,13, 100,83, 94,82, 90,78, 83,73, 77,73, 75,66, 74,64, 68,62, 60,55, 56,49, 59,39, 57,33], 2, -1),
      joint("head", 36, 26, [0,0, 54,0, 48,20, 35,36, 22,39, 17,32, 0,31]),
    ],
    "icefang-lynx": [
      joint("head", 22, 61, [0,13, 26,27, 27,65, 18,75, 0,82]),
      joint("foot", 57, 69, [53,65, 63,68, 55,100, 30,100, 38,83], -1, 2),
    ],
    "rime-legionary": [
      joint("lance", 45, 42, [0,14, 46,34, 52,44, 37,51, 0,47]),
      joint("shield", 81, 39, [77,21, 100,18, 97,69, 85,87, 77,68, 73,39], 2),
    ],
    "hailwing-harrier": [
      joint("flap", 36, 72, [26,0, 100,0, 100,69, 61,73, 34,73, 29,67, 30,49], 0, -2),
      joint("tail", 60, 79, [57,71, 100,75, 100,100, 65,96, 53,82], 3),
    ],
    "frost-seer": [
      joint("staff", 31, 41, [0,0, 32,0, 36,37, 28,56, 0,57]),
    ],
    "glacier-brute": [
      joint("fist", 24, 52, [0,38, 21,42, 33,52, 15,99, 0,100]),
    ],

    "blackice-revenant": [
      joint("blade", 35, 56, [0,33, 30,43, 39,55, 27,74, 20,100, 0,100]),
      joint("shield", 79, 37, [77,20, 100,17, 100,84, 82,81, 71,41], 2),
    ],
    "whiteout-warden": [
      joint("hammer", 34, 54, [0,28, 30,32, 39,52, 29,68, 0,75]),
      joint("shield", 77, 39, [72,23, 100,18, 100,94, 86,93, 72,61], 2),
    ],
    "rimebound-castellan": [
      joint("hammer", 37, 52, [0,28, 29,36, 41,58, 31,78, 0,84]),
    ],
    "dune-stalker": [
      joint("sting", 81, 41, [30,0, 100,0, 100,42, 84,45, 76,30, 63,32, 43,39, 34,38], 1, -2),
      joint("foot", 18, 65, [0,53, 20,60, 21,72, 10,100, 0,100], -1, 2),
    ],
    "sunscar-raider": [
      joint("blade", 38, 47, [0,8, 37,32, 48,42, 42,52, 0,55]),
    ],
    "glass-scorpion": [
      joint("sting", 75, 40, [28,0, 100,0, 100,42, 75,45, 66,34, 39,45], 0, -2),
      joint("claw", 24, 63, [0,41, 24,54, 31,61, 20,100, 0,100]),
      joint("claw", 67, 75, [46,81, 66,68, 79,76, 73,100, 26,100], 0, 2),
    ],
    "mirage-adept": [
      joint("staff", 24, 43, [0,0, 27,0, 29,42, 25,52, 0,57]),
    ],
    "obsidian-juggernaut": [
      joint("hammer", 32, 55, [0,25, 29,30, 34,62, 26,75, 0,76]),
    ],
    "sand-wraith": [
      joint("blade", 26, 43, [0,8, 26,13, 32,41, 22,57, 0,61]),
      joint("claw", 80, 47, [79,12, 100,14, 100,56, 80,56, 74,44], 2),
    ],
    "devourer-herald": [
      joint("lance", 37, 42, [0,0, 38,0, 39,46, 48,53, 45,56, 35,49, 29,53, 0,52]),
      joint("shield", 78, 49, [75,31, 100,30, 100,63, 76,65, 67,50], 2),
    ],
    "gilded-devourer": [
      joint("head", 27, 52, [0,0, 35,0, 39,32, 27,65, 20,93, 0,99]),
      joint("tail", 84, 62, [82,33, 100,42, 100,100, 85,100, 83,75], 2),
    ],

    "footnote-shade": [
      joint("blade", 24, 51, [0,0, 24,32, 25,57, 16,67, 0,66]),
      joint("claw", 82, 55, [76,35, 100,30, 100,77, 84,75, 77,58], 2),
    ],
    "index-hound": [
      joint("head", 30, 56, [0,0, 32,16, 35,53, 28,69, 10,78, 0,80]),
      joint("tail", 81, 52, [74,27, 100,31, 100,70, 82,58], 2),
    ],
    "astral-curator": [
      joint("staff", 35, 34, [0,0, 29,0, 38,36, 34,49, 0,52]),
      joint("pages", 56, 29, [31,0, 100,0, 85,40, 70,36, 65,23, 45,20, 39,31, 31,27], 0, -2),
    ],
    "palimpsest-mimic": [
      joint("maw", 75, 40, [0,0, 91,0, 78,31, 76,42, 52,38, 37,35, 23,35, 19,29], 0, -1.5),
      joint("foot", 80, 55, [78,49, 87,49, 95,90, 79,89, 83,67], 2, 2),
    ],
    "catalog-knight": [
      joint("blade", 35, 56, [0,33, 34,40, 39,56, 35,62, 35,71, 35,76, 30,77, 23,81, 8,100, 0,100], -0.8, -0.7),
      joint("shield", 75, 40, [62,20, 100,17, 100,73, 78,80, 66,55], 2),
    ],
    "void-illuminator": [
      joint("staff", 27, 41, [0,0, 31,0, 32,19, 37,34, 33,46, 24,48, 16,24, 0,25]),
      joint("pages", 79, 51, [75,35, 100,33, 100,74, 78,71], 2),
    ],
    "theorem-serpent": [
      joint("head", 54, 19, [13,0, 100,0, 100,39, 59,38, 43,23], 1, -2),
      joint("tail", 76, 90, [71,77, 100,83, 100,100, 34,100, 56,90], 1, 1),
    ],
    "censored-giant": [
      joint("hammer", 29, 56, [0,21, 21,27, 37,56, 26,83, 0,80]),
      joint("fist", 83, 48, [80,26, 100,26, 100,85, 76,76, 67,64], 2),
    ],
    "royal-redactor": [
      joint("blade", 33, 49, [0,40, 26,39, 33,40, 39,46, 23,63, 0,76]),
    ],
    "unwritten-king": [
      joint("staff", 34, 32, [0,0, 32,0, 35,34, 30,49, 0,48]),
    ],
  };

  // [neutral lift, amplitude, angular frequency] in body-height percent.
  const flight = {
    "wyvern-whelp": [4, 3.5, 3.1],
    "hailwing-harrier": [5, 4, 3.6],
    "sand-wraith": [3, 2.8, 2.1],
    "footnote-shade": [4, 3, 2.6],
    "void-illuminator": [3, 2.5, 2.3],
    "royal-redactor": [2, 1.7, 2.2],
    "unwritten-king": [2, 1.9, 1.9],
  };

  function pivot(context, x, y, degrees) {
    context.translate(x, y);
    context.rotate(degrees * Math.PI / 180);
    context.translate(-x, -y);
  }

  function clip(context, part, w, h, body) {
    const polygon = body ? part.socket : part.polygon;
    context.beginPath();
    if (body) context.rect(0, 0, w, h);
    for (let i = 0; i < polygon.length; i += 2) {
      const x = polygon[i] * w / 100;
      const y = polygon[i + 1] * h / 100;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.clip("evenodd");
  }

  function draw(context, layout, enemy, pose) {
    const { width: w, height: h, image } = layout;
    const { time, wind, strike, hit, skill, fall } = pose;
    const rig = rigs[enemy.id] || [];
    const flying = flight[enemy.id];
    const effort = skill ? 1 : 0.8;
    const motion = 1 - fall;
    const breath = Math.sin(time * (enemy.boss ? 1.85 : 2.45));
    const lift = flying
      ? (flying[0] + flying[1] * Math.sin(time * flying[2]) + wind * 3 - strike * 2) * motion
      : 0;
    context.save();
    context.translate(layout.x, layout.y - lift * h / 100);
    // Pivot around the planted foot or, in flight, the centre of mass.
    pivot(context, 0.5 * w, (flying ? 0.55 : 0.91) * h,
      (breath * (flying ? 1.8 : 0.85) + effort * (wind * 3.7 - strike * 4.5) + hit * 5) * motion);

    context.save();
    for (const part of rig) clip(context, part, w, h, true);
    context.drawImage(image, 0, 0, w, h);
    context.restore();

    for (let i = 0; i < rig.length; i++) {
      const part = rig[i];
      const [idle, pull, reach, recoil, frequency] = part.motion;
      const cycle = Math.sin(time * frequency + (i ? 2.1 : -0.55));
      const angle = idle * cycle + effort * (pull * wind + reach * strike) + recoil * hit;
      context.save();
      pivot(context, part.x * w / 100, part.y * h / 100, angle * motion);
      clip(context, part, w, h, false);
      context.drawImage(image, 0, 0, w, h);
      context.restore();
    }
    context.restore();
  }

  return { draw };
})();
