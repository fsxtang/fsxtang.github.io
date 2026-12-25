import { geoEqualEarth, geoAzimuthalEqualArea, geoPath, geoContains, geoCentroid } from "./lib/d3-geo.js";
import { BEEN, NEXT, MAPS } from "./places.js";

const list = document.querySelector("#list");
const box = document.querySelector("#map");
const svg = box.querySelector("svg");
const tip = box.querySelector("#tip");

const places = BEEN.map(([name, country, lat, lon]) => ({ name, country, at: [lon, lat] }));
const wishes = NEXT.map(([name, lat, lon]) => ({ name, at: [lon, lat], wish: true }));
const countries = [...new Set(places.map(p => p.country))];
const inCountry = c => places.filter(p => p.country === c);
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const cache = {};
const load = file => (cache[file] ||= fetch(`maps/${file}.json`).then(r => {
  if (!r.ok) throw new Error(`${file} map: ${r.status}`);
  return r.json();
}).then(j => j.features));

// Regions of one country, with each place matched to the region it falls in.
async function regionsOf(country) {
  const regions = await load(MAPS[country][0]);
  for (const p of inCountry(country)) {
    p.region ??= (regions.find(r => geoContains(r, p.at)) ?? nearest(regions, p.at)).properties.name;
  }
  return regions;
}
// Simplified coastlines can leave a harbour city just offshore.
function nearest(regions, [x, y]) {
  let best, min = Infinity;
  const walk = (c, r) => {
    if (typeof c[0] !== "number") return c.forEach(k => walk(k, r));
    const d = (c[0] - x) ** 2 + (c[1] - y) ** 2;
    if (d < min) { min = d; best = r; }
  };
  regions.forEach(r => walk(r.geometry.coordinates, r));
  return best;
}

let view = {};      // { country, region }
let redraw = () => {};
let turn = 0;

async function show() {
  const mine = ++turn;
  const [c, r] = location.hash.slice(1).split("/");
  const country = countries.find(x => slug(x) === c);
  let shapes, regions = [];
  try {
    if (country) regions = await regionsOf(country);
    shapes = await load("world");
  } catch {
    if (mine === turn) list.innerHTML = "<p>The map didn't load. Refresh to try again.</p>";
    return;
  }
  if (mine !== turn) return;
  const here = country ? [...new Set(inCountry(country).map(p => p.region))].sort() : [];
  const region = here.length > 1 ? here.find(x => slug(x) === r) : undefined;
  view = { country, region };
  drawList(country, region, here);
  redraw = () => country ? drawCountry(country, region, regions) : drawWorld(shapes);
  redraw();
}

const placeItems = ps => ps.map(p => `<li data-place="${esc(p.name)}">${esc(p.name)}</li>`).join("");

// Skip the list when it would only repeat the region's name, like Shanghai.
const regionPlaces = (country, region) => {
  const ps = inCountry(country).filter(p => p.region === region);
  return ps.length === 1 && ps[0].name === region ? "" : `<ul class="tight soft">${placeItems(ps)}</ul>`;
};

function drawList(country, region, here) {
  if (!country) {
    list.innerHTML = `<h1>Travel</h1><p>${count(places.length, "place")} in ${count(countries.length, "country").replace("countrys", "countries")} so far.</p>
      <h2>Been</h2><ul class="tight">${countries.map(c => `<li><a href="#${slug(c)}" data-shape="${esc(MAPS[c][1])}">${esc(c)}</a> <small>${inCountry(c).length}</small></li>`).join("")}</ul>
      <h2>Next</h2><ul class="tight soft">${placeItems(wishes)}</ul>`;
  } else if (region) {
    list.innerHTML = `<p class="crumb"><a href="#">World</a><a href="#${slug(country)}">${esc(country)}</a></p><h1>${esc(region)}</h1>
      <ul class="tight">${placeItems(inCountry(country).filter(p => p.region === region))}</ul>`;
  } else {
    list.innerHTML = `<p class="crumb"><a href="#">World</a></p><h1>${esc(country)}</h1>` + (here.length > 1
      ? here.map(r => `<h3><a href="#${slug(country)}/${slug(r)}" data-shape="${esc(r)}">${esc(r)}</a></h3>${regionPlaces(country, r)}`).join("")
      : `<ul class="tight">${placeItems(inCountry(country))}</ul>`);
  }
}

