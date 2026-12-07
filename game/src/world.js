// Harbor League — the match world: pitch, teams, ball and physics.
// No drawing here (see render.js) and no decisions (see ai.js);
// this file owns positions, velocity, goals and kick-offs.
import { PITCH, GOAL, TEAMS, FORMATIONS, TUNING, PLAYER_RADIUS, BALL_RADIUS, MATCH_SECONDS, clamp, distance } from './config.js';

export function pitchBounds() {
  return {
    left: PITCH.margin,
    right: PITCH.margin + PITCH.width,
    top: PITCH.margin,
    bottom: PITCH.margin + PITCH.height,
  };
}

export function createPlayer(teamKey, index, formation) {
  const b = pitchBounds();
  const team = TEAMS[teamKey];
  return {
    team: teamKey,
    number: index + 1,
    role: formation.role,
    homeX: b.left + formation.x * PITCH.width,
    homeY: b.top + formation.y * PITCH.height,
    x: b.left + formation.x * PITCH.width,
    y: b.top + formation.y * PITCH.height,
    vx: 0, vy: 0,
    stamina: 100,
    sprinting: false,
    controlled: false,
    hasBall: false,
    kickCooldown: 0,
  };
}

export function createMatch() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    FORMATIONS[teamKey].forEach((slot, i) => players.push(createPlayer(teamKey, i, slot)));
  }
  const state = {
    players,
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home' },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseTimer: 0,
    goalScorer: null,
    goalTeam: null,
    controlledIndex: 3, // a home midfielder starts on the ball
    shootCharge: 0,
    crowdExcite: 0,
    events: [],
  };
  resetKickoff(state, 'home');
  return state;
}

export function resetKickoff(state, possessingTeam) {
  const b = pitchBounds();
  for (const p of state.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
    p.hasBall = false; p.kickCooldown = 0; p.stamina = Math.max(p.stamina, 60);
  }
  const taker = state.players.find((p) => p.team === possessingTeam && p.role === 'midfield');
  const cx = b.left + PITCH.width / 2;
  const cy = b.top + PITCH.height / 2;
  state.ball.x = cx; state.ball.y = cy + 8;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.owner = taker || null;
  state.ball.lastTouch = possessingTeam;
  if (taker) { taker.hasBall = true; taker.x = cx; taker.y = cy + 26; }
  if (possessingTeam === 'home') {
    state.controlledIndex = state.players.indexOf(taker);
  }
  state.phase = 'kickoff';
  state.phaseTimer = 1.2;
}

export function nearestToBall(state, teamKey, excludeKeeper = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== teamKey) continue;
    if (excludeKeeper && p.role === 'keeper') continue;
    const d = distance(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function giveBallTo(state, player) {
  if (state.ball.owner) state.ball.owner.hasBall = false;
  state.ball.owner = player;
  player.hasBall = true;
  state.ball.lastTouch = player.team;
}

export function looseBall(state) {
  if (state.ball.owner) state.ball.owner.hasBall = false;
  state.ball.owner = null;
}

export function passBall(state, from, target) {
  if (!target || target === from) return false;
  const leadX = target.x + (target.vx || 0) * TUNING.passLead;
  const leadY = target.y + (target.vy || 0) * TUNING.passLead;
  const dx = leadX - state.ball.x;
  const dy = leadY - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  looseBall(state);
  state.ball.vx = (dx / d) * TUNING.passSpeed;
  state.ball.vy = (dy / d) * TUNING.passSpeed;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.lastTouch = from.team;
  state.ball.passTarget = target;
  return true;
}

export function shootBall(state, from, charge, aimX, aimY) {
  const power = 0.45 + 0.55 * clamp(charge, 0, 1);
  const dx = aimX - state.ball.x;
  const dy = aimY - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  looseBall(state);
  state.ball.vx = (dx / d) * TUNING.shootSpeed * power;
  state.ball.vy = (dy / d) * TUNING.shootSpeed * power;
  state.ball.z = 2;
  state.ball.vz = TUNING.shootLift * power;
  state.ball.lastTouch = from.team;
  state.ball.passTarget = null;
  state.ball.shot = true;
  return power;
}

export function stepBall(state, dt) {
  const ball = state.ball;
  const b = pitchBounds();
  if (ball.owner) {
    ball.x = ball.owner.x;
    ball.y = ball.owner.y - 4;
    ball.z = 0;
    ball.vx = 0; ball.vy = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(TUNING.ballFriction, dt * 60);
  ball.vy *= Math.pow(TUNING.ballFriction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < TUNING.ballStop) { ball.vx = 0; ball.vy = 0; }
  // Ball height: a shot rises, then falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; ball.shot = false; }
  }
  // Goal mouths let the ball travel into the net; checkGoal() scores it.
  const goalTop = b.top + (PITCH.height - GOAL.mouth) / 2;
  const goalBottom = b.top + (PITCH.height + GOAL.mouth) / 2;
  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  // Walls: bounce off the touchlines, but let the ball enter the goal mouth.
  if (ball.x < b.left) {
    if (!inMouth || ball.x < b.left - GOAL.depth) { ball.x = b.left; ball.vx = Math.abs(ball.vx) * 0.55; }
  }
  if (ball.x > b.right) {
    if (!inMouth || ball.x > b.right + GOAL.depth) { ball.x = b.right; ball.vx = -Math.abs(ball.vx) * 0.55; }
  }
  if (ball.y < b.top) { ball.y = b.top; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > b.bottom) { ball.y = b.bottom; ball.vy = -Math.abs(ball.vy) * 0.55; }
  return null;
}

// A goal on the left is scored AGAINST the home team (their keeper
// guards it), so the away side scores; mirrored on the right.
export function goalScorerFor(side) {
  return side === 'left' ? 'away' : 'home';
}

export function stepPlayerPhysics(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(TUNING.friction, dt * 60);
  p.vy *= Math.pow(TUNING.friction, dt * 60);
  const b = pitchBounds();
  p.x = clamp(p.x, b.left - GOAL.depth - 4, b.right + GOAL.depth + 4);
  p.y = clamp(p.y, b.top - 6, b.bottom + 6);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
}

export function tryPickup(state) {
  // A loose ball is trapped by the first player close enough.
  if (state.ball.owner || state.ball.z > 26) return null;
  for (const p of state.players) {
    if (p.kickCooldown > 0) continue;
    if (distance(p.x, p.y, state.ball.x, state.ball.y) < PLAYER_RADIUS + BALL_RADIUS + 6) {
      // A fast shot can only be caught by a keeper inside his box.
      const speed = Math.hypot(state.ball.vx, state.ball.vy);
      if (state.ball.shot && speed > 380 && p.role !== 'keeper') continue;
      giveBallTo(state, p);
      state.ball.vx = 0; state.ball.vy = 0;
      state.ball.passTarget = null;
      return p;
    }
  }
  return null;
}

export function checkGoal(state) {
  const ball = state.ball;
  const b = pitchBounds();
  const goalTop = b.top + (PITCH.height - GOAL.mouth) / 2;
  const goalBottom = b.top + (PITCH.height + GOAL.mouth) / 2;
  if (ball.y < goalTop || ball.y > goalBottom || ball.owner) return null;
  if (ball.x <= b.left - GOAL.depth) return 'away';
  if (ball.x >= b.right + GOAL.depth) return 'home';
  return null;
}
