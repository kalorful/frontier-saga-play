// Each pose uses the same coordinates as the wardrobe. Across a sprite,
// x = 0 runs down its center and y spans 0 at the crown to 100 at the sole.
// A joint cuts around the inside edge of an item and swings about its grip.
// Share a contour only when the actual hand and outline match.
const heroMotion = (() => {
  const joint = (x, y, angle, edge) => ({ x, y, angle, edge });
  const shield = [28,-2, 24,23, 13,31, 14,51, 23,62, 52,62];
  const tower = [27,-2, 24,20, 10,31, 13,48, 18,62, 22,77, 26,97, 51,97];
  const wand = [22,-2, 22,25, 22,32, 24,36, 24,44, 25,49, 52,49];
  const bow = [27,-2, 24,24, 21,40, 23,46, 22,67, 38,70, 52,70];
  const falcon = [25,-2, 21,16, 18,25, 23,32, 29,36, 52,36];
  const flask = [23,-2, 22,19, 21,27, 24,34, 52,37];
  const lute = [21,-2, 20,23, 19,28, 22,33, 52,32];
  const rigs = {
    "fighter:arms": joint(10, 34, .85, [16,-2, 16,22, 14,26, 8,31, 10,33, 16,28, 14,35, 16,40, 52,40]),
    "fighter:fury": joint(27, 37, .81, [28,-2, 24,28, 23,32, 28,37, 51,37]),
    "party:vanguard": joint(16, 43, -.13, shield),
    "alt:warden": joint(11, 43, -.105, tower),
    "alt:sentinel": joint(11, 43, -.105, tower),
    "alt:tempest": joint(17, 43, -.13, shield),
    "party:arcanist": joint(28, 37, .25, wand),
    "party:ember": joint(32, 37, .25, [25,-2, 25,30, 29,34, 29,50, 52,50]),
    "party:frost": joint(31, 36, .25, [24,-2, 24,30, 28,35, 27,53, 30,58, 52,58]),
    "alt:medic": joint(28, 36, .25, wand),
    "alt:lifebloom": joint(28, 36, .25, [18,-2, 18,20, 21,31, 24,42, 52,42]),
    "alt:surgeon": joint(28, 36, .25, wand),
    "party:ranger": joint(29, 44, -.32, bow),
    "party:falconer": joint(27, 33, -.35, falcon),
    "party:stalker": joint(29, 44, -.32, bow),
    "alt:dancer": joint(36, 25, .93, [20,-2, 26,13, 33,23, 36,27, 35,37, 52,37]),
    "party:cantor": joint(24, 30, -.21, lute),
    "party:skald": joint(24, 30, -.21, lute),
    "party:hymnist": joint(24, 30, -.21, lute),
    "alt:alchemist": joint(25, 30, .42, flask),
    "alt:venom": joint(25, 30, .42, flask),
    "alt:apothecary": joint(25, 30, .42, flask),
  };

  // These longer costumes often have a blade, pouch or instrument crossing
  // the waist. Keep it with the torso and hinge lower down at the boots.
  // A rapier overlapping both legs must stay with its original silhouette.
  const longCoats = {
    "alt:arms": joint(9, 40, .81, [16,-2, 15,28, 13,31, 8,35, 7,38, 11,37, 13,43, 52,44]),
    "alt:fury": joint(26, 35, .81, [23,-2, 23,27, 22,31, 25,35, 23,42, 52,42]),
    "alt:vanguard": joint(17, 42, -.12, [23,-2, 20,23, 13,30, 12,42, 16,53, 26,60, 52,60]),
    "party:warden": joint(18, 42, -.12, [26,-2, 24,26, 16,32, 19,50, 24,66, 30,77, 52,77]),
    "party:sentinel": joint(20, 41, -.105, [24,-2, 20,24, 19,26, 21,48, 26,66, 35,91, 52,91]),
    "party:tempest": joint(17, 40, -.13, [25,-2, 20,26, 16,32, 16,42, 21,51, 33,54, 52,54]),
    "alt:arcanist": joint(28, 36, .26, [24,-2, 24,27, 28,34, 28,46, 52,46]),
    "alt:ember": joint(29, 34, .27, [23,-2, 23,28, 29,33, 29,47, 52,47]),
    "alt:frost": joint(25, 37, .27, [20,-2, 20,28, 24,36, 21,55, 23,61, 52,61]),
    "party:medic": joint(17, 35, .17, [17,-2, 16,29, 17,34, 16,43, 15,56, 21,63, 52,63]),
    "party:lifebloom": joint(22, 38, .16, [14,-2, 16,23, 21,33, 22,39, 19,54, 17,72, 25,79, 52,79]),
    "party:surgeon": joint(23, 30, .3, [17,-2, 17,21, 23,30, 26,44, 52,44]),
    "alt:ranger": joint(28, 43, -.26, [24,-2, 22,34, 25,44, 23,52, 22,66, 20,81, 52,81]),
    "alt:falconer": joint(26, 31, -.28, [16,-2, 19,27, 24,32, 25,43, 52,43]),
    "alt:stalker": joint(24, 56, -.26, [25,-2, 24,43, 23,55, 20,60, 24,61, 52,61]),
    "party:duelist": null,
    "party:fencer": joint(26, 39, -.4, [24,-2, 23,31, 26,43, 29,48, 52,48]),
    "party:dancer": joint(36, 20, .98, [21,-2, 23,11, 34,20, 37,23, 35,33, 52,33]),
    "alt:cantor": joint(20, 36, -.18, [18,-2, 18,33, 20,37, 23,44, 52,44]),
    "alt:skald": joint(20, 33, -.15, [23,-2, 21,27, 15,30, 21,35, 23,42, 52,42]),
    "alt:hymnist": joint(20, 33, -.1, [16,-2, 16,20, 15,31, 18,39, 26,44, 52,46]),
    "party:alchemist": joint(24, 22, .42, [18,-2, 18,17, 24,23, 27,26, 52,26]),
    "party:venom": joint(27, 24, .42, [19,-2, 19,17, 25,23, 28,27, 52,27]),
    "party:apothecary": joint(22, 27, .42, [18,-2, 18,23, 21,28, 24,31, 52,31]),
  };

  function pivot(ctx, x, y, angle) {
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.translate(-x, -y);
  }

  function contour(ctx, joint) {
    const edge = joint.edge;
    ctx.moveTo(edge[0], edge[1]);
    for (let i = 2; i < edge.length; i += 2) ctx.lineTo(edge[i], edge[i + 1]);
    ctx.lineTo(52, -2);
    ctx.closePath();
  }

  // Split only along clothing seams. Overlap the joints slightly so the
  // underlying leg, arm or belt remains covered through the full stride.
  function draw(ctx, layout, id, pose, blade, front) {
    const style = layout.key.split(":")[1];
    const longCoat = Object.hasOwn(longCoats, layout.key);
    const rig = longCoat ? longCoats[layout.key] : rigs[layout.key];
    const { time, strike, wind, hit, step, fall } = pose;
    const unit = layout.height / 100;
    const w = layout.width / unit;
    const left = -w / 2;
    const stride = step < 1 ? Math.sin(step * Math.PI * 2) : 0;
    const breath = Math.sin(time * 2.65);
    const drive = strike - 0.53 * wind;
    const lift = -Math.abs(stride) * 2.8 - Math.max(0, drive) * 2;
    const lean = 0.017 * Math.sin(time * 2.65 - 1.3) + 0.095 * drive - 0.092 * hit + stride * 0.026;
    const turn = longCoat ? lean * 0.46 : lean;
    const hinge = longCoat ? 86 : id === "cantor" ? 51 : style === "arms" ? 49 : 43;
    const strideHeight = longCoat ? 93 : id === "cantor" || id === "alchemist" || id === "arcanist" ? 90
      : id === "warden" || id === "duelist" ? 86 : 82;
    const local = { ...layout, x: left, y: 0, width: w, height: 100 };
    const paint = () => {
      const args = layout.frame || [];
      ctx.drawImage(layout.image, ...args, left, 0, w, 100);
      if (hit > 0.5) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha *= (hit - 0.5) * 1.25;
        ctx.drawImage(layout.image, ...args, left, 0, w, 100);
        ctx.restore();
      }
    };
    ctx.save();
    ctx.translate(layout.x + layout.width / 2, layout.y + lift * unit);
    ctx.scale(unit, unit);
    if (fall) pivot(ctx, 0, 96, -fall * 0.42);

    // Boots take separate steps. The stance leg stays planted during idle.
    const foot = stride * 0.18 + 0.08 * strike;
    ctx.save();
    // The far edge of the trailing cloth stays with the torso. It can
    // reach below the boot joint, particularly on the Blade Dancer.
    if (longCoat) {
      ctx.beginPath();
      ctx.rect(-27, 0, 87, 108);
      ctx.clip();
    }
    if (rig) {
      ctx.beginPath();
      ctx.rect(-60, -3, 120, 110);
      contour(ctx, rig);
      ctx.clip("evenodd");
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(-60, hinge - 2, 120, (foot ? strideHeight : 102) - hinge + 2);
    ctx.clip();
    paint();
    ctx.restore();
    if (foot) {
      for (const side of [-1, 1]) {
        ctx.save();
        pivot(ctx, side * 17, strideHeight, -side * foot);
        ctx.translate(0, -Math.max(0, side * stride) * 1.75);
        ctx.beginPath();
        ctx.rect(side < 0 ? -60 : 0, strideHeight - 3, 60, 28);
        ctx.clip();
        paint();
        ctx.restore();
      }
    }
    ctx.restore();

    // Carry the pack and shoulder armor with the chest. Rotate the held
    // object independently so it follows through after the torso accelerates.
    ctx.save();
    ctx.translate(0, -0.92 * breath + wind * 2.1 + hit * 1.65);
    pivot(ctx, 0, hinge, turn);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-60, -3, 120, 110);
    if (rig) contour(ctx, rig);
    ctx.clip("evenodd");
    ctx.beginPath();
    ctx.rect(-60, -3, 120, hinge + 4 + Math.abs(turn) * 32);
    if (longCoat) ctx.rect(-60, 0, 33, 108);
    ctx.clip();
    paint();
    ctx.restore();

    if (rig) {
      const { x, y } = rig;
      ctx.save();
      const swing = pose.swing * (pose.skill ? 1.12 : 1) - 0.23 * wind;
      pivot(ctx, x, y, rig.angle * swing + Math.sin(time * 3.24) * 0.031 - 0.09 * hit);
      blade(local);
      ctx.beginPath();
      contour(ctx, rig);
      ctx.clip();
      paint();
      ctx.restore();
    }
    front(local);
    ctx.restore();
    ctx.restore();
    return true;
  }

  return { draw };
})();
