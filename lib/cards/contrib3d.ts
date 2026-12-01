// 3D contributions: the last year as an isometric city of bars, with a radar of what kind of work it was,
// a language donut and a footer of totals. Pure SVG with SMIL animation; fonts are injected by the caller.

import { glyphs } from "../catalog";
import { calendarWeeks, escapeXml as esc } from "../banner/render";
import { formatCount, type ContributionDay, type GithubData } from "../github/types";

type Rgb = [number, number, number];

export type Contrib3dTheme = {
  label: string;
  bg: string;
  text: string;
  muted: string;
  /** Totals, radar shape. */
  accent: string;
  /** Radar grid and month labels. */
  grid: string;
  /** Night themes get stars and a moon. */
  sky: boolean;
  /** A light theme, for the light copy of a <picture>. */
  light?: boolean;
  /** The theme to show in the other colour scheme. */
  pair: string;
  /** Top colour of a bar. */
  color: (level: ContributionDay["level"], week: number, date: string) => Rgb;
};

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const ramp = (levels: string[]) => {
  const rgb = levels.map(hex);
  return (level: number) => rgb[level];
};

function hsl(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

const nightBlue = ramp(["#193c82", "#1f5ad2", "#2f86f0", "#55b4ff", "#a6e4ff"]);
const nightGreen = ramp(["#0f2a1c", "#0e5a2f", "#13883d", "#26b84a", "#5ff07a"]);
const sunset = ramp(["#2e211c", "#6b2f1c", "#a8441f", "#e0692c", "#ffb05c"]);
const dayBlue = ramp(["#dfe5f5", "#a9c8ff", "#6ea4f5", "#3577e0", "#1747a6"]);
const ghDark = ramp(["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"]);
const ghLight = ramp(["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"]);
// Winter, spring, summer, autumn (northern hemisphere), each from light to strong.
const seasons = [
  ramp(["#ebedf0", "#c6e3ff", "#86c2f7", "#4a95e0", "#1d5fb8"]),
  ramp(["#ebedf0", "#ffd6e8", "#f9a8cf", "#ee6fa8", "#c93b80"]),
  ramp(["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"]),
  ramp(["#ebedf0", "#ffe0a3", "#ffb84d", "#f08a24", "#c2580c"]),
];

export const contrib3dThemes: Record<string, Contrib3dTheme> = {
  "night-view": { pair: "day-view", label: "Night view", bg: "#00000f", text: "#eeeeff", muted: "#9a9ab8", accent: "#ffc837", grid: "#5a5a7a", sky: true, color: nightBlue },
  "night-green": { pair: "github-light", label: "Night green", bg: "#00000f", text: "#eeffee", muted: "#9ab8a4", accent: "#ffc837", grid: "#4f6b5a", sky: true, color: nightGreen },
  "night-rainbow": { pair: "season",
    label: "Night rainbow",
    bg: "#00000f",
    text: "#eeeeff",
    muted: "#9a9ab8",
    accent: "#ffc837",
    grid: "#5a5a7a",
    sky: true,
    color: (level, week) => (level === 0 ? hex("#1c1f3a") : hsl((week * 360) / 53, 0.85, 0.32 + level * 0.07)),
  },
  sunset: { pair: "season", label: "Sunset", bg: "#1c1412", text: "#f3e6dc", muted: "#a48b7d", accent: "#ffb86b", grid: "#5c4339", sky: false, color: sunset },
  season: { pair: "night-view", light: true,
    label: "Seasons",
    bg: "#ffffff",
    text: "#1f2328",
    muted: "#656d76",
    accent: "#d1242f",
    grid: "#c4cad1",
    sky: false,
    color: (level, _, date) => seasons[Math.floor((Number(date.slice(5, 7)) % 12) / 3)](level),
  },
  "day-view": { pair: "night-view", light: true, label: "Day view", bg: "#f4f7ff", text: "#1b1f3a", muted: "#5d6485", accent: "#d97706", grid: "#c5cbe0", sky: false, color: dayBlue },
  "github-dark": { pair: "github-light", label: "GitHub Dark", bg: "#0d1117", text: "#e6edf3", muted: "#8b949e", accent: "#39d353", grid: "#30363d", sky: false, color: ghDark },
  "github-light": { pair: "github-dark", light: true, label: "GitHub Light", bg: "#ffffff", text: "#1f2328", muted: "#656d76", accent: "#1a7f37", grid: "#d0d7de", sky: false, color: ghLight },
};

export const findContrib3dTheme = (name?: string | null) => contrib3dThemes[name ?? ""] ?? contrib3dThemes["night-view"];

export const contrib3dParts = ["sky", "radar", "languages", "months", "footer"] as const;
export type Contrib3dPart = (typeof contrib3dParts)[number];

export type Contrib3dOptions = { theme: Contrib3dTheme; animate: boolean; hide: Set<Contrib3dPart>; transparent?: boolean };

const W = 1280;
const H = 850;
const FONT = `font-family="Inter, -apple-system, 'Segoe UI', sans-serif"`;
const n1 = (v: number) => Math.round(v * 10) / 10;
const rgb = ([r, g, b]: Rgb, k = 1) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;

/** A small deterministic PRNG so a user's sky looks the same on every render. */
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// ---------- the isometric calendar ----------

// One step along a week (to the lower right) or a day (to the lower left).
const SX = 20;
const SY = 20 * Math.tan(Math.PI / 6);
const X0 = 150;
const Y0 = 122;
const GAP = 0.9;
const MAX_H = 112;

const baseOf = (w: number, d: number) => [X0 + (w - d) * SX, Y0 + (w + d) * SY] as const;
/** Lowest y the top edge of the calendar reaches at screen x, before any bar height. */
const topEdgeY = (x: number) => Y0 + ((x - X0) / SX) * SY;

function barHeight(count: number, cap: number) {
  if (count <= 0) return 3;
  return 6 + (MAX_H - 6) * Math.sqrt(Math.min(count, cap) / cap);
}

function calendar3d(d: GithubData, o: Contrib3dOptions) {
  const cols = calendarWeeks(d.calendar, 53);
  // Cap at the 97th percentile so one huge day doesn't flatten everything else.
  const counts = d.calendar.map((c) => c.count).filter((c) => c > 0).sort((a, b) => a - b);
  const cap = Math.max(1, counts[Math.floor(counts.length * 0.97)] ?? 1);

  const cells: { w: number; day: number; c: ContributionDay }[] = [];
  cols.forEach((col, w) => col.forEach((c, day) => c && cells.push({ w, day, c })));
  // Painter's order: farther cells (smaller week + day) first.
  cells.sort((a, b) => a.w + a.day - (b.w + b.day));

  const out: string[] = [];
  for (const { w, day, c } of cells) {
    const [x, y] = baseOf(w, day);
    const h = barHeight(c.count, cap);
    const a = [x, y];
    const b = [x + GAP * SX, y + GAP * SY];
    const cc = [x, y + 2 * GAP * SY];
    const e = [x - GAP * SX, y + GAP * SY];
    const up = (p: number[], k: number) => `${n1(p[0])},${n1(p[1] - k)}`;
    const faces = (k: number) => [
      [a, b, cc, e].map((p) => up(p, k)).join(" "),
      `${up(e, k)} ${up(cc, k)} ${up(cc, 0)} ${up(e, 0)}`,
      `${up(cc, k)} ${up(b, k)} ${up(b, 0)} ${up(cc, 0)}`,
    ];
    const col = o.theme.color(c.level, w, c.date);
    const shades = [1, 0.84, 0.7];
    const end = faces(h);
    // Bars rise in a wave from the oldest week to the newest; empty days stay flat.
    const start = o.animate && c.count > 0 ? faces(3) : null;
    const t = n1((0.05 + (0.55 * w) / 53) * 100) / 100;
    const t2 = Math.min(1, n1((t + 0.3) * 100) / 100);
    const polys = end.map((pts, i) => {
      const anim = start
        ? `<animate attributeName="points" values="${start[i]};${start[i]};${pts};${pts}" keyTimes="0;${t};${t2};1" dur="3s"/>`
        : "";
      return `<polygon points="${pts}" fill="${rgb(col, shades[i])}">${anim}</polygon>`;
    });
    out.push(`<g><title>${c.date}: ${c.count} contribution${c.count === 1 ? "" : "s"}</title>${polys.join("")}</g>`);
  }

  // Month names along the front-left edge, under the first week of each month.
  const months: string[] = [];
  if (!o.hide.has("months")) {
    let last = "";
    cols.forEach((col, w) => {
      const first = col.find(Boolean);
      const m = first?.date.slice(0, 7);
      if (!m || m === last) return;
      last = m;
      if (w === 0 && col[0]?.date.slice(8) !== "01") return; // a partial first month gets no label
      const [x, y] = baseOf(w, 6);
      const label = new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
      months.push(`<text x="${n1(x - 16)}" y="${n1(y + 2 * SY + 20)}" font-size="13" fill="${o.theme.muted}" text-anchor="middle">${label}</text>`);
    });
  }
  return `<g>${out.join("")}</g><g>${months.join("")}</g>`;
}

// ---------- sky ----------

function sky(d: GithubData, o: Contrib3dOptions) {
  const rand = seeded(d.login.toLowerCase());
  const stars: string[] = [];
  for (let tries = 0; stars.length < 70 && tries < 600; tries++) {
    const x = rand() * W;
    const y = 8 + rand() * 520;
    if (y > topEdgeY(x) - MAX_H - 30) continue; // stay clear of the tallest bars
    if (x > 1080 && y < 70) continue; // header text
    const r = n1(0.6 + rand() * 1.3);
    const twinkle =
      o.animate && rand() < 0.35
        ? `<animate attributeName="opacity" values="1;0.2;1" dur="${n1(2 + rand() * 4)}s" begin="${n1(rand() * 3)}s" repeatCount="indefinite"/>`
        : "";
    stars.push(`<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="#ffffff" opacity="${n1(0.4 + rand() * 0.6)}">${twinkle}</circle>`);
  }
  // A crescent: the moon with a background-coloured disc over one side.
  const moon = `<g><circle cx="610" cy="78" r="26" fill="#fff3c4"/><circle cx="622" cy="70" r="24" fill="${o.theme.bg}"/></g>`;
  return `<g>${stars.join("")}${moon}</g>`;
}

// ---------- radar ----------

function radar(d: GithubData, o: Contrib3dOptions) {
  const y = d.year;
  if (!y) return "";
  const t = o.theme;
  const cx = 1010;
  const cy = 300;
  const STEP = 30;
  const axes: [string, number][] = [
    ["Commit", y.commits],
    ["Issue", y.issues],
    ["PR", y.prs],
    ["Review", y.reviews],
    ["Repo", y.repos],
  ];
  const at = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  // Log scale: 1 on the first ring, 10K on the fifth.
  const radius = (v: number) => (v < 1 ? 0 : Math.min(5.6, 1 + Math.log10(v)) * STEP);

  const grid = [1, 2, 3, 4, 5].map((k) => {
    const pts = axes.map((_, i) => at(i, k * STEP).map(n1).join(",")).join(" ");
    return `<polygon points="${pts}" fill="none" stroke="${t.grid}" stroke-dasharray="4 4"/>`;
  });
  const spokes = axes.map((_, i) => {
    const [x, yy] = at(i, 5 * STEP);
    return `<line x1="${cx}" y1="${cy}" x2="${n1(x)}" y2="${n1(yy)}" stroke="${t.grid}" stroke-dasharray="4 4"/>`;
  });
  // Scale ticks along the empty lower-left gap between the Review and Repo spokes.
  const ticks = ["1", "10", "100", "1K", "10K"].map((s, k) => {
    const [x, yy] = at(3.5, (k + 1) * STEP);
    return `<text x="${n1(x)}" y="${n1(yy + 4)}" text-anchor="middle" font-size="11" fill="${t.muted}">${s}</text>`;
  });
  const shape = axes.map(([, v], i) => at(i, radius(v)).map(n1).join(",")).join(" ");
  const fade = o.animate ? `<animate attributeName="opacity" values="0;0;1" keyTimes="0;0.5;1" dur="3s"/>` : "";
  const labels = axes.map(([name, v], i) => {
    const [x, yy] = at(i, 5 * STEP + (i === 0 ? 42 : 34));
    return `<text x="${n1(x)}" y="${n1(yy)}" text-anchor="middle" font-size="18" font-weight="600" fill="${t.text}">${name}<tspan x="${n1(x)}" dy="20" font-size="13" font-weight="400" fill="${t.muted}">${formatCount(v)}</tspan></text>`;
  });
  return `<g>${grid.join("")}${spokes.join("")}${ticks.join("")}
<polygon points="${shape}" fill="${t.accent}" fill-opacity="0.45" stroke="${t.accent}" stroke-width="3" stroke-linejoin="round">${fade}</polygon>
${labels.join("")}</g>`;
}

// ---------- languages ----------

function languages(d: GithubData, o: Contrib3dOptions) {
  const langs = d.languages?.filter((l) => l.size > 0) ?? [];
  if (!langs.length) return "";
  const t = o.theme;
  const total = langs.reduce((n, l) => n + l.size, 0);
  const top = langs.slice(0, 5);
  const rest = total - top.reduce((n, l) => n + l.size, 0);
  const slices = rest / total > 0.005 ? [...top, { name: "Other", color: "#6e7681", size: rest }] : top;

  const cx = 170;
  const cy = 650;
  const R = 112;
  const r = 64;
  let a0 = -Math.PI / 2;
  const arcs = slices.map((l, i) => {
    const a1 = a0 + (l.size / total) * 2 * Math.PI;
    const p = (rad: number, a: number) => `${n1(cx + rad * Math.cos(a))},${n1(cy + rad * Math.sin(a))}`;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    // A full circle can't be one arc; nudge the end so a single language still draws.
    const end = slices.length === 1 ? a1 - 0.0001 : a1;
    const path = `M${p(R, a0)}A${R},${R} 0 ${big} 1 ${p(R, end)}L${p(r, end)}A${r},${r} 0 ${big} 0 ${p(r, a0)}Z`;
    a0 = a1;
    const fade = o.animate ? `<animate attributeName="opacity" values="0;0;1" keyTimes="0;${n1(0.2 + i * 0.08)};1" dur="3s"/>` : "";
    return `<path d="${path}" fill="${l.color}" stroke="${o.transparent ? "none" : t.bg}" stroke-width="2"><title>${esc(l.name)}</title>${fade}</path>`;
  });
  const legend = slices.map((l, i) => {
    const y = 575 + i * 30;
    const pct = (l.size / total) * 100;
    return `<g><rect x="306" y="${y - 9}" width="18" height="18" rx="4" fill="${l.color}"/><text x="334" y="${y + 6}" font-size="17" fill="${t.text}">${esc(l.name)}<tspan fill="${t.muted}" font-size="14"> ${pct < 1 ? "&lt;1" : Math.round(pct)}%</tspan></text></g>`;
  });
  return `<g>${arcs.join("")}${legend.join("")}</g>`;
}

// ---------- footer ----------

const OCTICON_STAR =
  "M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z";
const OCTICON_FORK =
  "M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z";

/** Rough Inter advance width; good enough to space the footer items. */
const textW = (s: string, size: number, bold = false) => s.length * size * (bold ? 0.58 : 0.52);

function footer(d: GithubData, o: Contrib3dOptions) {
  const t = o.theme;
  const y = 828;
  // Laid out from 0, then the whole row is centred once its width is known.
  let x = 0;
  const parts: string[] = [];

  const num = d.contribs.toLocaleString("en-US");
  parts.push(`<text x="${x}" y="${y}" font-size="32" font-weight="700" fill="${t.accent}">${num}<tspan dx="10" font-size="22" font-weight="400" fill="${t.text}">contributions</tspan></text>`);
  x += textW(num, 32, true) + 10 + textW("contributions", 22) + 30;

  const item = (icon: string, value: string, label: string) => {
    parts.push(icon.replace("{x}", String(n1(x))));
    x += 38;
    parts.push(`<text x="${n1(x)}" y="${y}" font-size="28" font-weight="700" fill="${t.text}">${value}<tspan font-size="16" font-weight="400" fill="${t.muted}"> ${label}</tspan></text>`);
    x += textW(value, 28, true) + textW(` ${label}`, 16) + 30;
  };
  const octicon = (path: string) => `<g transform="translate({x} ${y - 26}) scale(1.9)"><path fill-rule="evenodd" d="${path}" fill="${t.text}"/></g>`;
  if (d.stars !== undefined) item(octicon(OCTICON_STAR), formatCount(d.stars), "stars");
  if (d.forks !== undefined) item(octicon(OCTICON_FORK), formatCount(d.forks), "forks");
  const flame = glyphs.flame;
  if (flame && d.longest.length > 0)
    item(
      `<g transform="translate({x} ${y - 27}) scale(1.25)" fill="none" stroke="${t.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${flame.body}</g>`,
      String(d.longest.length),
      "day streak",
    );
  const width = x - 30; // drop the gap after the last item
  return `<g transform="translate(${n1((W - width) / 2)} 0)">${parts.join("")}</g>`;
}

// ---------- card ----------

export function contrib3dCard(d: GithubData, o: Contrib3dOptions) {
  const t = o.theme;
  const name = d.name || d.login;
  const days = d.calendar;
  const span = days.length ? `${days[0].date} / ${days[days.length - 1].date}` : "";
  const header = `<g text-anchor="end"><text x="${W - 24}" y="40" font-size="22" font-weight="700" fill="${t.text}">${esc(name)}</text><text x="${W - 24}" y="62" font-size="14" fill="${t.muted}">${span}</text></g>`;

  const body = [
    // The moon is cut with a background-coloured disc, so no sky on a transparent card.
    t.sky && !o.transparent && !o.hide.has("sky") ? sky(d, o) : "",
    calendar3d(d, o),
    o.hide.has("radar") ? "" : radar(d, o),
    o.hide.has("languages") ? "" : languages(d, o),
    o.hide.has("footer") ? "" : footer(d, o),
    header,
  ];
  const title = `${name}'s contributions in 3D`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" ${FONT}>`,
    `<title>${esc(title)}</title>`,
    `<style></style>`, // embedCardFonts injects the @font-face rules here
    o.transparent ? "" : `<rect width="${W}" height="${H}" fill="${t.bg}"/>`,
    ...body,
    `</svg>`,
  ].join("\n");
}
