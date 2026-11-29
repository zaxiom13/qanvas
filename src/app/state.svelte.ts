// App-wide reactive state: routing, preferences, console target.
import type { EvalResult, TraceStep } from "../q/interp";
import { Session } from "../q/index";
import type { QValue } from "../q/index";
import { runHeadless, type HeadlessResult } from "../runtime/headless";
import { summarizeImageArray } from "../presentation/shape";
import { parseHash as parse, type Route, type Tab } from "./route";

export type { Route, Tab } from "./route";

const load = <T>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem("qanvas:" + k);
    return v === null ? d : (JSON.parse(v) as T);
  } catch {
    return d;
  }
};
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem("qanvas:" + k, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
};

export type Theme = "system" | "light" | "dark";

export interface ResumeActivity {
  hash: string;
  tab: Tab;
  label: string;
  detail?: string;
  updated: number;
}

function isPersistableHash(h: string): boolean {
  if (!h || h === "#" || h === "#/") return false;
  if (h.startsWith("#/s/") || h === "#/sketch/new") return false;
  return true;
}

function initialRoute(): Route {
  const raw = location.hash;
  if (!raw || raw === "#" || raw === "#/") {
    const saved = load<string>("lastHash", "");
    if (isPersistableHash(saved)) {
      try {
        history.replaceState(null, "", saved);
      } catch {
        /* history unavailable */
      }
      return parse(saved);
    }
  }
  return parse(raw);
}

class AppState {
  route = $state<Route>(initialRoute());
  theme = $state<Theme>(load("theme", "system"));
  consoleOpen = $state(false);
  autoRun = $state<boolean>(load("autoRun", true));
  /** a line queued for the console (e.g. "try in console" buttons) */
  consoleInject = $state<{ src: string; n: number } | null>(null);
  lastTab = $state<Record<Tab, string>>({ play: "", learn: "", sketch: "", dojo: "", ref: "", ...load<Partial<Record<Tab, string>>>("lastTab", {}) });
  /** last meaningful learning/practice/studio spot for quick "Continue" cards */
  lastActivity = $state<ResumeActivity | null>(load<ResumeActivity | null>("lastActivity", null));
  /** incremented whenever progress/XP changes so views refresh reactively */
  journeyTick = $state(0);
  /** code handed to the studio by "make it mine" */
  draft: { name: string; code: string; from?: string } | null = null;

  constructor() {
    const recordHash = (h: string, r: Route) => {
      if (isPersistableHash(h)) {
        save("lastHash", h);
        this.lastTab = { ...this.lastTab, [r.tab]: h };
        save("lastTab", this.lastTab);
      }
    };
    recordHash(location.hash, this.route);
    window.addEventListener("hashchange", () => {
      this.route = parse(location.hash);
      recordHash(location.hash, this.route);
    });
    this.applyTheme();
  }

  rememberActivity(tab: Tab, label: string, detail?: string, hash = location.hash) {
    if (!isPersistableHash(hash)) return;
    const next: ResumeActivity = { hash, tab, label, detail, updated: Date.now() };
    this.lastActivity = next;
    save("lastActivity", next);
  }

  bumpJourney() {
    this.journeyTick += 1;
  }

