<script lang="ts">
  // q is glyph-heavy; phone keyboards hide most glyphs. This bar puts them one chunky tap away.
  import { buzz } from "./haptics";
  interface Props {
    onInsert: (t: string) => void;
    /** The shell already pads the safe area, so the bar should not add it again. */
    flush?: boolean;
  }
  let { onInsert, flush = false }: Props = $props();
  const KEYS = [":", ";", "[", "]", "{", "}", "(", ")", "`", "\"", "+", "-", "*", "%", "#", "_", ",", "!", "?", "@", "$", "&", "|", "^", "~", "'", "/", "\\", "<", ">", "=", "."];

  function tap(k: string) {
    buzz(6);
    onInsert(k);
  }
</script>

<div class="bar" class:flush role="toolbar" aria-label="q symbols">
  {#each KEYS as k (k)}
    <button type="button" onpointerdown={(e) => e.preventDefault()} onclick={() => tap(k)} aria-label={`insert ${k}`}>{k}</button>
  {/each}
</div>

<style>
  .bar {
    display: flex;
    gap: 7px;
    padding: 8px 10px calc(8px + env(safe-area-inset-bottom));
    overflow-x: auto;
    background: var(--surface);
    border-top: 1px solid var(--line);
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .bar::-webkit-scrollbar {
    display: none;
  }
  .bar.flush {
    padding-bottom: 8px;
  }
  button {
    flex: none;
    min-width: 46px;
    height: 46px;
    border-radius: 11px;
    border: 1px solid var(--key-line);
    background: var(--key);
    box-shadow: 0 2px 0 var(--key-edge), inset 0 1px 0 var(--key-hi);
    font-family: var(--font-code);
    font-size: 19px;
    font-weight: 600;
    color: var(--text);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: transform 60ms var(--ease), background 80ms;
  }
  button:active {
    transform: translateY(2px);
    box-shadow: none;
    background: var(--accent);
    color: var(--accent-text);
  }
</style>
