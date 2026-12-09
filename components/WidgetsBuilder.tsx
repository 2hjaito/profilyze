"use client";

import { useEffect, useState } from "react";
import { FiCheck, FiCopy, FiRefreshCw } from "react-icons/fi";
import { kitThemes } from "@/lib/cards/kit-meta";
import { themes } from "@/lib/cards/render";
import { contrib3dThemes } from "@/lib/cards/contrib3d";
import { duolingoThemes } from "@/lib/cards/duolingo";
import { buildDuolingoPath, duolingoStatusPath, readDuolingoSnapshot, type DuolingoSnapshot } from "@/lib/cards/duolingo-preview";
import { palettes } from "@/lib/cards/terminal";
import { AUTHOR, SITE_URL } from "@/lib/site";
import { inputCls, Panel, Select, Toggle } from "./editor/ui";
import { usePersistentState } from "./usePersistentState";

const CARDS = [
  { id: "streak", title: "Streak", desc: "All-time contributions, current and longest streak." },
  { id: "graph", title: "Contribution graph", desc: "The last year of activity, in any theme." },
  { id: "stats", title: "Stats", desc: "Stars, commits, PRs, issues and followers." },
  { id: "languages", title: "Top languages", desc: "Languages across your own repositories." },
] as const;

const TERMINAL_CARDS = [
  { id: "terminal", title: "Terminal", desc: "Neofetch style: your avatar as ASCII art next to live stats." },
  { id: "terminal-repo", title: "Repository terminal", desc: "The same card for one repository." },
  { id: "hexdump", title: "Hexdump header", desc: "Your intro as a memory dump in a debugger window." },
  { id: "activity", title: "Activity", desc: "Contributions as a memory map, recent pushes as a call stack." },
] as const;

const KIT_CARDS: { id: string; title: string; desc: string; q: (user: string, repo: string) => string; width?: string }[] = [
  { id: "header", title: "Header", desc: "Name, role and a line about you; your avatar or a dotted globe on the right.", q: (u) => `header?user=${u}&avatar=1&role=Developer&bio=A+line+or+two+about+what+you+build.`, width: "100%" },
  {
    id: "player",
    title: "Player card",
    desc: "Retro game look, always dark: level and XP from contributions, a night skyline, stats and skill bars.",
    q: (u) => `player?user=${u}&role=Developer&focus=Backend+/+Web&bio=Building+things+that+stay+up.&status=Open+to+work`,
    width: "100%",
  },
  { id: "label", title: "Section label", desc: "A heading with a rule, to replace ### headings.", q: () => "label?text=Projects&icon=folder", width: "100%" },
  { id: "button", title: "Link button", desc: "Website, social or mail, with an icon.", q: () => "button?label=Portfolio&icon=globe", width: "" },
  { id: "project-feature", title: "Project, wide", desc: "Text on the left, a screenshot on the right (image=og uses GitHub's preview).", q: (_, r) => `project?size=feature&repo=${r}&image=og`, width: "100%" },
  { id: "project-half", title: "Project, half width", desc: "Two per row; fixed height so rows line up.", q: (_, r) => `project?size=half&repo=${r}&image=og&num=02`, width: "49%" },
  { id: "project-small", title: "Project, small", desc: "Three per row: a name, a corner note and two lines.", q: (_, r) => `project?size=small&repo=${r}`, width: "32.5%" },
  { id: "numbers", title: "Numbers", desc: "Up to four big numbers; ?item=value|label, or your GitHub numbers.", q: (u) => `numbers?user=${u}`, width: "100%" },
  {
    id: "stack",
    title: "Tech stack",
    desc: "Grouped logos with a line of context, then the rest of your toolbox.",
    q: () => "stack?group=Frontend|Interfaces+people+enjoy+using.|typescript,react,nextjs,tailwindcss&group=Backend|APIs+and+services+that+stay+up.|nodejs,postgresql,redis&also=docker,git,github,linux,figma&also_label=Also+in+the+toolbox",
    width: "100%",
  },
  { id: "contributions", title: "Contributions", desc: "The last year in the accent colour, with streaks and your busiest day.", q: (u) => `contributions?user=${u}`, width: "100%" },
  { id: "radar", title: "Radar", desc: "?data=Label:value,… for interests, or ?user= for your languages.", q: () => "radar?title=My+Interests&data=DeFi:5,PayFi:3,Assets:1,DePIN:2,Privacy:4,Identity:5,Funding:6,DAOs:9", width: "460" },
];

