<script lang="ts">
  import { store } from "./state.svelte";
  import { portfolio, topRisks, type Priority } from "./core/portfolio";
  import { brief } from "./core/brief";
  import { fmt } from "./lib/format";
  import Who from "./lib/Who.svelte";

  const p = $derived(portfolio(store.issues));
  const b = $derived(brief(store.issues, new Date()));
  const risks = $derived(topRisks(store.issues, 8));
  const tierMax = $derived(Math.max(1, ...p.tiers.map((t) => t.count)));
  const tierColor: Record<Priority, string> = { P1: "var(--crit)", P2: "var(--high)", P3: "var(--low)" };
</script>

<div class="summary">
  <!-- Plain-English brief for a non-technical stakeholder -->
  <div class="brief {b.ok ? 'ok' : 'warn'}">
    <div class="verdict"><span class="vdot"></span>{b.verdict}</div>
    <ul class="briefpoints">
      <li><b>{b.open}</b> open across {b.services} services · <b>{b.coverage}%</b> owned with a target date{#if b.gap} · <b>{b.gap}</b> still need one{/if}</li>
      <li><b>{b.handled}</b> handled recently — fixed, or archived as noise</li>
      <li>This month: <b>{b.newCount}</b> new vs <b>{b.resolvedCount}</b> resolved — backlog <b>{b.direction}</b></li>
    </ul>
    {#if b.risks.length}
      <div class="brl">The {b.risks.length} to watch</div>
      <ol class="briefrisks">
        {#each b.risks as r}
          <li>
            <span class="ptag p-{r.priority}">{r.priority}</span>
            <b>{r.title}</b>
            <span class="brmeta">— {r.project}{r.prod ? " · production" : ""}{r.users ? ` · ~${fmt(r.users)} users` : ""} · {r.owned ? (r.eta ? `owned · ${r.eta}` : "owned") : "unassigned"}</span>
          </li>
        {/each}
      </ol>
    {/if}
    {#if b.gap}
      <div class="briefcall"><b>Your call:</b> {b.gap} open issue{b.gap === 1 ? "" : "s"} have no owner or date yet — prioritise a batch, or leave tracked?</div>
    {/if}
  </div>

  <!-- Portfolio header: the full open set, framed by coverage + the gap -->
  <div class="sumgrid">
    <div class="bigcard">
      <div class="k">Open · all tracked</div>
      <div class="v">{p.open}</div>
      <div class="portsub">{p.coverage}% owned with a committed ETA · {p.handled} handled</div>
      <div class="bar"><span style="width:{p.coverage}%;background:var(--ok)"></span></div>
    </div>
    <div class="bigcard">
      <div class="k">Needs an owner or ETA</div>
      <div class="v" style="color:{p.gap ? 'var(--crit)' : 'var(--ok)'}">{p.gap}</div>
      <div class="portsub">{p.noOwner} unowned · {p.noPlan} no committed timeline</div>
      <div class="bar"><span style="width:{p.open ? (p.gap / p.open) * 100 : 0}%;background:{p.gap ? 'var(--crit)' : 'var(--ok)'}"></span></div>
    </div>
  </div>

  <!-- Every open issue, ordered by priority — nothing hidden -->
  <div class="grouphead">By priority <span class="n">all {p.open} open</span></div>
  <div class="tiers">
    {#each p.tiers as t}
      <div class="tier">
        <span class="ptag p-{t.priority}">{t.priority}</span>
        <div class="track"><span style="width:{Math.round((t.count / tierMax) * 100)}%;background:{tierColor[t.priority]}"></span></div>
        <span class="pv">{fmt(t.count)}</span>
      </div>
    {/each}
  </div>
  <div class="deftext">
    <b>P1</b> production · Critical/High &nbsp;·&nbsp; <b>P2</b> production Medium or non-prod High &nbsp;·&nbsp; <b>P3</b> everything else.
    All are open and tracked — priority just orders the queue.
  </div>

  <!-- The snapshot: what to look at first, with owner + ETA -->
  <div class="grouphead">Top risks · look here first <span class="n">top {risks.length} of {p.open}</span></div>
  <div class="slist">
    {#each risks as r}
      <div class="scard" role="button" tabindex="0"
        onclick={() => (store.selected = r.issue)}
        onkeydown={(e) => (e.key === "Enter" || e.key === " ") && (store.selected = r.issue)}>
        <div>
          <div class="stitle"><span class="ptag p-{r.priority}">{r.priority}</span> {r.issue.error}</div>
          <div class="smeta">
            {r.issue.project} · {r.issue.environment.join(", ") || "—"} · <Who name={r.issue.assignee} /> · ETA {r.issue.timeline || "—"}
          </div>
        </div>
        <div class="sright">
          <span class="sev sev-{r.issue.severity}">{r.issue.severity}</span>
          <div class="smeta">{fmt(r.issue.users)} users · {r.issue.events.toLocaleString()} ev</div>
        </div>
        <div class="sreason">{r.issue.resolutionClient || r.issue.cause || r.issue.fix || "—"}</div>
      </div>
    {/each}
  </div>
  <div class="trends-note">
    Every open issue is tracked — full list + filters live in <b>Cockpit</b>. This snapshot ranks them so the
    highest-risk, unowned, or un-scheduled ones surface first, with each risk's owner and expected timeline.
  </div>
</div>
