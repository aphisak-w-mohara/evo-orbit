import { expect, test } from "bun:test";
import type { Issue } from "./sheet";
import {
  applyFilters, emptyFilters, openByAssignee, openByProject, parseDate, pipeline, sortIssues, summarize,
} from "./triage";

const mk = (p: Partial<Issue>): Issue => ({
  status: "Ongoing", severity: "High", environment: ["production"], project: "evo-cms-frontend",
  error: "err", firstSeen: "", lastSeen: "2026-01-01", issueIds: "", culprit: "", events: 0,
  users: 0, assignee: "", cause: "", fix: "", timeline: "", sentryLink: "", notes: "",
  resolutionClient: "", resolvedDate: "", actionTaken: "", ticket: "", ...p,
});

const ISSUES: Issue[] = [
  mk({ status: "Ongoing", actionTaken: "To fix", project: "evo-laravel-server", events: 320, users: 0, assignee: "omar", lastSeen: "2026-07-26" }),
  mk({ status: "Ongoing", actionTaken: "To fix", project: "evo-cms-frontend", events: 4364, users: 24, assignee: "", lastSeen: "2026-07-23" }),
  mk({ status: "Ongoing", actionTaken: "To investigate", project: "evo-services-app", events: 1502, users: 430, assignee: "", lastSeen: "2026-04-02" }),
  mk({ status: "Resolved", actionTaken: "Fixed (any)", project: "evo-services-app", events: 210, users: 70, assignee: "ken", lastSeen: "2026-07-14" }),
  mk({ status: "Archived", actionTaken: "Archive — with condition", project: "evo-cms-frontend", events: 11030, users: 172, assignee: "aphi", lastSeen: "2026-07-24" }),
];

test("summarize counts open/needsWork/untriaged/handled/p1", () => {
  const s = summarize(ISSUES);
  expect(s.open).toBe(3);
  expect(s.handled).toBe(2); // Fixed + Archived dispositions
  expect(s.needsWork).toBe(3); // 2× To fix + 1× To investigate
  expect(s.untriaged).toBe(0);
  expect(s.p1).toBe(3); // all three open are High + production (mk defaults)
  expect(s.users).toBe(0 + 24 + 430);
  expect(s.projects).toBe(3);
});

test("pipeline follows fixed disposition order", () => {
  expect(pipeline(ISSUES)).toEqual([
    { label: "Untriaged", count: 0 },
    { label: "To investigate", count: 1 },
    { label: "To fix", count: 2 },
    { label: "Archived", count: 1 },
    { label: "Fixed", count: 1 },
  ]);
});

test("openByProject excludes handled, splits needs/worked, sorts by open desc", () => {
  const bars = openByProject(ISSUES);
  expect(bars.map((b) => b.label)).toEqual(["evo-laravel-server", "evo-cms-frontend", "evo-services-app"]);
  const cms = bars.find((b) => b.label === "evo-cms-frontend")!;
  expect(cms).toMatchObject({ p1: 1, other: 0, open: 1 }); // Archived one excluded
});

test("applyFilters matches disposition, env, project and text search", () => {
  expect(applyFilters(ISSUES, { ...emptyFilters(), disposition: "To fix" }).length).toBe(2);
  expect(applyFilters(ISSUES, { ...emptyFilters(), project: "evo-services-app" }).length).toBe(2);
  expect(applyFilters(ISSUES, { ...emptyFilters(), search: "ERR" }).length).toBe(5);
});

test("sortIssues orders by numeric key and direction", () => {
  const desc = sortIssues(ISSUES, "events", -1);
  expect(desc[0]!.events).toBe(11030);
  const asc = sortIssues(ISSUES, "events", 1);
  expect(asc[0]!.events).toBe(210);
});

test("openByAssignee pins Unassigned first and excludes handled", () => {
  const bars = openByAssignee(ISSUES);
  expect(bars[0]!.label).toBe("Unassigned"); // the two open unassigned issues
  expect(bars[0]!.none).toBe(true);
  expect(bars[0]!.open).toBe(2);
  expect(bars.find((b) => b.label === "omar")).toMatchObject({ open: 1, p1: 1 });
  expect(bars.some((b) => b.label === "aphi")).toBe(false); // only archived → excluded
});

test("applyFilters matches assignee, Unassigned token, and last-seen date range", () => {
  expect(applyFilters(ISSUES, { ...emptyFilters(), assignee: "omar" }).length).toBe(1);
  expect(applyFilters(ISSUES, { ...emptyFilters(), assignee: "__none__" }).length).toBe(2);
  const july = applyFilters(ISSUES, { ...emptyFilters(), from: "2026-07-01", to: "2026-07-31" });
  expect(july.length).toBe(4); // all but the 2026-04-02 one
});

test("parseDate handles date-only and datetime cells, rejects junk", () => {
  expect(parseDate("2026-07-20")!.getFullYear()).toBe(2026);
  expect(parseDate("2025-10-09 08:26:14")!.getMonth()).toBe(9); // October
  expect(parseDate("")).toBeNull();
  expect(parseDate("n/a")).toBeNull();
});
