// Harbor League — brains for everyone the player does not control:
// supporting runs, pressing, tackling and goalkeeping.
// Decisions only; movement and the ball live in world.js.
import { PITCH, TUNING, clamp, distance } from './config.js';
import { pitchBounds, nearestToBall, passBall, shootBall, giveBallTo, looseBall } from './world.js';

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const sp = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 8);
  p.vy += ((dy / d) * sp - p.vy) * Math.min(1, dt * 8);
}

function attackDirection(teamKey) {
  return teamKey === 'home' ? 1 : -1;
}

function goalTarget(teamKey) {
  const b = pitchBounds();
  const x = teamKey === 'home' ? b.right + 10 : b.left - 10;
  return { x, y: b.top + PITCH.height / 2 };
}

function bestPassTarget(state, from) {
  const dir = attackDirection(from.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== from.team || mate === from || mate.role === 'keeper') continue;
    const forward = (mate.x - from.x) * dir;
    const d = distance(from.x, from.y, mate.x, mate.y);
    let score = forward * 0.8 - d * 0.25;
    // Prefer a mate with space: penalise nearby opponents.
    for (const opp of state.players) {
      if (opp.team === from.team) continue;
      const od = distance(mate.x, mate.y, opp.x, opp.y);
      if (od < 90) score -= (90 - od) * 0.6;
    }
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function decideCarrier(state, p, dt, audio) {
  const target = goalTarget(p.team);
  const distGoal = distance(p.x, p.y, target.x, target.y);
  const dir = attackDirection(p.team);
  // Shoot when close and roughly in front of goal.
  if (distGoal < 260 && Math.abs(p.y - target.y) < 130) {
    const aimY = target.y + (Math.random() * 90 - 45);
    shootBall(state, p, 0.6 + Math.random() * 0.4, target.x, aimY);
    audio.kick(0.9);
    return;
  }
  // Pass when pressed or when a mate is clearly better placed.
  let nearestOpp = Infinity;
  for (const opp of state.players) {
    if (opp.team !== p.team) nearestOpp = Math.min(nearestOpp, distance(p.x, p.y, opp.x, opp.y));
  }
  const mate = bestPassTarget(state, p);
  if (mate && (nearestOpp < 55 || (mate.x - p.x) * dir > 120)) {
    passBall(state, p, mate);
    audio.pass();
    return;
  }
  // Otherwise dribble upfield, veering away from the nearest opponent.
  let tx = p.x + dir * 160;
  let ty = p.y;
  for (const opp of state.players) {
    if (opp.team === p.team) continue;
    if (distance(p.x, p.y, opp.x, opp.y) < 70) ty += p.y < opp.y ? -60 : 60;
  }
  const b = pitchBounds();
  moveToward(p, clamp(tx, b.left, b.right), clamp(ty, b.top, b.bottom), TUNING.walkSpeed * 0.92, dt);
}

function decideKeeper(state, p, dt) {
  const b = pitchBounds();
  const ownGoalX = p.team === 'home' ? b.left + 6 : b.right - 6;
  const cy = b.top + PITCH.height / 2;
  // Stay on the goal line, shadowing the ball's height.
  const ty = clamp(cy + (state.ball.y - cy) * 0.55, cy - 62, cy + 62);
  moveToward(p, ownGoalX, ty, TUNING.walkSpeed * 0.9, dt);
  // Dive at a loose ball that comes close.
  if (!state.ball.owner && distance(p.x, p.y, state.ball.x, state.ball.y) < TUNING.keeperReach + 14) {
    moveToward(p, state.ball.x, state.ball.y, TUNING.sprintSpeed, dt);
  }
}

function decideSupport(state, p, dt, isControlled) {
  if (isControlled) return; // the human drives this one (main.js moves it)
  const b = pitchBounds();
  const ball = state.ball;
  const myTeamHasBall = ball.lastTouch === p.team && (ball.owner ? ball.owner.team === p.team : false);
  const dir = attackDirection(p.team);
  if (myTeamHasBall) {
    // Spread out ahead of the ball to offer a passing lane.
    const tx = clamp(p.homeX + dir * 90, b.left + 30, b.right - 30);
    const ty = clamp(p.homeY + (ball.y - (b.top + PITCH.height / 2)) * 0.25, b.top + 20, b.bottom - 20);
    moveToward(p, tx, ty, TUNING.walkSpeed * 0.75, dt);
  } else {
    // Press: the nearest outfielder closes down, the rest hold shape.
    const presser = nearestToBall(state, p.team, true);
    if (presser === p) {
      moveToward(p, ball.x, ball.y, TUNING.sprintSpeed * 0.92, dt);
    } else {
      const tx = clamp(p.homeX + (ball.x - (b.left + PITCH.width / 2)) * 0.25, b.left + 20, b.right - 20);
      const ty = clamp(p.homeY + (ball.y - (b.top + PITCH.height / 2)) * 0.3, b.top + 20, b.bottom - 20);
      moveToward(p, tx, ty, TUNING.walkSpeed * 0.7, dt);
    }
  }
}

export function tryTackle(state, p, audio) {
  // A defender next to the carrier can win the ball outright.
  if (!state.ball.owner || state.ball.owner.team === p.team) return;
  if (p.kickCooldown > 0) return;
  const carrier = state.ball.owner;
  if (distance(p.x, p.y, carrier.x, carrier.y) < TUNING.tackleRadius) {
    if (Math.random() < TUNING.stealChance) {
      looseBall(state);
      state.ball.vx = (Math.random() - 0.5) * 160;
      state.ball.vy = (Math.random() - 0.5) * 160;
      giveBallTo(state, p);
      p.kickCooldown = 0.6;
      carrier.kickCooldown = 0.6;
      audio.pass();
    } else {
      p.kickCooldown = 0.5;
    }
  }
}

export function stepAI(state, dt, audio) {
  for (const p of state.players) {
    if (p.controlled) continue;
    if (p.role === 'keeper') { decideKeeper(state, p, dt); continue; }
    if (state.ball.owner === p) { decideCarrier(state, p, dt, audio); continue; }
    decideSupport(state, p, dt, false);
    tryTackle(state, p, audio);
  }
}
