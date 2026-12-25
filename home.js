// The galaxy, quietly, behind the home page. If its server is down, the page is just the words.
import { createSky } from "./sky.js";
import { API } from "./config.js";

try {
  const { stars } = await (await fetch(`${API}/stars`)).json();
  if (stars.length) {
    const link = document.querySelector("#sky");
    link.hidden = false;
    const words = [...document.querySelectorAll("main h1, main h2, main p, main li, main .links")];
    createSky(link.querySelector("canvas"), { labels: false, fps: 30, avoid: () => words.map(w => w.getBoundingClientRect()) })
      .set(stars.map(s => ({ ...s, share: s.answered / 23 })));
    document.querySelector("#count").textContent = ` ${stars.length} ${stars.length === 1 ? "star" : "stars"} so far.`;
  }
} catch {}
