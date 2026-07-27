/** Issue-flow over time + per-assignee accountability.
 *  Flow = counts by First seen (new) / Resolved date — the sheet has no per-day
 *  event history, so this is issue counts, not event volume. */

import type { Issue } from "./sheet";
import { OPEN, parseDate, planned, priority } from "./triage";

export type Preset = "week" | "lastweek" | "month" | "lastmonth" | "quarter" | "custom";

export interface Period {
  start: Date;
  end: Date;
  label: string;
}

function inPeriod(dateStr: string, p: Period): boolean {
  const d = parseDate(dateStr);
  return !!d && d >= p.start && d <= p.end;
}

/** Resolve a preset to a date window, relative to `now`. Custom uses from/to. */
export function periodOf(preset: Preset, now: Date, from = "", to = ""): Period {
  const y = now.getFullYear();
  const m = now.getMonth();
  const date = now.getDate();
  const dow = (now.getDay() + 6) % 7; // Monday = 0
  switch (preset) {
    case "week":
      return { start: new Date(y, m, date - dow), end: new Date(y, m, date - dow + 6), label: "This week" };
    case "lastweek":
      return { start: new Date(y, m, date - dow - 7), end: new Date(y, m, date - dow - 1), label: "Last week" };
    case "month":
      return { start: new Date(y, m, 1), end: new Date(y, m + 1, 0), label: "This month" };
    case "lastmonth":
      return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0), label: "Last month" };
    case "quarter": {
      const q = Math.floor(m / 3);
      return { start: new Date(y, q * 3, 1), end: new Date(y, q * 3 + 3, 0), label: "This quarter" };
    }
    case "custom":
      return {
        start: parseDate(from) ?? new Date(y, m, 1),
        end: parseDate(to) ?? new Date(y, m, date),
        label: "Custom range",
      };
  }
}

/** The equal-length window immediately before `p`. */
export function prevPeriod(p: Period): Period {
  const len = p.end.getTime() - p.start.getTime();
  const end = new Date(p.start.getTime() - 86_400_000);
  return { start: new Date(end.getTime() - len), end, label: "Previous" };
}

export interface Flow {
  neu: number; // new issues (first seen in period)
  res: number; // resolved (resolved date in period)
  net: number; // neu - res
}
export function flow(issues: Issue[], p: Period): Flow {
  const neu = issues.filter((i) => inPeriod(i.firstSeen, p)).length;
  const res = issues.filter((i) => inPeriod(i.resolvedDate, p)).length;
  return { neu, res, net: neu - res };
}

export interface AccRow {
  assignee: string;
  none: boolean;
  open: number;
  p1: number; // open P1 (critical production) they hold
  noEta: number; // open issues with no committed timeline
  neu: number;
  res: number;
}
/** Per-assignee accountability, worst-first, Unassigned pinned. */
export function accountability(issues: Issue[], p: Period): AccRow[] {
  const people = [...new Set(issues.map((i) => i.assignee))];
  return people
    .map((a) => {
      const open = issues.filter((i) => i.assignee === a && OPEN(i));
      return {
        assignee: a || "Unassigned",
        none: !a,
        open: open.length,
        p1: open.filter((i) => priority(i) === "P1").length,
        noEta: open.filter((i) => !planned(i)).length,
        neu: issues.filter((i) => i.assignee === a && inPeriod(i.firstSeen, p)).length,
        res: issues.filter((i) => i.assignee === a && inPeriod(i.resolvedDate, p)).length,
      };
    })
    .sort((a, b) => Number(b.none) - Number(a.none) || b.p1 - a.p1 || b.open - a.open);
}
