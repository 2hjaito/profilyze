/** Shared client-side query contract for the Duolingo builder. */
export type DuolingoSnapshot = {
  user: string;
  timeZone: string;
  streak: number;
  practicedToday: boolean;
  state: "done" | "todo" | "urgent" | "lost";
};

export type DuolingoPathOptions = {
  user: string;
  githubUser: string;
  timeZone: string;
  theme: string;
  lang: string;
  showName: boolean;
  showGithubName: boolean;
  showStreak: boolean;
  showMessage: boolean;
  showArt: boolean;
  mascotState: string;
};

export function duolingoStatusPath(user: string, timeZone: string) {
  if (!user || !timeZone) return "";
  return `/api/duolingo?${new URLSearchParams({ user, tz: timeZone, format: "json", v: "7" })}`;
}

export function readDuolingoSnapshot(value: unknown, user: string, timeZone: string): DuolingoSnapshot {
  if (!value || typeof value !== "object") throw new Error("Invalid Duolingo response");
  const data = value as Record<string, unknown>;
  if (
    data.user !== user || data.timeZone !== timeZone ||
    typeof data.streak !== "number" || !Number.isInteger(data.streak) || data.streak < 0 || data.streak > 99999 ||
    typeof data.practicedToday !== "boolean" ||
    typeof data.state !== "string" || !["done", "todo", "urgent", "lost"].includes(data.state)
  ) throw new Error("Invalid Duolingo response");
  return data as DuolingoSnapshot;
}

/** A snapshot is for previews only. Omit it to produce a live README URL. */
export function buildDuolingoPath(options: DuolingoPathOptions, snapshot?: DuolingoSnapshot) {
  const o = options;
  if (!o.user || !o.timeZone) return "";
  if (snapshot && (snapshot.user !== o.user || snapshot.timeZone !== o.timeZone)) return "";
  const show = [
    o.showName && "name",
    o.showGithubName && !!o.githubUser && "github",
    o.showStreak && "streak",
    o.showMessage && "message",
    o.showArt && "art",
  ].filter(Boolean).join(",");
  const q = new URLSearchParams({
    user: o.user, theme: o.theme, lang: o.lang, tz: o.timeZone, show, v: "7",
  });
  if (o.showGithubName && o.githubUser) q.set("github", o.githubUser);
  if (snapshot) {
    q.set("preview", "1");
    q.set("streak", String(snapshot.streak));
    q.set("today", snapshot.practicedToday ? "1" : "0");
    q.set("state", o.theme === "mascot" && o.mascotState !== "auto" ? o.mascotState : snapshot.state);
  }
  return `/api/duolingo?${q}`;
}
