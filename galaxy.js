import { createSky } from "./sky.js";
import { API } from "./config.js";

const panel = document.querySelector("#list");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = (area, key, value) => {
  try {
    if (value === undefined) return JSON.parse(area.getItem(key));
    value === null ? area.removeItem(key) : area.setItem(key, JSON.stringify(value));
  } catch { return null; }
};
const COLORS = ["Recharges alone", "Mostly recharges alone", "Mostly recharges around people", "Recharges around people"];
const MONTHS = "January February March April May June July August September October November December".split(" ");

let stars = [], open = true, logins = [], quiz, me = null, mine = null, draft = null, picked = null, prompt = 0;
let steps = [], step = 0, wait;
let token = store(localStorage, "galaxy-token");

const sky = createSky(document.querySelector("canvas"), { onPick: id => draft || show(id) });

async function api(path, method = "GET", body) {
  let reply;
  try {
    reply = await fetch(API + path, { method, body: body && JSON.stringify(body), headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) } });
  } catch { throw new Error("Can't reach the galaxy right now. Try again in a minute."); }
  const data = await reply.json().catch(() => ({}));
  if (reply.status === 401 && token) { token = null; store(localStorage, "galaxy-token", null); me = mine = null; }
  if (!reply.ok) throw new Error(data.error ?? "Something broke. Try again in a minute.");
  return data;
}

/* ---- the map ---- */

const total = () => Object.keys(quiz.questions).length;
// Same math as place() on the server, so your star moves while you answer.
function place(answers) {
  return [0, 1, 2].map(group => {
    const keys = Object.keys(answers).filter(k => quiz.questions[k]?.group === group);
    return keys.length ? keys.reduce((t, k) => t + (answers[k] * 2 - 3) / 3 * quiz.questions[k].side, 0) / keys.length : 0;
  });
}
function paint() {
  const list = stars.filter(s => !draft || s.id !== mine?.id).map(s => ({ ...s, share: s.answered / total(), mine: s.id === mine?.id }));
  if (draft) list.push({ id: "draft", name: "You", at: place(draft.answers), energy: draft.energy ?? 1 });
  sky.set(list);
}
async function refresh() {
  ({ stars, open, logins } = await api("/stars"));
  if (token) { me = await api("/me").catch(() => null); mine = me?.star ?? null; }
}

/* ---- words on the left ---- */

const button = (action, text, quiet) => `<button class="act${quiet ? " quiet" : ""}" data-do="${action}">${text}</button>`;
const say = text => { const p = panel.querySelector("#say"); if (p) p.textContent = text; };
function write(html) {
  panel.innerHTML = `${html}<p id="say" role="status"></p>`;
  if (innerWidth > 860) panel.scrollTop = 0;
}

function overview(message = "") {
  draft = picked = null;
  paint(); sky.select(null);
  const n = stars.length;
  write(`<h1>${n ? `${n} ${n === 1 ? "star" : "stars"} so far` : "No stars yet"}</h1>
    <p>Each star is a person. People who answer alike land near each other.</p>
    <div class="key"><span>Recharges alone</span><i></i><span>Around people</span></div>
    <p class="small">Bigger stars answered more questions.</p>
    <div class="acts">${mine ? button("mine", "Find my star") : open ? button("join", n ? "Add your star" : "Be the first") : ""}${token ? "" : button("login", "Log in", true)}</div>
    ${mine || open ? "" : "<p>New stars are paused right now.</p>"}
    ${me?.admin ? `<h2>Just for you</h2><div class="acts">${button("review", "Review notes")}${button("signups", open ? "Pause new stars" : "Allow new stars", true)}</div>` : ""}`);
  say(message);
}

const extras = s => [s.sign && (s.animal ? `${s.sign}, year of the ${s.animal}.` : `${s.sign}.`), s.season && `${s.season} person.`].filter(Boolean).join(" ");
const left = group => pile(group).filter(k => k === "season" ? !mine.extras.season : k === "birthday" ? !mine.extras.sign : !(k in mine.answers));
const pile = group => [...Object.keys(quiz.questions).filter(k => quiz.questions[k].group === group && !quiz.start.includes(k)), ...(group === 3 ? ["season", "birthday"] : [])];

