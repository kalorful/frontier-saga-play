// References here are definitions, never transient target lists from a save.
// Each phase repeats a pair. The first move of phase II always comes next
// after crossing the threshold, even when the trigger was an ongoing effect.
const bossPatterns = (() => {
  const dive = { name: "Talon Dive", scale: 1.2, aim: "rear" };
  const front = { name: "Cold Front", scale: .70, aim: "first two" };
  const lash = { name: "Tail Lash", scale: .62, aim: "last two" };
  const rain = { name: "Ink Rain", scale: .38, aim: "everyone" };
  return {
    "wyvern-guardian": {
      moves: [
        [dive, { name: "Wing Sweep", scale: .65, aim: "front and rear" }],
        [{ name: "Skyfire", scale: .42, aim: "everyone" }, dive],
      ],
      counter: "Exposure or Weakened halves the attack",
      cue: "Expose or Weaken it",
      advice: "Expose or Weaken the Guardian before it attacks. Either effect halves the hit, even during Skyfire.",
      status: ["vulnerable", "weakened"],
    },
    "rimebound-castellan": {
      moves: [
        [{ name: "Rime Hammer", scale: 1.25, aim: "front" }, front],
        [{ name: "Toll of Winter", scale: .46, aim: "everyone", drain: 12 }, front],
      ],
      counter: "Guard halves each hit",
      cue: "Guard halves it",
      advice: "Even 1 Guard at impact halves the hit and prevents the Toll’s 12 Energy drain. Barrier absorbs damage but cannot stop the drain.",
      shield: true,
    },
    "gilded-devourer": {
      moves: [
        [{ name: "Golden Bite", scale: 1.08, aim: "most injured", siphon: true, cue: "Poison or Bleed it" }, lash],
        [{ name: "Noon Feast", scale: .72, aim: "two most injured", siphon: true, cue: "Poison or Bleed it" }, lash],
      ],
      counter: "Poison or Bleed stops feeding and cuts damage 35%",
      advice: "Bite and Feast restore HP equal to HP lost by the victims, up to 4% of the boss’s maximum per move. Poison or Bleed before impact stops the heal and cuts the hit by 35%. Barrier and Guard also limit HP loss.",
      status: ["poison", "bleed"],
    },
    "unwritten-king": {
      moves: [
        [{ name: "Redaction", scale: 1.15, aim: "highest Energy", drain: 24, cue: "Use a skill first to dodge" }, rain],
        [{ name: "Final Edit", scale: .72, aim: "two highest Energy", drain: 24, cue: "Use a skill first to dodge" }, rain],
      ],
      counter: "Using a skill before the King acts dodges the hit and 24 Energy drain",
      advice: "To evade Redaction or Final Edit, the marked hero must use a skill before the King acts. Check initiative before giving orders. Critical basic attacks still count as basics. Ink Rain hits everyone.",
    },
  };
})();

