<script lang="ts">
  // Code you change by tapping: numbers, colours and palettes become chunky keys.
  // Built to work one-handed on a rattling London Underground train.
  import { NAMED, PALETTES } from "../drawing/color";
  import { COLOR_NAMES, PALETTE_NAMES, applyTweak, formatNum, mutateCode, scan, stepFor, type Tweak } from "../drawing/tweak";
  import { API_NAMES, Q_KEYWORDS } from "../editor/qlang";
  import { recordTweak } from "../adapters/browser/persistence";
  import { buzz } from "./haptics";
  import { ChevronLeft, ChevronRight, Minus, Plus, Shuffle, Undo2, X } from "./icons";

  interface Props {
    code: string;
    onChange: (code: string) => void;
    /** hide comment lines, for short toy snippets */
    hideComments?: boolean;
    /** show a hint until the first tap */
    hint?: string;
    label?: string;
    /** show one-tap generative remix button */
    allowMutate?: boolean;
  }
  let { code, onChange, hideComments = false, hint = "Tap a number or colour — or press Next knob", label = "Tweakable code", allowMutate = true }: Props = $props();

  let selected = $state<number | null>(null);
  let history = $state<string[]>([]);
  const scanned = $derived(scan(code));
  const total = $derived(scanned.tweaks.length);
  const tweak = $derived<Tweak | null>(selected === null ? null : (scanned.tweaks[selected] ?? null));

  let tweakNoted = false;
  function commit(next: string) {
    if (next === code) return;
    history = [...history.slice(-49), code];
    onChange(next);
    if (!tweakNoted) {
      tweakNoted = true;
      void recordTweak();
    }
  }

  function undo() {
    const prev = history.at(-1);
    if (prev === undefined) return;
    history = history.slice(0, -1);
    onChange(prev);
    buzz(8);
  }

  function mutate() {
    const next = mutateCode(code);
    if (next !== code) {
      commit(next);
      buzz(14);
    }
  }

  function cycleKnob(dir: -1 | 1) {
    if (!total) return;
    if (selected === null) selected = dir > 0 ? 0 : total - 1;
    else selected = (selected + dir + total) % total;
    buzz(6);
  }

  function step(mult: number) {
    const t = scanned.tweaks[selected ?? -1];
    if (!t || t.kind !== "num") return;
    commit(applyTweak(code, t, formatNum(t, t.value + stepFor(t) * mult)));
    buzz(6);
  }

  function pick(name: string) {
    const t = tweak;
    if (!t || t.kind === "num") return;
    commit(applyTweak(code, t, "`" + name));
    buzz(10);
  }

  // hold a key to keep stepping
  let timer: ReturnType<typeof setTimeout> | undefined;
  function hold(e: PointerEvent, mult: number) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    step(mult);
    let delay = 380;
    const again = () => {
      step(mult);
      delay = Math.max(45, delay * 0.8);
      timer = setTimeout(again, delay);
    };
    timer = setTimeout(again, delay);
  }
  function release() {
    clearTimeout(timer);
    timer = undefined;
  }
  // keyboard users press keys one at a time
  const keyStep = (e: MouseEvent, mult: number) => {
    if (e.detail === 0) step(mult);
  };

  function choose(i: number) {
    selected = selected === i ? null : i;
    buzz(5);
  }

  const wordClass = (w: string) => (API_NAMES.has(w) ? "api" : Q_KEYWORDS.has(w) ? "kw" : "name");
  const swatch = (name: string) => NAMED[name] ?? name;
  const gradient = (name: string) => `linear-gradient(90deg, ${PALETTES[name].join(", ")})`;
  const numLabel = (t: Extract<Tweak, { kind: "num" }>) => {
    const s = stepFor(t);
    return s >= 1 ? String(s) : s.toFixed(t.decimals);
  };
</script>

