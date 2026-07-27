<script lang="ts">
  import { store, connect } from "./state.svelte";
  import { disposition, DISPOSITION_CLASS } from "./core/triage";
  import { fmt } from "./lib/format";
  import Cockpit from "./Cockpit.svelte";
  import Trends from "./Trends.svelte";
  import Summary from "./Summary.svelte";
  import Who from "./lib/Who.svelte";

  function toggleTheme() {
    const el = document.documentElement;
    const cur = el.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    el.setAttribute("data-theme", cur === "dark" ? "light" : "dark");
  }

  const sel = $derived(store.selected);
  // Extra drawer rows beyond the fixed grid, rendered only when present.
  const rows = $derived(
    sel
      ? ([
          ["Cause", sel.cause],
          ["Fix / action", sel.fix],
          ["Expected timeline", sel.timeline],
          ["Resolution / reason (client)", sel.resolutionClient],
          ["Notes / basis", sel.notes],
        ] as [string, string][]).filter(([, v]) => v)
      : [],
  );
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && (store.selected = null)} />

{#snippet mark(size: number)}
  <svg width={size} height={size} viewBox="0 0 26 26" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="og" x1="0" y1="0" x2="26" y2="26">
        <stop offset="0" stop-color="var(--accent)" />
        <stop offset="1" stop-color="var(--accent-2)" />
      </linearGradient>
    </defs>
    <ellipse cx="13" cy="13" rx="11.5" ry="5" transform="rotate(-32 13 13)" stroke="url(#og)" stroke-width="1.4" fill="none" opacity=".85" />
    <circle cx="13" cy="13" r="4" fill="url(#og)" />
    <circle cx="3.4" cy="18.2" r="1.9" fill="var(--accent)" />
  </svg>
{/snippet}

{#if store.status !== "ready"}
  <div class="gate">
    <div class="card">
      <div class="mark">{@render mark(52)}</div>
      <h1>ORBIT · Sentry Tracker</h1>
      <p>A live view of the EVO Sentry triage sheet. Sign in with your Google account to read it — access follows the sheet's own sharing.</p>
      {#if store.status === "error"}<div class="err">{store.error}</div>{/if}
      <button class="btn" onclick={connect} disabled={store.status === "loading"}>
        {store.status === "loading" ? "Loading…" : "Connect Google"}
      </button>
    </div>
  </div>
{:else}
  <header>
    <div class="bar">
      <div class="brand">
        {@render mark(26)}
        <span class="name">Orbit</span>
        <span class="sub">Sentry Tracker</span>
      </div>
      <div class="spacer"></div>
      <div class="toggle" role="group" aria-label="View">
        <button aria-pressed={store.view === "cockpit"} onclick={() => (store.view = "cockpit")}>Cockpit</button>
        <button aria-pressed={store.view === "trends"} onclick={() => (store.view = "trends")}>Trends</button>
        <button aria-pressed={store.view === "summary"} onclick={() => (store.view = "summary")}>Summary</button>
      </div>
      <span class="synced">synced {store.syncedAt}</span>
      <button class="iconbtn" onclick={toggleTheme} title="Toggle theme" aria-label="Toggle theme">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
          <circle cx="8" cy="8" r="3.2" />
          <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M13 3l-1.4 1.4M4.4 11.6L3 13" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </header>

  <div class="wrap">
    {#if store.view === "cockpit"}<Cockpit />{:else if store.view === "trends"}<Trends />{:else}<Summary />{/if}
  </div>

  <div class="scrim" class:open={!!sel} onclick={() => (store.selected = null)} role="presentation"></div>
  <aside class="drawer" class:open={!!sel} aria-hidden={!sel}>
    {#if sel}
      <div class="dh">
        <div class="row1">
          <span class="pill {DISPOSITION_CLASS[disposition(sel)] ?? ''}">{disposition(sel)}</span>
          <span class="sev sev-{sel.severity}">{sel.severity}</span>
          <button class="iconbtn close" aria-label="Close" onclick={() => (store.selected = null)}>✕</button>
        </div>
        <h2>{sel.error}</h2>
      </div>
      <div class="db">
        <div class="field"><div class="kgrid">
          <div><div class="fl">Project</div><div class="fv mono">{sel.project}</div></div>
          <div><div class="fl">Culprit</div><div class="fv mono">{sel.culprit || "—"}</div></div>
        </div></div>
        <div class="field"><div class="kgrid">
          <div><div class="fl">Events</div><div class="fv mono">{sel.events.toLocaleString()}</div></div>
          <div><div class="fl">Users</div><div class="fv mono">{fmt(sel.users)}</div></div>
          <div><div class="fl">First seen</div><div class="fv mono">{sel.firstSeen || "—"}</div></div>
          <div><div class="fl">Last seen</div><div class="fv mono">{sel.lastSeen || "—"}</div></div>
        </div></div>
        {#if sel.environment.length}
          <div class="field"><div class="fl">Environment</div><div class="fv">
            <span class="envs">{#each sel.environment as e}<span class="env {e}">{e}</span>{/each}</span>
          </div></div>
        {/if}
        <div class="field"><div class="fl">Assignee</div><div class="fv"><Who name={sel.assignee} /></div></div>
        <div class="field"><div class="fl">Sentry status</div><div class="fv mono">{sel.status || "—"}</div></div>
        {#each rows as [label, value]}
          <div class="field"><div class="fl">{label}</div><div class="fv">{value}</div></div>
        {/each}
        {#if sel.resolvedDate}
          <div class="field"><div class="fl">Resolved / archived</div><div class="fv mono">{sel.resolvedDate}</div></div>
        {/if}
        {#if sel.sentryLink || sel.ticket}
          <div class="field"><div class="fl">Links</div><div class="fv">
            {#if sel.sentryLink}<a class="slink" href={sel.sentryLink} target="_blank" rel="noopener">↗ Sentry issue {sel.issueIds}</a>{/if}
            {#if sel.ticket}<div style="margin-top:8px"><span class="ticket">🎫 {sel.ticket}</span></div>{/if}
          </div></div>
        {/if}
      </div>
    {/if}
  </aside>
{/if}
