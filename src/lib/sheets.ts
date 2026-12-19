import { google, sheets_v4 } from "googleapis";

function getSheetsCredentials() {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const privateKey = rawKey ? rawKey.replace(/\\n/g, "\n").trim() : "";

  if (!spreadsheetId || !clientEmail || !privateKey) {
    return null;
  }
  return { spreadsheetId, clientEmail, privateKey };
}

export function isSheetsConfigured(): boolean {
  return getSheetsCredentials() !== null;
}

async function getClient(): Promise<{
  sheets: sheets_v4.Sheets;
  spreadsheetId: string;
} | null> {
  const creds = getSheetsCredentials();
  if (!creds) return null;

  const auth = new google.auth.JWT({
    email: creds.clientEmail,
    key: creds.privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });
  return { sheets, spreadsheetId: creds.spreadsheetId };
}

export async function readSheetTab(tabName: string): Promise<string[][] | null> {
  const client = await getClient();
  if (!client) return null;

  const res = await client.sheets.spreadsheets.values.get({
    spreadsheetId: client.spreadsheetId,
    range: `${tabName}!A1:Z1000`,
  });
  return (res.data.values as string[][] | undefined) ?? [];
}

export async function appendSheetRow(
  tabName: string,
  values: Array<string | number | boolean | null | undefined>
): Promise<boolean> {
  const client = await getClient();
  if (!client) return false;

  const sanitized = values.map((v) => (v === null || v === undefined ? "" : String(v)));
  await client.sheets.spreadsheets.values.append({
    spreadsheetId: client.spreadsheetId,
    range: `${tabName}!A1`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [sanitized],
    },
  });
  return true;
}

export async function updateOrderRowInSheet(
  orderId: string,
  updates: { status?: string; paymentReference?: string }
): Promise<boolean> {
  const client = await getClient();
  if (!client) return false;

  const rows = await readSheetTab("Orders");
  if (!rows || rows.length < 2) return false;

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const orderIdCol = headers.findIndex((h) => h === "order_id" || h === "order id");
  const statusCol = headers.findIndex((h) => h === "status");
  const refCol = headers.findIndex(
    (h) => h === "payment_reference" || h === "payment reference"
  );

  if (orderIdCol === -1) return false;

  const rowIdx = rows.findIndex((r, idx) => idx > 0 && r[orderIdCol]?.trim() === orderId);
  if (rowIdx === -1) return false;

  const targetRow = [...rows[rowIdx]];
  if (updates.status !== undefined && statusCol !== -1) {
    targetRow[statusCol] = updates.status;
  }
  if (updates.paymentReference !== undefined && refCol !== -1) {
    targetRow[refCol] = updates.paymentReference;
  }

  const sheetRowNum = rowIdx + 1;
  await client.sheets.spreadsheets.values.update({
    spreadsheetId: client.spreadsheetId,
    range: `Orders!A${sheetRowNum}:Z${sheetRowNum}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [targetRow] },
  });
  return true;
}
