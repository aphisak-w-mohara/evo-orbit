import { expect, test } from "bun:test";
import { parseIssues } from "./sheet";

// Blank leading row (as in the real sheet), then headers in a non-obvious order,
// then two data rows and a trailing blank row.
const GRID: string[][] = [
  [],
  ["Status", "Severity", "Environment", "Project", "Error", "First seen", "Last seen",
   "Sentry Issue ID(s)", "Culprit (file:line)", "Events (lifetime)", "Users impacted",
   "Assignee", "Cause", "Fix / Action", "Expected fix timeline", "Sentry link",
   "Notes / Basis", "Resolution / Reason (client)", "Resolved / Archived date",
   "Sentry — Action taken", "Ticket"],
  ["Ongoing", "High", "production, qa, uat", "evo-cms-frontend", "401", "2025-10-28",
   "2026-07-23", "EVO-CMS-3T", "/jobs", "4,364", "24", "someone", "no guard",
   "add interceptor", "Next release", "https://s.io/1/", "note", "", "", "Archive", "EVO-1"],
  ["Archived", "Low", "qa", "evo-cms-frontend", "Hydration", "2025-10-09", "2026-07-24",
   "EVO-CMS-4", "app-fe-qa", "35,649", "133", "", "QA noise", "filter qa", "—",
   "https://s.io/2/", "basis", "QA only", "2026-07-20", "Archive — with condition", ""],
  [],
  ["ignored", "after blank"],
];

test("parses rows, coerces numbers and env, binds by header name", () => {
  const issues = parseIssues(GRID);
  expect(issues.length).toBe(2);

  const a = issues[0]!;
  expect(a.status).toBe("Ongoing");
  expect(a.severity).toBe("High");
  expect(a.environment).toEqual(["production", "qa", "uat"]);
  expect(a.events).toBe(4364);
  expect(a.users).toBe(24);
  expect(a.fix).toBe("add interceptor");
  expect(a.timeline).toBe("Next release"); // not stolen by the "fix" fragment
  expect(a.sentryLink).toBe("https://s.io/1/");
  expect(a.ticket).toBe("EVO-1");

  const b = issues[1]!;
  expect(b.status).toBe("Archived");
  expect(b.resolutionClient).toBe("QA only");
  expect(b.actionTaken).toBe("Archive — with condition");
  expect(b.resolvedDate).toBe("2026-07-20");
});

test("stops at the first blank row and ignores everything after", () => {
  expect(parseIssues(GRID).some((i) => i.status === "ignored")).toBe(false);
});

test("empty grid or no header yields no issues", () => {
  expect(parseIssues([])).toEqual([]);
  expect(parseIssues([["nope", "headers", "here"]])).toEqual([]);
});
