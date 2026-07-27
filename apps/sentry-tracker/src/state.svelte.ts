import { signIn } from "@orbit/google";
import { loadIssues } from "./lib/data";
import { emptyFilters, type Filters, type SortKey } from "./core/triage";
import type { Preset } from "./core/trends";
import type { Issue } from "./core/sheet";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export const store = $state({
  status: "idle" as "idle" | "loading" | "ready" | "error",
  error: "",
  issues: [] as Issue[],
  view: "cockpit" as "cockpit" | "trends" | "summary",
  filters: emptyFilters() as Filters,
  sort: { key: "events" as SortKey, dir: -1 },
  trends: { preset: "month" as Preset, compare: true, from: "", to: "" },
  selected: null as Issue | null,
  syncedAt: "",
});

/** Sign in with Google and load the sheet. */
export async function connect(): Promise<void> {
  if (!CLIENT_ID) {
    store.status = "error";
    store.error = "Missing VITE_GOOGLE_CLIENT_ID — copy .env.example to .env.";
    return;
  }
  store.status = "loading";
  store.error = "";
  try {
    const { token } = await signIn(CLIENT_ID);
    store.issues = await loadIssues(token);
    store.syncedAt = new Date().toLocaleTimeString();
    store.status = "ready";
  } catch (e) {
    store.status = "error";
    store.error = e instanceof Error ? e.message : "Failed to load the sheet.";
  }
}

export function toggleSort(key: SortKey): void {
  store.sort = { key, dir: store.sort.key === key ? -store.sort.dir : -1 };
}
