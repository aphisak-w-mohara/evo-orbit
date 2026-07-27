import { expect, test } from "bun:test";
import type { Issue } from "./sheet";
import { brief } from "./brief";

const mk = (p: Partial<Issue>): Issue => ({
  status: "Ongoing", severity: "Low", environment: ["production"], project: "p", error: "e",
  firstSeen: "", lastSeen: "", issueIds: "", culprit: "", events: 0, users: 0, assignee: "",
  cause: "", fix: "", timeline: "", sentryLink: "", notes: "", resolutionClient: "",
  resolvedDate: "", actionTaken: "", ticket: "", ...p,
});

const NOW = new Date(2026, 6, 27);

test("verdict is OK only when every open P1 is owned and dated", () => {
  const covered = [
    mk({ severity: "Critical", environment: ["production"], assignee: "a", timeline: "This sprint" }),
  ];
  expect(brief(covered, NOW).ok).toBe(true);

  const uncovered = [
    mk({ severity: "Critical", environment: ["production"], assignee: "", timeline: "This sprint" }), // no owner
  ];
  const b = brief(uncovered, NOW);
  expect(b.ok).toBe(false);
  expect(b.verdict).toContain("attention");
});

test("brief rolls up counts, services, trend direction and top risks", () => {
  const issues = [
    mk({ status: "Ongoing", severity: "Critical", environment: ["production"], project: "evo-laravel-server", assignee: "a", timeline: "This sprint", users: 500, firstSeen: "2026-07-10" }),
    mk({ status: "To fix", severity: "High", environment: ["production"], project: "evo-cms-frontend", firstSeen: "2026-07-12" }),
    mk({ status: "Resolved", severity: "Low", environment: ["production"], project: "evo-cms-frontend", resolvedDate: "2026-07-20" }),
    mk({ status: "Archived", severity: "Low", environment: ["qa"], project: "evo-living-app", resolvedDate: "2026-07-21" }),
  ];
  const b = brief(issues, NOW);
  expect(b.open).toBe(2);
  expect(b.handled).toBe(2);
  expect(b.services).toBe(3);
  expect(b.newCount).toBe(2); // two first-seen in July
  expect(b.resolvedCount).toBe(2); // two resolved/archived in July
  expect(b.direction).toBe("flat"); // 2 new - 2 resolved = 0
  expect(b.risks[0]!.title).toBe("e");
  expect(b.risks[0]!.priority).toBe("P1");
  expect(b.risks[0]!.users).toBe(500);
});