async function show(id, message = "") {
  const s = stars.find(x => x.id === id);
  if (!s) return overview();
  draft = null; picked = id;
  paint();
  const own = id === mine?.id, near = own ? me.near : [];
  sky.select(id, near);
  const about = `${COLORS[s.energy]}. ${extras(s)}`;
  if (own) {
    const piles = quiz.groups.map((name, i) => [name, i, left(i).length]).filter(p => p[2]);
    write(`<h1>${esc(s.name)}</h1>
      ${mine.quip ? `<p class="ink">${esc(mine.quip)}</p>` : ""}${mine.waiting ? `<p class="small">Only you can see this note until Felix approves it.</p>` : ""}
      <p>${esc(about)}</p>
      ${near.length ? `<h2>Closest answers</h2><div class="acts">${near.map(n => stars.find(x => x.id === n)).filter(Boolean).map(n => button(`star:${n.id}`, esc(n.name))).join("")}</div>` : ""}
      ${piles.length ? `<h2>Keep going</h2><p>More answers mean better matches.</p><div class="acts">${piles.map(([name, i, n]) => button(`pile:${i}`, `${name}, ${n} left`)).join("")}</div>` : ""}
      <h2>Your star</h2><div class="acts">${button("again", "Change my answers")}${button("rename", "Edit name and note")}${button("logout", "Log out", true)}${button("delete", "Delete my star", true)}</div>
      <div class="acts">${button("all", "Back to all stars", true)}</div>`);
    return say(message);
  }
  const page = compared => write(`<h1>${esc(s.name)}</h1>${s.quip ? `<p class="ink">${esc(s.quip)}</p>` : ""}<p>${esc(about)}</p>
    <p>${compared}</p>
    <div class="acts">${mine || !open ? "" : button("join", "Add your star")}${button("all", "Back to all stars", true)}${me?.admin ? button("remove", "Remove this star", true) : ""}</div>`);
  page(mine ? "" : "Add your star to see how you two compare.");
  if (!mine) return;
  try {
    const { alike, opposite } = await api(`/compare/${id}`);
    if (picked === id && !draft) page(compareWords(esc(s.name), alike, opposite));
  } catch (e) { if (picked === id) say(e.message); }
}

function compareWords(name, alike, opposite) {
  const and = l => l.length === 3 ? "everything" : l.join(" and ");
  if (alike.length && opposite.length) return `You and ${name} match on ${and(alike)}, but you're opposites on ${and(opposite)}.`;
  if (alike.length) return `You and ${name} match on ${and(alike)}.`;
  if (opposite.length) return `You and ${name} are opposites on ${and(opposite)}.`;
  return `You and ${name} are somewhere in between.`;
}

/* ---- the survey ---- */

function begin(list) {
  steps = list; step = 0; picked = null;
  draft = mine ? { name: mine.name, quip: mine.quip, energy: mine.energy, answers: { ...mine.answers }, extras: { ...mine.extras } } : { name: "", quip: "", energy: null, answers: {}, extras: {} };
  ask();
}

const four = (title, a, b, value, note) => `<h1>${title}</h1><div class="sides"><span>${a}</span><span>${b}</span></div>
  <div class="four">${[0, 1, 2, 3].map(i => `<button data-pick="${i}" aria-pressed="${value === i}" aria-label="${i % 3 ? "Leaning" : "Definitely"}: ${i < 2 ? a : b}">${i % 3 ? "Leaning" : "Definitely"}</button>`).join("")}</div>${note ? `<p>${note}</p>` : ""}`;

