<script lang="ts">
  import { onMount, tick } from "svelte";
  import { app } from "../../app/state.svelte";
  import { CHAPTERS, LESSONS } from "../../content/lessons";
  import { DOJO, PROBLEMS, PROBLEM_BY_ID } from "../../content/dojo";
  import { getProgress } from "../../adapters/browser/persistence";
  import type { Progress } from "../../learning/progress";
  import { dailyProblem, summarizeJourney, xpForProblem } from "../../learning/journey";
  import type { Explained } from "../../presentation/explain";
  import ChallengeCell from "../learn/ChallengeCell.svelte";
  import Stage from "../../ui/Stage.svelte";
  import { buzz } from "../../ui/haptics";
  import { ArrowLeft, ArrowRight, Check, CircleCheck, Flame, Shuffle, Sparkles, Target, Zap } from "../../ui/icons";

  let { mobile, phoneLand = false }: { mobile: boolean; phoneLand?: boolean } = $props();

  let progress = $state<Progress>({ done: {}, code: {} });
  const done = $derived(progress.done);
  const journey = $derived(summarizeJourney(progress, LESSONS, CHAPTERS, PROBLEMS));
  const daily = $derived(dailyProblem(PROBLEMS));

  let filter = $state<"all" | "todo" | "done">("all");
  let stage = $state<Stage>();
  let pane = $state<HTMLElement>();

  const problem = $derived(PROBLEM_BY_ID.get(decodeURIComponent(app.route.parts.join("/"))));
  const idx = $derived(problem ? PROBLEMS.indexOf(problem) : -1);
  const next = $derived(idx >= 0 && idx < PROBLEMS.length - 1 ? PROBLEMS[idx + 1] : undefined);
  const prev = $derived(idx > 0 ? PROBLEMS[idx - 1] : undefined);
  const visual = $derived(problem?.set === "drawing");
  const solvedCount = $derived(PROBLEMS.filter((p) => done[p.id]).length);
  const unsolved = $derived(PROBLEMS.filter((p) => !done[p.id]));

  const filteredSets = $derived(
    DOJO.map((set) => ({
      ...set,
      solved: set.problems.filter((p) => done[p.id]).length,
      problems: set.problems.filter((p) => (filter === "todo" ? !done[p.id] : filter === "done" ? !!done[p.id] : true)),
    })).filter((s) => s.problems.length > 0),
  );

  async function refreshProgress() {
    const p = await getProgress();
    progress = { done: { ...p.done }, code: { ...p.code }, meta: p.meta ? { ...p.meta } : undefined };
  }

  onMount(refreshProgress);
  $effect(() => {
    void app.journeyTick;
    void refreshProgress();
  });

  $effect(() => {
    if (!problem) return;
    app.rememberActivity("dojo", problem.title, levelLabel(problem.level), `#/dojo/${problem.id}`);
    tick().then(() => {
      pane?.scrollTo({ top: 0 });
      if (visual) stage?.run("background 21 20 29");
    });
  });

  async function runSketch(code: string): Promise<Explained | null> {
    if (visual && stage) return stage.run(code);
    return null;
  }

  function open(id: string) {
    buzz(6);
    app.go(`dojo/${id}`);
  }

  function quickDrill() {
    const pool = unsolved.length ? unsolved : PROBLEMS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) open(pick.id);
  }

  const levelLabel = (l: string) => (l === "warmup" ? "warm-up" : l || "core");
</script>

