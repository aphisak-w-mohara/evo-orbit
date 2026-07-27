import { expect, test } from "bun:test";
import type { Issue } from "./sheet";
import { portfolio, priority, topRisks } from "./portfolio";

const mk = (p: Partial<Issue>): Issue => ({
  status: "Ongoing", severity: "Low", environment: ["production"], project: "p", error: "e",
  firstSeen: "", lastSeen: "", issueIds: "", culprit: "", events: 0, users: 0, assignee: "",
  cause: "", fix: "", timeline: "", sentryLink: "", notes: "", resolutionClient: "",
  resolvedDate: "", actionTaken: "", ticket: "", ...p,
});

test("priority tiers by severity x environment", () => {
  expect(priority(mk({ severity: "Critical", environment: ["production"] }))).toBe("P1");
  expect(priority(mk({ severity: "High", environment: ["production", "uat"] }))).toBe("P1");
  expect(priority(mk({ severity: "Medium", environment: ["production"] }))).toBe("P2");
  expect(priority(mk({ severity: "High", environment: ["qa"] }))).toBe("P2"); // non-prod High
  expect(priority(mk({ severity: "Low", environment: ["production"] }))).toBe("P3");
});

const ISSUES: Issue[] = [
  mk({ status: "Ongoing", severity: "Critical", environment: ["production"], assignee: "a", timeline: "This sprint", users: 500 }),
  mk({ status: "To fix", severity: "High", environment: ["production"], assignee: "", timeline: "Next release", users: 10 }), // no owner
  mk({ status: "To investigate", severity: "Medium", environment: ["production"], assignee: "b", timeline: "Backlog", users: 5 }), // no plan
  mk({ status: "Ongoing", severity: "Low", environment: ["qa"], assignee: "c", timeline: "This sprint" }),
  mk({ status: "Archived", severity: "Low", environment: ["qa"] }),
  mk({ status: "Resolved", severity: "Low", environment: ["production"] }),
];

test("portfolio counts open, handled, tiers, coverage and gap", () => {
  const p = portfolio(ISSUES);
  expect(p.open).toBe(4);
  expect(p.handled).toBe(2);
  expect(p.tiers).toEqual([
    { priority: "P1", count: 2 }, // prod Critical + prod High
    { priority: "P2", count: 1 }, // prod Medium
    { priority: "P3", count: 1 }, // non-prod Low
  ]);
});

test("coverage = owned AND committed timeline; gap surfaces unowned/backlog", () => {
  const p = portfolio(ISSUES);
  // covered: #1 (owned+sprint). #2 unowned. #3 backlog. #4 owned+sprint => covered.
  expect(p.coverage).toBe(50); // 2 of 4 open
  expect(p.noOwner).toBe(1);
  expect(p.noPlan).toBe(1); // Backlog
  expect(p.gap).toBe(2);
});

test("topRisks ranks P1 first, then severity, then user reach", () => {
  const risks = topRisks(ISSUES);
  expect(risks[0]!.priority).toBe("P1");
  expect(risks[0]!.issue.severity).toBe("Critical");
  expect(risks.every((r) => r.issue.status !== "Archived" && r.issue.status !== "Resolved")).toBe(true);
});