function useDuolingoSnapshot(user: string, timeZone: string, enabled: boolean, revision: number) {
  const path = enabled ? duolingoStatusPath(user, timeZone) : "";
  const key = path ? `${path}:${revision}` : "";
  const [result, setResult] = useState<{ key: string; data?: DuolingoSnapshot; error?: string }>({ key: "" });

  useEffect(() => {
    // Clear the previous identity even during debounce. Returning A → B → A
    // must not make an older A snapshot look like the pending request finished.
    setResult({ key });
    if (!path) return;
    const controller = new AbortController();
    let obsolete = false;
    const timeout = setTimeout(() => controller.abort(), 20000);

    async function load() {
      try {
        const response = await fetch(path, { cache: "no-store", signal: controller.signal });
        const body: unknown = await response.json();
        if (!response.ok) {
          const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
            ? body.error : "Could not load Duolingo data";
          throw new Error(message);
        }
        const data = readDuolingoSnapshot(body, user, timeZone);
        if (!obsolete) setResult({ key, data });
      } catch (error) {
        if (!obsolete) {
          setResult({ key, error: controller.signal.aborted
            ? "Duolingo took too long to respond. Click Refresh data to retry."
            : error instanceof Error ? error.message : "Could not load Duolingo data" });
        }
      } finally {
        clearTimeout(timeout);
      }
    }
    void load();
    return () => {
      obsolete = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [path, key, user, timeZone]);

  const current = key && result.key === key ? result : undefined;
  return { data: current?.data, error: current?.error, loading: !!key && !current?.data && !current?.error };
}

export default function WidgetsBuilder() {
  const [opts, setOpts, loaded] = usePersistentState("profilyze:widgets", {
    user: AUTHOR.github,
    theme: "github-dark",
    hideBorder: false,
    transparent: false,
    palette: "aurora",
    mode: "dark",
    repo: "2hjaito/profilyze",
    kit: "native",
    kitMode: "auto",
    duoUser: "",
    duoLang: "en",
    duoState: "auto",
    duoShowName: false,
    duoShowGithubName: false,
    duoStreak: true,
    duoMessage: true,
    duoArt: true,
    c3dTheme: "night-view",
    c3dLight: "day-view",
    c3dMode: "auto",
    c3dRadar: true,
    c3dLanguages: true,
    c3dSky: true,
    c3dAnimate: true,
    metricsBio: "",
  });
  const { user, theme, hideBorder, transparent } = opts;
  const setOpt = <K extends keyof typeof opts>(k: K) => (v: (typeof opts)[K]) => setOpts((o) => ({ ...o, [k]: v }));
  const setUser = setOpt("user");
  const setTheme = setOpt("theme");
  const setHideBorder = setOpt("hideBorder");
  const setTransparent = setOpt("transparent");
  const duoName = opts.duoUser || user;
  // Empty initial identities prevent any default-account request before storage loads.
  const [debounced, setDebounced] = useState({ user: "", repo: "", duolingo: "" });
  const [timeZone, setTimeZone] = useState("");
  const [duoRevision, setDuoRevision] = useState(0);
  const debouncedUser = debounced.user;
  const userReady = loaded && debouncedUser === user;
  const repoReady = loaded && debounced.repo === opts.repo;
  const duoReady = loaded && !!duoName && debounced.duolingo === duoName && !!timeZone;
  const duoLabelReady = !opts.duoShowGithubName || userReady;
  const duoStatus = useDuolingoSnapshot(debounced.duolingo, timeZone, duoReady, duoRevision);

  useEffect(() => {
    try { setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"); }
    catch { setTimeZone("UTC"); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => setDebounced({ user, repo: opts.repo, duolingo: duoName }), 500);
    return () => clearTimeout(t);
  }, [loaded, user, opts.repo, duoName]);

  const terminalQuery = (id: string) => {
    const p = new URLSearchParams({ palette: opts.palette });
    if (opts.mode !== "auto") p.set("mode", opts.mode);
    if (id === "terminal-repo") {
      if (!repoReady || !/^[\w-]+\/[\w.-]+$/.test(debounced.repo)) return "";
      p.set("repo", debounced.repo);
      return `/api/terminal?${p}`;
    }
    if (!userReady || !debouncedUser) return "";
    p.set("user", debouncedUser);
    return `/api/${id}?${p}`;
  };

  const kitPath = (c: (typeof KIT_CARDS)[number]) => {
    if (!userReady || !debouncedUser || !repoReady) return "";
    const repo = /^[\w-]+\/[\w.-]+$/.test(debounced.repo) ? debounced.repo : "2hjaito/profilyze";
    return `/api/kit/${c.q(debouncedUser, repo)}&theme=${opts.kit}`;
  };
  const kitSnippet = (c: (typeof KIT_CARDS)[number], path: string) => {
    const url = `${SITE_URL}${path}`;
    const size = c.width ? `width="${c.width}"` : 'height="40"';
    return opts.kitMode === "auto"
      ? `<picture><source media="(prefers-color-scheme: dark)" srcset="${url}&mode=dark" /><img src="${url}&mode=light" alt="${c.title}" ${size} /></picture>`
      : `<img src="${url}&mode=${opts.kitMode}" alt="${c.title}" ${size} />`;
  };

  const duoPath = (look: string, preview = false) => {
    if (!duoReady || !duoLabelReady || (preview && !duoStatus.data)) return "";
    return buildDuolingoPath({
      user: debounced.duolingo,
      githubUser: debouncedUser,
      theme: look,
      lang: opts.duoLang,
      timeZone,
      showName: opts.duoShowName,
      showGithubName: opts.duoShowGithubName,
      showStreak: opts.duoStreak,
      showMessage: opts.duoMessage,
      showArt: opts.duoArt,
      mascotState: opts.duoState,
    }, preview ? duoStatus.data : undefined);
  };

  const contrib3dPath = (theme: string) => {
    if (!debouncedUser) return "";
    const p = new URLSearchParams({ user: debouncedUser, theme });
    const hide = [!opts.c3dRadar && "radar", !opts.c3dLanguages && "languages", !opts.c3dSky && "sky"].filter(Boolean).join(",");
    if (hide) p.set("hide", hide);
    if (!opts.c3dAnimate) p.set("animate", "false");
    return `/api/contrib3d?${p}`;
  };
  const c3dAuto = opts.c3dMode === "auto";
  const c3dDarkPath = contrib3dPath(opts.c3dTheme);
  const c3dLightPath = c3dAuto ? contrib3dPath(opts.c3dLight) : "";
  /** "Follow GitHub's theme" gives a <picture>: GitHub shows the dark copy in dark mode, the light one otherwise. */
  const c3dSnippet = !c3dDarkPath
    ? ""
    : c3dAuto
      ? `<picture><source media="(prefers-color-scheme: dark)" srcset="${SITE_URL}${c3dDarkPath}" /><img src="${SITE_URL}${c3dLightPath}" alt="3D contributions" width="100%" /></picture>`
      : `<img src="${SITE_URL}${c3dDarkPath}" alt="3D contributions" width="100%" />`;
  const metricsPath = debouncedUser
    ? `/api/metrics?${new URLSearchParams({ user: debouncedUser, theme, ...(opts.metricsBio.trim() ? { bio: opts.metricsBio.trim() } : {}), ...(hideBorder ? { hide_border: "true" } : {}), ...(transparent ? { transparent: "true" } : {}) })}`
    : "";
  const c3dOptions = (light?: boolean) =>
    Object.entries(contrib3dThemes)
      .filter(([, t]) => light === undefined || !!t.light === light)
      .map(([value, t]) => ({ value, label: t.label }));

  const query = (card: string) => {
    const p = new URLSearchParams({ user: debouncedUser, theme });
    if (hideBorder) p.set("hide_border", "true");
    if (transparent) p.set("transparent", "true");
    return `/api/github/${card}?${p}`;
  };

  const duoPending = !loaded ? "Restoring options…"
    : !duoName ? "Enter a Duolingo username, or a GitHub username to use the same handle."
    : !duoReady || !duoLabelReady ? "Waiting for your username…"
    : "Loading Duolingo data…";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-20 lg:self-start">
        <Panel title="Options">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">GitHub username</span>
            <input className={inputCls} value={user} onChange={(e) => setUser(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39))} />
            <span className="mt-1.5 block text-xs text-muted">Used for GitHub widgets.</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">Duolingo username</span>
            <input className={inputCls} value={opts.duoUser} placeholder="Your Duolingo username" onChange={(e) => setOpt("duoUser")(e.target.value.replace(/[^\w.-]/g, "").slice(0, 40))} />
            <span className="mt-1.5 block text-xs text-muted">
              {opts.duoUser ? "Used for Duolingo widgets." : user
                ? `Leave empty to look up @${user} on Duolingo.`
                : "Enter your Duolingo username."}
            </span>
          </label>
          <div className="space-y-3 border-t border-line pt-3">
            <p className="text-xs font-medium text-muted">GitHub card appearance</p>
            <Select label="Theme" value={theme} options={Object.entries(themes).map(([value, t]) => ({ value, label: t.label }))} onChange={setTheme} />
            <Toggle label="Hide border" checked={hideBorder} onChange={setHideBorder} />
            <Toggle label="Transparent background" checked={transparent} onChange={setTransparent} />
          </div>
        </Panel>
        <Panel title="Metrics card" className="mt-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">About me</span>
            <textarea className={inputCls} rows={3} maxLength={280} value={opts.metricsBio} placeholder="A line or two. Leave empty to hide the section."
              onChange={(e) => setOpt("metricsBio")(e.target.value)} />
          </label>
          <p className="text-xs text-muted">Uses the GitHub card theme above.</p>
        </Panel>
        <Panel title="Terminal cards" className="mt-4">
          <Select label="Palette" value={opts.palette} options={Object.entries(palettes).map(([value, p]) => ({ value, label: p.label }))} onChange={setOpt("palette")} />
          <Select label="Colours" value={opts.mode} options={[
            { value: "auto", label: "Follow viewer" },
            { value: "dark", label: "Always dark" },
            { value: "light", label: "Always light" },
          ]} onChange={setOpt("mode")} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">Repository</span>
            <input className={inputCls} value={opts.repo} placeholder="owner/name" onChange={(e) => setOpt("repo")(e.target.value.trim())} />
          </label>
        </Panel>
        <Panel title="Profile kit" className="mt-4">
          <Select label="Style" value={opts.kit} options={Object.entries(kitThemes).map(([value, k]) => ({ value, label: `${k.label} · ${k.desc}` }))} onChange={setOpt("kit")} />
          <Select label="Colours" value={opts.kitMode} options={[
            { value: "auto", label: "Follow GitHub's theme" },
            { value: "dark", label: "Always dark" },
            { value: "light", label: "Always light" },
          ]} onChange={setOpt("kitMode")} />
        </Panel>
        <Panel title="3D contributions" className="mt-4">
          <Select
            label="Colours"
            value={opts.c3dMode}
            options={[
              { value: "auto", label: "Follow GitHub's theme" },
              { value: "fixed", label: "Always one theme" },
            ]}
            onChange={(v) => {
              // Coming back to auto with a light theme picked: move it to the light slot.
              const t = contrib3dThemes[opts.c3dTheme];
              if (v === "auto" && t?.light) setOpts((o) => ({ ...o, c3dMode: v, c3dTheme: t.pair, c3dLight: opts.c3dTheme }));
              else setOpt("c3dMode")(v);
            }}
          />
          <Select
            label={c3dAuto ? "Theme in dark mode" : "Theme"}
            value={opts.c3dTheme}
            options={c3dOptions(c3dAuto ? false : undefined)}
            onChange={(v) =>
              // Picking a dark theme suggests its light partner; the light one can still be changed after.
              setOpts((o) => ({ ...o, c3dTheme: v, ...(c3dAuto ? { c3dLight: contrib3dThemes[v]?.pair ?? o.c3dLight } : {}) }))
            }
          />
          {c3dAuto && <Select label="Theme in light mode" value={opts.c3dLight} options={c3dOptions(true)} onChange={setOpt("c3dLight")} />}
          <Toggle label="Radar of commits, issues, PRs, reviews" checked={opts.c3dRadar} onChange={setOpt("c3dRadar")} />
          <Toggle label="Language donut" checked={opts.c3dLanguages} onChange={setOpt("c3dLanguages")} />
          <Toggle label="Stars and moon (night themes)" checked={opts.c3dSky} onChange={setOpt("c3dSky")} />
          <Toggle label="Animate (bars rise on load)" checked={opts.c3dAnimate} onChange={setOpt("c3dAnimate")} />
        </Panel>
        <Panel title="Duolingo" className="mt-4">
          <Select label="Language" value={opts.duoLang} options={[
            { value: "en", label: "English" },
            { value: "vi", label: "Tiếng Việt" },
          ]} onChange={setOpt("duoLang")} />
          <Select label="Mascot mood (preview)" value={opts.duoState} options={[
            { value: "auto", label: "Auto · from your data and the time" },
            { value: "done", label: "Practiced today" },
            { value: "todo", label: "Not yet today" },
            { value: "urgent", label: "Evening, still nothing" },
            { value: "lost", label: "No streak left" },
          ]} onChange={setOpt("duoState")} />
          <Toggle label="Show GitHub username on the card" checked={opts.duoShowGithubName} onChange={setOpt("duoShowGithubName")} />
          <Toggle label="Show Duolingo username on the card" checked={opts.duoShowName} onChange={setOpt("duoShowName")} />
          {opts.duoShowGithubName && !user && <p className="text-xs text-muted">Enter a GitHub username above to show it on the card.</p>}
          <Toggle label="Show streak number" checked={opts.duoStreak} onChange={setOpt("duoStreak")} />
          <Toggle label="Show message" checked={opts.duoMessage} onChange={setOpt("duoMessage")} />
          <Toggle label="Show picture" checked={opts.duoArt} onChange={setOpt("duoArt")} />
          <button type="button" disabled={!duoReady || duoStatus.loading} onClick={() => setDuoRevision((v) => v + 1)}
            className="flex items-center gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50">
            <FiRefreshCw aria-hidden="true" className={duoStatus.loading ? "animate-spin" : ""} />
            {duoStatus.loading ? "Loading data…" : "Refresh data"}
          </button>
          <p className="text-xs text-muted">All previews use the same data. Refresh after a lesson; copied cards keep updating automatically.</p>
        </Panel>
      </div>

      <div className="space-y-4">
        {CARDS.map((c) => <Card key={c.id} title={c.title} desc={c.desc} path={userReady && debouncedUser ? query(c.id) : ""} />)}
        <Card title="Metrics" desc="Profile summary: activity, community, languages, streaks and the last two weeks."
          path={userReady && metricsPath ? metricsPath : ""} />
        <Card
          title="3D contributions"
          desc={
            c3dAuto
              ? "Dark and light copies in one <picture>; GitHub shows the one that matches the viewer's theme."
              : "The last year as an isometric city, with a radar of your work, languages and totals."
          }
          path={c3dDarkPath}
          extraPath={c3dLightPath}
          snippet={c3dSnippet}
          copyLabel="Copy HTML"
        />
        {TERMINAL_CARDS.map((c) => <Card key={c.id} title={c.title} desc={c.desc} path={terminalQuery(c.id)} />)}
        {Object.entries(duolingoThemes).map(([look, t]) => {
          const livePath = duoPath(look);
          return <Card key={look} title={`Duolingo streak · ${t.label}`} desc={t.desc}
            path={duoPath(look, true)}
            snippet={livePath ? `<img src="${SITE_URL}${livePath}" alt="Duolingo streak" width="${look === "mascot" || look === "lava" ? 400 : 240}" />` : ""}
            copyLabel="Copy HTML" pendingText={duoPending} error={duoStatus.error} />;
        })}
        <h2 className="pt-4 text-xs font-medium uppercase tracking-[0.14em] text-muted">Profile kit</h2>
        {KIT_CARDS.map((c) => {
          const path = kitPath(c);
          return <Card key={c.id} title={c.title} desc={c.desc}
            path={path && `${path}&mode=${opts.kitMode === "light" ? "light" : "dark"}`}
            snippet={path ? kitSnippet(c, path) : ""} copyLabel="Copy HTML" />;
        })}
      </div>
    </div>
  );
}

function PreviewImage({ path, title }: { path: string; title: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  return (
    <div className="relative flex min-h-40 w-full items-center justify-center" aria-busy={state === "loading"}>
      {state === "loading" && <p role="status" className="absolute text-xs text-muted">Loading preview…</p>}
      {state === "error" ? <p role="alert" className="text-xs text-red-400">The preview could not be loaded. Please try again.</p> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={path} alt={title} onLoad={() => setState("ready")} onError={() => setState("error")}
          className={`max-w-full ${state === "loading" ? "invisible" : ""}`} />
      )}
    </div>
  );
}

function Card({ title, desc, path, extraPath, snippet, copyLabel = "Copy Markdown", pendingText = "Enter a username or repository to preview this card.", error }: {
  title: string; desc: string; path: string; snippet?: string; copyLabel?: string; pendingText?: string; error?: string;
  /** A second preview under the first, e.g. the light copy of a <picture>. */
  extraPath?: string;
}) {
  const [copied, setCopied] = useState("");
  const [copyError, setCopyError] = useState(false);
  const markdown = snippet ?? `![${title}](${SITE_URL}${path})`;
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(""), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(markdown);
      setCopyError(false);
    } catch { setCopyError(true); }
  };
  const isCopied = !!copied && copied === markdown;
  return (
    <section className="rounded-xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="truncate text-xs text-muted">{desc}</p>
        </div>
        <button type="button" onClick={copy} disabled={!path || !!error}
          className="flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-xs font-medium transition hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-50">
          {isCopied ? <FiCheck className="text-emerald-400" /> : <FiCopy />}
          {isCopied ? "Copied" : copyLabel}
        </button>
      </div>
      {copyError && <p role="alert" className="px-4 py-2 text-xs text-red-400">Could not access the clipboard. Please allow clipboard access and try again.</p>}
      <div className="flex min-h-40 items-center justify-center overflow-x-auto bg-[conic-gradient(#1a1a1f_25%,#141418_0_50%,#1a1a1f_0_75%,#141418_0)] [background-size:16px_16px] p-4">
        {error ? <p role="alert" className="text-xs text-red-400">{error}</p>
          : path ? <PreviewImage key={path} path={path} title={title} />
          : <p role="status" className="text-xs text-muted">{pendingText}</p>}
      </div>
      {extraPath && !error && (
        <div className="flex items-center justify-center overflow-x-auto border-t border-line bg-white p-4">
          <PreviewImage key={extraPath} path={extraPath} title={`${title} (light)`} />
        </div>
      )}
    </section>
  );
}