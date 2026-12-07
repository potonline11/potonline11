export const APPS_SCRIPT_URL =
  ((import.meta as any).env?.VITE_APPS_SCRIPT_URL as string) ||
  ((import.meta as any).env?.VITE_DEFAULT_APPS_SCRIPT_URL as string) ||
  'https://script.google.com/macros/s/AKfycbwgKJbOlPqY6ZlnYQZlGQRB7zFu7w5dJFhjUlQY7VgrIWvnwgtHlsOw7BfBrEPgHPe6/exec';

export const STORAGE_APPS_SCRIPT_KEY = 'custom_apps_script_url';

export function getActiveAppsScriptUrl(): string {
  try {
    const custom = localStorage.getItem(STORAGE_APPS_SCRIPT_KEY)?.trim();
    if (custom) return custom;
  } catch {
    // Ignore storage read errors
  }
  return APPS_SCRIPT_URL;
}

export function saveAppsScriptUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_APPS_SCRIPT_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_APPS_SCRIPT_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export interface DonationWebhookPayload {
  action: 'log_donation';
  type: 'donation' | 'contact';
  timestamp: string;
  date: string;
  donorName: string;
  amount: number;
  amountText: string;
  reference?: string;
  message: string;
  spreadsheetId?: string;
  sheetTitle: string;
}

export interface ClickWebhookPayload {
  action: 'log_click';
  type: 'click';
  timestamp: string;
  date: string;
  itemId: string;
  itemTitle: string;
  category: string;
  clickType:
    | 'เว็บไซต์ผู้พัฒนา'
    | 'ดูข้อมูลเครื่องมือ'
    | 'ไปยังแหล่งเผยแพร่'
    | 'ดาวน์โหลดไฟล์'
    | 'ใช้งานเครื่องมือ'
    | 'เปิดดูวิดีโอ';
  targetUrl: string;
  spreadsheetId?: string;
  sheetTitle: string;
}

export interface WebhookResult {
  ok: boolean;
  mode: 'cors' | 'no-cors' | 'unconfigured' | 'error';
  message: string;
  data?: unknown;
}

export function formatThaiTimestamp(date = new Date()): string {
  try {
    return date.toLocaleString('th-TH', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return date.toISOString();
  }
}

export async function postToAppsScriptWebhook(
  payload: DonationWebhookPayload | ClickWebhookPayload,
  overrideUrl?: string
): Promise<WebhookResult> {
  const targetUrl = (overrideUrl ?? getActiveAppsScriptUrl()).trim();

  if (!targetUrl || !targetUrl.startsWith('https://')) {
    return {
      ok: false,
      mode: 'unconfigured',
      message: 'ยังไม่ได้ตั้งค่า Google Apps Script Web App URL',
    };
  }

  const body = JSON.stringify(payload);

  // Send with text/plain content-type so browsers skip CORS preflight (OPTIONS)
  // while Google Apps Script still receives the exact JSON string in e.postData.contents
  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body,
      redirect: 'follow',
    });

    if (response.ok) {
      let parsed: any = null;
      try {
        parsed = await response.json();
      } catch {
        // Response may be plain text or empty
      }

      if (parsed && parsed.status === 'error') {
        return {
          ok: false,
          mode: 'error',
          message: parsed.message || 'Google Apps Script ตอบกลับข้อผิดพลาด',
          data: parsed,
        };
      }

      return {
        ok: true,
        mode: 'cors',
        message: 'บันทึกข้อมูลลง Google Sheets สำเร็จ',
        data: parsed,
      };
    }

    return {
      ok: false,
      mode: 'error',
      message: `เซิร์ฟเวอร์ตอบกลับรหัสสถานะ HTTP ${response.status}`,
    };
  } catch {
    // Fallback for strict CORS redirect environments: fire no-cors POST so Apps Script still logs the row
    try {
      await fetch(targetUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body,
      });

      return {
        ok: true,
        mode: 'no-cors',
        message: 'ส่งข้อมูลไปยัง Google Apps Script เรียบร้อยแล้ว',
      };
    } catch (fallbackErr: any) {
      return {
        ok: false,
        mode: 'error',
        message: fallbackErr?.message || 'ไม่สามารถเชื่อมต่อ Google Apps Script URL ได้',
      };
    }
  }
}

