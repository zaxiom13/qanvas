// Pure journey & gamification calculations: XP, Tube-zone ranks, daily streaks,
// collectible roundel badges, and a deterministic daily commute challenge.
import type { Progress } from "./progress";

export interface LessonRef {
  id: string;
  title: string;
  chapter: string;
}

export interface ChapterRef {
  title: string;
  lessons: { id: string }[];
}

export interface ProblemRef {
  id: string;
  title: string;
  level: string;
  set: string;
}

export interface Rank {
  level: number;
  title: string;
  zone: string;
  minXp: number;
  color: string;
}

export const RANKS: Rank[] = [
  { level: 1, title: "Ticket Holder", zone: "Zone 6", minXp: 0, color: "#9aa0a6" },
  { level: 2, title: "Atom Hopper", zone: "Zone 5", minXp: 150, color: "#00b25d" },
  { level: 3, title: "Vector Rider", zone: "Zone 4", minXp: 400, color: "#0098d8" },
  { level: 4, title: "Adverb Surfer", zone: "Zone 3", minXp: 800, color: "#ffce00" },
  { level: 5, title: "Table Turner", zone: "Zone 2", minXp: 1400, color: "#ff5a1f" },
  { level: 6, title: "Canvas Alchemist", zone: "Zone 1", minXp: 2200, color: "#c4127a" },
  { level: 7, title: "Array Virtuoso", zone: "Express", minXp: 3200, color: "#9d7bff" },
  { level: 8, title: "Q Conductor", zone: "All Lines", minXp: 4500, color: "#c6ff3d" },
];

export interface Badge {
  id: string;
  title: string;
  desc: string;
  color: string;
  unlocked: boolean;
}

export interface JourneySummary {
  xp: number;
  rank: Rank;
  nextRank: Rank | null;
  rankProgress: number; // 0..1
  xpToNext: number;
  streak: number;
  bestStreak: number;
  activeToday: boolean;
  lessonsDone: number;
  lessonsTotal: number;
  problemsDone: number;
  problemsTotal: number;
  chaptersCleared: number;
  chaptersTotal: number;
  dailySolved: boolean;
  badges: Badge[];
  unlockedCount: number;
}

