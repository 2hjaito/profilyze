// "Metrics" card: one tall profile summary (identity, activity, community, languages, streaks, last days),
// modelled on lowlighter/metrics' classic template. Pure SVG, no foreignObject, so it renders inside <img>
// on GitHub. Colours come from the shared card themes; fonts are injected by the caller.

import { glyphs } from "../catalog";
import { escapeXml as esc } from "../banner/render";
import { formatCount, type GithubData } from "../github/types";
import type { Theme } from "./render";

export const metricsParts = ["about", "activity", "community", "languages", "streaks", "recent"] as const;
export type MetricsPart = (typeof metricsParts)[number];

export type MetricsOptions = {
  theme: Theme;
  hideBorder?: boolean;
  transparent?: boolean;
  hide: Set<MetricsPart>;
  /** Short "About me" text. */
  bio?: string;
  /** Avatar as a data URI; the circle is left out without it. */
  avatar?: string;
  /** Overrides the footer date, for tests. */
  now?: Date;
};

const W = 480;
const PAD = 24;
const COL = 216;
const FONT = `font-family="Inter, -apple-system, 'Segoe UI', sans-serif"`;

const glyph = (name: string, x: number, y: number, color: string) =>
  `<g transform="translate(${x} ${y}) scale(.6667)" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]?.body ?? ""}</g>`;

/** Greedy wrap by character count (Inter 13px is about 6.6px a character). */
function wrap(text: string, max: number, lines: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + word.length + 1 > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  if (out.length > lines) {
    out.length = lines;
    out[lines - 1] = `${out[lines - 1].slice(0, max - 1).trimEnd()}…`;
  }
  return out;
}

