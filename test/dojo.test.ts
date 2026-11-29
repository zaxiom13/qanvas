import { describe, expect, test } from "vitest";
import "./dom-shims";
import { PROBLEMS } from "../src/content/dojo";
import { checkCode } from "../src/learning/checker";
import { mockCtx } from "./helpers";

describe("dojo", () => {
  test("has problems", () => expect(PROBLEMS.length).toBeGreaterThan(20));
  for (const p of PROBLEMS) {
    test(`${p.id}: has a title and goal`, () => {
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.goal.length).toBeGreaterThan(0);
    });
    test(`${p.id}: solution passes`, () => {
      const out = checkCode(p.solution, p.checks, mockCtx().ctx);
      const why = out.runError ? `run error '${out.runError.name}: ${out.runError.hint}` : out.results.filter((r) => !r.pass).map((r) => `${r.expr} ${r.error ?? ""}`).join("; ");
      expect(out.ok ? "ok" : why).toBe("ok");
    });
    test(`${p.id}: starter does not pass`, () => {
      expect(checkCode(p.starter, p.checks, mockCtx().ctx).ok).toBe(false);
    });
  }

  test("captures show, 0N!, and -1 output in drawing puzzles", () => {
    const out = checkCode(
      "r:270-45*til 6\nshow r\n0N!count r\n-1 \"hello\";\ncircle[center;r]",
      [{ expr: "6=drawn`circle", msg: "Draw 6 circles" }],
      mockCtx().ctx,
    );
    expect(out.ok).toBe(true);
    expect(out.output).toEqual(["270 225 180 135 90 45", "6", "hello"]);
  });
});
