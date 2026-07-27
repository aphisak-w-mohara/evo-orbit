<script lang="ts">
  import { store } from "./state.svelte";
  import { portfolio, topRisks, type Priority } from "./core/portfolio";
  import { brief } from "./core/brief";
  import { DISPOSITION_CLASS } from "./core/triage";
  import { fmt } from "./lib/format";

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
      <li><b>{b.open}</b> open across {b.services} services · <b>{b.needsWork}</b> flagged to work · <b>{b.untriaged}</b> not yet triaged</li>
      <li><b>{b.handled}</b> handled — archived or fixed</li>
      <li>This month: <b>{b.newCount}</b> new vs <b>{b.resolvedCount}</b> resolved — backlog <b>{b.direction}</b></li>
    </ul>
    {#if b.risks.length}
      <div class="brl">The {b.risks.length} to watch</div>
      <ol class="briefrisks">
        {#each b.risks as r}
          <li>
            <span class="ptag p-{r.priority}">{r.priority}</span>
            <b>{r.title}</b>
            <span class="brmeta">— {r.project}{r.prod ? " · production" : ""}{r.users ? ` · ~${fmt(r.users)} users` : ""} · {r.disposition}</span>
          </li>
        {/each}
      </ol>
    {/if}
    {#if b.untriaged}
      <div class="briefcall"><b>Heads up:</b> {b.untriaged} open issue{b.untriaged === 1 ? "" : "s"} haven't been triaged yet — no disposition set.</div>
    {/if}
  </div>

  <!-- Portfolio: all open, by disposition and priority -->
  <div class="sumgrid">
    <div class="bigcard">
      <div class="k">Open · all tracked</div>
      <div class="v">{p.open}</div>
      <div class="portsub">{p.needsWork} to investigate / fix · {p.untriaged} untriaged</div>
    </div>
    <div class="bigcard">
      <div class="k">Handled</div>
      <div class="v" style="color:var(--ok)">{p.handled}</div>
      <div class="portsub">archived or fixed</div>
      <div class="bar"><span style="width:{p.open + p.handled ? (p.handled / (p.open + p.handled)) * 100 : 0}%;background:var(--ok)"></span></div>
    </div>
  </div>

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
    All open and tracked — priority orders the queue.
  </div>

  <div class="grouphead">Top risks · look here first <span class="n">top {risks.length} of {p.open}</span></div>
  <div class="slist">
    {#each risks as r}
      <div class="scard" role="button" tabindex="0"
        onclick={() => (store.selected = r.issue)}
        onkeydown={(e) => (e.key === "Enter" || e.key === " ") && (store.selected = r.issue)}>
        <div>
          <div class="stitle"><span class="ptag p-{r.priority}">{r.priority}</span> {r.issue.error}</div>
          <div class="smeta">{r.issue.project} · {r.issue.environment.join(", ") || "—"} · <span class="pill {DISPOSITION_CLASS[r.disposition] ?? ''}">{r.disposition}</span></div>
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
    Every open issue is tracked — full list + filters in <b>Cockpit</b>. Ranked so the highest-severity,
    production issues surface first. "Handled" = the team dispositioned it to archive or fixed.
  </div>
</div>
