import type { NextRequest } from "next/server";
import { embedCardFonts } from "@/lib/banner/server";
import { contrib3dCard, contrib3dParts, findContrib3dTheme, type Contrib3dPart } from "@/lib/cards/contrib3d";
import { findTheme, messageCard } from "@/lib/cards/render";
import { getGithubData, GithubUserNotFound } from "@/lib/github/fetch";
import { CACHE, svgResponse } from "@/lib/http";

const USER = /^[a-zA-Z0-9-]{1,39}$/;

/**
 * /api/contrib3d?user=<login>
 *   theme=night-view|night-green|night-rainbow|sunset|season|github-dark|github-light
 *   hide=sky,radar,languages,months,footer   animate=false   transparent=true
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const user = q.get("user") ?? "";
  const reply = async (svg: string, cache: string, status = 200) => svgResponse(await embedCardFonts(svg), cache, status);
  const msg = (text: string) => messageCard(text, { theme: findTheme("github-dark") });

  if (!USER.test(user)) return reply(msg("Add ?user=<github username>"), CACHE.none, 400);
  const hide = new Set(
    (q.get("hide") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s): s is Contrib3dPart => (contrib3dParts as readonly string[]).includes(s)),
  );
  const opts = {
    theme: findContrib3dTheme(q.get("theme")),
    animate: q.get("animate") !== "false",
    transparent: q.get("transparent") === "true",
    hide,
  };

  try {
    return reply(contrib3dCard(await getGithubData(user), opts), CACHE.live);
  } catch (err) {
    if (err instanceof GithubUserNotFound) return reply(msg(`User "${user}" not found`), CACHE.remote, 404);
    console.error("3D contributions error:", err);
    return reply(msg("Couldn't reach GitHub, try again later"), CACHE.none, 502);
  }
}
