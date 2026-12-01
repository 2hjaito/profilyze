import type { NextRequest } from "next/server";
import { embedCardFonts } from "@/lib/banner/server";
import { duolingoCard, isDuolingoState, isDuolingoTheme, stateFor, type DuolingoShow } from "@/lib/cards/duolingo";
import { DuolingoUserNotFound, getDuolingoStatus, hourIn } from "@/lib/duolingo";
import { CACHE, errorSvg, svgResponse } from "@/lib/http";

// user is always the Duolingo account used for the data lookup.
// show=name,github,streak,message,art controls the independently visible parts.
// `name` keeps the existing meaning: the Duolingo username.
// github=<GitHub username> supplies only the optional GitHub label.
// format=json returns one automatic status snapshot for all builder previews.
// streak=<number>&today=0|1 renders fixed values without a data lookup.
// preview=1 prevents those fixed preview images from being cached.
// Copied README URLs must omit format, preview, streak, today and forced state.

const USER = /^[\w.-]{1,40}$/;
const GITHUB_USER = /^[a-zA-Z0-9-]{1,39}$/;
const NO_STORE = "no-store";
// Retain the existing policy for public README images. Builder previews below
// share a fixed status snapshot and never use this per-image live cache.
const LIVE_CACHE = "public, max-age=300, s-maxage=900, stale-while-revalidate=300";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": NO_STORE,
    },
  });
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const wantsJson = q.get("format") === "json";
  const preview = q.get("preview") === "1";
  const user = q.get("user") ?? "";
  const github = q.get("github") ?? "";
  const t = q.get("theme");
  const theme = isDuolingoTheme(t) ? t : "mascot";
  const lang = q.get("lang") === "vi" ? "vi" : "en";
  const tz = (q.get("tz") ?? "").slice(0, 64) || "UTC";
  // Nullish fallback is deliberate: show= means hide every optional part.
  const parts = (q.get("show") ?? "streak,message,art").split(",");
  const show: DuolingoShow = {
    name: parts.includes("name") && USER.test(user) ? user : undefined,
    githubName: parts.includes("github") && GITHUB_USER.test(github) ? github : undefined,
    streak: parts.includes("streak"),
    message: parts.includes("message"),
    art: parts.includes("art"),
  };
  const st = q.get("state");
  const forced = isDuolingoState(st) ? st : undefined;
  const fixed = Number(q.get("streak"));

  // JSON always describes a real lookup; never accept a caller's fixed values.
  if (!wantsJson && Number.isInteger(fixed) && fixed >= 0 && q.has("streak")) {
    return svgResponse(
      await embedCardFonts(duolingoCard(Math.min(fixed, 99999), theme, forced ?? (q.get("today") !== "0" ? "done" : "todo"), lang, show)),
      preview ? NO_STORE : CACHE.static,
    );
  }

  if (!USER.test(user)) {
    const message = "Add ?user=<duolingo username>";
    return wantsJson ? jsonResponse({ error: message }, 400) : svgResponse(errorSvg(message), NO_STORE, 400);
  }

  try {
    const { streak, practicedToday } = await getDuolingoStatus(user, tz);
    if (!Number.isInteger(streak) || streak < 0 || typeof practicedToday !== "boolean") {
      throw new Error("Duolingo returned an invalid streak status");
    }
    const value = Math.min(streak, 99999);
    const automaticState = stateFor(value, practicedToday, hourIn(tz));

    if (wantsJson) {
      return jsonResponse({ user, timeZone: tz, streak: value, practicedToday, state: automaticState });
    }

    // A manually requested live preview also opts out of the SVG response cache.
    // This does not bypass any cache inside getDuolingoStatus itself.
    return svgResponse(
      await embedCardFonts(duolingoCard(value, theme, forced ?? automaticState, lang, show)),
      preview ? NO_STORE : LIVE_CACHE,
    );
  } catch (err) {
    if (err instanceof DuolingoUserNotFound) {
      const message = `Duolingo user "${user}" not found`;
      return wantsJson ? jsonResponse({ error: message }, 404) : svgResponse(errorSvg(message), NO_STORE, 404);
    }
    console.error("Duolingo card error:", err);
    const message = "Couldn't reach Duolingo, try again later";
    return wantsJson ? jsonResponse({ error: message }, 502) : svgResponse(errorSvg(message), NO_STORE, 502);
  }
}
