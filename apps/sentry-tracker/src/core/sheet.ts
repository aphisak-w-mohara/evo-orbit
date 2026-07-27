/**
 * Parse the Sentry triage sheet grid into typed issues.
 * Columns are bound by header *name* (case-insensitive substring), so reordering
 * columns in the sheet does not break the parser.
 */

export type Status = "To investigate" | "To fix" | "Ongoing" | "Resolved" | "Archived";
export type Severity = "Critical" | "High" | "Medium" | "Low";

export interface Issue {
  status: string;
  severity: string;
  environment: string[];
  project: string;
  error: string;
  firstSeen: string;
  lastSeen: string;
  issueIds: string;
  culprit: string;
  events: number;
  users: number;
  assignee: string;
  cause: string;
  fix: string;
  timeline: string;
  sentryLink: string;
  notes: string;
  resolutionClient: string;
  resolvedDate: string;
  actionTaken: string;
  ticket: string;
}

const TEXT_KEYS = [
  "status", "severity", "project", "error", "firstSeen", "lastSeen", "issueIds",
  "culprit", "assignee", "cause", "fix", "timeline", "sentryLink", "notes",
  "resolutionClient", "resolvedDate", "actionTaken", "ticket",
] as const;

// Header fragment (lowercased) -> Issue key. Ordered specific-first so a broad
// fragment ("fix") never steals a more specific header ("expected fix timeline").
const COLS: [string, keyof Issue][] = [
  ["status", "status"],
  ["severity", "severity"],
  ["environment", "environment"],
  ["project", "project"],
  ["first seen", "firstSeen"],
  ["last seen", "lastSeen"],
  ["sentry issue id", "issueIds"],
  ["culprit", "culprit"],
  ["events", "events"],
  ["users", "users"],
  ["assignee", "assignee"],
  ["expected fix", "timeline"],
  ["fix", "fix"],
  ["cause", "cause"],
  ["error", "error"],
  ["sentry link", "sentryLink"],
  ["notes", "notes"],
  ["resolution", "resolutionClient"],
  ["resolved", "resolvedDate"],
  ["action taken", "actionTaken"],
  ["ticket", "ticket"],
];

const num = (s: string): number => Number((s ?? "").replace(/[, ]/g, "")) || 0;

/** Row index of the header (the row whose first non-empty cell is "status"). */
function headerRow(grid: string[][]): number {
  return grid.findIndex((row) => row.some((c) => c.trim().toLowerCase() === "status"));
}

export function parseIssues(grid: string[][]): Issue[] {
  const h = headerRow(grid);
  if (h < 0) return [];
  const header = grid[h]!.map((c) => c.trim().toLowerCase());

  const map = new Map<number, keyof Issue>();
  const used = new Set<keyof Issue>();
  header.forEach((label, i) => {
    if (!label) return;
    const hit = COLS.find(([frag]) => label.includes(frag));
    if (hit && !used.has(hit[1])) {
      map.set(i, hit[1]);
      used.add(hit[1]);
    }
  });

  const issues: Issue[] = [];
  for (let r = h + 1; r < grid.length; r++) {
    const row = grid[r];
    if (!row || row.every((c) => !c || !c.trim())) break; // stop at first fully-blank row
    const o = { environment: [] as string[], events: 0, users: 0 } as Record<string, unknown>;
    for (const [i, key] of map) {
      const v = (row[i] ?? "").trim();
      if (key === "environment") o[key] = v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
      else if (key === "events" || key === "users") o[key] = num(v);
      else o[key] = v;
    }
    if (!o["error"] && !o["status"]) continue; // stray row, no signal
    for (const k of TEXT_KEYS) if (o[k] === undefined) o[k] = "";
    issues.push(o as unknown as Issue);
  }
  return issues;
}