export function metricsCard(d: GithubData, o: MetricsOptions) {
  const t = o.theme;
  const show = (p: MetricsPart) => !o.hide.has(p);
  const body: string[] = [];
  let y = PAD;

  const heading = (icon: string, label: string) => {
    y += 12;
    body.push(
      glyph(icon, PAD, y - 13, t.accent),
      `<text x="${PAD + 24}" y="${y}" font-size="15" font-weight="600" fill="${t.title}">${esc(label)}</text>`,
    );
    y += 12;
  };
  /** Fields in two columns; each is an icon, a bold value and a label. */
  const fields = (rows: [string, string | number | undefined, string][]) => {
    const shown = rows.filter(([, v]) => v !== undefined);
    shown.forEach(([icon, value, label], i) => {
      const x = PAD + (i % 2) * COL;
      const ly = y + 14 + Math.floor(i / 2) * 24;
      body.push(
        glyph(icon, x, ly - 12, t.muted),
        `<text x="${x + 24}" y="${ly}" font-size="13" fill="${t.text}"><tspan font-weight="700" fill="${t.title}">${esc(String(typeof value === "number" ? formatCount(value) : value))}</tspan> ${esc(label)}</text>`,
      );
    });
    y += Math.ceil(shown.length / 2) * 24 + 4;
  };

  // ---- identity ----
  const name = d.name || d.login;
  if (o.avatar) {
    body.push(
      `<clipPath id="mav"><circle cx="${PAD + 16}" cy="${y + 16}" r="16"/></clipPath>`,
      `<image href="${o.avatar}" x="${PAD}" y="${y}" width="32" height="32" clip-path="url(#mav)" preserveAspectRatio="xMidYMid slice"/>`,
    );
  }
  const tx = o.avatar ? PAD + 44 : PAD;
  body.push(
    `<text x="${tx}" y="${y + 15}" font-size="18" font-weight="700" fill="${t.title}">${esc(name)}</text>`,
    `<text x="${tx}" y="${y + 31}" font-size="12" fill="${t.muted}">@${esc(d.login)}</text>`,
  );
  y += 40;
  fields([
    ["users", d.followers, "followers"],
    ["repo", d.contributedTo, "repositories contributed to"],
  ]);

  // ---- about ----
  const bio = (o.bio ?? "").trim();
  if (show("about") && bio) {
    heading("zap", "About me");
    const lines = wrap(bio, 64, 4);
    lines.forEach((l, i) => body.push(`<text x="${PAD}" y="${y + 13 + i * 18}" font-size="13" fill="${t.text}">${esc(l)}</text>`));
    y += lines.length * 18 + 6;
  }

  // ---- activity ----
  if (show("activity")) {
    heading("activity", "Activity");
    const yr = d.year;
    fields([
      ["commit", yr?.commits ?? d.commits, "commits"],
      ["pr", yr?.prs ?? d.prs, "pull requests opened"],
      ["eye", yr?.reviews, "pull requests reviewed"],
      ["issue", yr?.issues ?? d.issues, "issues opened"],
    ]);
  }

  // ---- community ----
  if (show("community")) {
    heading("users", "Community stats");
    fields([
      ["repo", d.repos, "repositories"],
      ["star", d.stars, "stars received"],
      ["users", d.followers, "followers"],
      ["code", d.forks, "forks of your repos"],
    ]);
  }

  // ---- languages ----
  const langs = (d.languages ?? []).slice(0, 8);
  if (show("languages") && langs.length) {
    heading("code", "Most used languages");
    const total = langs.reduce((n, l) => n + l.size, 0) || 1;
    const barW = W - PAD * 2;
    let x = PAD;
    const segs = langs.map((l) => {
      const w = (l.size / total) * barW;
      const s = `<rect x="${x.toFixed(2)}" y="${y + 4}" width="${w.toFixed(2)}" height="8" fill="${l.color}"/>`;
      x += w;
      return s;
    });
    body.push(
      `<clipPath id="mbar"><rect x="${PAD}" y="${y + 4}" width="${barW}" height="8" rx="4"/></clipPath>`,
      `<g clip-path="url(#mbar)">${segs.join("")}</g>`,
    );
    langs.forEach((l, i) => {
      const lx = PAD + (i % 2) * COL;
      const ly = y + 34 + Math.floor(i / 2) * 22;
      body.push(
        `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${l.color}"/>`,
        `<text x="${lx + 16}" y="${ly}" font-size="12" fill="${t.text}">${esc(l.name)} <tspan fill="${t.muted}">${((l.size / total) * 100).toFixed(1)}%</tspan></text>`,
      );
    });
    y += 22 + Math.ceil(langs.length / 2) * 22 + 6;
  }

  // ---- streaks ----
  if (show("streaks")) {
    heading("flame", "Commit streaks");
    const busiest = Math.max(0, ...d.calendar.map((c) => c.count));
    const avg = d.calendar.length ? d.contribs / d.calendar.length : 0;
    fields([
      ["flame", `${d.current.length} days`, "current streak"],
      ["trophy", `${d.longest.length} days`, "best streak"],
      ["zap", formatCount(busiest), "in the busiest day"],
      ["activity", `~${avg.toFixed(1)}`, "per day on average"],
    ]);
  }

  // ---- last 14 days ----
  if (show("recent") && d.calendar.length) {
    heading("calendar", "Last 14 days");
    const days = d.calendar.slice(-14);
    const gap = (W - PAD * 2 - days.length * 20) / Math.max(1, days.length - 1);
    days.forEach((c, i) =>
      body.push(`<rect x="${(PAD + i * (20 + gap)).toFixed(1)}" y="${y + 2}" width="20" height="20" rx="4" fill="${t.levels[c.level]}"><title>${esc(c.date)}: ${c.count}</title></rect>`),
    );
    y += 32;
  }

  // ---- footer ----
  const stamp = (o.now ?? new Date()).toISOString().slice(0, 10);
  y += 18;
  body.push(`<text x="${W - PAD}" y="${y}" text-anchor="end" font-size="10" font-style="italic" fill="${t.muted}">Includes private contributions · updated ${stamp}</text>`);
  const H = y + 18;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(d.login)}'s GitHub metrics" ${FONT}>`,
    `<title>${esc(d.login)}'s GitHub metrics</title>`,
    `<style></style>`,
    `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="${o.transparent ? "none" : t.bg}" stroke="${o.hideBorder ? "none" : t.border}"/>`,
    ...body,
    `</svg>`,
  ].join("\n");
}