function ask() {
  const key = steps[step], q = quiz.questions[key];
  let html = "";
  if (q) html = four(esc(q.q), esc(q.a), esc(q.b), draft.answers[key], q.note && esc(q.note));
  if (key === "energy") html = four("A long party leaves you", "Drained", "Charged up", draft.energy);
  if (key === "season") html = `<h1>Best season?</h1><div class="acts">${quiz.seasons.map(s => button(`season:${s}`, s)).join("")}</div>`;
  if (key === "birthday") html = `<h1>When's your birthday?</h1><p>Only your sign is saved, never the date. The year is optional. It adds your zodiac animal, which hints at your age. Both show on your star.</p>
    <div class="date"><label>Month<select id="month">${MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("")}</select></label><label>Day<select id="day">${Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join("")}</select></label><label>Year<input id="year" inputmode="numeric" maxlength="4"></label></div>
    <div class="acts">${button("birthday", "Get my sign")}</div>`;
  if (key === "name") html = `<h1>Name your star</h1>
    <label>First name<input id="name" maxlength="24" autocomplete="given-name" value="${esc(draft.name)}"></label>
    ${draft.quip ? `<label>Note<input id="quip" maxlength="110" value="${esc(draft.quip)}"></label>` : `<label><span id="prompt">${quiz.prompts[prompt]}...</span><input id="blank" maxlength="70" placeholder="Optional"></label>${button("shuffle", "Shuffle", true)}`}
    <p class="small">Your name, note, color, and spot on the map are public. Your answers aren't. Felix reads notes before they show.</p>
    <div class="acts">${mine ? button("save", "Save") : token ? button("save", "Add my star") : logins.map(l => button(`save:${l}`, `Save with ${l === "google" ? "Google" : "Discord"}`)).join("")}</div>
    ${token ? "" : `<p class="small">Logging in keeps it to one star each, and lets you change or delete yours.</p>`}`;
  write(`${html}<div class="acts foot">${button("back", step ? "Back" : "Cancel", true)}${mine && steps.length > 1 && key !== "name" ? button("skip", "Skip", true) : ""}<span>${step + 1} of ${steps.length}</span></div>`);
  paint(); sky.select("draft", [], false);
  if (key === "name" && innerWidth > 860) panel.querySelector("#name").focus();
}

function next() {
  clearTimeout(wait);
  if (++step < steps.length) return ask();
  step = steps.length - 1;
  save();
}
// One tap answers, the star moves, then the next question comes in.
function answered() { ask(); clearTimeout(wait); wait = setTimeout(next, 600); }

function readName() {
  const get = id => panel.querySelector(id)?.value.trim();
  if (get("#name") === undefined) return true;
  draft.name = get("#name");
  draft.quip = get("#quip") ?? (get("#blank") ? `${quiz.prompts[prompt]} ${get("#blank").replace(/[.!?]*$/, "")}.` : "");
  if (/^[\p{L}\p{M}][\p{L}\p{M}'’. -]*$/u.test(draft.name)) return true;
  say("Use a first name, letters only.");
  return false;
}

async function save() {
  if (!readName()) return;
  say("Saving...");
  try {
    me = await api("/star", "PUT", draft);
    mine = me.star;
    store(sessionStorage, "galaxy-draft", null);
    ({ stars, open, logins } = await api("/stars"));
    show(mine.id);
  } catch (e) { say(e.message); }
}

function birthday() {
  const month = +panel.querySelector("#month").value, day = +panel.querySelector("#day").value, year = panel.querySelector("#year").value.trim();
  if (day > new Date(2024, month + 1, 0).getDate()) return say(`${MONTHS[month]} doesn't have that many days.`);
  if (year && !(/^\d{4}$/.test(year) && +year >= 1920 && +year <= new Date().getFullYear())) return say("Check the year, or leave it blank.");
  const starts = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22], signs = quiz.signs; // the day each new sign begins, by month
  draft.extras.sign = signs[(month + (day < starts[month] ? 9 : 10)) % 12];
  delete draft.extras.animal;
  if (year) {
    // The zodiac year starts at Lunar New Year, so ask the browser's Chinese calendar.
    const date = new Date(Date.UTC(+year, month, day, 12));
    const lunar = +new Intl.DateTimeFormat("en-u-ca-chinese", { year: "numeric", timeZone: "UTC" }).formatToParts(date).find(p => p.type === "relatedYear")?.value;
    if (lunar) draft.extras.animal = quiz.animals[(lunar - 4) % 12];
  }
  next();
}

/* ---- logging in ---- */

async function logIn(provider) {
  const secret = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join("");
  const challenge = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)))].map(b => b.toString(16).padStart(2, "0")).join("");
  store(sessionStorage, "galaxy-secret", secret);
  location.href = `${API}/login/${provider}?${new URLSearchParams({ site: location.origin, challenge })}`;
}
const TROUBLE = {
  "login-canceled": "No problem, you're not logged in.",
  "login-failed": "That login didn't go through. Try again.",
  "login-unverified": "Your account needs a verified email first.",
  "login-closed": "New stars are paused right now. Try again later.",
};
async function finishLogin() {
  const hash = location.hash.slice(1);
  if (!hash) return "";
  history.replaceState(null, "", location.pathname);
  if (!hash.startsWith("code=")) return TROUBLE[hash] ?? "";
  try {
    token = null;
    ({ token } = await api("/session", "POST", { code: hash.slice(5), secret: store(sessionStorage, "galaxy-secret") }));
    store(localStorage, "galaxy-token", token);
    return "";
  } catch (e) { return e.message; } finally { store(sessionStorage, "galaxy-secret", null); }
}

