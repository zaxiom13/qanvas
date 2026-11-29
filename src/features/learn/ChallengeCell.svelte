<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { EditorView } from "@codemirror/view";
  import { checkCode, offscreenCtx, type CheckOutcome } from "../../learning/checker";
  import type { Explained } from "../../presentation/explain";
  import { getProgress, markDone, saveAnswer } from "../../adapters/browser/persistence";
  import { app } from "../../app/state.svelte";
  import CodeEditor from "../../ui/CodeEditor.svelte";
  import TweakCode from "../../ui/TweakCode.svelte";
  import SymbolBar from "../../ui/SymbolBar.svelte";
  import ErrorCard from "../../ui/ErrorCard.svelte";
  import ValueView, { hasVisual, isTabular } from "../../ui/ValueView.svelte";
  import { buzz } from "../../ui/haptics";
  import type { QValue } from "../../q/index";
  import { Check, CircleCheck, CircleX, Eye, Hand, Keyboard, Lightbulb, RotateCcw, Sparkles, Target } from "../../ui/icons";

  interface Props {
    id: string;
    goal: string;
    starter: string;
    checks: { expr: string; msg: string }[];
    hints: string[];
    solution: string;
    runSketch: (src: string) => Promise<Explained | null>;
    onSolved?: (info: { first: boolean; clean: boolean; xp: number }) => void;
    /** q expression whose value is shown after each check (e.g. answer) */
    show?: string;
    badge?: string;
    /** phone: offer tap-to-tweak as well as typing + symbol bar */
    touch?: boolean;
    /** base XP shown on first solve */
    xpBase?: number;
    /** whether this challenge is today's daily commute challenge */
    isDaily?: boolean;
  }
  let {
    id,
    goal,
    starter,
    checks,
    hints,
    solution,
    runSketch,
    onSolved,
    show = "",
    badge = "Your turn",
    touch = false,
    xpBase = 100,
    isDaily = false,
  }: Props = $props();

  let typing = $state(true);
  let view = $state<EditorView | null>(null);
  let shown = $state<{ text: string; value?: QValue } | null>(null);

  let code = $state(untrack(() => starter));
  let outcome = $state<CheckOutcome | null>(null);
  let shownHints = $state(0);
  let showSolution = $state(false);
  let revealedSolution = $state(false);
  let solved = $state(false);
  let earnedXp = $state<number | null>(null);
  let checking = $state(false);
  let confirmReset = $state(false);
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  let saveTimer: ReturnType<typeof setTimeout>;

  onMount(async () => {
    const p = await getProgress();
    if (p.code[id]) code = p.code[id];
    if (p.done[id]) solved = true;
  });

  function edit(v: string) {
    code = v;
    confirmReset = false;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveAnswer(id, v), 600);
  }

  function insertSymbol(text: string) {
    if (!view) return;
    const { from, to } = view.state.selection.main;
    view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } });
    view.focus();
  }

  function toggleSolution() {
    showSolution = !showSolution;
    if (showSolution) revealedSolution = true;
  }

  async function check() {
    checking = true;
    const visErr = await runSketch(code);
    const checked = checkCode(code, checks, offscreenCtx());
    outcome = visErr ? { ok: false, runError: visErr, results: [], output: checked.output } : checked;
    shown = null;
    if (show && outcome.session) {
      const r = outcome.session.evaluate(show);
      shown = r.error ? { text: `'${r.error.qname}` } : { text: r.text, value: r.value };
    }
    checking = false;
    if (outcome.ok) {
      const first = !solved;
      const clean = !revealedSolution;
      solved = true;
      const bonus = (clean ? (xpBase >= 100 ? 25 : 15) : 0) + (isDaily ? 75 : 0);
      const xp = first ? xpBase + bonus : isDaily ? 75 : 0;
      if (xp > 0) earnedXp = xp;
      await markDone(id, { clean, daily: isDaily });
      app.bumpJourney();
      buzz(28);
      if (first || isDaily) onSolved?.({ first, clean, xp });
    } else {
      buzz(10);
    }
  }

  function requestReset() {
    if (code === starter) return;
    // Two-tap guard on touch/edited code so a Tube bump doesn't wipe your work
    if (!confirmReset) {
      confirmReset = true;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => (confirmReset = false), 3000);
      return;
    }
    confirmReset = false;
    code = starter;
    outcome = null;
    saveAnswer(id, starter);
    buzz(12);
  }
