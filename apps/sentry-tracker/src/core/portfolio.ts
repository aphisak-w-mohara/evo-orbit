/** Stakeholder portfolio framing: all open issues are tracked, but ranked and
 *  quantified so the set reads as managed, not as a wall of noise.
 *  Priority orders the queue; coverage/gap answer "is it owned & scheduled". */

import type { Issue } from "./sheet";
import { HANDLED, OPEN } from "./triage";

export type Priority = "P1" | "P2" | "P3";

const isProd = (i: Issue) => i.environment.includes("production");
const high = (s: string) => s === "Critical" || s === "High";

/** P1 = production Critical/High · P2 = production Medium or non-prod High · P3 = rest. */
export function priority(i: Issue): Priority {
  if (isProd(i) && high(i.severity)) return "P1";
  if ((isProd(i) && i.severity === "Medium") || (!isProd(i) && high(i.severity))) return "P2";
  return "P3";
}

// A committed "when": anything except blank / dash / backlog / tbd counts as a plan.
const NO_PLAN = new Set(["", "-", "—", "n/a", "tbd", "backlog", "none"]);
export const owned = (i: Issue): boolean => i.assignee.trim() !== "";
export const planned = (i: Issue): boolean => !NO_PLAN.has(i.timeline.trim().toLowerCase());
export const covered = (i: Issue): boolean => owned(i) && planned(i);

export interface Portfolio {
  open: number;
  handled: number;
  tiers: { priority: Priority; count: number }[];
  coverage: number; // % of open that are owned AND have a committed timeline
  noOwner: number;
  noPlan: number;
  gap: number; // open issues missing an owner or a committed timeline
}
export function portfolio(issues: Issue[]): Portfolio {
  const open = issues.filter(OPEN);
  const tiers = (["P1", "P2", "P3"] as Priority[]).map((priorityLabel) => ({
    priority: priorityLabel,
    count: open.filter((i) => priority(i) === priorityLabel).length,
  }));
  const cov = open.filter(covered).length;
  return {
    open: open.length,
    handled: issues.filter(HANDLED).length,
    tiers,
    coverage: open.length ? Math.round((cov / open.length) * 100) : 100,
    noOwner: open.filter((i) => !owned(i)).length,
    noPlan: open.filter((i) => !planned(i)).length,
    gap: open.filter((i) => !covered(i)).length,
  };
}

const PRIORITY_RANK: Record<Priority, number> = { P1: 0, P2: 1, P3: 2 };
const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export interface RiskRow {
  issue: Issue;
  priority: Priority;
}
/** Highest-risk open issues first (priority, then severity, then user reach). */
export function topRisks(issues: Issue[], limit = 8): RiskRow[] {
  return issues
    .filter(OPEN)
    .map((issue) => ({ issue, priority: priority(issue) }))
    .sort(
      (a, b) =>
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        (SEV_RANK[a.issue.severity] ?? 9) - (SEV_RANK[b.issue.severity] ?? 9) ||
        b.issue.users - a.issue.users,
    )
    .slice(0, limit);
}