/** Local YYYY-MM-DD key for a timestamp (defaults to now). */
export function dayKey(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Deterministic daily commute problem for a given YYYY-MM-DD key. */
export function dailyProblem<T extends ProblemRef>(problems: T[], today = dayKey()): T | undefined {
  if (!problems.length) return undefined;
  let hash = 2166136261;
  for (let i = 0; i < today.length; i++) {
    hash ^= today.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return problems[Math.abs(hash) % problems.length];
}

/** Compute current consecutive day streak and whether the user was active today. */
export function computeStreak(progress: Progress, now = Date.now()): { streak: number; activeToday: boolean; days: Set<string> } {
  const days = new Set<string>();
  for (const ts of Object.values(progress.done)) {
    if (typeof ts === "number" && ts > 0) days.add(dayKey(ts));
  }
  if (progress.meta?.dailyDone) {
    for (const dk of Object.keys(progress.meta.dailyDone)) days.add(dk);
  }

  const today = dayKey(now);
  const activeToday = days.has(today);
  const DAY = 86_400_000;
  // If active today, count backwards from today; otherwise count from yesterday so a streak stays alive all day.
  let cursor = activeToday ? now : now - DAY;
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor -= DAY;
  }
  return { streak, activeToday, days };
}

export function xpForProblem(level: string): number {
  if (level === "warmup") return 40;
  if (level === "stretch") return 90;
  return 60;
}

export function summarizeJourney(
  progress: Progress,
  lessons: LessonRef[],
  chapters: ChapterRef[],
  problems: ProblemRef[],
  now = Date.now(),
): JourneySummary {
  const done = progress.done;
  const meta = progress.meta ?? {};
  const clean = meta.cleanSolves ?? {};

  const lessonIds = new Set(lessons.map((l) => l.id));
  let lessonsDone = 0;
  let xp = 0;
  for (const l of lessons) {
    if (done[l.id]) {
      lessonsDone++;
      xp += 100 + (clean[l.id] ? 25 : 0);
    }
  }

  let problemsDone = 0;
  for (const p of problems) {
    if (done[p.id]) {
      problemsDone++;
      xp += xpForProblem(p.level) + (clean[p.id] ? 15 : 0);
    }
  }

  // Daily commute challenge bonus (+75 XP per unique day completed)
  const dailyDoneMap = meta.dailyDone ?? {};
  const dailyCount = Object.keys(dailyDoneMap).length;
  xp += dailyCount * 75;

  // Chapter completion bonus (+50 XP per completed line)
  let chaptersCleared = 0;
  for (const ch of chapters) {
    if (ch.lessons.length > 0 && ch.lessons.every((l) => !!done[l.id])) {
      chaptersCleared++;
      xp += 50;
    }
  }

  // Creative exploration XP (capped gently so practice stays primary)
  const sketchesCreated = meta.sketchesCreated ?? 0;
  const tweaks = meta.tweaks ?? 0;
  xp += Math.min(200, sketchesCreated * 25) + Math.min(100, Math.floor(tweaks / 5) * 5);

  const { streak, activeToday } = computeStreak(progress, now);
  const bestStreak = Math.max(streak, meta.bestStreak ?? 0);

  let rankIdx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) rankIdx = i;
  }
  const rank = RANKS[rankIdx];
  const nextRank = RANKS[rankIdx + 1] ?? null;
  const rankProgress = nextRank ? Math.min(1, Math.max(0, (xp - rank.minXp) / (nextRank.minXp - rank.minXp))) : 1;
  const xpToNext = nextRank ? Math.max(0, nextRank.minXp - xp) : 0;

  const today = dayKey(now);
  const todaysProblem = dailyProblem(problems, today);
  const dailySolved = Boolean(dailyDoneMap[today] || (todaysProblem && done[todaysProblem.id] && dayKey(done[todaysProblem.id]) === today));

  // Detect early/late commute solves
  let commuterHours = false;
  for (const [id, ts] of Object.entries(done)) {
    if (!lessonIds.has(id) && !problems.some((p) => p.id === id)) continue;
    const h = new Date(ts).getHours();
    if (h < 8 || h >= 22) {
      commuterHours = true;
      break;
    }
  }

  const cleanCount = Object.values(clean).filter(Boolean).length;

  const badges: Badge[] = [
    { id: "first-stop", title: "First Stop", desc: "Finish your first lesson", color: "#ff5a1f", unlocked: lessonsDone >= 1 },
    { id: "first-kata", title: "First Kata", desc: "Solve a Dojo problem", color: "#ff4fa3", unlocked: problemsDone >= 1 },
    { id: "daily-rider", title: "Daily Rider", desc: "Beat a Daily Commute challenge", color: "#c6ff3d", unlocked: dailyCount >= 1 || dailySolved },
    { id: "line-clear", title: "Line Clear", desc: "Complete every stop on a chapter line", color: "#00b25d", unlocked: chaptersCleared >= 1 },
    { id: "streak-3", title: "3-Day Commute", desc: "Keep a 3-day practice streak", color: "#ffce00", unlocked: bestStreak >= 3 },
    { id: "streak-7", title: "Week on the Rails", desc: "Keep a 7-day practice streak", color: "#3de1ff", unlocked: bestStreak >= 7 },
    { id: "dojo-10", title: "Dojo Regular", desc: "Solve 10 Dojo problems", color: "#9d7bff", unlocked: problemsDone >= 10 },
    { id: "clean-5", title: "No Peeking", desc: "Solve 5 challenges without the solution", color: "#00b3a1", unlocked: cleanCount >= 5 },
    { id: "halfway", title: "Halfway Line", desc: "Complete 15 lessons", color: "#0098d8", unlocked: lessonsDone >= 15 },
    { id: "maker", title: "Pocket Maker", desc: "Remix or create a sketch in Make", color: "#ff9f1c", unlocked: sketchesCreated >= 1 },
    { id: "night-tube", title: "Night Tube", desc: "Solve a challenge early or late", color: "#4f6bff", unlocked: commuterHours },
    { id: "end-line", title: "End of the Line", desc: "Complete all 30 lessons", color: "#c4127a", unlocked: lessonsTotalCheck(lessonsDone, lessons.length) },
  ];

  return {
    xp,
    rank,
    nextRank,
    rankProgress,
    xpToNext,
    streak,
    bestStreak,
    activeToday,
    lessonsDone,
    lessonsTotal: lessons.length,
    problemsDone,
    problemsTotal: problems.length,
    chaptersCleared,
    chaptersTotal: chapters.length,
    dailySolved,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}

function lessonsTotalCheck(done: number, total: number): boolean {
  return total > 0 && done >= total;
}
