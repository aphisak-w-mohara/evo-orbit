import { expect, test } from "bun:test";
import type { Issue } from "./sheet";
import {
  applyFilters, emptyFilters, openByProject, pipeline, sortIssues, summarize,
} from "./triage";

const mk = (p: Partial<Issue>): Issue => ({
  status: "Ongoing", severity: "High", environment: ["production"], project: "evo-cms-frontend",
  error: "err", firstSeen: "", lastSeen: "2026-01-01", issueIds: "", culprit: "", events: 0,
  users: 0, assignee: "", cause: "", fix: "", timeline: "", sentryLink: "", notes: "",
  resolutionClient: "", resolvedDate: "", actionTaken: "", ticket: "", ...p,
});

const ISSUES: Issue[] = [
  mk({ status: "Ongoing", project: "evo-laravel-server", events: 320, users: 0 }),
  mk({ status: "To fix", project: "evo-cms-frontend", events: 4364, users: 24 }),
  mk({ status: "To investigate", project: "evo-services-app", events: 1502, users: 430 }),
  mk({ status: "Resolved", project: "evo-services-app", events: 210, users: 70 }),
  mk({ status: "Archived", project: "evo-cms-frontend", events: 11030, users: 172 }),
];

test("summarize counts open/handled/needs/worked and sums open impact", () => {
  const s = summarize(ISSUES);
  expect(s.open).toBe(3); // Ongoing + To fix + To investigate
  expect(s.handled).toBe(2); // Resolved + Archived
  expect(s.needs).toBe(2); // To fix + To investigate
  expect(s.worked).toBe(1); // Ongoing
  expect(s.events).toBe(320 + 4364 + 1502);
  expect(s.users).toBe(0 + 24 + 430);
  expect(s.projects).toBe(3);
});

test("pipeline follows fixed status order", () => {
  expect(pipeline(ISSUES)).toEqual([
    { status: "To investigate", count: 1 },
    { status: "To fix", count: 1 },
    { status: "Ongoing", count: 1 },
    { status: "Resolved", count: 1 },
    { status: "Archived", count: 1 },
  ]);
});

test("openByProject excludes handled, splits needs/worked, sorts by open desc", () => {
  const bars = openByProject(ISSUES);
  expect(bars.map((b) => b.project)).toEqual(["evo-laravel-server", "evo-cms-frontend", "evo-services-app"]);
  const cms = bars.find((b) => b.project === "evo-cms-frontend")!;
  expect(cms).toMatchObject({ needs: 1, worked: 0, open: 1 }); // Archived one excluded
});

test("applyFilters matches status, env, project and text search", () => {
  expect(applyFilters(ISSUES, { ...emptyFilters(), status: "To fix" }).length).toBe(1);
  expect(applyFilters(ISSUES, { ...emptyFilters(), project: "evo-services-app" }).length).toBe(2);
  expect(applyFilters(ISSUES, { ...emptyFilters(), search: "ERR" }).length).toBe(5);
});

test("sortIssues orders by numeric key and direction", () => {
  const desc = sortIssues(ISSUES, "events", -1);
  expect(desc[0]!.events).toBe(11030);
  const asc = sortIssues(ISSUES, "events", 1);
  expect(asc[0]!.events).toBe(210);
});
