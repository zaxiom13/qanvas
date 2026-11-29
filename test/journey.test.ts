import { describe, expect, test } from "vitest";
import { computeStreak, dailyProblem, dayKey, summarizeJourney } from "../src/learning/journey";
import { mutateCode, scan } from "../src/drawing/tweak";
import { summarizeImageArray } from "../src/presentation/shape";
import { Session } from "../src/q/index";
import type { Progress } from "../src/learning/progress";

const LESSONS = [
  { id: "l1", title: "Hello", chapter: "Start" },
  { id: "l2", title: "Lists", chapter: "Start" },
  { id: "l3", title: "Colour", chapter: "Paint" },
];
const CHAPTERS = [
  { title: "Start", lessons: [{ id: "l1" }, { id: "l2" }] },
  { title: "Paint", lessons: [{ id: "l3" }] },
];
const PROBLEMS = [
  { id: "p1", title: "Warm up", level: "warmup", set: "lists" },
  { id: "p2", title: "Core drill", level: "core", set: "lists" },
  { id: "p3", title: "Stretch", level: "stretch", set: "drawing" },
];

describe("journey gamification", () => {
  test("starts at Zone 6 Ticket Holder with 0 XP", () => {
    const s = summarizeJourney({ done: {}, code: {} }, LESSONS, CHAPTERS, PROBLEMS, Date.UTC(2026, 5, 10, 12));
    expect(s.xp).toBe(0);
    expect(s.rank.level).toBe(1);
    expect(s.rank.title).toBe("Ticket Holder");
    expect(s.streak).toBe(0);
    expect(s.unlockedCount).toBe(0);
  });

  test("awards XP, chapter clears, clean bonuses, and ranks up", () => {
    const now = Date.UTC(2026, 5, 10, 12);
    const p: Progress = {
      done: { l1: now - 86_400_000, l2: now, p1: now },
      code: {},
      meta: { cleanSolves: { l1: true, l2: true }, dailyDone: { [dayKey(now)]: "p1" }, sketchesCreated: 1 },
    };
    const s = summarizeJourney(p, LESSONS, CHAPTERS, PROBLEMS, now);
    // l1 (100+25) + l2 (100+25) + p1 (40) + daily (75) + chapter Start (50) + sketch (25) = 440 XP
    expect(s.xp).toBe(440);
    expect(s.rank.title).toBe("Vector Rider");
    expect(s.chaptersCleared).toBe(1);
    expect(s.streak).toBe(2);
    expect(s.activeToday).toBe(true);
    expect(s.dailySolved).toBe(true);
    expect(s.badges.find((b) => b.id === "first-stop")?.unlocked).toBe(true);
    expect(s.badges.find((b) => b.id === "line-clear")?.unlocked).toBe(true);
    expect(s.badges.find((b) => b.id === "maker")?.unlocked).toBe(true);
  });

  test("keeps streak alive through the next day before today's solve", () => {
    const now = new Date(2026, 5, 10, 9, 0).getTime();
    const yesterday = new Date(2026, 5, 9, 18, 0).getTime();
    const twoDaysAgo = new Date(2026, 5, 8, 18, 0).getTime();
    const { streak, activeToday } = computeStreak({ done: { l1: yesterday, l2: twoDaysAgo }, code: {} }, now);
    expect(activeToday).toBe(false);
    expect(streak).toBe(2);
  });

  test("dailyProblem is deterministic for a given date", () => {
    const a = dailyProblem(PROBLEMS, "2026-11-29");
    const b = dailyProblem(PROBLEMS, "2026-11-29");
    expect(a?.id).toBe(b?.id);
  });
});

describe("mutateCode", () => {
  test("produces valid tweaked code without corrupting structure", () => {
    const src = "n:18\nink `coral; circle[center;120]\n";
    let step = 0.2;
    const rng = () => {
      step = (step + 0.37) % 1;
      return step;
    };
    const mutated = mutateCode(src, rng);
    expect(mutated).not.toBe(src);
    expect(scan(mutated).tweaks.length).toBe(scan(src).tweaks.length);
  });
});

describe("explain trace operation labels", () => {
  test("labels monadic (+), dyadic verbs, lists, and adverbs", () => {
    const s = new Session();
    expect(s.trace("(+) (1 2; 3 4)").steps.map((st) => st.op)).toEqual(["list", "flip"]);
    expect(s.trace("(+/) 2*til 5").steps.map((st) => st.op)).toEqual(["til", "multiply", "add over"]);
    expect(s.trace("1+2*3").steps.map((st) => st.op)).toEqual(["multiply", "add"]);
  });
});

describe("summarizeImageArray", () => {
  test("summarises RGBA pixel buffer with shape, size, drawn counts, mean, variance, and range", () => {
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
      255, 255, 255, 255,
    ]);
    const text = summarizeImageArray(rgba, 2, 2, { circle: 1 });
    expect(text).toContain("image[2×2×4 uint8");
    expect(text).toContain("drawn | circle: 1");
    expect(text).toContain("mean  | r 127.5  g 127.5  b 127.5");
    expect(text).toContain("var   |");
    expect(text).toContain("range | 0..255");
  });
});
