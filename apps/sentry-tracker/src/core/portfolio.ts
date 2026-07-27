/** Stakeholder portfolio framing: all open issues are tracked, ranked by priority,
 *  bucketed by the team's disposition (To investigate / To fix / Untriaged). */

import type { Issue } from "./sheet";
import { NEEDS_WORK, OPEN, UNTRIAGED, disposition, priority, type Priority } from "./triage";

export { priority, type Priority } from "./triage";

export interface Portfolio {
  open: number;
  needsWork: number; // To investigate + To fix
  untriaged: number; // open, no disposition yet
  handled: number;
  tiers: { priority: Priority; count: number }[]; // priority mix across open
}
export function portfolio(issues: Issue[]): Portfolio {
  const open = issues.filter(OPEN);
  const tiers = (["P1", "P2", "P3"] as Priority[]).map((pr) => ({
    priority: pr,
    count: open.filter((i) => priority(i) === pr).length,
  }));
  return {
    open: open.length,
    needsWork: issues.filter(NEEDS_WORK).length,
    untriaged: issues.filter(UNTRIAGED).length,
    handled: issues.filter((i) => !OPEN(i)).length,
    tiers,
  };
}

const PRIORITY_RANK: Record<Priority, number> = { P1: 0, P2: 1, P3: 2 };
const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export interface RiskRow {
  issue: Issue;
  priority: Priority;
  disposition: string;
}
/** Highest-risk open issues first (priority → severity → user reach). */
export function topRisks(issues: Issue[], limit = 8): RiskRow[] {
  return issues
    .filter(OPEN)
    .map((issue) => ({ issue, priority: priority(issue), disposition: disposition(issue) }))
    .sort(
      (a, b) =>
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        (SEV_RANK[a.issue.severity] ?? 9) - (SEV_RANK[b.issue.severity] ?? 9) ||
        b.issue.users - a.issue.users,
    )
    .slice(0, limit);
}
