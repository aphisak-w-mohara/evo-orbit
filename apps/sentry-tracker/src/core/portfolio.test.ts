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
  mk({ status: "Ongoing", severity: "Critical", environment: ["production"], actionTaken: "To fix", users: 500 }),
  mk({ status: "Ongoing", severity: "High", environment: ["production"], actionTaken: "To fix", users: 10 }),
  mk({ status: "Ongoing", severity: "Medium", environment: ["production"], actionTaken: "To investigate", users: 5 }),
  mk({ status: "Ongoing", severity: "Low", environment: ["qa"], actionTaken: "" }), // untriaged
  mk({ status: "Archived", severity: "Low", environment: ["qa"], actionTaken: "Archive — with condition" }),
  mk({ status: "Resolved", severity: "Low", environment: ["production"], actionTaken: "Fixed (any)" }),
];

test("portfolio counts open, needsWork, untriaged, handled and priority tiers", () => {
  const p = portfolio(ISSUES);
  expect(p.open).toBe(4);
  expect(p.needsWork).toBe(3); // 2× To fix + 1× To investigate
  expect(p.untriaged).toBe(1); // the blank-disposition qa one
  expect(p.handled).toBe(2); // Archived + Fixed
  expect(p.tiers).toEqual([
    { priority: "P1", count: 2 }, // prod Critical + prod High
    { priority: "P2", count: 1 }, // prod Medium
    { priority: "P3", count: 1 }, // non-prod Low
  ]);
});

test("topRisks ranks P1 first, then severity, then user reach; excludes handled", () => {
  const risks = topRisks(ISSUES);
  expect(risks[0]!.priority).toBe("P1");
  expect(risks[0]!.issue.severity).toBe("Critical");
  expect(risks.length).toBe(4); // 2 handled excluded
});