  go(path: string) {
    const h = "#/" + path.replace(/^#?\/?/, "");
    if (location.hash !== h) location.hash = h;
    else {
      this.route = parse(h);
      if (isPersistableHash(h)) save("lastHash", h);
    }
  }

  goTab(tab: Tab) {
    const last = this.lastTab[tab];
    if (last && this.route.tab !== tab && isPersistableHash(last)) location.hash = last;
    else this.go(tab);
  }

  setTheme(t: Theme) {
    this.theme = t;
    save("theme", t);
    this.applyTheme();
  }

  applyTheme() {
    const el = document.documentElement;
    if (this.theme === "system") el.removeAttribute("data-theme");
    else el.setAttribute("data-theme", this.theme);
  }

  get dark(): boolean {
    if (this.theme === "dark") return true;
    if (this.theme === "light") return false;
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }

  setAutoRun(v: boolean) {
    this.autoRun = v;
    save("autoRun", v);
  }

  /** Open the studio on a new sketch with this code. */
  remix(name: string, code: string, from?: string) {
    this.draft = { name, code, from };
    this.go("sketch/new");
  }

  takeDraft() {
    const d = this.draft;
    this.draft = null;
    return d;
  }

  tryInConsole(src: string) {
    this.consoleOpen = true;
    this.consoleInject = { src, n: (this.consoleInject?.n ?? 0) + 1 };
  }
}

export const app = new AppState();

// ---------- console target ----------
export interface ConsoleTarget {
  name: string;
  evaluate(src: string): EvalResult | null;
  trace(src: string): { steps: TraceStep[]; result: EvalResult } | null;
  /** optional compact array summary (shape, mean, variance, range) of anything drawn by evaluate() */
  takeSummary?(): string | null;
}

let scratchHost: { h: HeadlessResult; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
let scratchFallback: Session | null = null;
let lastScratchSummary: string | null = null;

function getScratch(): { session: Session; h?: HeadlessResult; canvas?: HTMLCanvasElement; ctx?: CanvasRenderingContext2D } {
  if (typeof document !== "undefined") {
    if (!scratchHost) {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const h = runHeadless("", {
          ctx,
          scale: 0.5,
          onOut: (text) => consoleHub.push({ kind: "out", text }),
        });
        scratchHost = { h, canvas, ctx };
      }
    }
    if (scratchHost) return { session: scratchHost.h.session, ...scratchHost };
  }
  scratchFallback ??= new Session();
  return { session: scratchFallback };
}

export const scratchTarget: ConsoleTarget = {
  name: "scratch",
  evaluate(src) {
    lastScratchSummary = null;
    const sc = getScratch();
    const before = sc.h ? JSON.stringify(sc.h.api.drawn) : "";
    const res = sc.session.withBudget(1500, () => sc.session.evaluate(src));
    if (sc.h && sc.canvas && sc.ctx && !res.error && JSON.stringify(sc.h.api.drawn) !== before) {
      const img = sc.ctx.getImageData(0, 0, sc.canvas.width, sc.canvas.height);
      lastScratchSummary = summarizeImageArray(img.data, sc.canvas.width, sc.canvas.height, sc.h.api.drawn);
      // Reset the offscreen canvas so the next drawing command starts clean
      sc.ctx.setTransform(1, 0, 0, 1, 0, 0);
      sc.ctx.fillStyle = "#15141d";
      sc.ctx.fillRect(0, 0, 300, 300);
      sc.ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
      sc.h.api.reset();
      sc.h.api.style.ink = { kind: "one", css: "#f6f1e7" };
    }
    return res;
  },
  trace(src) {
    const sc = getScratch();
    return sc.session.withBudget(1500, () => sc.session.trace(src));
  },
  takeSummary() {
    const s = lastScratchSummary;
    lastScratchSummary = null;
    return s;
  },
};

class ConsoleHub {
  target = $state.raw<ConsoleTarget>(scratchTarget);
  lines = $state.raw<ConsoleLine[]>([]);
  private id = 0;
  use(t: ConsoleTarget | null) {
    this.target = t ?? scratchTarget;
  }
  push(l: Omit<ConsoleLine, "id">) {
    const next = [...this.lines, { ...l, id: ++this.id }];
    this.lines = next.length > 400 ? next.slice(-400) : next;
  }
  clear() {
    this.lines = [];
  }
}

export interface ConsoleLine {
  id: number;
  kind: "in" | "out" | "err" | "info" | "value";
  text: string;
  value?: QValue;
  src?: string;
  err?: import("../presentation/explain").Explained;
  trace?: TraceStep[];
}

export const consoleHub = new ConsoleHub();