const size = () => {
  const { width, height } = box.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  return [width, height];
};
const shape = (path, f, cls, href) => {
  const d = path(f), n = esc(f.properties.name);
  if (!d) return "";
  const p = `<path d="${d}" class="${cls}" data-shape="${n}"/>`;
  return href ? `<a href="${href}" tabindex="-1" aria-label="${n}">${p}</a>` : p;
};
// Dots always get a hover label; written labels only go where they fit.
function dots(ps, projection, label, [w, h]) {
  const pts = ps.map(p => ({ p, xy: projection(p.at) })).filter(({ xy }) => xy && xy[0] > 0 && xy[1] > 0 && xy[0] < w && xy[1] < h);
  const used = pts.map(({ xy: [x, y] }) => [x - 5, y - 5, x + 5, y + 5]);
  const words = label ? pts.map(({ p, xy: [x, y] }) => {
    const len = p.name.length * 7.4;
    for (const [bx, anchor] of [[x + 9, "start"], [x - 9, "end"]]) {
      const b = [anchor === "start" ? bx : bx - len, y - 9, anchor === "start" ? bx + len : bx, y + 8];
      if (b[0] < 2 || b[2] > w - 2 || used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue;
      used.push(b);
      return `<text x="${bx}" y="${y + 5}" text-anchor="${anchor}">${esc(p.name)}</text>`;
    }
    return "";
  }).join("") : "";
  return pts.map(({ p, xy: [x, y] }) => `<g class="dot${p.wish ? " wish" : ""}" data-place="${esc(p.name)}"><circle cx="${x}" cy="${y}" r="12" class="hit"/><circle cx="${x}" cy="${y}" r="${label ? 3.5 : 2.5}"/></g>`).join("") + words;
}

function drawWorld(world) {
  const s = size(), land = { type: "MultiPoint", coordinates: [[-168, 62], [-125, 40], [60, 81], [178, -40], [179, 66], [-70, -55]] };
  const projection = geoEqualEarth().rotate([-11, 0]).fitExtent([[4, 4], [s[0] - 4, s[1] - 4]], land), path = geoPath(projection);
  const been = Object.fromEntries(countries.map(c => [MAPS[c][1], c]));
  svg.innerHTML = world.map(f => {
    const c = been[f.properties.name];
    return shape(path, f, c ? "been" : "", c && `#${slug(c)}`);
  }).join("") + dots([...wishes, ...places], projection, false, s);
}

function drawCountry(country, region, regions) {
  const s = size(), ps = inCountry(country), been = new Set(ps.map(p => p.region));
  const picked = regions.filter(f => region ? f.properties.name === region : been.has(f.properties.name));
  const frame = { type: "FeatureCollection", features: region || picked.length > 3 ? picked : regions };
  const [lon, lat] = geoCentroid(frame), pad = Math.min(48, s[0] * .08);
  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).fitExtent([[pad, pad], [s[0] - pad, s[1] - pad]], frame), path = geoPath(projection);
  svg.innerHTML = regions.map(f => {
    const n = f.properties.name, on = been.has(n);
    return shape(path, f, (on ? "been" : "") + (region && n !== region ? " off" : ""), on && been.size > 1 && n !== region && `#${slug(country)}/${slug(n)}`);
  }).join("") + dots(region ? ps.filter(p => p.region === region) : ps, projection, true, s);
}

// Pointing at the list lights up the map, and the other way around.
function light(e) {
  const t = e.target.closest?.("[data-place],[data-shape]");
  document.querySelectorAll(".lit").forEach(x => x.classList.remove("lit"));
  tip.hidden = true;
  if (!t) return;
  const key = t.dataset.place !== undefined ? "place" : "shape", name = t.dataset[key];
  document.querySelectorAll(`[data-${key}]`).forEach(x => x.dataset[key] === name && x.classList.add("lit"));
  const mark = [...svg.querySelectorAll(`[data-${key}]`)].find(x => x.dataset[key] === name);
  if (!mark || (key === "shape" && !mark.classList.contains("been"))) return;
  const a = box.getBoundingClientRect(), b = mark.getBoundingClientRect();
  tip.textContent = (key === "shape" && countries.find(c => MAPS[c][1] === name)) || name;
  tip.hidden = false;
  const over = key === "shape" && svg.contains(e.target);
  const x = over ? e.clientX - a.left : b.left + b.width / 2 - a.left, y = over ? e.clientY - a.top - 12 : b.top - a.top;
  tip.style.left = `${Math.max(tip.offsetWidth / 2, Math.min(a.width - tip.offsetWidth / 2, x))}px`;
  tip.style.top = `${Math.max(28, y)}px`;
}
document.addEventListener("pointermove", light);
document.addEventListener("pointerdown", light);
document.addEventListener("focusin", light);

addEventListener("hashchange", () => { scrollTo(0, 0); tip.hidden = true; show(); });
let wait;
addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(() => redraw(), 100); });
show();
