<script lang="ts">
  import { store } from "./state.svelte";
  import { flow, periodOf, prevPeriod, type Preset } from "./core/trends";
  import { OPEN } from "./core/triage";

  const presets: { p: Preset; label: string }[] = [
    { p: "week", label: "This week" },
    { p: "lastweek", label: "Last week" },
    { p: "month", label: "This month" },
    { p: "lastmonth", label: "Last month" },
    { p: "quarter", label: "This quarter" },
    { p: "custom", label: "Custom" },
  ];

  const now = new Date();
  const cur = $derived(periodOf(store.trends.preset, now, store.trends.from, store.trends.to));
  const prev = $derived(prevPeriod(cur));
  const cmp = $derived(store.trends.compare);
  const f = $derived(flow(store.issues, cur));
  const pf = $derived(flow(store.issues, prev));
  const openNow = $derived(store.issues.filter(OPEN).length);

  function tone(curV: number, prevV: number, goodUp: boolean): string {
    if (!cmp || curV === prevV) return "";
    return curV > prevV === goodUp ? "good" : "bad";
  }
  function delta(curV: number, prevV: number, goodUp: boolean): { cls: string; text: string } {
    const d = curV - prevV;
    if (d === 0) return { cls: "flat", text: "→ 0" };
    const up = d > 0;
    return { cls: up === goodUp ? "good" : "bad", text: `${up ? "▲" : "▼"}${Math.abs(d)}` };
  }

  const cards = $derived([
    { cls: tone(f.neu, pf.neu, false), k: "New issues", v: String(f.neu), d: delta(f.neu, pf.neu, false), prev: pf.neu, sub: cur.label },
    { cls: tone(f.res, pf.res, true), k: "Resolved", v: String(f.res), d: delta(f.res, pf.res, true), prev: pf.res, sub: cur.label },
    { cls: tone(f.net, pf.net, false), k: "Net change", v: (f.net > 0 ? "+" : "") + f.net, d: delta(f.net, pf.net, false), prev: pf.net, sub: "new − resolved" },
    { cls: "", k: "Still open", v: String(openNow), d: null, prev: 0, sub: "current backlog" },
  ]);
</script>

<div class="scopebar">
  <div class="presets">
    {#each presets as p}
      <button class:on={store.trends.preset === p.p} onclick={() => (store.trends.preset = p.p)}>{p.label}</button>
    {/each}
  </div>
  {#if store.trends.preset === "custom"}
    <span class="customrange">
      <input type="date" bind:value={store.trends.from} />
      <span>–</span>
      <input type="date" bind:value={store.trends.to} />
    </span>
  {/if}
  <label class="cmp"><input type="checkbox" bind:checked={store.trends.compare} /> Compare to previous</label>
</div>

<div class="flowcards">
  {#each cards as c}
    <div class="flowcard {c.cls}">
      <span class="rail"></span>
      <div class="k">{c.k}</div>
      <div class="v">{c.v}</div>
      <div class="cmp2">
        {#if c.d && cmp}<span class="delta {c.d.cls}">{c.d.text}</span> vs {c.prev} prev{:else}{c.sub}{/if}
      </div>
    </div>
  {/each}
</div>

<div class="trends-note">
  Issue flow from <b>First seen</b> (new) and <b>Resolved date</b> — counts, not event volume (the sheet has no
  per-day history). <b>Who's working on which issue over the period</b> is scaffolded but held: the sheet's
  <b>Assignee</b> column is filled on only a handful of issues today. Populate it (and it flows here automatically)
  and the per-person breakdown lights up.
</div>
