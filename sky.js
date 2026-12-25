// Draws the stars. Used big on the galaxy page and quietly behind the home page.
//
// Position: the average of a person's answers. Color: social energy. Size: how many questions they answered.

const NIGHT = ["134,170,255", "255,246,228", "255,198,128", "255,120,86"].map(glow);
const PAPER = ["#4a6bd0", "#8b8792", "#cf9032", "#d8583a"];
const still = matchMedia("(prefers-reduced-motion: reduce)");

function glow(rgb) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 128;
  const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, alpha] of [[.07, 1], [.16, .42], [.4, .09], [1, 0]]) q.addColorStop(at, `rgba(${rgb},${alpha})`);
  q.addColorStop(0, "#fff");
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
  return c;
}

// A small fixed nudge per star, so people with identical answers don't sit exactly on top of each other.
function nudge(id) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return [0, 1, 2].map(() => { h = Math.imul(h ^ h >>> 15, 2246822519); return ((h >>> 0) / 4294967296 - .5) * .28; });
}

export function createSky(canvas, { onPick, avoid, labels = true, fps = 60 } = {}) {
  const g = canvas.getContext("2d");
  let W = 0, H = 0, stars = [], chosen = null, near = [], hover = null, close = false;
  let yaw = .5, pitch = .28, zoom = 1, dist = 0, target = [0, 0, 0], middle = [0, 0, 0], reach = 2, spread = 1, time = 0, dragging = false;

  // The whole sky grows with the number of people, so it never gets more crowded.
  const home = s => (s.at ?? [0, 0, 0]).map((v, i) => (v * 3 + (s.id === "draft" ? 0 : s.nudge[i])) * spread);

  function set(list) {
    const before = new Map(stars.map(s => [s.id, s.now]));
    stars = list.map(s => ({ ...s, nudge: nudge(s.id), now: before.get(s.id) }));
    spread = Math.max(.8, Math.cbrt(stars.length / 6));
    for (const s of stars) s.now ??= home(s);
    middle = [0, 1, 2].map(i => stars.length ? stars.reduce((t, s) => t + home(s)[i], 0) / stars.length : 0);
    reach = Math.max(1.4, ...stars.map(s => Math.hypot(...home(s).map((v, i) => v - middle[i]))));
    // While there are only a few stars, a line joins each one to its nearest neighbor.
    for (const s of stars) s.next = stars.length < 30 ? closest(s, stars) : null;
    if (chosen && !stars.some(s => s.id === chosen)) chosen = null;
    nudgeFrame();
  }
  const gap = (a, b) => Math.hypot(...home(a).map((v, i) => v - home(b)[i]));
  const closest = (s, all) => all.reduce((best, o) => o !== s && (!best || gap(s, o) < gap(s, best)) ? o : best, null);
  const get = id => stars.find(s => s.id === id);

  function select(id, friends = [], follow = true) {
    chosen = id; near = friends; close = Boolean(id) && follow; zoom = 1; nudgeFrame();
  }

  function draw(dt) {
    const ease = still.matches || !dt ? 1 : 1 - Math.exp(-dt * 3.2), to = (a, b) => a + (b - a) * ease;
    time += dt;
    const dark = getComputedStyle(document.documentElement).colorScheme === "dark", ink = dark ? "#f1eef6" : "#1b1a1d", accent = dark ? "#ff9478" : "#c94f33";
    const pick = chosen && get(chosen), view = close && pick ? pick : null;
    let size = reach, aim = middle;
    if (view) {
      const group = [view, ...near.map(get).filter(Boolean)].map(home);
      aim = [0, 1, 2].map(i => group.reduce((t, p) => t + p[i], 0) / group.length);
      size = Math.min(reach, Math.max(1.2, ...group.map(p => Math.hypot(...p.map((v, i) => v - aim[i])) * 1.3)));
    }
    dist = dist ? to(dist, size * 2.4 * zoom) : size * 2.4;
    target = target.map((v, i) => to(v, aim[i]));
    if (!still.matches && !dragging) yaw += dt * .05;

    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), scale = Math.min(W, H);
    for (const s of stars) {
      s.now = s.now.map((v, i) => to(v, home(s)[i]));
      const [x, y, z] = s.now.map((v, i) => v - target[i]), X = x * cy + z * sy, Z = z * cy - x * sy, depth = y * sp + Z * cp + dist, f = scale / depth;
      s.on = depth > .2 && { x: W / 2 + X * f, y: H / 2 - (y * cp - Z * sp) * f, depth, f };
    }

    g.clearRect(0, 0, W, H);
    g.save();
    if (avoid) { // cut the words out, so nothing ever runs behind text
      const me = canvas.getBoundingClientRect();
      g.beginPath();
      g.rect(0, 0, W, H);
      for (const r of avoid()) g.rect(r.left - me.left - 8, r.top - me.top - 4, r.width + 16, r.height + 8);
      g.clip("evenodd");
    }
    const lines = [];
    const line = (a, b, color, alpha) => {
      if (!a?.on || !b?.on) return;
      lines.push([a.on, b.on]);
      g.strokeStyle = color; g.globalAlpha = alpha;
      g.beginPath(); g.moveTo(a.on.x, a.on.y); g.lineTo(b.on.x, b.on.y); g.stroke();
    };
    g.lineWidth = 1;
    for (const s of stars) if (s.next) line(s, s.next, "#8f88a3", .4);
    if (pick) for (const id of near) line(pick, get(id), accent, .6);

    if (dark) g.globalCompositeOperation = "lighter";
    for (const s of [...stars].filter(s => s.on).sort((a, b) => b.on.depth - a.on.depth)) {
      const { x, y, depth, f } = s.on, big = s.id === "draft" ? 1.2 : .7 + .6 * (s.share ?? .3);
      g.globalAlpha = Math.max(.4, Math.min(1, 1.55 - depth / dist * .6));
      if (dark) {
        const r = Math.max(9, Math.min(64, f * .3 * big));
        g.drawImage(NIGHT[s.energy ?? 1], x - r, y - r, 2 * r, 2 * r);
      } else {
        g.fillStyle = PAPER[s.energy ?? 1];
        g.beginPath(); g.arc(x, y, Math.max(2.4, Math.min(8, f * .04 * big)), 0, 7); g.fill();
      }
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    if (pick?.on) { g.strokeStyle = accent; g.lineWidth = 1.5; g.beginPath(); g.arc(pick.on.x, pick.on.y, 14, 0, 7); g.stroke(); }
    if (labels) names(ink, pick, lines);
    g.restore();
  }

  // Names go where there's room. The rest stay hidden until pointed at.
  function names(ink, pick, lines) {
    g.font = "14px Geist, system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = ink;
    const want = [pick, hover, ...near.map(get), ...stars.filter(s => s.mine || s.id === "draft"), ...(stars.length < 30 ? stars : [])];
    const used = [];
    for (const s of new Set(want.filter(s => s?.on))) {
      const half = g.measureText(s.name).width / 2 + 4, { x, y } = s.on;
      let best = null;
      for (const [dx, dy] of [[0, 28], [0, -18], [half + 14, 5], [-half - 14, 5], [half + 8, 24], [-half - 8, 24], [half + 8, -14], [-half - 8, -14]]) {
        const b = [x + dx - half, y + dy - 14, x + dx + half, y + dy + 5], inside = (px, py) => px > b[0] && px < b[2] && py > b[1] && py < b[3];
        if (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2 || used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue;
        if (stars.some(o => o !== s && o.on && inside(o.on.x, o.on.y))) continue;
        const crossed = lines.filter(([p, q]) => {
          const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 8);
          for (let i = 0; i <= n; i++) if (inside(p.x + (q.x - p.x) * i / n, p.y + (q.y - p.y) * i / n)) return true;
        }).length + (s.spot === `${dx > 0}${dx < 0}${dy}` ? -.5 : 0); // stay put unless there's a better spot
        if (!best || crossed < best.crossed) best = { crossed, dx, dy, b };
      }
      if (!best) continue;
      s.spot = `${best.dx > 0}${best.dx < 0}${best.dy}`;
      used.push(best.b);
      g.globalAlpha = s === pick || s === hover ? 1 : .75;
      g.fillText(s.name, x + best.dx, y + best.dy);
    }
    g.globalAlpha = 1;
  }

  /* looking around */
  if (onPick) {
    const fingers = new Map();
    let moved = 0, pinch = 0;
    const under = e => {
      const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      let best = null, d = 24;
      for (const s of stars) if (s.on && s.id !== "draft" && Math.hypot(s.on.x - x, s.on.y - y) < d) { d = Math.hypot(s.on.x - x, s.on.y - y); best = s; }
      return best;
    };
    canvas.addEventListener("pointerdown", e => { fingers.set(e.pointerId, e); canvas.setPointerCapture(e.pointerId); dragging = true; moved = pinch = 0; });
    canvas.addEventListener("pointermove", e => {
      const last = fingers.get(e.pointerId);
      if (!last) { hover = under(e); canvas.style.cursor = hover ? "pointer" : "grab"; return nudgeFrame(); }
      const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY;
      fingers.set(e.pointerId, e);
      moved += Math.abs(dx) + Math.abs(dy);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinch) zoom = Math.max(.25, Math.min(2, zoom * pinch / q));
        pinch = q;
      } else { yaw -= dx * .006; pitch = Math.max(-1.4, Math.min(1.4, pitch + dy * .006)); }
      nudgeFrame();
    });
    const lift = e => {
      if (!fingers.delete(e.pointerId)) return;
      dragging = fingers.size > 0;
      if (e.type === "pointerup" && moved < 6) { const s = under(e); if (s) onPick(s.id); }
    };
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("pointerleave", () => { hover = null; });
    canvas.addEventListener("wheel", e => { e.preventDefault(); zoom = Math.max(.25, Math.min(2, zoom * Math.exp(e.deltaY * .0012))); nudgeFrame(); }, { passive: false });
    canvas.addEventListener("keydown", e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], real = stars.filter(s => s.id !== "draft");
      if (!step || !real.length) return;
      e.preventDefault();
      onPick(real[(real.findIndex(s => s.id === chosen) + step + real.length) % real.length].id);
    });
  }

  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    W = box.width; H = box.height;
    canvas.width = W * d; canvas.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    draw(0);
  }).observe(canvas);

  // With reduced motion on, it only redraws when something changes.
  let queued = false, last = performance.now();
  function nudgeFrame() {
    if (!still.matches || queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (W) draw(0); });
  }
  new MutationObserver(nudgeFrame).observe(document.documentElement, { attributes: true });
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop);
    if (still.matches || now - last < 1000 / fps - 2 || !W) return;
    draw(Math.min(.1, (now - last) / 1000));
    last = now;
  });

  return { set, select };
}
