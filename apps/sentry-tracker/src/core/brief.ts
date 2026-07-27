/** Plain-English executive brief for a non-technical stakeholder.
 *  Deterministic — templated from the numbers, no external calls. */

import type { Issue } from "./sheet";
import { distinct } from "./triage";
import { flow, periodOf } from "./trends";
import { owned, planned, portfolio, priority, topRisks, type Priority } from "./portfolio";

export interface BriefRisk {
  title: string;
  project: string;
  prod: boolean;
  users: number;
  owned: boolean;
  eta: string;
  priority: Priority;
}
export interface Brief {
  ok: boolean;
  verdict: string;
  open: number;
  handled: number;
  coverage: number;
  gap: number;
  services: number;
  newCount: number;
  resolvedCount: number;
  direction: "shrinking" | "growing" | "flat";
  risks: BriefRisk[];
}

const isOpen = (i: Issue) => i.status !== "Resolved" && i.status !== "Archived";

export function brief(issues: Issue[], now: Date): Brief {
  const p = portfolio(issues);

  // Verdict: reassuring only while every P1 (prod Critical/High) is owned + dated.
  const openP1 = issues.filter((i) => isOpen(i) && priority(i) === "P1");
  const uncoveredP1 = openP1.filter((i) => !(owned(i) && planned(i)));
  const ok = uncoveredP1.length === 0;
  const verdict = ok
    ? openP1.length > 0
      ? "Broadly under control — every critical production issue is owned with a target date."
      : "Under control — no critical production issues are open."
    : `${uncoveredP1.length} critical production ${uncoveredP1.length === 1 ? "issue needs" : "issues need"} attention — unowned or no target date.`;

  const f = flow(issues, periodOf("month", now));
  const direction = f.net < 0 ? "shrinking" : f.net > 0 ? "growing" : "flat";

  const risks: BriefRisk[] = topRisks(issues, 3).map((r) => ({
    title: r.issue.error,
    project: r.issue.project,
    prod: r.issue.environment.includes("production"),
    users: r.issue.users,
    owned: owned(r.issue),
    eta: planned(r.issue) ? r.issue.timeline : "",
    priority: r.priority,
  }));

  return {
    ok,
    verdict,
    open: p.open,
    handled: p.handled,
    coverage: p.coverage,
    gap: p.gap,
    services: distinct(issues, "project").length,
    newCount: f.neu,
    resolvedCount: f.res,
    direction,
    risks,
  };
}
