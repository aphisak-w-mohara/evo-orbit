/** Derived triage state — grouping, filtering, sorting, summary, chart data.
 *  Status is authoritative: "being worked" == Ongoing (see design spec §6). */

import type { Issue } from "./sheet";

// The real, populated triage signal is the "Sentry — Action taken" column (the team's
// disposition), NOT Status (only Ongoing/Archived) and NOT owner/ETA (both ~blank).
export type Disposition = "To investigate" | "To fix" | "Archived" | "Fixed" | "Untriaged";
export const DISPOSITION_ORDER = ["Untriaged", "To investigate", "To fix", "Archived", "Fixed"] as const;
export function disposition(i: Issue): Disposition {
  const a = i.actionTaken.trim().toLowerCase();
  if (a.startsWith("to investigate")) return "To investigate";
  if (a.startsWith("to fix")) return "To fix";
  if (a.startsWith("archive")) return "Archived";
  if (a.startsWith("fixed")) return "Fixed";
  return "Untriaged";
}

const handledStatus = (i: Issue): boolean => i.status === "Resolved" || i.status === "Archived";
export const HANDLED = (i: Issue): boolean => {
  const d = disposition(i);
  return d === "Archived" || d === "Fixed" || handledStatus(i);
};
export const OPEN = (i: Issue): boolean => !HANDLED(i);
/** Open + a "get it done" disposition — the genuine work queue. */
export const NEEDS_WORK = (i: Issue): boolean => OPEN(i) && (disposition(i) === "To investigate" || disposition(i) === "To fix");
/** Open but not yet dispositioned — nobody has even triaged it. */
export const UNTRIAGED = (i: Issue): boolean => OPEN(i) && disposition(i) === "Untriaged";

// Priority ranks within the work queue (severity × environment; both are populated).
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

export const DISPOSITION_CLASS: Record<string, string> = {
  Untriaged: "untriaged",
  "To investigate": "investigate",
  "To fix": "fix",
  Archived: "archived",
  Fixed: "fixed",
};
const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export interface Filters {
  project: string;
  env: string;
  sev: string;
  disposition: string; // Action-taken bucket, "" = all
  assignee: string; // "" = all, "__none__" = unassigned, else exact
  from: string; // last-seen window start (YYYY-MM-DD), "" = open
  to: string; // last-seen window end
  search: string;
}
export const emptyFilters = (): Filters => ({
  project: "", env: "", sev: "", disposition: "", assignee: "", from: "", to: "", search: "",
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
      (!f.disposition || disposition(i) === f.disposition) &&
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
  needsWork: number; // To investigate + To fix
  toInvestigate: number;
  toFix: number;
  untriaged: number; // open, no disposition yet
  handled: number;
  p1: number; // open production Critical/High
  users: number;
  projects: number;
}
export function summarize(issues: Issue[]): Summary {
  const open = issues.filter(OPEN);
  return {
    open: open.length,
    needsWork: open.filter(NEEDS_WORK).length,
    toInvestigate: open.filter((i) => disposition(i) === "To investigate").length,
    toFix: open.filter((i) => disposition(i) === "To fix").length,
    untriaged: open.filter(UNTRIAGED).length,
    handled: issues.filter(HANDLED).length,
    p1: open.filter((i) => priority(i) === "P1").length,
    users: open.reduce((a, i) => a + i.users, 0),
    projects: new Set(open.map((i) => i.project)).size,
  };
}

export interface PipelineSlice {
  label: Disposition;
  count: number;
}
/** Disposition funnel across all issues (the populated triage axis). */
export function pipeline(issues: Issue[]): PipelineSlice[] {
  return DISPOSITION_ORDER.map((d) => ({ label: d, count: issues.filter((i) => disposition(i) === d).length }));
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
