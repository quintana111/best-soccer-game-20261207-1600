// Harbor League — everything drawn on the canvas: the marked pitch,
// the crowd ring, the players, the ball, the HUD and the banners.
// Pure drawing from match state; no game logic lives here.
import { PITCH, GOAL, TEAMS, CROWD, PLAYER_RADIUS, BALL_RADIUS, clamp } from './config.js';
import { pitchBounds } from './world.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];

function crowdDots(seed) {
  // Deterministic pseudo-random dots so the crowd never flickers.
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function drawPitch(ctx, state, time) {
  const b = pitchBounds();
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = '#0b3d2e';
  ctx.fillRect(0, 0, W, H);

  // Crowd ring: dots in the stands around the pitch.
  const rnd = crowdDots(12345);
  const excite = state.crowdExcite;
  for (let y = 6; y < b.top - 8; y += CROWD.gap) {
    for (let x = 8; x < W - 8; x += CROWD.gap) {
      const r = rnd();
      const jump = excite > 0.4 && r > 0.72 ? Math.sin(time * 14 + x * 0.05) * 4 : 0;
      ctx.fillStyle = CROWD_COLORS[Math.floor(r * CROWD_COLORS.length)];
      ctx.beginPath();
      ctx.arc(x, y + jump, CROWD.dot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let y = b.bottom + 14; y < H - 26; y += CROWD.gap) {
    for (let x = 8; x < W - 8; x += CROWD.gap) {
      const r = rnd();
      const jump = excite > 0.4 && r > 0.72 ? Math.sin(time * 14 + x * 0.05) * 4 : 0;
      ctx.fillStyle = CROWD_COLORS[Math.floor(r * CROWD_COLORS.length)];
      ctx.beginPath();
      ctx.arc(x, y + jump, CROWD.dot, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Grass with mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#15803d' : '#16a34a';
    ctx.fillRect(b.left + (i * PITCH.width) / stripes, b.top, PITCH.width / stripes, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(b.left, b.top, PITCH.width, PITCH.height);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(b.left + PITCH.width / 2, b.top);
  ctx.lineTo(b.left + PITCH.width / 2, b.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.left + PITCH.width / 2, b.top + PITCH.height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(b.left + PITCH.width / 2, b.top + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, arcs and corner arcs.
  const boxW = 130, boxH = 300, sixW = 56, sixH = 170;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? b.left : b.right - boxW;
    const sx = side === 0 ? b.left : b.right - sixW;
    ctx.strokeRect(x0, b.top + (PITCH.height - boxH) / 2, boxW, boxH);
    ctx.strokeRect(sx, b.top + (PITCH.height - sixH) / 2, sixW, sixH);
    const px = side === 0 ? b.left + boxW : b.right - boxW;
    const cy = b.top + PITCH.height / 2;
    ctx.beginPath();
    ctx.arc(px, cy, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(side === 0 ? b.left + 92 : b.right - 92, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const cy2 of [b.top, b.bottom]) {
      ctx.beginPath();
      ctx.arc(side === 0 ? b.left : b.right, cy2, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
  // Goals: white frames jutting out of each end.
  const goalTop = b.top + (PITCH.height - GOAL.mouth) / 2;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.strokeRect(b.left - GOAL.depth, goalTop, GOAL.depth, GOAL.mouth);
  ctx.strokeRect(b.right, goalTop, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(248,250,252,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(b.left - GOAL.depth + (i * GOAL.depth) / 4, goalTop);
    ctx.lineTo(b.left - GOAL.depth + (i * GOAL.depth) / 4, goalTop + GOAL.mouth);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.right + (i * GOAL.depth) / 4, goalTop);
    ctx.lineTo(b.right + (i * GOAL.depth) / 4, goalTop + GOAL.mouth);
    ctx.stroke();
  }
}

export function drawPlayers(ctx, state, time) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Controlled player: bright ring + arrow so the eye finds them.
    if (p.controlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 20);
      ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 10);
      ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 10);
      ctx.closePath();
      ctx.fill();
    }
    // Shadow, then the shirt disc with number.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = team.number;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    if (p.role === 'keeper') {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER_RADIUS - 8);
    }
  }
}

export function drawBall(ctx, state) {
  const ball = state.ball;
  const lift = ball.z || 0;
  // Ground shadow shrinks as the ball rises.
  const shadowScale = clamp(1 - lift / 160, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_RADIUS * shadowScale + 2, 4 * shadowScale + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, by + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Speed trail so the ball reads at pace.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x, by);
    ctx.lineTo(ball.x - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.stroke();
  }
}

export function drawHUD(ctx, state, controlled) {
  const W = ctx.canvas.width;
  // Scoreboard pill, top centre: teams + score on row one, clock below.
  const cx = W / 2;
  const mins = Math.floor(Math.max(0, state.clock) / 60);
  const secs = Math.floor(Math.max(0, state.clock) % 60);
  const clockText = `${mins}:${String(secs).padStart(2, '0')}`;
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, cx - 190, 4, 380, 56, 10);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('HARBOR GULLS', cx - 122, 20);
  ctx.fillText('DOCKSIDE ROVERS', cx + 122, 20);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${state.score.home} - ${state.score.away}`, cx, 20);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`⏱ ${clockText}`, cx, 46);
  // Stamina bar for the controlled player, bottom left.
  const barW = 190, barH = 12, bx = 14, by = ctx.canvas.height - 44;
  ctx.fillStyle = 'rgba(2,6,23,0.75)';
  roundRect(ctx, bx - 6, by - 20, barW + 12, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`STAMINA  #${controlled ? controlled.number : '-'}  ${controlled ? TEAMS[controlled.team].name.toUpperCase() : ''}`, bx, by - 8);
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, bx, by, barW, barH, 6);
  ctx.fill();
  const st = controlled ? controlled.stamina / 100 : 0;
  ctx.fillStyle = st > 0.35 ? '#22c55e' : st > 0.15 ? '#f59e0b' : '#ef4444';
  if (st > 0) { roundRect(ctx, bx, by, Math.max(8, barW * st), barH, 6); ctx.fill(); }
  // Shot charge meter while Space is held.
  if (state.shootCharge > 0.02) {
    const cw = 150;
    ctx.fillStyle = 'rgba(2,6,23,0.75)';
    roundRect(ctx, cx - cw / 2, ctx.canvas.height - 40, cw, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    roundRect(ctx, cx - cw / 2 + 4, ctx.canvas.height - 36, (cw - 8) * clamp(state.shootCharge, 0, 1), 14, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', cx, ctx.canvas.height - 28);
  }
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(2,6,23,0.75)';
  roundRect(ctx, W - 268, ctx.canvas.height - 44, 254, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · X pass · Space shoot · Shift sprint', W - 260, ctx.canvas.height - 32);
  ctx.fillText('Tab / Q switch player · Click a mate to pass', W - 260, ctx.canvas.height - 18);
}

export function drawBanner(ctx, state) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  if (state.phase === 'goal' && state.goalTeam) {
    const team = TEAMS[state.goalTeam];
    const pop = 1 + Math.sin(Math.min(1, state.phaseTimer) * Math.PI) * 0.08;
    ctx.save();
    ctx.translate(W / 2, H / 2 - 40);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(2,6,23,0.82)';
    roundRect(ctx, -190, -44, 380, 88, 14);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 0, -6);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${team.name}  ${state.score.home} - ${state.score.away}`, 0, 26);
    ctx.restore();
  }
  if (state.phase === 'kickoff') {
    ctx.fillStyle = 'rgba(2,6,23,0.7)';
    roundRect(ctx, W / 2 - 150, H / 2 - 70, 300, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.score.home + state.score.away === 0 ? 'KICK-OFF — HARBOR LEAGUE' : 'KICK-OFF', W / 2, H / 2 - 42);
  }
  if (state.phase === 'fulltime') {
    const home = state.score.home, away = state.score.away;
    const result = home > away ? 'HARBOR GULLS WIN!' : away > home ? 'DOCKSIDE ROVERS WIN!' : 'IT\'S A DRAW!';
    ctx.fillStyle = 'rgba(2,6,23,0.86)';
    roundRect(ctx, W / 2 - 230, H / 2 - 110, 460, 190, 16);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL-TIME', W / 2, H / 2 - 72);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`Harbor Gulls ${home} - ${away} Dockside Rovers`, W / 2, H / 2 - 28);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#86efac';
    ctx.fillText(result, W / 2, H / 2 + 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '15px sans-serif';
    ctx.fillText('Press R to play again — Harbor League, Dermaga FC', W / 2, H / 2 + 44);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