<div class="tweak" aria-label={label}>
  <pre class="code">{#each scanned.pieces as p, i (i)}{#if p.kind === "num" || p.kind === "color" || p.kind === "palette"}<button
          type="button"
          class="tk {p.kind}"
          class:on={selected === p.tweak}
          style:--sw={p.kind === "color" ? swatch(p.text.slice(1)) : undefined}
          aria-pressed={selected === p.tweak}
          aria-label={`Change ${p.text}`}
          onclick={() => choose(p.tweak)}>{p.text}</button>{:else if p.kind === "comment"}{#if !hideComments}<span class="c">{p.text}</span>{/if}{:else if p.kind === "string"}<span class="s">{p.text}</span>{:else if p.kind === "symbol"}<span class="y">{p.text}</span>{:else if p.kind === "word"}<span class={wordClass(p.text)}>{p.text}</span>{:else}{hideComments ? p.text.replace(/\n{2,}/g, "\n") : p.text}{/if}{/each}</pre>

  {#if tweak || hint || total > 0}
  <div class="dock" class:open={!!tweak}>
    {#if !tweak}
      <div class="idle-bar">
        {#if total > 0}
          <button class="btn sm" onclick={() => cycleKnob(1)} aria-label="Select first value">
            Pick value <ChevronRight size={15} />
          </button>
        {/if}
        {#if hint}
          <p class="hint">{hint}</p>
        {:else}
          <span class="spacer"></span>
        {/if}
        {#if history.length}
          <button class="btn sm ghost icon" onclick={undo} aria-label="Undo" title="Undo"><Undo2 size={17} /></button>
        {/if}
        {#if allowMutate && total > 0}
          <button class="btn sm" onclick={mutate} aria-label="Remix numbers and colours" title="Remix values"><Shuffle size={15} /> Remix</button>
        {/if}
      </div>
    {:else if tweak.kind === "num"}
      <div class="row top">
        {#if total > 1}
          <div class="stepper">
            <button class="btn sm ghost icon" onclick={() => cycleKnob(-1)} aria-label="Previous value"><ChevronLeft size={18} /></button>
            <span class="idx">{(selected ?? 0) + 1}/{total}</span>
            <button class="btn sm ghost icon" onclick={() => cycleKnob(1)} aria-label="Next value"><ChevronRight size={18} /></button>
          </div>
        {:else}
          <span class="label">number</span>
        {/if}
        <output class="val">{code.slice(tweak.from, tweak.to)}</output>
        <span class="by">±{numLabel(tweak)}</span>
        <button class="btn sm ghost icon" onclick={undo} disabled={!history.length} aria-label="Undo"><Undo2 size={17} /></button>
        <button class="btn sm ghost icon" onclick={() => (selected = null)} aria-label="Done"><X size={18} /></button>
      </div>
      <div class="row keys">
        <button class="btn key" onpointerdown={(e) => hold(e, -10)} onpointerup={release} onpointercancel={release} onlostpointercapture={release} onclick={(e) => keyStep(e, -10)} aria-label="Decrease a lot">
          <span class="ktag">−10×</span>
        </button>
        <button class="btn key" onpointerdown={(e) => hold(e, -1)} onpointerup={release} onpointercancel={release} onlostpointercapture={release} onclick={(e) => keyStep(e, -1)} aria-label="Decrease">
          <Minus size={24} strokeWidth={2.6} />
        </button>
        <button class="btn key primary" onpointerdown={(e) => hold(e, 1)} onpointerup={release} onpointercancel={release} onlostpointercapture={release} onclick={(e) => keyStep(e, 1)} aria-label="Increase">
          <Plus size={24} strokeWidth={2.6} />
        </button>
        <button class="btn key primary" onpointerdown={(e) => hold(e, 10)} onpointerup={release} onpointercancel={release} onlostpointercapture={release} onclick={(e) => keyStep(e, 10)} aria-label="Increase a lot">
          <span class="ktag">+10×</span>
        </button>
      </div>
    {:else}
      <div class="row top">
        {#if total > 1}
          <div class="stepper">
            <button class="btn sm ghost icon" onclick={() => cycleKnob(-1)} aria-label="Previous value"><ChevronLeft size={18} /></button>
            <span class="idx">{(selected ?? 0) + 1}/{total}</span>
            <button class="btn sm ghost icon" onclick={() => cycleKnob(1)} aria-label="Next value"><ChevronRight size={18} /></button>
          </div>
        {:else}
          <span class="label">{tweak.kind === "color" ? "colour" : "palette"}</span>
        {/if}
        <output class="val">`{tweak.name}</output>
        <span class="by"></span>
        <button class="btn sm ghost icon" onclick={undo} disabled={!history.length} aria-label="Undo"><Undo2 size={17} /></button>
        <button class="btn sm ghost icon" onclick={() => (selected = null)} aria-label="Done"><X size={18} /></button>
      </div>
      {#if tweak.kind === "color"}
        <div class="swatches" role="listbox" aria-label="Colours">
          {#each COLOR_NAMES as c (c)}
            <button class="sw" class:on={tweak.name === c} style:--sw={swatch(c)} role="option" aria-selected={tweak.name === c} aria-label={c} onclick={() => pick(c)}></button>
          {/each}
        </div>
      {:else}
        <div class="pals" role="listbox" aria-label="Palettes">
          {#each PALETTE_NAMES as pn (pn)}
            <button class="pal" class:on={tweak.name === pn} role="option" aria-selected={tweak.name === pn} onclick={() => pick(pn)}>
              <span class="bar" style:background={gradient(pn)}></span>{pn}
            </button>
          {/each}
        </div>
      {/if}
    {/if}
  </div>
  {/if}
</div>

<style>
  .tweak {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .code {
    margin: 0;
    padding: 14px 16px;
    font-family: var(--font-code);
    font-size: 15px;
    line-height: 2.25;
    color: var(--syn-op);
    white-space: pre-wrap;
    word-break: break-word;
    overflow: auto;
    flex: 1;
    min-height: 0;
  }
  .c { color: var(--syn-comment); font-style: italic; }
  .s { color: var(--syn-string); }
  .y { color: var(--syn-symbol); }
  .api { color: var(--syn-api); font-weight: 600; }
  .kw { color: var(--syn-keyword); }
  .name { color: var(--syn-name); }
  .tk {
    font: inherit;
    font-weight: 700;
    padding: 4px 9px;
    margin: 2px 2px;
    border-radius: 10px;
    border: 1.5px solid color-mix(in srgb, currentColor 42%, transparent);
    background: color-mix(in srgb, currentColor 12%, transparent);
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 80ms var(--ease), background var(--dur);
  }
  .tk.num { color: var(--syn-number); }
  .tk.color, .tk.palette { color: var(--syn-symbol); }
  .tk.color::before {
    content: "";
    display: inline-block;
    width: 0.8em;
    height: 0.8em;
    margin-right: 5px;
    border-radius: 50%;
    background: var(--sw);
    box-shadow: 0 0 0 1.5px #0005;
    vertical-align: -0.05em;
  }
  .tk:active { transform: scale(0.92); }
  .tk.on {
    color: var(--accent-text);
    background: var(--accent);
    border-color: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-soft);
  }
  .dock {
    flex: none;
    border-top: 1px solid var(--line);
    background: var(--surface);
    padding: 10px 12px;
  }
  .idle-bar {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .spacer {
    flex: 1;
  }
  .hint {
    flex: 1;
    margin: 0;
    padding: 4px 2px;
    font-size: 13px;
    line-height: 1.35;
    color: var(--text-2);
    min-width: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .top {
    margin-bottom: 10px;
  }
  .stepper {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 11px;
    padding: 2px;
  }
  .stepper .btn {
    height: 32px;
    width: 32px;
  }
  .idx {
    font-family: var(--font-code);
    font-size: 11.5px;
    font-weight: 700;
    color: var(--text-2);
    min-width: 30px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .val {
    font-family: var(--font-code);
    font-size: 22px;
    font-weight: 700;
    color: var(--accent);
    font-variant-numeric: tabular-nums;
    margin-left: 4px;
  }
  .by {
    flex: 1;
    font-family: var(--font-code);
    font-size: 12px;
    color: var(--text-3);
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
  }
  .key {
    height: 62px !important;
    border-radius: 16px;
    --key-depth: 4px;
    gap: 0;
  }
  .ktag {
    font-family: var(--font-code);
    font-size: 15px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
    gap: 12px;
  }
  .sw {
    aspect-ratio: 1;
    min-height: 48px;
    border-radius: 50%;
    border: 2px solid var(--key-line);
    background: var(--sw);
    box-shadow: 0 3px 0 var(--key-edge);
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 80ms var(--ease);
  }
  .sw:active { transform: translateY(3px); box-shadow: none; }
  .sw.on { outline: 3px solid var(--accent); outline-offset: 3px; }
  .pals {
    display: flex;
    gap: 10px;
    overflow-x: auto;
    padding-bottom: 4px;
    -webkit-overflow-scrolling: touch;
  }
  .pal {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    min-width: 100px;
    border-radius: 13px;
    border: 1px solid var(--key-line);
    background: var(--key);
    box-shadow: 0 3px 0 var(--key-edge);
    font-family: var(--font-code);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    touch-action: manipulation;
  }
  .pal .bar { height: 16px; border-radius: 6px; }
  .pal.on { outline: 3px solid var(--accent); outline-offset: 2px; }

  /* Extra breathing room on phones for bumpy-train accuracy */
  @media (pointer: coarse), (max-width: 760px) {
    .code {
      line-height: 2.55;
      padding: 14px 14px;
    }
    .tk {
      padding: 6px 12px;
      margin: 3px 3px;
      min-width: 40px;
    }
    .stepper .btn {
      height: 38px;
      width: 38px;
    }
  }
</style>
