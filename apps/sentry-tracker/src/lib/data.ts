import { fetchValues, tabTitle } from "@orbit/google";
import { parseIssues, type Issue } from "../core/sheet";

const SHEET_ID = import.meta.env.VITE_SENTRY_SHEET_ID || "1vgwTfb57_IxJax_w1CPmdlnv0fjAJ5pW2A82zdbCdGc";

/** Read the sheet's first tab (gid 0 — the issue grid) and parse it. */
export async function loadIssues(token: string): Promise<Issue[]> {
  const tab = await tabTitle(token, SHEET_ID, 0);
  const grid = await fetchValues({ token, sheetId: SHEET_ID, tab });
  return parseIssues(grid);
}
