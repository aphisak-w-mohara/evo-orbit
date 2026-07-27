/** Plain-English executive brief for a non-technical stakeholder.
 *  Deterministic — templated from the numbers, no external calls. */

import type { Issue } from "./sheet";
import { NEEDS_WORK, OPEN, UNTRIAGED, disposition, distinct, priority, type Priority } from "./triage";
import { topRisks } from "./portfolio";
import { flow, periodOf } from "./trends";

export interface BriefRisk {
  title: string;
  project: string;
  prod: boolean;
  users: number;
  disposition: string;
  priority: Priority;
}
export interface Brief {
  ok: boolean;
  verdict: string;
  open: number;
  needsWork: number;
  untriaged: number;
  handled: number;
  services: number;
  newCount: number;
  resolvedCount: number;
  direction: "shrinking" | "growing" | "flat";
  risks: BriefRisk[];
}

export function brief(issues: Issue[], now: Date): Brief {
  const openP1 = issues.filter((i) => OPEN(i) && priority(i) === "P1");
  // A critical is "stalled" until it's at least queued To fix (or handled).
  const stalledP1 = openP1.filter((i) => disposition(i) === "Untriaged" || disposition(i) === "To investigate");
  const ok = stalledP1.length === 0;
  const verdict = ok
    ? openP1.length > 0
      ? "Broadly under control — every critical production issue is triaged and queued to fix."
      : "Under control — no critical production issues are open."
    : `${stalledP1.length} critical production ${stalledP1.length === 1 ? "issue still needs" : "issues still need"} triage — flagged “to investigate” or not yet looked at.`;

  const f = flow(issues, periodOf("month", now));
  const direction = f.net < 0 ? "shrinking" : f.net > 0 ? "growing" : "flat";

  const risks: BriefRisk[] = topRisks(issues, 3).map((r) => ({
    title: r.issue.error,
    project: r.issue.project,
    prod: r.issue.environment.includes("production"),
    users: r.issue.users,
    disposition: r.disposition,
    priority: r.priority,
  }));

  return {
    ok,
    verdict,
    open: issues.filter(OPEN).length,
    needsWork: issues.filter(NEEDS_WORK).length,
    untriaged: issues.filter(UNTRIAGED).length,
    handled: issues.filter((i) => !OPEN(i)).length,
    services: distinct(issues, "project").length,
    newCount: f.neu,
    resolvedCount: f.res,
    direction,
    risks,
  };
}
