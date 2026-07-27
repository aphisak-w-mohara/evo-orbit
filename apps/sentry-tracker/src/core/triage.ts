/** Derived triage state — grouping, filtering, sorting, summary, chart data.
 *  Status is authoritative: "being worked" == Ongoing (see design spec §6). */

import type { Issue } from "./sheet";

export const HANDLED = (i: Issue): boolean => i.status === "Resolved" || i.status === "Archived";
export const OPEN = (i: Issue): boolean => !HANDLED(i);

// Urgency comes from priority (severity × environment) + accountability (owner/ETA),
// NOT from a status sub-state — the sheet's Status is effectively Ongoing/Archived,
// so "all open" is the norm and a status-based "needs attention" tier is meaningless.
export type Priority = "P1" | "P2" | "P3";
const isProd = (i: Issue): boolean => i.environment.includes("production");
const highSev = (s: string): boolean => s === "Critical" || s === "High";
/** P1 = production Critical/High · P2 = production Medium or non-prod High · P3 = rest. */
export function priority(i: Issue): Priority {
  if (isProd(i) && highSev(i.severity)) return "P1";
  if ((isProd(i) && i.severity === "Medium") || (!isProd(i) && highSev(i.severity))) return "P2";
  return "P3";
}
// A committed "when": anything except blank / dash / backlog / tbd.
const NO_PLAN = new Set(["", "-", "—", "n/a", "tbd", "backlog", "none"]);
export const owned = (i: Issue): boolean => i.assignee.trim() !== "";
export const planned = (i: Issue): boolean => !NO_PLAN.has(i.timeline.trim().toLowerCase());
export const covered = (i: Issue): boolean => owned(i) && planned(i);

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
  p1: number; // open, production Critical/High
  gap: number; // open lacking an owner or a committed ETA
  events: number;
  users: number;
  projects: number;
}
export function summarize(issues: Issue[]): Summary {
  const open = issues.filter(OPEN);
  return {
    open: open.length,
    handled: issues.filter(HANDLED).length,
    p1: open.filter((i) => priority(i) === "P1").length,
    gap: open.filter((i) => !covered(i)).length,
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
  p1: number; // open P1 (critical production)
  other: number; // remaining open
  open: number;
}
const splitBar = (label: string, none: boolean, open: Issue[]): Bar => {
  const p1 = open.filter((i) => priority(i) === "P1").length;
  return { label, none, p1, other: open.length - p1, open: open.length };
};
export function openByProject(issues: Issue[]): Bar[] {
  return [...new Set(issues.map((i) => i.project))]
    .map((project) => splitBar(project, false, issues.filter((i) => i.project === project && OPEN(i))))
    .filter((r) => r.open > 0)
    .sort((a, b) => b.open - a.open);
}

/** Open issues by assignee — Unassigned pinned first (accountability). */
export function openByAssignee(issues: Issue[]): Bar[] {
  return [...new Set(issues.map((i) => i.assignee))]
    .map((a) => splitBar(a || "Unassigned", !a, issues.filter((i) => i.assignee === a && OPEN(i))))
    .filter((r) => r.open > 0)
    .sort((a, b) => Number(b.none) - Number(a.none) || b.open - a.open);
}

/** Distinct non-empty values for a field, for filter dropdowns. */
export const distinct = (issues: Issue[], key: "project" | "assignee"): string[] =>
  [...new Set(issues.map((i) => i[key]))].filter(Boolean).sort();
