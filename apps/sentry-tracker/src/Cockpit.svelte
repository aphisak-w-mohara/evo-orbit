<script lang="ts">
  import { store, toggleSort } from "./state.svelte";
  import {
    applyFilters, distinct, openByProject, pipeline, sortIssues, STATUS_ORDER, STATUS_CLASS, summarize,
    type SortKey,
  } from "./core/triage";
  import { fmt } from "./lib/format";

  const STATUS_COLOR: Record<string, string> = {
    "To investigate": "var(--crit)", "To fix": "var(--high)", Ongoing: "var(--accent)",
    Resolved: "var(--ok)", Archived: "var(--muted)",
  };

  const s = $derived(summarize(store.issues));
  const pipe = $derived(pipeline(store.issues));
  const bars = $derived(openByProject(store.issues));
  const barMax = $derived(Math.max(1, ...bars.map((b) => b.open)));
  const projects = $derived(distinct(store.issues, "project"));
  const shown = $derived(sortIssues(applyFilters(store.issues, store.filters), store.sort.key, store.sort.dir));

  const tiles = $derived([
    { c: "alert", k: "Needs attention", v: String(s.needs), d: "to investigate / to fix" },
    { c: "", k: "In progress", v: String(s.worked), d: "someone on it" },
    { c: "", k: "Events · open", v: fmt(s.events), d: "lifetime" },
    { c: "", k: "Users · open", v: fmt(s.users), d: "across open issues" },
    { c: "ok", k: "Handled", v: String(s.handled), d: "resolved or archived" },
  ]);

  const arrow = (key: SortKey) => (store.sort.key === key ? (store.sort.dir < 0 ? "▼" : "▲") : "");
</script>

<div class="tiles">
  {#each tiles as t}
    <div class="tile {t.c}"><span class="rail"></span><div class="k">{t.k}</div><div class="v">{t.v}</div><div class="d">{t.d}</div></div>
  {/each}
</div>

<div class="charts">
  <div class="chart">
    <h3>Issue pipeline</h3>
    <div class="cap">All tracked issues by status</div>
    <div class="pipeline">
      {#each pipe.filter((p) => p.count > 0) as p}
        <span title="{p.status}: {p.count}" style="flex:{p.count};background:{STATUS_COLOR[p.status]}"></span>
      {/each}
    </div>
    <div class="legend">
      {#each pipe as p}
        <span class="li"><span class="sw" style="background:{STATUS_COLOR[p.status]}"></span>{p.status} <b>{p.count}</b></span>
      {/each}
    </div>
  </div>

  <div class="chart">
    <h3>Open issues by project</h3>
    <div class="cap">Unowned vs in progress · handled excluded</div>
    <div class="pbars">
      {#each bars as r}
        <div class="pbar">
          <span class="pl" title={r.project}>{r.project.replace("evo-", "")}</span>
          <div class="track" style="width:{Math.round((r.open / barMax) * 100)}%">
            {#if r.needs}<span title="Needs attention: {r.needs}" style="flex:{r.needs};background:var(--crit)"></span>{/if}
            {#if r.worked}<span title="In progress: {r.worked}" style="flex:{r.worked};background:var(--accent)"></span>{/if}
          </div>
          <span class="pv">{r.open}</span>
        </div>
      {/each}
    </div>
    <div class="legend">
      <span class="li"><span class="sw" style="background:var(--crit)"></span>Needs attention</span>
      <span class="li"><span class="sw" style="background:var(--accent)"></span>In progress</span>
    </div>
  </div>
</div>

<div class="filters">
  <span class="lbl">Project</span>
  <select bind:value={store.filters.project}>
    <option value="">All projects</option>
    {#each projects as p}<option>{p}</option>{/each}
  </select>
  <span class="lbl">Env</span>
  <select bind:value={store.filters.env}>
    <option value="">All</option><option>production</option><option>uat</option><option>qa</option>
  </select>
  <span class="lbl">Sev</span>
  <select bind:value={store.filters.sev}>
    <option value="">All</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option>
  </select>
  <span class="lbl">Status</span>
  <select bind:value={store.filters.status}>
    <option value="">All</option>
    {#each STATUS_ORDER as st}<option>{st}</option>{/each}
  </select>
  <input type="search" placeholder="Search error or culprit…" bind:value={store.filters.search} />
  <span class="count">{shown.length} of {store.issues.length} issues</span>
</div>

<div class="tablewrap">
  <div class="scroll">
    <table>
      <thead><tr>
        <th>Error</th><th>Project</th><th>Sev</th><th>Env</th><th>Status</th>
        <th class="num sortable" onclick={() => toggleSort("events")}>Events <span class="arw">{arrow("events")}</span></th>
        <th class="num sortable" onclick={() => toggleSort("users")}>Users <span class="arw">{arrow("users")}</span></th>
        <th class="num sortable" onclick={() => toggleSort("lastSeen")}>Last seen <span class="arw">{arrow("lastSeen")}</span></th>
      </tr></thead>
      <tbody>
        {#each shown as i}
          <tr data-sev={i.severity} class:sel={store.selected === i} onclick={() => (store.selected = i)}>
            <td class="err"><div class="title">{i.error}</div><div class="culprit">{i.culprit}</div></td>
            <td><span class="proj">{i.project}</span></td>
            <td><span class="sev sev-{i.severity}">{i.severity}</span></td>
            <td><div class="envs">{#each i.environment as e}<span class="env {e}">{e}</span>{/each}</div></td>
            <td><span class="pill {STATUS_CLASS[i.status] ?? ''}">{i.status}</span></td>
            <td class="num big">{i.events.toLocaleString()}</td>
            <td class="num">{fmt(i.users)}</td>
            <td><span class="seen">{i.lastSeen}</span></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
