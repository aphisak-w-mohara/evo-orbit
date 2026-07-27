import { expect, test } from "bun:test";
import type { Issue } from "./sheet";
import { accountability, flow, periodOf, prevPeriod } from "./trends";

const mk = (p: Partial<Issue>): Issue => ({
  status: "Ongoing", severity: "High", environment: [], project: "p", error: "e", firstSeen: "",
  lastSeen: "", issueIds: "", culprit: "", events: 0, users: 0, assignee: "", cause: "", fix: "",
  timeline: "", sentryLink: "", notes: "", resolutionClient: "", resolvedDate: "", actionTaken: "", ticket: "", ...p,
});

const NOW = new Date(2026, 6, 27); // 2026-07-27
const ISSUES: Issue[] = [
  mk({ status: "Ongoing", firstSeen: "2026-07-12", assignee: "omar" }),
  mk({ status: "Ongoing", firstSeen: "2026-07-18", assignee: "omar" }),
  mk({ status: "Ongoing", firstSeen: "2026-06-30", assignee: "rin" }),
  mk({ status: "Archived", firstSeen: "2025-10-14", resolvedDate: "2026-07-20", assignee: "aphi" }),
  mk({ status: "Archived", firstSeen: "2025-10-09", resolvedDate: "2026-07-20", assignee: "aphi" }),
  mk({ status: "Resolved", firstSeen: "2026-06-01", resolvedDate: "2026-07-15", assignee: "ken" }),
  mk({ status: "Archived", firstSeen: "2026-02-15", resolvedDate: "2026-06-30", assignee: "rin" }),
];

test("periodOf month/quarter are calendar-aligned to now", () => {
  const month = periodOf("month", NOW);
  expect(month.start.getMonth()).toBe(6); // July
  expect(month.start.getDate()).toBe(1);
  expect(month.end.getDate()).toBe(31);
  const q = periodOf("quarter", NOW);
  expect(q.start.getMonth()).toBe(6); // Q3 starts July
  expect(q.end.getMonth()).toBe(8); // ends September
});

test("flow counts new (first seen) vs resolved in the window", () => {
  const july = periodOf("month", NOW);
  expect(flow(ISSUES, july)).toEqual({ neu: 2, res: 3, net: -1 });
  const prev = prevPeriod(july);
  const pf = flow(ISSUES, prev);
  expect(pf.neu).toBe(2); // living-app (06-30) + ken's (06-01)
  expect(pf.res).toBe(1); // rin's archived (06-30)
});

test("accountability ranks by open, credits new/resolved in window", () => {
  const rows = accountability(ISSUES, periodOf("month", NOW));
  expect(rows[0]!.assignee).toBe("omar");
  expect(rows[0]).toMatchObject({ open: 2, neu: 2, noEta: 2 });
  expect(rows.find((r) => r.assignee === "aphi")!.res).toBe(2);
  expect(rows.find((r) => r.assignee === "ken")!.res).toBe(1);
});