<div class="dojo" class:mobile class:land={phoneLand} class:has-problem={!!problem}>
  {#if (!mobile && !phoneLand) || !problem}
    <nav class="list scroll" aria-label="Problems">
      <header>
        <div class="head-row">
          <h1><Target size={22} /> Practice</h1>
          <div class="mini-stats">
            <span class="pill" class:lit={journey.streak > 0}><Flame size={13} /> {journey.streak}d</span>
            <span class="pill xp"><Zap size={13} /> {journey.xp}</span>
          </div>
        </div>
        <p>Short, sharp q drills. Instant checks, built for a two-minute ride.</p>
        <div class="meter"><span style:width="{(100 * solvedCount) / PROBLEMS.length}%"></span></div>
        <p class="count">{solvedCount} of {PROBLEMS.length} solved</p>

        {#if daily}
          <button class="daily" class:done={journey.dailySolved} onclick={() => open(daily.id)}>
            <span class="d-badge">{journey.dailySolved ? "Done ✓" : "Daily +75"}</span>
            <span class="d-title">{daily.title}</span>
            <ArrowRight size={16} />
          </button>
        {/if}

        <div class="quick-row">
          <button class="btn go sm drill" onclick={quickDrill}>
            <Shuffle size={15} /> {unsolved.length ? "Quick drill" : "Random replay"}
          </button>
          <div class="filters" role="tablist" aria-label="Filter problems">
            <button role="tab" aria-selected={filter === "all"} class:on={filter === "all"} onclick={() => (filter = "all")}>All</button>
            <button role="tab" aria-selected={filter === "todo"} class:on={filter === "todo"} onclick={() => (filter = "todo")}>To do</button>
            <button role="tab" aria-selected={filter === "done"} class:on={filter === "done"} onclick={() => (filter = "done")}>Done</button>
          </div>
        </div>
      </header>

      {#each filteredSets as set (set.id)}
        <div class="set-head">
          <h2>{set.title}</h2>
          <span class="set-count">{set.solved}/{DOJO.find((s) => s.id === set.id)?.problems.length ?? set.problems.length}</span>
        </div>
        {#each set.problems as p (p.id)}
          <button class="item" class:on={problem?.id === p.id} class:done={!!done[p.id]} onclick={() => open(p.id)}>
            <span class="dot">{#if done[p.id]}<CircleCheck size={16} />{:else}{p.n}{/if}</span>
            <span class="t">{p.title}</span>
            {#if daily?.id === p.id}<span class="daily-tag" title="Today's commute challenge"><Sparkles size={12} /></span>{/if}
            <span class="lvl lvl-{p.level || 'core'}">{levelLabel(p.level)}</span>
          </button>
        {/each}
      {/each}
      {#if !filteredSets.length}
        <p class="empty-filter">Nothing in this filter yet.</p>
      {/if}
    </nav>
  {/if}

  {#if problem}
    <section class="work scroll" bind:this={pane}>
      <div class="inner">
        {#if mobile || phoneLand}
          <div class="mtop-bar">
            <button class="back btn ghost sm" onclick={() => app.go("dojo")}><ArrowLeft size={16} /> All problems</button>
            <button class="btn ghost sm" onclick={quickDrill} aria-label="Random drill"><Shuffle size={15} /> Drill</button>
          </div>
        {/if}
        <p class="crumb">{DOJO.find((s) => s.id === problem.set)?.title} · {levelLabel(problem.level)} · +{xpForProblem(problem.level)} XP</p>
        <h1>{problem.title}</h1>
        {#key problem.id}
          <ChallengeCell
            id={problem.id}
            goal={problem.goal}
            starter={problem.starter}
            checks={problem.checks}
            hints={problem.hints}
            solution={problem.solution}
            show={problem.show}
            badge="Problem"
            xpBase={xpForProblem(problem.level)}
            isDaily={daily?.id === problem.id}
            {runSketch}
            touch={mobile}
            onSolved={refreshProgress}
          />
        {/key}
        <footer>
          {#if prev}<button class="btn" onclick={() => open(prev.id)}><ArrowLeft size={16} /> {prev.title}</button>{:else}<span></span>{/if}
          {#if next}<button class="btn primary" onclick={() => open(next.id)}>{next.title} <ArrowRight size={16} /></button>{/if}
        </footer>
      </div>
    </section>
    {#if visual}
      <aside class="stagewrap">
        <Stage bind:this={stage} name={problem?.title ?? "dojo"} compact />
      </aside>
    {/if}
  {:else if !mobile && !phoneLand}
    <section class="empty">
      <div>
        <Target size={44} />
        <h2>Pick a drill</h2>
        <p>Keep your streak alive with today's commute challenge, or jump into the next unsolved problem.</p>
        <div class="empty-btns">
          {#if daily && !journey.dailySolved}
            <button class="btn go" onclick={() => open(daily.id)}>
              <Sparkles size={16} /> Today's commute: {daily.title} <ArrowRight size={15} />
            </button>
          {/if}
          <button class="btn primary" onclick={() => open((unsolved[0] ?? PROBLEMS[0]).id)}>
            Next unsolved <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </section>
  {/if}
</div>

<style>
  .dojo {
    height: 100%;
    display: grid;
    grid-template-columns: 330px minmax(0, 1fr);
    min-height: 0;
  }
  .dojo:has(.stagewrap) {
    grid-template-columns: 330px minmax(0, 1fr) minmax(300px, 420px);
  }
  .dojo.mobile {
    grid-template-columns: 1fr;
  }
  .dojo.mobile:has(.stagewrap) {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 1fr) 40vh;
  }
  .dojo.land {
    grid-template-columns: minmax(0, 1fr);
  }
  .dojo.land:has(.stagewrap) {
    grid-template-columns: minmax(0, 1.1fr) minmax(220px, 0.9fr);
    grid-template-rows: minmax(0, 1fr);
  }
  .list {
    border-right: 1px solid var(--line);
    background: var(--surface);
    padding: 18px 12px 44px;
    min-height: 0;
  }
  .mobile .list {
    border: none;
    padding: 16px 14px 44px;
  }
  header {
    padding: 0 4px 10px;
  }
  .head-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }
  header h1 {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 24px;
    margin: 0;
  }
  .mini-stats {
    display: flex;
    gap: 5px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 26px;
    padding: 0 9px;
    border-radius: 999px;
    font-family: var(--font-code);
    font-size: 11.5px;
    font-weight: 700;
    background: var(--surface-2);
    border: 1px solid var(--line);
    color: var(--text-2);
  }
  .pill.lit {
    color: var(--accent);
    background: var(--accent-soft);
    border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
  }
  .pill.xp {
    color: var(--go);
    background: var(--good-soft);
    border-color: color-mix(in srgb, var(--go) 40%, var(--line));
  }
  header p {
    color: var(--text-2);
    font-size: 13.5px;
    margin: 0 0 10px;
    line-height: 1.45;
  }
  .meter {
    height: 6px;
    border-radius: 6px;
    background: var(--surface-3);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, var(--good), var(--accent));
    transition: width 320ms var(--ease);
  }
  .count {
    font-size: 12px !important;
    color: var(--text-3) !important;
    margin-top: 6px !important;
  }
  .daily {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 12px;
    margin: 12px 0 10px;
    border-radius: 14px;
    border: 1.5px solid color-mix(in srgb, var(--pink) 50%, var(--line));
    background: linear-gradient(135deg, color-mix(in srgb, var(--pink) 12%, var(--surface)), var(--surface-2));
    color: var(--text);
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
    box-shadow: 0 2px 0 var(--key-edge);
  }
  .daily:active {
    transform: translateY(2px);
    box-shadow: none;
  }
  .daily.done {
    border-color: color-mix(in srgb, var(--good) 45%, var(--line));
    background: linear-gradient(135deg, color-mix(in srgb, var(--good) 10%, var(--surface)), var(--surface-2));
  }
  .d-badge {
    font-family: var(--font-code);
    font-size: 10.5px;
    font-weight: 800;
    text-transform: uppercase;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--pink);
    color: #fff;
    flex: none;
  }
  .daily.done .d-badge {
    background: var(--go);
    color: var(--go-text);
  }
  .d-title {
    flex: 1;
    min-width: 0;
    font-weight: 650;
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .quick-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 4px;
  }
  .drill {
    flex: none;
  }
  .filters {
    display: inline-flex;
    gap: 3px;
    margin-left: auto;
    padding: 3px;
    border-radius: 10px;
    background: var(--surface-2);
    border: 1px solid var(--line);
  }
  .filters button {
    border: none;
    background: transparent;
    color: var(--text-2);
    font-size: 12px;
    font-weight: 600;
    padding: 5px 9px;
    border-radius: 7px;
    cursor: pointer;
    touch-action: manipulation;
  }
  .filters button.on {
    background: var(--key);
    color: var(--text);
    box-shadow: 0 1px 0 var(--key-edge);
  }
  .set-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 18px 8px 6px;
  }
  h2 {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-3);
    margin: 0;
  }
  .set-count {
    font-family: var(--font-code);
    font-size: 11px;
    color: var(--text-3);
  }
  .item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    border: none;
    background: none;
    padding: 9px 10px;
    border-radius: 11px;
    text-align: left;
    cursor: pointer;
    font-size: 14.5px;
    touch-action: manipulation;
  }
  .mobile .item {
    min-height: 54px;
    padding: 12px 12px;
    gap: 12px;
    font-size: 15.5px;
  }
  .item:hover {
    background: var(--surface-2);
  }
  .item.on {
    background: var(--accent-soft);
  }
  .dot {
    width: 26px;
    height: 26px;
    flex: none;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    background: var(--surface-2);
    border: 1px solid var(--line);
    color: var(--text-2);
  }
  .done .dot {
    color: var(--good);
    background: var(--good-soft);
    border-color: transparent;
  }
  .t {
    flex: 1;
    font-weight: 550;
  }
  .daily-tag {
    color: var(--pink);
    display: inline-flex;
  }
  .lvl {
    font-size: 11px;
    font-weight: 650;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--surface-2);
    color: var(--text-3);
  }
  .lvl-warmup {
    color: var(--good);
  }
  .lvl-core {
    color: var(--accent);
  }
  .empty-filter {
    padding: 18px 10px;
    color: var(--text-3);
    font-size: 13.5px;
  }
  .work {
    min-height: 0;
  }
  .inner {
    max-width: 760px;
    margin: 0 auto;
    padding: 28px 26px 60px;
  }
  .mobile .inner,
  .land .inner {
    padding: 14px 14px 44px;
  }
  .mtop-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  .land .inner h1 {
    font-size: 24px;
  }
  .crumb {
    font-size: 12px;
    font-weight: 650;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--accent);
    margin: 0 0 4px;
  }
  .inner h1 {
    margin: 0 0 4px;
    font-size: 30px;
    letter-spacing: -0.02em;
  }
  footer {
    display: flex;
    justify-content: space-between;
    margin-top: 28px;
    gap: 10px;
    flex-wrap: wrap;
  }
  .stagewrap {
    border-left: 1px solid var(--line);
    padding: 12px;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .mobile .stagewrap {
    border-left: none;
    border-top: 1px solid var(--line);
  }
  .empty {
    display: grid;
    place-items: center;
    text-align: center;
    color: var(--text-2);
    padding: 24px;
  }
  .empty h2 {
    all: unset;
    display: block;
    font-size: 22px;
    font-weight: 700;
    color: var(--text);
    margin: 10px 0 4px;
  }
  .empty p {
    margin: 0 0 18px;
    max-width: 42ch;
  }
  .empty-btns {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: center;
  }
</style>
