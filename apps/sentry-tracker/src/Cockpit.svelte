<script lang="ts">
  import { store, toggleSort } from "./state.svelte";
  import {
    applyFilters, distinct, openByAssignee, openByProject, pipeline, sortIssues,
    STATUS_ORDER, STATUS_CLASS, summarize, type Bar, type SortKey,
  } from "./core/triage";
  import { fmt } from "./lib/format";
  import Who from "./lib/Who.svelte";

  const STATUS_COLOR: Record<string, string> = {
    "To investigate": "var(--crit)", "To fix": "var(--high)", Ongoing: "var(--accent)",
    Resolved: "var(--ok)", Archived: "var(--muted)",
  };

  const s = $derived(summarize(store.issues));
  const pipe = $derived(pipeline(store.issues));
  const projBars = $derived(openByProject(store.issues));
  const asgBars = $derived(openByAssignee(store.issues));
  const projMax = $derived(Math.max(1, ...projBars.map((b) => b.open)));
  const asgMax = $derived(Math.max(1, ...asgBars.map((b) => b.open)));
  const projects = $derived(distinct(store.issues, "project"));
  const people = $derived(distinct(store.issues, "assignee"));
  const shown = $derived(sortIssues(applyFilters(store.issues, store.filters), store.sort.key, store.sort.dir));

  const tiles = $derived([
    { c: s.p1 ? "alert" : "ok", k: "P1 · critical", v: String(s.p1), d: "production Critical/High" },
    { c: s.gap ? "warn" : "ok", k: "Needs owner / ETA", v: String(s.gap), d: "unassigned or no date" },
    { c: "", k: "Open · all tracked", v: String(s.open), d: `across ${s.projects} services` },
    { c: "", k: "Users · open", v: fmt(s.users), d: "reach" },
    { c: "ok", k: "Handled", v: String(s.handled), d: "resolved or archived" },
  ]);

  const arrow = (key: SortKey) => (store.sort.key === key ? (store.sort.dir < 0 ? "▼" : "▲") : "");
</script>

{#snippet barRow(r: Bar, max: number)}
  <div class="pbar">
    <span class="pl" title={r.label} style={r.none ? "color:var(--crit)" : ""}>{r.label.replace("evo-", "")}</span>
    <div class="track" style="width:{Math.round((r.open / max) * 100)}%">
      {#if r.p1}<span title="P1 critical: {r.p1}" style="flex:{r.p1};background:var(--crit)"></span>{/if}
      {#if r.other}<span title="Other open: {r.other}" style="flex:{r.other};background:var(--accent)"></span>{/if}
    </div>
    <span class="pv">{r.open}</span>
  </div>
{/snippet}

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
      {#each pipe.filter((x) => x.count > 0) as p}
        <span class="li"><span class="sw" style="background:{STATUS_COLOR[p.status]}"></span>{p.status} <b>{p.count}</b></span>
      {/each}
    </div>
  </div>

  <div class="chart">
    <h3>Open issues by project</h3>
    <div class="cap">Unowned vs in progress · handled excluded</div>
    <div class="pbars">{#each projBars as r}{@render barRow(r, projMax)}{/each}</div>
    <div class="legend">
      <span class="li"><span class="sw" style="background:var(--crit)"></span>P1 critical</span>
      <span class="li"><span class="sw" style="background:var(--accent)"></span>Other open</span>
    </div>
  </div>

  <div class="chart">
    <h3>Open issues by assignee</h3>
    <div class="cap">Workload · unassigned surfaced first</div>
    <div class="pbars">{#each asgBars as r}{@render barRow(r, asgMax)}{/each}</div>
    <div class="legend">
      <span class="li"><span class="sw" style="background:var(--crit)"></span>P1 critical</span>
      <span class="li"><span class="sw" style="background:var(--accent)"></span>Other open</span>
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
  <span class="lbl">Assignee</span>
  <select bind:value={store.filters.assignee}>
    <option value="">All</option>
    {#each people as p}<option>{p}</option>{/each}
    <option value="__none__">Unassigned</option>
  </select>
  <span class="lbl">Active</span>
  <span class="daterange">
    <input type="date" title="Last seen from" bind:value={store.filters.from} />
    <span>–</span>
    <input type="date" title="Last seen to" bind:value={store.filters.to} />
  </span>
  <input type="search" placeholder="Search error or culprit…" bind:value={store.filters.search} />
  <span class="count">{shown.length} of {store.issues.length} issues</span>
</div>

<div class="tablewrap">
  <div class="scroll">
    <table>
      <thead><tr>
        <th>Error</th><th>Project</th><th>Sev</th><th>Env</th><th>Status</th><th>Assignee</th>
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
            <td><Who name={i.assignee} /></td>
            <td class="num big">{i.events.toLocaleString()}</td>
            <td class="num">{fmt(i.users)}</td>
            <td><span class="seen">{i.lastSeen}</span></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