function bossTargets(aim, party) {
  const living = party.filter(hero => hero.hp > 0);
  // Array.sort is stable, so ties go to the earlier slot. Never sort the roster.
  switch (aim) {
    case "front": return living.slice(0, 1);
    case "rear": return living.slice(-1);
    case "front and rear": return living.filter((_, i) => i === 0 || i === living.length - 1);
    case "first two": return living.slice(0, 2);
    case "last two": return living.slice(-2);
    case "highest Energy":
    case "two highest Energy":
      return living.sort((a,b) => b.energy - a.energy).slice(0, aim === "highest Energy" ? 1 : 2);
    case "most injured":
    case "two most injured":
      return living.sort((a,b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, aim === "most injured" ? 1 : 2);
    default: return living;
  }
}

const bossTargetLabels = {
  "front": "the first hero", "rear": "the last hero", "front and rear": "the first and last heroes",
  "first two": "the first two heroes", "last two": "the last two heroes",
  "highest Energy": "the hero with the most Energy", "two highest Energy": "the two heroes with the most Energy",
  "most injured": "the hero with the lowest HP percentage",
  "two most injured": "the two heroes with the lowest HP percentages", "everyone": "all standing heroes",
};

function planBossMove(enemy, party) {
  const pattern = enemy?.boss && bossPatterns[enemy.id];
  if (!pattern) return null;
  const phase = enemy.phaseTriggered ? 1 : 0;
  const step = enemy.patternStep === 1 ? 1 : 0;
  const pair = pattern.moves[phase];
  const move = pair[step];
  const rule = move.siphon || move.drain || pattern.shield || enemy.id === "wyvern-guardian";
  const hint = rule ? pattern.counter : "Barrier and Guard protect HP. Weakened reduces damage";
  const conditioned = pattern.status?.some(id => getStatus(enemy.statuses, id)) || false;
  return {
    enemy, pattern, move, phase, step, conditioned, next: pair[1 - step],
    targets: bossTargets(move.aim, party),
    hint: move.drain && pattern.shield ? "Guard halves damage and stops Energy loss" : hint,
  };
}

// Resolve status expiry in the player's favor. A debuff that ticked at the
// opening of this round still counts. A newly applied one counts immediately.
function bossCounter(plan, target, skills = []) {
  const { enemy, pattern, move } = plan;
  if (pattern.shield) return target.shield > 0 ? "shield" : "";
  if (move.drain) return skills.some(s => s.actorId === target.id && s.label !== "Critical") ? "evade" : "";
  if (plan.conditioned || pattern.status?.some(id => getStatus(enemy.statuses, id))) {
    if (move.siphon) return "poisoned";
    if (enemy.id === "wyvern-guardian") return "grounded";
  }
  return "";
}

function bossHit(plan, target, attack, counter, run, player) {
  if (counter === "evade") return 0;
  const factor = counter === "poisoned" ? .65 : counter ? .5 : 1;
  return patrolStrikeDamage(plan.enemy, attack, getPatrolArmor(target, run, player), run, plan.move.scale * factor);
}

function previewBossMove(plan, ceiling, run, player) {
  const { enemy, phase, move, targets, next, hint } = plan;
  // A few words for the forecast button on short screens. The full counter is one tap away.
  const cue = move.cue || plan.pattern.cue || "Guard and Barrier help";
  const hits = targets.map(target => {
    const counter = bossCounter(plan, target, run.partialRound ? run.lastCombatReport?.skills : []);
    const max = bossHit(plan, target, ceiling, counter, run, player);
    const min = bossHit(plan, target, enemy.attack[0], counter, run, player);
    return { id: target.id, name: target.name, min, max, counter };
  });
  if (!move.drain || plan.pattern.shield) return { phase, move, cue, hits, hint, next, id: enemy.id };
  // Only a hero who acts before the boss can still dodge. Ties favor heroes.
  const late = targets.filter((target, i) => hits[i].counter !== "evade" && !target.casting &&
    (hasActed(run, target) || initiativeOf(target) < initiativeOf(enemy)));
  if (!late.length) return { phase, move, cue, hits, hint, next, id: enemy.id };
  const names = late.map(target => target.name).join(" and ");
  const slow = `${names} act${late.length === 1 ? "s" : ""} too late to dodge`;
  const quick = targets.filter(target => !late.includes(target)).map(target => target.name).join(" and ");
  return { phase, move, cue: quick ? `${quick}: use a skill first` : "Too slow to dodge", hits,
    hint: `${slow}. ${quick ? `${quick} can dodge by using a skill first` : "Guard and Barrier still soften the hit"}`, next, id: enemy.id };
}

function resolveBossMove(plan, party, report) {
  const { enemy, pattern, move, phase, step } = plan;
  const { run, player } = app.state;
  const charged = isPatrolStrikeCharged(enemy);
  const evaded = [];
  // Snapshot group defenses once. Redirecting damage to an Oathguard must
  // not erase the protection they had when this simultaneous volley began.
  const hits = plan.targets.filter(target => party.includes(target) && target.hp > 0)
    .map(target => ({ target, counter: bossCounter(plan, target, report.skills) }));
  const attack = randomBetween(enemy.attack[0], enemy.attack[1]);
  let hpLost = 0;
  let drained = 0;
  for (const { target, counter } of hits) {
    if (counter === "evade") {
      evaded.push(target.id);
      continue;
    }
    const hp = target.hp;
    hitPatrolHero(target, party, report, bossHit(plan, target, attack, counter, run, player));
    hpLost += hp - target.hp;
    if (move.drain && !counter && target.hp > 0) {
      const taken = Math.min(move.drain, target.energy);
      target.energy -= taken;
      drained += taken;
    }
  }
  const stopped = hits.filter(hit => hit.counter).length;
  const notes = [];
  if (move.siphon && stopped) notes.push("feeding blocked");
  else if (move.siphon) {
    const heal = Math.min(hpLost, Math.floor(enemy.maxHp * .04), enemy.maxHp - enemy.hp);
    enemy.hp += heal;
    notes.push(heal ? `boss healed ${heal}` : "no HP stolen");
  } else if (evaded.length) notes.push(`${evaded.length} dodged`);
  else if (pattern.shield && stopped) notes.push(`${stopped} protected by Guard`);
  else if (stopped) notes.push("grounded");
  if (drained) notes.push(`−${drained} Energy`);
  report.skills.push({ actorId: enemy.combatId, label: move.name, charged, evaded, targets: hits.map(hit => hit.target.id) });
  report.bossResult = [move.name, ...notes].join(" · ");
  enemy.patternStep = Number(Boolean(enemy.phaseTriggered)) === phase ? 1 - step : 0;
  finishHostileAction(enemy);
}

function bossPatternNotes(enemy) {
  const pattern = bossPatterns[enemy.id];
  const line = (phase) => pattern.moves[phase].map(move => `${move.name} (${move.aim})`).join(" → ");
  return `<p><b>I</b> ${line(0)}</p><p><b>II · ${escapeHtml(enemy.phase.name)}</b> ${line(1)}</p>
    <p>${pattern.advice}</p>`;
}
