/** Derived triage state — grouping, filtering, sorting, summary, chart data.
 *  Status is authoritative: "being worked" == Ongoing (see design spec §6). */

import type { Issue } from "./sheet";

export const HANDLED = (i: Issue): boolean => i.status === "Resolved" || i.status === "Archived";
export const OPEN = (i: Issue): boolean => !HANDLED(i); // To investigate | To fix | Ongoing
export const WORKED = (i: Issue): boolean => i.status === "Ongoing"; // owned + in progress
export const NEEDS = (i: Issue): boolean => i.status === "To investigate" || i.status === "To fix";

export const STATUS_ORDER = ["To investigate", "To fix", "Ongoing", "Resolved", "Archived"] as const;
export const STATUS_CLASS: Record<string, string> = {
  "To investigate": "investigate",
  "To fix": "fix",
  Ongoing: "worked",
  Resolved: "resolved",
  Archived: "archived",
};
const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export interface Filters {
  project: string;
  env: string;
  sev: string;
  status: string;
  assignee: string; // "" = all, "__none__" = unassigned, else exact
  from: string; // last-seen window start (YYYY-MM-DD), "" = open
  to: string; // last-seen window end
  search: string;
}
export const emptyFilters = (): Filters => ({
  project: "", env: "", sev: "", status: "", assignee: "", from: "", to: "", search: "",
});

/** Parse a sheet date cell ("2026-07-20" or "2025-10-09 08:26:14") to a Date. */
export function parseDate(s: string): Date | null {
  if (!s) return null;
  const t = Date.parse(`${s.trim().slice(0, 10)}T00:00:00`);
  return Number.isNaN(t) ? null : new Date(t);
}

export function applyFilters(issues: Issue[], f: Filters): Issue[] {
  const q = f.search.trim().toLowerCase();
  const lo = parseDate(f.from);
  const hi = parseDate(f.to);
  return issues.filter((i) => {
    const seen = parseDate(i.lastSeen);
    return (
      (!f.project || i.project === f.project) &&
      (!f.env || i.environment.includes(f.env)) &&
      (!f.sev || i.severity === f.sev) &&
      (!f.status || i.status === f.status) &&
      (!f.assignee || (f.assignee === "__none__" ? !i.assignee : i.assignee === f.assignee)) &&
      (!lo || (!!seen && seen >= lo)) &&
      (!hi || (!!seen && seen <= hi)) &&
      (!q || `${i.error} ${i.culprit}`.toLowerCase().includes(q))
    );
  });
}

export type SortKey = "events" | "users" | "lastSeen";
export function sortIssues(issues: Issue[], key: SortKey, dir: number): Issue[] {
  return [...issues].sort((a, b) =>
    key === "lastSeen"
      ? dir * ((Date.parse(a.lastSeen) || 0) - (Date.parse(b.lastSeen) || 0))
      : dir * (a[key] - b[key]),
  );
}

/** Severity-then-impact order for the summary and any "worst first" list. */
export const byImpact = (a: Issue, b: Issue): number =>
  (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9) || b.events - a.events;

export interface Summary {
  open: number;
  handled: number;
  needs: number;
  worked: number;
  events: number;
  users: number;
  projects: number;
}
export function summarize(issues: Issue[]): Summary {
  const open = issues.filter(OPEN);
  return {
    open: open.length,
    handled: issues.filter(HANDLED).length,
    needs: issues.filter(NEEDS).length,
    worked: issues.filter(WORKED).length,
    events: open.reduce((a, i) => a + i.events, 0),
    users: open.reduce((a, i) => a + i.users, 0),
    projects: new Set(open.map((i) => i.project)).size,
  };
}

export interface PipelineSlice {
  status: string;
  count: number;
}
export function pipeline(issues: Issue[]): PipelineSlice[] {
  return STATUS_ORDER.map((s) => ({ status: s, count: issues.filter((i) => i.status === s).length }));
}

export interface Bar {
  label: string;
  none: boolean; // true for the "Unassigned" bucket
  needs: number;
  worked: number;
  open: number;
}
export function openByProject(issues: Issue[]): Bar[] {
  const projects = [...new Set(issues.map((i) => i.project))];
  return projects
    .map((project) => {
      const it = issues.filter((i) => i.project === project && OPEN(i));
      return { label: project, none: false, needs: it.filter(NEEDS).length, worked: it.filter(WORKED).length, open: it.length };
    })
    .filter((r) => r.open > 0)
    .sort((a, b) => b.open - a.open);
}

/** Open issues by assignee — Unassigned pinned first (accountability). */
export function openByAssignee(issues: Issue[]): Bar[] {
  const people = [...new Set(issues.map((i) => i.assignee))];
  return people
    .map((a) => {
      const it = issues.filter((i) => i.assignee === a && OPEN(i));
      return { label: a || "Unassigned", none: !a, needs: it.filter(NEEDS).length, worked: it.filter(WORKED).length, open: it.length };
    })
    .filter((r) => r.open > 0)
    .sort((a, b) => Number(b.none) - Number(a.none) || b.open - a.open);
}

/** Distinct non-empty values for a field, for filter dropdowns. */
export const distinct = (issues: Issue[], key: "project" | "assignee"): string[] =>
  [...new Set(issues.map((i) => i[key]))].filter(Boolean).sort();