/* ---- clicks ---- */

async function review() {
  const { quips } = await api("/admin/quips");
  write(`<h1>${quips.length ? "Notes to review" : "Nothing to review"}</h1>${quips.map(q => `<p class="ink">${esc(q.name)}: ${esc(q.quip)}</p><div class="acts" data-id="${esc(q.id)}" data-quip="${esc(q.quip)}">${button("approve", "Approve")}${button("reject", "Reject", true)}</div>`).join("")}<div class="acts">${button("all", "Back to all stars", true)}</div>`);
}

const DO = {
  all: () => overview(),
  mine: () => show(mine.id),
  star: id => show(id),
  join: () => begin([...quiz.start, "energy", "name"]),
  again: () => begin([...Object.keys(quiz.questions).filter(k => k in mine.answers), "energy"]),
  rename: () => begin(["name"]),
  pile: group => begin(left(+group)),
  season: s => { draft.extras.season = s; answered(); },
  birthday,
  skip: next,
  back: () => { clearTimeout(wait); if (step) { step--; ask(); } else mine ? show(mine.id) : overview(); },
  shuffle: () => { prompt = (prompt + 1) % quiz.prompts.length; panel.querySelector("#prompt").textContent = `${quiz.prompts[prompt]}...`; },
  save: provider => {
    if (!provider) return save();
    if (!readName()) return;
    store(sessionStorage, "galaxy-draft", draft); // so the answers survive the trip to Discord and back
    return logIn(provider);
  },
  login: provider => provider ? logIn(provider)
    : write(`<h1>Log in</h1><p>For people who already have a star.</p><div class="acts">${logins.map(l => button(`login:${l}`, l === "google" ? "Google" : "Discord")).join("")}${button("all", "Cancel", true)}</div>`),
  logout: async () => { await api("/logout", "POST").catch(() => {}); token = me = mine = null; store(localStorage, "galaxy-token", null); overview("You're logged out."); },
  delete: () => write(`<h1>Delete your star?</h1><p>This removes your star, your answers, and your login. It can't be undone.</p><div class="acts">${button("really", "Delete it")}${button("mine", "Keep it", true)}</div>`),
  really: async () => { await api("/me", "DELETE"); token = me = mine = null; store(localStorage, "galaxy-token", null); await refresh(); overview("Your star is gone."); },
  review,
  approve: (_, b) => judge(b, true),
  reject: (_, b) => judge(b, false),
  signups: async () => { await api("/admin/signups", "POST", { open: !open }); await refresh(); overview(); },
  remove: async () => { await api("/admin/remove", "POST", { id: picked }); await refresh(); overview("Removed."); },
};
async function judge(b, ok) {
  const { id, quip } = b.parentElement.dataset;
  await api("/admin/quip", "POST", { id, quip, ok });
  await refresh(); await review();
}

panel.addEventListener("click", async e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.pick) {
    const key = steps[step];
    if (key === "energy") draft.energy = +b.dataset.pick; else draft.answers[key] = +b.dataset.pick;
    return answered();
  }
  const [action, detail] = b.dataset.do.split(":");
  try { await DO[action](detail, b); } catch (err) { say(err.message); }
});
panel.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) panel.querySelector('[data-do^="save"], [data-do="birthday"]')?.click(); });

/* ---- start ---- */

try {
  quiz = await api("/questions");
  const trouble = await finishLogin();
  await refresh();
  const waiting = store(sessionStorage, "galaxy-draft");
  if (waiting && token) {
    // Back from logging in: save what they answered, on top of anything already there.
    draft = { ...waiting, answers: { ...mine?.answers, ...waiting.answers }, extras: { ...mine?.extras, ...waiting.extras } };
    steps = ["name"]; step = 0; ask(); await save();
  } else if (waiting && trouble) {
    draft = waiting; steps = [...quiz.start, "energy", "name"]; step = steps.length - 1; ask(); say(trouble);
  } else if (mine && !trouble) show(mine.id);
  else overview(trouble);
} catch (e) {
  write(`<h1>Galaxy</h1><p>${esc(e.message)}</p>`);
}
