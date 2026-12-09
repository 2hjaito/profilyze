import type { NextRequest } from "next/server";
import { avatarUrl, embedCardFonts, fetchCardImage } from "@/lib/banner/server";
import { metricsCard, metricsParts, type MetricsPart } from "@/lib/cards/metrics";
import { findTheme, messageCard } from "@/lib/cards/render";
import { getGithubData, GithubUserNotFound } from "@/lib/github/fetch";
import { CACHE, svgResponse } from "@/lib/http";

const USER = /^[a-zA-Z0-9-]{1,39}$/;

/**
 * /api/metrics?user=<login>
 *   theme=github-dark|...   bio=<short about-me text>   avatar=0
 *   hide=about,activity,community,languages,streaks,recent   hide_border=true   transparent=true
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const user = q.get("user") ?? "";
  const theme = findTheme(q.get("theme"));
  const reply = async (svg: string, cache: string, status = 200) => svgResponse(await embedCardFonts(svg), cache, status);

  if (!USER.test(user)) return reply(messageCard("Add ?user=<github username>", { theme }), CACHE.none, 400);
  const hide = new Set(
    (q.get("hide") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s): s is MetricsPart => (metricsParts as readonly string[]).includes(s)),
  );

  try {
    const data = await getGithubData(user);
    const avatar = q.get("avatar") === "0" ? undefined : ((await fetchCardImage(avatarUrl(data, 96), 96)) ?? undefined);
    const svg = metricsCard(data, {
      theme,
      hideBorder: q.get("hide_border") === "true",
      transparent: q.get("transparent") === "true",
      hide,
      bio: (q.get("bio") ?? "").slice(0, 280),
      avatar,
    });
    return reply(svg, CACHE.live);
  } catch (err) {
    if (err instanceof GithubUserNotFound) return reply(messageCard(`User "${user}" not found`, { theme }), CACHE.remote, 404);
    console.error("Metrics card error:", err);
    return reply(messageCard("Couldn't reach GitHub, try again later", { theme }), CACHE.none, 502);
  }
}
