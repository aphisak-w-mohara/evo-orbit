<script lang="ts">
  import { store } from "./state.svelte";
  import { byImpact, HANDLED, NEEDS, OPEN, STATUS_CLASS, WORKED } from "./core/triage";
  import { fmt } from "./lib/format";
  import type { Issue } from "./core/sheet";

  const SEV_COLOR: Record<string, string> = {
    Critical: "var(--crit)", High: "var(--high)", Medium: "var(--med)", Low: "var(--low)",
  };

  const open = $derived(store.issues.filter(OPEN));
  const handled = $derived(store.issues.filter(HANDLED));

  // Open severity mix, for the headline bar.
  const openMix = $derived(
    ["Critical", "High", "Medium", "Low"]
      .map((sev) => ({ sev, n: open.filter((i) => i.severity === sev).length }))
      .filter((x) => x.n > 0),
  );

  const groups = $derived([
    { title: "Needs attention · unowned or queued", items: store.issues.filter(NEEDS).sort(byImpact) },
    { title: "Being worked · someone on it", items: store.issues.filter(WORKED).sort(byImpact) },
    { title: "Handled · archived or resolved", items: [...handled].sort((a, b) => b.events - a.events) },
  ].filter((g) => g.items.length));

  const reason = (i: Issue) => i.resolutionClient || i.cause || "—";
</script>

<div class="summary">
  <div class="sumgrid">
    <div class="bigcard open">
      <div class="k">Open · needs attention</div>
      <div class="v">{open.length}</div>
      <div class="bar">
        {#each openMix as m}<span style="width:{(m.n / (open.length || 1)) * 100}%;background:{SEV_COLOR[m.sev]}"></span>{/each}
      </div>
    </div>
    <div class="bigcard held">
      <div class="k">Under control · handled</div>
      <div class="v">{handled.length}</div>
      <div class="bar"><span style="width:100%;background:var(--ok)"></span></div>
    </div>
  </div>

  {#each groups as g}
    <div class="grouphead">{g.title} <span class="n">{g.items.length}</span></div>
    <div class="slist">
      {#each g.items as i}
        <div class="scard" role="button" tabindex="0"
          onclick={() => (store.selected = i)}
          onkeydown={(e) => (e.key === "Enter" || e.key === " ") && (store.selected = i)}>
          <div><div class="stitle">{i.error}</div><div class="smeta">{i.project} · {i.environment.join(", ")}</div></div>
          <div class="sright">
            <span class="pill {STATUS_CLASS[i.status] ?? ''}">{i.status}</span>
            <div class="smeta">{i.events.toLocaleString()} ev · {fmt(i.users)} users</div>
          </div>
          <div class="sreason">{reason(i)}{#if i.ticket} <span class="ticket">· {i.ticket}</span>{/if}</div>
        </div>
      {/each}
    </div>
  {/each}
</div>