</script>

<section class="challenge" class:solved class:touch aria-label="Challenge">
  <header>
    <span class="badge"><Target size={15} /> {badge}</span>
    {#if isDaily}<span class="daily-pill"><Sparkles size={13} /> Daily +75 XP</span>{/if}
    {#if solved}<span class="done"><CircleCheck size={15} /> solved</span>{/if}
  </header>
  <p class="goal">{goal}</p>
  <div class="ed">
    {#if typing}
      <CodeEditor value={code} onChange={edit} onRun={check} compact bind:view label="Challenge code" />
      {#if touch}<SymbolBar onInsert={insertSymbol} flush />{/if}
    {:else}
      <TweakCode {code} onChange={edit} hint="" allowMutate={false} label="Challenge code" />
    {/if}
  </div>
  <div class="bar">
    <button class="btn go check-btn" onclick={check} disabled={checking}><Check size={18} strokeWidth={2.6} /> {checking ? "Checking…" : "Check"}</button>
    {#if hints.length && shownHints < hints.length}
      <button class="btn ghost" onclick={() => shownHints++}><Lightbulb size={16} /> {shownHints ? "Another hint" : "Hint"}</button>
    {/if}
    <button class="btn ghost" onclick={toggleSolution}><Eye size={16} /> {showSolution ? "Hide" : "Solution"}</button>
    {#if touch}
      <button class="btn ghost icon" onclick={() => (typing = !typing)} aria-label={typing ? "Tap to tweak values" : "Type with the keyboard"} title={typing ? "Tweak values" : "Type"}>
        {#if typing}<Hand size={17} />{:else}<Keyboard size={17} />{/if}
      </button>
    {/if}
    <button
      class="btn ghost"
      class:icon={!confirmReset}
      class:warn-reset={confirmReset}
      onclick={requestReset}
      disabled={code === starter}
      title={confirmReset ? "Tap again to reset" : "Start over"}
      aria-label={confirmReset ? "Tap again to confirm reset" : "Reset challenge"}
    >
      <RotateCcw size={16} />{#if confirmReset}<span>Reset?</span>{/if}
    </button>
  </div>

  {#if shownHints}
    <ul class="hints">
      {#each hints.slice(0, shownHints) as h, i (i)}<li><Lightbulb size={15} /> {h}</li>{/each}
    </ul>
  {/if}

  {#if outcome}
    <div class="result" class:ok={outcome.ok}>
      {#if outcome.runError}
        <ErrorCard e={outcome.runError} compact />
      {:else if outcome.ok}
        <div class="win">
          <span class="burst" aria-hidden="true">{#each Array(10) as _, i (i)}<i style:--i={i}></i>{/each}</span>
          <CircleCheck size={22} />
          <div class="win-text">
            <strong>Nailed it.</strong> Every check passes.
          </div>
          {#if earnedXp}
            <span class="xp-pop">+{earnedXp} XP</span>
          {/if}
        </div>
      {:else}
        <ul class="checks">
          {#each outcome.results as r, i (i)}
            <li class:pass={r.pass}>
              {#if r.pass}<CircleCheck size={16} />{:else}<CircleX size={16} />{/if}
              <span>{r.pass ? r.msg.replace(/^(Draw|Make|Give|Put|Use)\b/, "✓ $1") : r.msg}{#if r.error}<small> ({r.error})</small>{/if}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}

  {#if outcome?.output?.length}
    <div class="answer">
      <div class="label">Output</div>
      <pre>{outcome.output.join("\n")}{#if outcome.output.length >= 80}{"\n"}… (truncated){/if}</pre>
    </div>
  {/if}

  {#if shown}
    <div class="answer">
      <div class="label">{show}</div>
      {#if !shown.value || !isTabular(shown.value)}<pre>{shown.text}</pre>{/if}
      {#if shown.value && hasVisual(shown.value)}<ValueView value={shown.value} />{/if}
    </div>
  {/if}

  {#if showSolution}
    <div class="solution">
      <div class="label">One way to do it</div>
      <CodeEditor value={solution} compact readOnly label="Solution" />
      <button class="btn sm" onclick={() => edit(solution)}>Use this</button>
    </div>
  {/if}
</section>

<style>
  .challenge {
    margin: 24px 0 8px;
    border: 1.5px solid color-mix(in srgb, var(--accent) 45%, var(--line));
    border-radius: 18px;
    padding: 16px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 7%, var(--surface)), var(--surface));
    position: relative;
  }
  .challenge.solved {
    border-color: color-mix(in srgb, var(--good) 55%, var(--line));
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    font-size: 12.5px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
  }
  .daily-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-family: var(--font-code);
    font-size: 11px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--go);
    color: var(--go-text);
  }
  .done {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--good);
    font-weight: 650;
    font-size: 13px;
  }
  .goal {
    font-size: 16.5px;
    font-weight: 550;
    margin: 10px 0 12px;
    line-height: 1.48;
  }
  .ed {
    border: 1px solid var(--line);
    border-radius: 12px;
    overflow: hidden;
    background: var(--code-bg);
  }
  .bar {
    display: flex;
    gap: 8px;
    margin-top: 14px;
    flex-wrap: wrap;
    align-items: center;
  }
  .touch .check-btn {
    flex: 1 1 140px;
    height: 50px;
    font-size: 16px;
  }
  .warn-reset {
    color: var(--warn);
    border-color: color-mix(in srgb, var(--warn) 45%, var(--line));
    background: color-mix(in srgb, var(--warn) 12%, transparent);
  }
  .hints {
    list-style: none;
    padding: 0;
    margin: 12px 0 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .hints li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 14.5px;
    color: var(--text-2);
    animation: fadeIn 260ms var(--ease);
  }
  .hints :global(svg) {
    flex: none;
    margin-top: 3px;
    color: var(--warn);
  }
  .result {
    margin-top: 12px;
  }
  .checks {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .checks li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 14.5px;
    color: var(--bad);
  }
  .checks li.pass {
    color: var(--good);
  }
  .checks :global(svg) {
    flex: none;
    margin-top: 3px;
  }
  .checks small {
    color: var(--text-3);
  }
  .win {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--good-soft);
    color: var(--good);
    font-size: 15px;
    animation: pop 420ms var(--ease-spring);
  }
  .win-text {
    flex: 1;
  }
  .win strong {
    color: var(--text);
  }
  .xp-pop {
    font-family: var(--font-code);
    font-size: 13px;
    font-weight: 800;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--go);
    color: var(--go-text);
    white-space: nowrap;
  }
  .burst {
    position: absolute;
    left: 24px;
    top: 50%;
    pointer-events: none;
  }
  .burst i {
    position: absolute;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: hsl(calc(var(--i) * 36), 85%, 60%);
    animation: burst 700ms var(--ease) forwards;
    transform: rotate(calc(var(--i) * 36deg)) translateX(0);
  }
  @keyframes burst {
    to { transform: rotate(calc(var(--i) * 36deg)) translateX(46px); opacity: 0; }
  }
  @keyframes pop {
    from { transform: scale(0.96); opacity: 0; }
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(-3px); }
  }
  .solution {
    margin-top: 12px;
    border-top: 1px dashed var(--line);
    padding-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
  }
  .solution :global(.editor) {
    width: 100%;
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
  }
  .answer {
    margin-top: 12px;
    padding: 12px;
    border-radius: 12px;
    background: var(--surface-2);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-x: auto;
  }
  .answer pre {
    margin: 0;
  }
  .label {
    font-size: 12px;
    font-weight: 650;
    color: var(--text-3);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
</style>
