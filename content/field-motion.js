// A round resolves synchronously. These short-lived cues only describe what
// already happened. They never call the gameplay RNG or enter a saved game.
const fieldMotion = (() => {
  let round = null;
  let arrival = null;
  const unit = n => Math.max(0, Math.min(n, 1));
  const ease = n => unit(n) ** 2 * (3 - 2 * unit(n));
  const key = actor => actor.combatId || actor.id;
  // A boss release and its sound share one cue. The first two colors are
  // the outer edge and bright core, even on pale winter backgrounds.
  const bossMoves = {
    "talon-dive":     ["wind", "#3bd5bb", "#edfff0"],
    "wing-sweep":     ["wind", "#74e2bf", "#fbffcd"],
    "skyfire":        ["fire", "#ff4020", "#ffdb61"],
    "rime-hammer":    ["ice",  "#318aff", "#a9ffff"],
    "cold-front":     ["ice",  "#4aafff", "#e1feff"],
    "toll-of-winter": ["ice",  "#56d2ff", "#f4ffff"],
    "golden-bite":    ["gold", "#ff8f23", "#fff697"],
    "tail-lash":      ["gold", "#ff8e3e", "#ffe585"],
    "noon-feast":     ["gold", "#ffaa14", "#ffffbe"],
    "redaction":      ["ink",  "#230d46", "#d079ff"],
    "ink-rain":       ["ink",  "#24094e", "#ae8bfe"],
    "final-edit":     ["ink",  "#210737", "#f599ff"],
  };
  function clear() { round = arrival = null; }

  function travel(run) {
    round = null;
    arrival = { run, start: performance.now() };
  }

  function beginRound(run, report) {
    arrival = null;
    const heroes = run.party.filter(actor => actor.hp > 0);
    const foes = run.currentEnemies.filter(actor => actor.hp > 0);
    const roster = [...heroes, ...foes];
    const cues = [];
    const actions = new Map();
    const hits = new Map();
    const falls = new Map();
    const timeline = { report, heroes, foes, cues, actions, hits, falls, start: performance.now(), end: 0 };
    round = timeline;
    let next = 0;
    let answering = false;
    return function record(actor, resolve) {
      const before = roster.map(target => [target.hp, target.shield, target.energy, target.barrier || 0]);
      const actorHp = actor?.hp;
      const skills = report.skills.length;
      resolve();
      const hostile = Boolean(actor?.combatId);
      if (hostile && !answering) {
        answering = true;
        next += 98;
      }
      // Ongoing damage opens the round. Environmental hits follow the last
      // impact, even when the entire enemy line attacks in quick succession.
      const at = actor ? next + 248 : Math.max(next + 36, (cues.at(-1)?.at ?? -80) + 80);
      const skill = report.skills.length > skills;
      const source = actor && key(actor);
      const entry = report.skills[skills];
      const label = entry?.label || "";
      const action = { at, skill, source, hostile, label, critical: label === "Critical" };
      if (actor?.boss && skill) {
        const move = label.toLowerCase().replaceAll(" ", "-");
        if (Object.hasOwn(bossMoves, move)) {
          action.bossMove = move;
          action.charged = Boolean(entry.charged);
          action.siphon = actor.id === "gilded-devourer" && actor.hp > actorHp;
        }
      }
      if (source) actions.set(source, action);
      const count = cues.length;
      roster.forEach((target, index) => {
        const [hp, shield, energy, barrier] = before[index];
        const damage = Math.max(0, hp - target.hp) + Math.max(0, shield - target.shield) + Math.max(0, barrier - (target.barrier || 0));
        const gain = target.hp > hp ? "heal" : target.shield > shield || target.barrier > barrier ? "ward"
          : actor && target !== actor && target.energy > energy ? "rally" : null;
        const id = key(target);
        // An Oathguard who dodges the King's stroke can still spend Shield
        // protecting an ally. Show the interception without a second strike.
        const evaded = action.bossMove && entry.evaded?.includes(id);
        if (evaded) cues.push({ ...action, target: id, evaded: true, damage: 0 });
        const targeted = action.bossMove && entry.targets?.includes(id);
        if (!damage && !gain) {
          // A single point may have been completely redirected to the guard.
          if (targeted && !evaded) cues.push({ ...action, target: id, blocked: true, damage: 0 });
          return;
        }
        const intercept = Boolean((evaded || targeted === false) && damage && target.hp === hp);
        if (damage && !intercept) {
          if (!hits.has(id)) hits.set(id, []);
          hits.get(id).push(at);
          if (target.hp <= 0) falls.set(id, at);
        }
        cues.push({ ...action, target: id, gain, damage, blocked: damage > 0 && target.hp === hp, intercept });
      });
      if (action.bossMove && cues.length === count) {
        cues.push({ ...action, target: source, evaded: true, damage: 0 });
      }
      if (actor || cues.length > count) {
        // Leave room for each hero's sound to resolve before the next swing.
        // Large groups answer faster, while retaining a separate hit frame.
        next += actor ? (hostile ? (foes.length > 5 ? 90 : 108) : 200) : 88;
        timeline.end = Math.max(timeline.end, at + 494);
      }
    };
  }

  function read(run, now) {
    if (arrival && (arrival.run !== run || now - arrival.start > 900)) arrival = null;
    if (round && (round.report !== run.lastCombatReport || run.status === "patrol" || now - round.start >= round.end)) {
      round = null;
    }
    return round;
  }

  function poseFor(id, index, now, exchange) {
    const age = exchange ? now - exchange.start : 0;
    const action = exchange?.actions.get(id);
    const relative = action ? age - action.at : -1000;
    const wind = ease((relative + 248) / 130) * (1 - ease((relative + 118) / 80));
    const strike = ease((relative + 144) / 102) * (1 - ease((relative - 12) / 198));
    const swing = ease((relative + 115) / 110) * (1 - ease((relative - 36) / 190));
    let hit = 0;
    for (const at of exchange?.hits.get(id) || []) {
      hit = Math.max(hit, ease((age - at) / 34) * (1 - ease((age - at - 34) / 194)));
    }
    const fall = exchange?.falls.has(id) ? ease((age - exchange.falls.get(id) - 60) / 252) : 0;
    const step = arrival ? unit((now - arrival.start - (index % 4) * 52) / 540) : 1;
    const seed = id.charCodeAt(0) * 7 + id.length * 17 + index * 23;
    const time = now / 1000 * (0.94 + (seed % 11) * 0.015) + seed * 0.313;
    return { time, wind, strike, swing, hit, fall, skill: action?.charged ?? Boolean(action?.skill), step };
  }

  function place(ctx, slots, finalSlots, exchange, now, reduced, focusTarget) {
    const age = exchange && now - exchange.start;
    const settle = exchange ? ease((age - exchange.end + 175) / 175) : 0;
    const positions = new Map();
    slots.forEach(({ actor, hostile, x, y, w, h }, index) => {
      const id = key(actor);
      const pose = reduced ? null : poseFor(id, index, now, exchange);
      if (settle) {
        const end = finalSlots.find(slot => key(slot.actor) === id);
        if (end) {
          x += (end.x - x) * settle;
          y += (end.y - y) * settle;
          w += (end.w - w) * settle;
          h += (end.h - h) * settle;
        }
      }
      if (pose) {
        const { strike, wind, hit, step, fall } = pose;
        const size = Math.min(w, h);
        const move = exchange?.actions.get(id)?.bossMove;
        const close = move ? ["talon-dive", "rime-hammer", "golden-bite", "tail-lash", "noon-feast"].includes(move)
          : hostile || ["vanguard", "warden", "duelist"].includes(id);
        let reach = size * 0.115;
        if (close && strike) {
          const cue = exchange.cues.find(event => event.source === id && !event.intercept && (event.damage || event.blocked));
          const target = cue && slots.find(slot => key(slot.actor) === cue.target);
          if (target) {
            const gap = Math.abs(x - target.x) - (size + Math.min(target.w, target.h)) * 0.45;
            reach = Math.min(Math.max(reach, gap), size * (hostile ? 0.56 : 0.85));
          }
        }
        const travel = Math.pow(1 - step, 1.5) * (hostile ? 0.51 : 0.38);
        x += (hostile ? -1 : 1) * (reach * strike - size * (0.07 * wind + 0.075 * hit + 0.08 * fall + travel));
        y -= size * (hostile ? 0.07 : 0.032) * strike;
        if (move === "talon-dive") y -= size * (.23 * wind - .055 * strike);
        if (move === "wing-sweep") y -= size * .12 * (wind + strike);
      }
      positions.set(id, { x, y: y - Math.min(h, w * 1.24) * 0.54, h: Math.min(w * 1.24, h) });
      if (pose?.fall === 1) return;
      ctx.save();
      if (pose) ctx.globalAlpha *= 1 - pose.fall;
      if (hostile) drawEnemy(ctx, actor, x, y, w, h, now, pose);
      else drawFighter(ctx, x, y, w, h, now, actor, pose);
      ctx.restore();
    });
    if (exchange && !reduced) drawCues(ctx, positions, exchange.cues, age);
    const mark = focusTarget && positions.get(key(focusTarget));
    if (mark) {
      ctx.save();
      ctx.translate(mark.x, mark.y - mark.h * .52 - 19 + (reduced ? 0 : 3 * Math.sin(now / 180)));
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#351928";
      ctx.fillStyle = "#ffde78";
      ctx.beginPath();
      ctx.moveTo(-15, -7); ctx.lineTo(0, -2); ctx.lineTo(15, -7); ctx.lineTo(0, 11);
      ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.restore();
    }
  }

  // Spark paths use the actors' current screen positions, including on resize.
  const tints = {
    vanguard: "#ffcf72", duelist: "#ffa5de", warden: "#6df6ff", ranger: "#cbfe92",
    medic: "#75ffc1", cantor: "#ffe995", arcanist: "#88ccff", alchemist: "#a4f768",
  };

  function flare(ctx, x, y, radius, color) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, color + "a8");
    glow.addColorStop(1, color + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  // A two-tone crystal, tapered quill or spark, pointing along the local X axis.
  function shard(ctx, x, y, angle, length, width, edge, core) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.moveTo(length, 0); ctx.lineTo(-length * .5, width);
    ctx.lineTo(-length, 0); ctx.lineTo(-length * .5, -width);
    ctx.fill();
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(length, 0); ctx.lineTo(-length * .5, -width); ctx.lineTo(-length, 0);
    ctx.fill();
    ctx.restore();
  }

  function sweep(ctx, x, y, angle, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.quadraticCurveTo(0, radius * .88, radius, 0);
    ctx.quadraticCurveTo(0, radius * .48, -radius, 0);
    ctx.fill();
    ctx.restore();
  }

  function flame(ctx, x, y, angle, length, edge, core) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (const color of [edge, core]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-length * .17, length * .09);
      ctx.quadraticCurveTo(-length * .38, -length * .32, 0, -length);
      ctx.quadraticCurveTo(0, -length * .62, length * .21, -length * .37);
      ctx.quadraticCurveTo(length * .39, length * .16, -length * .17, length * .09);
      ctx.fill();
      length *= .61;
    }
    ctx.restore();
  }

  function bossImpact(ctx, cue, dt, size, family, edge, core) {
    const t = dt / 316;
    const expand = 1 - (1 - t) ** 3;
    const radius = size * (.48 + .69 * expand);
    const move = cue.bossMove;
    const miss = cue.evaded;
    ctx.globalAlpha = (1 - t) * (miss ? .76 : .95);
    if (miss) {
      // The pen splits in mid-air above a hero who escaped the edit.
      flare(ctx, 0, 0, radius * .9, "#83ffe7");
      for (const side of [-1, 1]) {
        shard(ctx, side * radius * .48, -radius * .22, .87 * side, size * .44, size * .12, edge, "#a7fff9");
      }
      sweep(ctx, 0, -radius * .14, 0, radius * .87, "#a7fff9");
      return;
    }
    if (cue.blocked) sweep(ctx, radius * .59, 0, -Math.PI / 2, radius * 1.08, "#73f8ff");
    if (!cue.damage) return;
    flare(ctx, 0, 0, radius, core);
    if (family === "wind") {
      if (move === "talon-dive") {
        for (const i of [-1, 0, 1]) sweep(ctx, size * .22 * i, -size * .23, -1.05, radius, i ? edge : core);
      } else {
        sweep(ctx, 0, -radius * .31, -.18, radius * 1.27, core);
        sweep(ctx, 0, radius * .03, -.24, radius, edge);
      }
    } else if (family === "ice") {
      if (move === "toll-of-winter") {
        ctx.strokeStyle = core;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      const count = move === "rime-hammer" ? 1 : 2;
      for (let i = -count; i <= count; i++) {
        const length = radius * (count === 1 ? .83 - .34 * Math.abs(i) : .62 - .095 * Math.abs(i));
        shard(ctx, size * .32 * i, size * .88 - length, i * .26 - Math.PI / 2, length, size * .145, edge, core);
      }
    } else if (family === "gold") {
      if (move === "tail-lash") {
        sweep(ctx, 0, -radius * .47, -.26, radius * 1.35, core);
      } else {
        for (const side of [-1, 1]) {
          sweep(ctx, 0, side * radius * .3, side < 0 ? Math.PI : 0, radius * .85, edge);
          for (const i of [-1, 1]) shard(ctx, i * radius * .45, side * radius * .42, -side * 1.57, radius * .29, size * .15, edge, core);
        }
      }
    } else if (family === "ink") {
      // A dark stroke edged in violet stays legible on the Archive's stars.
      for (const angle of move === "final-edit" ? [-.57, .57] : [move === "ink-rain" ? -1.24 : -.16]) {
        shard(ctx, 0, 0, angle, radius * 1.2, size * .22, core, core);
        shard(ctx, 0, 0, angle, radius * 1.12, size * .16, edge, edge);
      }
    }
    const count = cue.charged ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const a = (i + .25) * Math.PI * 2 / count;
      const r = radius * (.65 + i % 3 * .28);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r + size * t * (family === "fire" ? -1.5 : t * .42);
      if (family === "fire") {
        flame(ctx, x, y + size * .3, .33 * Math.cos(a), size * (.34 + .16 * (i % 3)), edge, core);
      } else if (family === "ink" || family === "gold") {
        ctx.fillStyle = i % 3 ? edge : core;
        ctx.beginPath(); ctx.arc(x, y, size * (.04 + .027 * (i % 3)), 0, Math.PI * 2); ctx.fill();
      } else {
        shard(ctx, x, y, a, size * .14, size * .044, edge, core);
      }
    }
  }

  function drawBossCue(ctx, from, to, cue, dt) {
    const [family, edge, core] = bossMoves[cue.bossMove];
    const size = Math.max(23, Math.min(69, to.h * (cue.charged ? .42 : .34)));
    const x = to.x + (cue.evaded ? size * .48 : 0);
    const y = to.y - (cue.evaded ? to.h * .48 : 0);
    const sx = from.x - from.h * .24;
    const sy = from.y + from.h * (family === "gold" ? .23 : family === "ice" ? .13 : -.11);
    ctx.save();
    if (cue.intercept) {
      if (dt >= 0) {
        ctx.globalAlpha = 1 - dt / 316;
        sweep(ctx, x + size * .69, y, -Math.PI / 2, size, "#73f8ff");
      }
      ctx.restore();
      return;
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (dt < 35) {
      const u = unit(1 + dt / 180);
      const start = Math.max(0, u - (cue.charged ? .41 : .29));
      const arc = Math.min(102, Math.abs(x - sx) * .14);
      const lift = cue.bossMove === "cold-front" ? -arc * .3
        : cue.bossMove === "ink-rain" ? arc * 1.48 : family === "wind" ? arc * .35 : arc;
      const point = p => [sx + (x - sx) * p, sy + (y - sy) * p - 4 * p * (1 - p) * lift];
      const [px, py] = point(u);
      const [tx, ty] = point(start);
      const angle = Math.atan2(y - sy - 4 * (1 - 2 * u) * lift, x - sx);
      const trail = ctx.createLinearGradient(tx, ty, px, py);
      trail.addColorStop(0, edge + "00");
      trail.addColorStop(.7, edge);
      trail.addColorStop(1, core);
      ctx.globalAlpha = ease(u * 5) * (1 - unit(dt / 35));
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      const [mx, my] = point((u + start) / 2);
      ctx.quadraticCurveTo(mx, 2 * my - (ty + py) / 2, px, py);
      if (family === "gold" || family === "ink") {
        ctx.strokeStyle = family === "gold" ? "#5a260e9a" : "#bd62f88c";
        ctx.lineWidth = size * .215;
        ctx.stroke();
      }
      ctx.strokeStyle = trail;
      ctx.lineWidth = size * (family === "fire" ? .245 : .145);
      ctx.stroke();
      flare(ctx, px, py, size * .71, family === "ink" ? core : edge);
      if (family === "wind") {
        sweep(ctx, px, py, angle - Math.PI / 2, size * .66, core);
      } else if (cue.bossMove === "toll-of-winter") {
        for (const offset of [0, .25]) sweep(ctx, px + offset * size, py, angle - Math.PI / 2, size * .62, core);
      } else if (family === "ice" || family === "ink") {
        shard(ctx, px, py, angle, size * .49, size * .16, edge, core);
        if (family === "ink") {
          for (const i of [1, 2, 3]) {
            const [dx, dy] = point(u - (u - start) * i / 4);
            shard(ctx, dx, dy + i * size * .084, 1.57, size * .15, size * .075, edge, core);
          }
        }
      } else if (family === "fire") {
        for (const i of [-1, 1, 0]) {
          flame(ctx, px, py + i * size * .1, angle - Math.PI / 2 + i * .25, size * (i ? .8 : 1.2), edge, core);
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const [dx, dy] = point(u - (u - start) * i / 6);
          const offset = Math.sin(28 * u + i * 2) * size * i * .052;
          ctx.fillStyle = i % 2 ? edge : core;
          ctx.beginPath(); ctx.arc(dx, dy + offset, size * (.174 - i * .027), 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (dt >= 0) {
      if (cue.siphon && !cue.blocked && cue.damage) {
        // Gold flows back along a lower arc only when armor was stolen.
        for (let i = 0; i < 6; i++) {
          const u = unit((dt - i * 14) / 240);
          ctx.globalAlpha = Math.sin(Math.PI * u);
          const bx = x + (sx - x) * u;
          const by = y + (sy - y) * u + size * 3 * u * (1 - u);
          shard(ctx, bx, by, .07 * i, size * .17, size * .093, edge, core);
        }
      }
      ctx.translate(x, y);
      bossImpact(ctx, cue, dt, size, family, edge, core);
    }
    ctx.restore();
  }

  function drawCues(ctx, positions, cues, age) {
    for (const cue of cues) {
      const { source, target, hostile, at, skill, gain, damage } = cue;
      const dt = age - at;
      if (dt < (cue.bossMove ? -180 : -136) || dt > 316) continue;
      const from = positions.get(source);
      const to = positions.get(target);
      if (!to) continue;
      if (cue.bossMove && from && !gain) {
        drawBossCue(ctx, from, to, cue, dt);
        continue;
      }
      const spec = source === "arcanist" && getSpecialization(source).id;
      const color = cue.siphon ? "#ffc442" : gain ? ({ heal: "#71ffac", ward: "#6de6ff", rally: "#ffdf68" })[gain]
        : hostile ? "#ff795d" : spec === "ember" ? "#ff9a49" : tints[source] || "#db85ff";
      const size = Math.max(16, Math.min(64, to.h * (skill ? 0.4 : 0.29)));
      const ranged = !hostile && ["arcanist", "ranger", "medic", "cantor", "alchemist"].includes(source);
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = "lighter";
      if (from && !gain && dt < 30) {
        const t = unit(1 + dt / 136);
        const dir = hostile ? -1 : 1;
        const start = from.x + dir * from.h * 0.22;
        const reach = to.x - start;
        const arc = Math.min(94, Math.abs(reach) * (source === "alchemist" ? 0.18 : 0.05));
        const point = u => [start + reach * u, from.y + (to.y - from.y) * u - arc * 4 * u * (1 - u)];
        const [x, y] = point(t);
        const [tailX, tailY] = point(Math.max(0, t - (ranged ? 0.2 : 0.1)));
        const trail = ctx.createLinearGradient(tailX, tailY, x, y);
        trail.addColorStop(0, color + "00");
        trail.addColorStop(1, color);
        ctx.globalAlpha = ranged ? 0.88 : 0.42;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(x, y);
        ctx.strokeStyle = trail;
        ctx.lineWidth = skill ? 5 : 3;
        ctx.stroke();
        if (ranged) {
          ctx.fillStyle = color;
          if (source === "ranger") {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.atan2(y - tailY, x - tailX));
            ctx.beginPath();
            ctx.moveTo(7, 0); ctx.lineTo(-7, 5); ctx.lineTo(-7, -5); ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else {
            ctx.beginPath(); ctx.arc(x, y, skill ? 9 : 5, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      if (dt >= 0) {
        const t = dt / 316;
        const spread = 1 - (1 - t) ** 3;
        ctx.translate(to.x, to.y);
        ctx.globalAlpha = (1 - t) * 0.88;
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        if (gain) {
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, to.h * (0.33 - t * 0.58), size * 1.16, size * 0.33, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (damage && !ranged && source) {
          ctx.rotate((hostile ? -1 : 1) * (0.41 + t * 0.9));
          ctx.beginPath();
          ctx.moveTo(-size, size);
          ctx.quadraticCurveTo(size * 0.25, size * 0.48, size, -size);
          ctx.quadraticCurveTo(size * 0.08, size * 0.16, -size, size);
          ctx.fill();
        }
        const count = skill ? 11 : 7;
        for (let i = 0; i < count; i++) {
          const angle = i * 6.283 / count + at;
          const radius = size * (0.8 + i % 3 * 0.3) * spread;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius + size * t * (gain ? -1.3 : t * 0.56);
          const r = Math.max(1, (skill ? 3.2 : 2.4) * (1 - t));
          ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
          if (gain === "heal") {
            ctx.fillRect(x - r * 2.6, y - r, r * 5.2, r * 2);
            ctx.fillRect(x - r, y - r * 2.6, r * 2, r * 5.2);
          }
        }
      }
      ctx.restore();
    }
  }
  return { clear, travel, beginRound, read, place, poseFor };
})();