export const APPS_SCRIPT_WEBHOOK_TEMPLATE = `function doGet(e) {
  var action = e.parameter.action;
  var spreadsheetId = e.parameter.spreadsheetId;
  var sheetTitle = e.parameter.sheetTitle || "All Products";
  try {
    var ss = spreadsheetId ? SpreadsheetApp.openById(spreadsheetId) : SpreadsheetApp.getActiveSpreadsheet();
    if (action === "getMetadata") {
      var sheets = ss.getSheets().map(function(s) {
        return { title: s.getName(), index: s.getIndex() - 1 };
      });
      return ContentService.createTextOutput(JSON.stringify({ status: "success", title: ss.getName(), sheets: sheets }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    var sheet = ss.getSheetByName(sheetTitle) || ss.getSheets()[0];
    if (action === "read") {
      var values = sheet.getDataRange().getValues();
      return ContentService.createTextOutput(JSON.stringify({ status: "success", values: values }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", message: "Webhook Ready" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var action = data.action || data.type;
    var ss = data.spreadsheetId ? SpreadsheetApp.openById(data.spreadsheetId) : SpreadsheetApp.getActiveSpreadsheet();

    // 1. บันทึกข้อมูลการสนับสนุน / ค่าน้ำชา (Donation Logs)
    if (action === "log_donation" || data.type === "donation") {
      var donationSheetName = data.sheetTitle || "Donation Logs";
      var dSheet = ss.getSheetByName(donationSheetName);
      if (!dSheet) {
        dSheet = ss.insertSheet(donationSheetName);
        dSheet.appendRow(["Name", "Amount", "Date", "Message", "Reference"]);
      }
      dSheet.appendRow([
        data.donorName || "ผู้สนับสนุนไม่ระบุชื่อ",
        data.amountText || (data.amount + " บาท"),
        data.date || new Date().toLocaleString("th-TH"),
        data.message || "",
        data.reference || "-"
      ]);
      return ContentService.createTextOutput(JSON.stringify({ status: "success", logged: "donation" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. บันทึกสถิติการคลิกดาวน์โหลด / ใช้งานเครื่องมือ / เปิดดูวิดีโอ (Click Logs)
    if (action === "log_click" || data.type === "click") {
      var clickSheetName = data.sheetTitle || "Click Logs";
      var cSheet = ss.getSheetByName(clickSheetName);
      if (!cSheet) {
        cSheet = ss.insertSheet(clickSheetName);
        cSheet.appendRow(["วันเวลา", "ชื่อรายการ", "หมวดหมู่", "ประเภทการกด", "ลิงก์ปลายทาง"]);
      }
      cSheet.appendRow([
        data.date || new Date().toLocaleString("th-TH"),
        data.itemTitle || "-",
        data.category || "-",
        data.clickType || "ดาวน์โหลดไฟล์",
        data.targetUrl || "-"
      ]);
      return ContentService.createTextOutput(JSON.stringify({ status: "success", logged: "click" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 3. การแก้ไขตารางโดยผู้ดูแลระบบ (Admin CRUD)
    var sheetTitle = data.sheetTitle || "All Products";
    var sheet = ss.getSheetByName(sheetTitle) || ss.getSheets()[0];
    if (action === "update") {
      sheet.getRange(data.rowIdx + 1, data.colIdx + 1).setValue(data.value);
      return ContentService.createTextOutput(JSON.stringify({ status: "success" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (action === "append") {
      sheet.appendRow(data.row);
      return ContentService.createTextOutput(JSON.stringify({ status: "success" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (action === "createSheet") {
      ss.insertSheet(data.title);
      return ContentService.createTextOutput(JSON.stringify({ status: "success" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: "Unknown action" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
