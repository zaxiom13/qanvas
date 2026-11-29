export interface ProgressMeta {
  /** YYYY-MM-DD -> id of daily commute challenge solved that day */
  dailyDone?: Record<string, string>;
  /** number of times the learner tweaked/remixed a live sketch */
  tweaks?: number;
  /** number of sketches created or remixed in the studio */
  sketchesCreated?: number;
  /** highest daily streak ever reached */
  bestStreak?: number;
  /** challenge ids solved without revealing the solution */
  cleanSolves?: Record<string, boolean>;
}

export interface Progress {
  done: Record<string, number>; // lesson/dojo id -> timestamp
  code: Record<string, string>; // saved answers
  meta?: ProgressMeta;
}
