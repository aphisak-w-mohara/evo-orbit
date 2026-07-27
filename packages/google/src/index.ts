/**
 * Client-side Google sign-in (Identity Services token flow) + Sheets read.
 * No backend: the browser gets a short-lived access token and calls the Sheets
 * REST API directly. Sheet-agnostic — parsing lives in the consuming app.
 * Lifted and generalised from evo-roadmap-revamped.
 */

const GSI_SRC = "https://accounts.google.com/gsi/client";
const READONLY = "https://www.googleapis.com/auth/spreadsheets.readonly";

interface GoogleGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient(cfg: {
        client_id: string;
        scope: string;
        prompt: string;
        callback: (r: { access_token?: string; expires_in?: number; error?: string }) => void;
        error_callback: (e: { message?: string }) => void;
      }): { requestAccessToken(): void };
    };
  };
}
const gwin = () => (window as unknown as { google?: GoogleGlobal }).google;

let gisReady: Promise<void> | null = null;
function loadGis(): Promise<void> {
  return (gisReady ??= new Promise((resolve, reject) => {
    if (gwin()?.accounts?.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = GSI_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Google Identity Services."));
    document.head.appendChild(s);
  }));
}

export interface TokenResult {
  token: string;
  expiresIn: number; // seconds
}

/** Prompt Google OAuth and resolve with an access token + its lifetime.
 *  `prompt: ""` lets Google skip consent on repeat sign-ins once granted. */
export async function signIn(clientId: string, scope: string = READONLY): Promise<TokenResult> {
  await loadGis();
  const oauth2 = gwin()?.accounts?.oauth2;
  if (!oauth2) throw new Error("Google Identity Services unavailable.");
  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope,
      prompt: "",
      callback: (r) =>
        r.access_token
          ? resolve({ token: r.access_token, expiresIn: Number(r.expires_in) || 3600 })
          : reject(new Error(r.error || "No access token returned.")),
      error_callback: (e) => reject(new Error(e?.message || "Google sign-in was cancelled.")),
    });
    client.requestAccessToken();
  });
}

async function api<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message || `Sheets API error (${res.status}).`);
  return body as T;
}

/** Title of the tab matching `gid`, or the first tab when `gid` is omitted. */
export async function tabTitle(token: string, sheetId: string, gid?: number): Promise<string> {
  const meta = await api<{ sheets: { properties: { title: string; sheetId: number } }[] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties(title,sheetId)`,
    token,
  );
  const props = meta.sheets.map((s) => s.properties);
  const hit = (gid != null ? props.find((p) => p.sheetId === gid) : props[0]) ?? props[0];
  if (!hit) throw new Error("Spreadsheet has no tabs.");
  return hit.title;
}

export interface FetchValuesArgs {
  token: string;
  sheetId: string;
  tab: string;
  range?: string;
}

/** Read a tab's formatted cell values as a 2-D string grid. */
export async function fetchValues({ token, sheetId, tab, range = "A1:ZZ2000" }: FetchValuesArgs): Promise<string[][]> {
  const a1 = encodeURIComponent(`'${tab.replace(/'/g, "''")}'!${range}`);
  const r = await api<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${a1}?valueRenderOption=FORMATTED_VALUE`,
    token,
  );
  return r.values ?? [];
}
