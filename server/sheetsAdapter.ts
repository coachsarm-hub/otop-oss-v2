import type { Enterprise, ServiceLogEntry } from '../src/types/otop.ts';
import {
  KALASIN_DISTRICTS,
  auditLogsStore,
  enterprisesStore,
  knowledgeStore,
  otopProductsStore,
  usersStore,
} from './store.ts';

const ENTERPRISE_SYNC_TTL_MS = 15 * 60 * 1000; // 15 minutes server cache
let lastEnterpriseSyncAt = 0;
let lastEnterpriseSyncCount = 0;
let lastEnterpriseSyncError: string | null = null;
let ongoingSyncPromise: Promise<{ synced: number; totalStore: number; fromCache: boolean }> | null =
  null;

function maskSheetPhone(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 7) return 'ช่องทางติดต่อในทะเบียนจังหวัด (รอยืนยัน)';
  return `โทร ${digits.slice(0, 3)}-xxx-${digits.slice(-4)}`;
}

function resolveKalasinDistrict(rawDistrictName?: string, otopCode?: string) {
  const cleaned = String(rawDistrictName || '')
    .trim()
    .replace(/^(อำเภอ|อ\.)\s*/u, '');
  const byName = KALASIN_DISTRICTS.find((d) => d.nameTh === cleaned);
  if (byName) return byName;

  const prefix = String(otopCode || '').trim().slice(0, 4);
  const byCode = KALASIN_DISTRICTS.find((d) => d.code === prefix);
  if (byCode) return byCode;

  return KALASIN_DISTRICTS[0]; // fallback 4601 เมืองกาฬสินธุ์
}

interface SheetEnterpriseRow {
  otopCode?: string;
  approvedDate?: string;
  nameTh?: string;
  commercialNo?: string;
  applicantType?: string;
  ownerName?: string;
  subdistrict?: string;
  subdistrictSample?: string;
  district?: string;
  districtNameTh?: string;
  phone?: string;
  website?: string;
  facebook?: string;
  lineId?: string;
}

function mapSheetRowToEnterprise(row: SheetEnterpriseRow): Enterprise | null {
  const code = String(row.otopCode || '').trim().toUpperCase();
  const nameTh = String(row.nameTh || '').trim();
  if (!code || !nameTh) return null;

  const district = resolveKalasinDistrict(row.district || row.districtNameTh, code);
  const subdistrict = String(row.subdistrict || row.subdistrictSample || '').trim();
  const salesParts = [row.website, row.facebook ? 'Facebook' : '', row.lineId ? 'LINE' : '']
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  return {
    id: `ent-gs-${code}`,
    registrationCode: code,
    nameTh,
    category: String(row.applicantType || '').trim() || 'ผู้ประกอบการ OTOP จังหวัดกาฬสินธุ์',
    otopStarLevel: 'ข้อมูลทะเบียน OTOP กาฬสินธุ์ (Enterprises_Master)',
    districtCode: district.code,
    districtNameTh: district.nameTh,
    subdistrictSample: subdistrict ? `ต.${subdistrict}` : 'ไม่ระบุตำบล',
    ownerUserId: 'sheet-master',
    verified: true,
    contactChannelSample: maskSheetPhone(row.phone),
    salesChannelSample:
      salesParts.length > 0 ? salesParts.join(' · ') : 'หน้าร้านชุมชน / ศูนย์จำหน่าย OTOP',
    ohkShopLinked: false,
    ohkShopStatus: 'pending_authorization',
    isSampleData: false,
  };
}

export async function syncEnterprisesFromGoogleSheet(
  force = false
): Promise<{ synced: number; totalStore: number; fromCache: boolean }> {
  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { synced: 0, totalStore: enterprisesStore.length, fromCache: true };
  }

  const now = Date.now();
  if (!force && lastEnterpriseSyncAt > 0 && now - lastEnterpriseSyncAt < ENTERPRISE_SYNC_TTL_MS) {
    return { synced: lastEnterpriseSyncCount, totalStore: enterprisesStore.length, fromCache: true };
  }

  if (ongoingSyncPromise) {
    return ongoingSyncPromise;
  }

  ongoingSyncPromise = (async () => {
    try {
      const separator = webhookUrl.includes('?') ? '&' : '?';
      const resp = await fetch(`${webhookUrl}${separator}action=enterprises`, {
        method: 'GET',
        signal: AbortSignal.timeout(20_000),
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        total?: number;
        enterprises?: SheetEnterpriseRow[];
      };
      const rows = Array.isArray(data?.enterprises) ? data.enterprises : [];
      if (rows.length === 0) {
        throw new Error('ไม่พบแถวข้อมูลผู้ประกอบการจาก Google Sheet');
      }

      // Preserve sample & locally staged accounts while refreshing Google Sheet rows cleanly
      const preservedLocal = enterprisesStore.filter((e) => !e.id.startsWith('ent-gs-'));
      const seenCodes = new Set(preservedLocal.map((e) => e.registrationCode.toUpperCase()));
      const mappedSheet: Enterprise[] = [];

      for (const row of rows) {
        const ent = mapSheetRowToEnterprise(row);
        if (!ent) continue;
        const upper = ent.registrationCode.toUpperCase();
        if (seenCodes.has(upper)) continue;
        seenCodes.add(upper);
        mappedSheet.push(ent);
      }

      enterprisesStore.splice(0, enterprisesStore.length, ...preservedLocal, ...mappedSheet);
      lastEnterpriseSyncAt = Date.now();
      lastEnterpriseSyncCount = mappedSheet.length;
      lastEnterpriseSyncError = null;
      return { synced: mappedSheet.length, totalStore: enterprisesStore.length, fromCache: false };
    } catch (err: unknown) {
      lastEnterpriseSyncError = err instanceof Error ? err.message : String(err);
      console.error('[Google Sheet Sync Warning]', lastEnterpriseSyncError);
      return { synced: lastEnterpriseSyncCount, totalStore: enterprisesStore.length, fromCache: true };
    } finally {
      ongoingSyncPromise = null;
    }
  })();

  return ongoingSyncPromise;
}

export async function ensureEnterprisesSynced(): Promise<void> {
  if (lastEnterpriseSyncAt === 0 || Date.now() - lastEnterpriseSyncAt >= ENTERPRISE_SYNC_TTL_MS) {
    await syncEnterprisesFromGoogleSheet(false);
  }
}

export async function lookupEnterpriseLiveOrCached(otopCode: string): Promise<Enterprise | null> {
  const cleanCode = String(otopCode || '').trim().toUpperCase();
  if (!cleanCode) return null;

  await ensureEnterprisesSynced();
  const cached = enterprisesStore.find((e) => e.registrationCode.toUpperCase() === cleanCode);
  if (cached) return cached;

  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  if (!webhookUrl) return null;

  try {
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'lookup_otop', otopCode: cleanCode }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      found?: boolean;
      enterprise?: SheetEnterpriseRow | null;
    };
    if (!data?.found || !data.enterprise) return null;
    const mapped = mapSheetRowToEnterprise(data.enterprise);
    if (!mapped) return null;
    enterprisesStore.push(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export const serviceLogsStore: ServiceLogEntry[] = [
  {
    id: 'LOG-2569-001',
    createdAt: '2026-12-06T09:15:00+07:00',
    applicantType: 'entrepreneur',
    otopCode: 'SAMPLE-4610-001',
    contactNameMasked: 'ผู้ประกอบการ ก*** (ตัวอย่าง)',
    phoneMasked: '080-xxx-0001',
    districtCode: '4610',
    districtNameTh: 'คำม่วง',
    serviceCategory: 'knowledge_product',
    serviceTitleTh: 'องค์ความรู้และพัฒนาผลิตภัณฑ์',
    chatSummary: 'สอบถามแนวทางการออกแบบบรรจุภัณฑ์ของขวัญสำหรับผ้าไหมแพรวาและการเล่าเรื่องภูมิปัญญา',
    messageCount: 4,
    pdpaConsentAt: '2026-12-06T09:10:00+07:00',
    sheetSyncStatus: 'synced_local_mirror',
  },
  {
    id: 'LOG-2569-002',
    createdAt: '2026-12-06T10:30:00+07:00',
    applicantType: 'citizen',
    contactNameMasked: 'ประชาชน ข*** (ตัวอย่าง)',
    phoneMasked: '081-xxx-2233',
    districtCode: '4601',
    districtNameTh: 'เมืองกาฬสินธุ์',
    serviceCategory: 'standards_certification',
    serviceTitleTh: 'มาตรฐานและการรับรอง',
    chatSummary: 'สอบถามรายการเอกสารเบื้องต้นเพื่อเตรียมยื่นขอรับรองมาตรฐาน มผช. และ อย.',
    messageCount: 3,
    pdpaConsentAt: '2026-12-06T10:25:00+07:00',
    sheetSyncStatus: 'synced_local_mirror',
  },
  {
    id: 'LOG-2569-003',
    createdAt: '2026-12-06T14:20:00+07:00',
    applicantType: 'officer_assisted',
    assistedTargetType: 'entrepreneur',
    otopCode: 'SAMPLE-4601-002',
    contactNameMasked: 'กลุ่มแปรรูปอาหาร*** (ตัวอย่าง)',
    phoneMasked: '089-xxx-4455',
    districtCode: '4601',
    districtNameTh: 'เมืองกาฬสินธุ์',
    serviceCategory: 'benefits_funding',
    serviceTitleTh: 'สิทธิประโยชน์และแหล่งทุน',
    chatSummary: 'เจ้าหน้าที่อำเภอช่วยตรวจสอบรายการเอกสารบัญชีรายรับ-รายจ่ายเพื่อเตรียมข้อมูลแหล่งทุน',
    messageCount: 2,
    handledByOfficerId: 'usr-dist-4601',
    handledByOfficerName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.เมืองกาฬสินธุ์',
    pdpaConsentAt: '2026-12-06T14:15:00+07:00',
    sheetSyncStatus: 'synced_local_mirror',
  },
  {
    id: 'LOG-2569-004',
    createdAt: '2026-12-07T08:40:00+07:00',
    applicantType: 'entrepreneur',
    otopCode: 'SAMPLE-4613-003',
    contactNameMasked: 'ผู้ประกอบการ ค*** (ตัวอย่าง)',
    phoneMasked: '082-xxx-7788',
    districtCode: '4613',
    districtNameTh: 'สมเด็จ',
    serviceCategory: 'marketing_pr',
    serviceTitleTh: 'การตลาดและประชาสัมพันธ์',
    chatSummary: 'ขอคำแนะนำการถ่ายภาพสินค้าและเตรียมรายละเอียดสำหรับการจำหน่ายออนไลน์',
    messageCount: 3,
    pdpaConsentAt: '2026-12-07T08:35:00+07:00',
    sheetSyncStatus: 'synced_local_mirror',
  },
];

export async function appendServiceLogToSheetMirror(
  entry: ServiceLogEntry
): Promise<ServiceLogEntry> {
  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  const webhookSecret = process.env.GOOGLE_SHEET_WEBHOOK_SECRET?.trim();

  if (webhookUrl) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(webhookSecret ? { 'X-Sheet-Secret': webhookSecret } : {}),
        },
        body: JSON.stringify({
          action: 'APPEND_SERVICE_LOG',
          tab: 'ServiceLogs',
          trackingCode: entry.id,
          actor: entry.handledByOfficerName || entry.contactNameMasked,
          detail: entry,
          row: entry,
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (resp.ok) {
        entry.sheetSyncStatus = 'synced_google_sheet';
      } else {
        entry.sheetSyncStatus = 'pending_sheet_webhook';
      }
    } catch {
      entry.sheetSyncStatus = 'pending_sheet_webhook';
    }
  }

  serviceLogsStore.unshift(entry);
  return entry;
}

export function getGoogleSheetBlueprintSnapshot() {
  const webhookConnected = Boolean(process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim());
  const syncSummary =
    lastEnterpriseSyncAt > 0
      ? `ซิงค์ข้อมูลจาก Google Sheet สำเร็จแล้ว (${lastEnterpriseSyncCount} รายการจาก Enterprises_Master · อัปเดตเมื่อ ${new Date(lastEnterpriseSyncAt).toLocaleTimeString('th-TH')})`
      : webhookConnected
        ? lastEnterpriseSyncError
          ? `เชื่อมต่อ Apps Script Webhook แล้ว (รอซิงค์ใหม่: ${lastEnterpriseSyncError})`
          : 'เชื่อมต่อ Apps Script Webhook แล้ว (กำลังซิงค์ข้อมูล Enterprises_Master)'
        : 'รอยืนยัน GOOGLE_APPS_SCRIPT_WEBHOOK_URL (ใช้ Sheet Mirror ในระบบพัฒนา)';

  return {
    mode: webhookConnected ? 'connected_webhook' : 'local_sheet_mirror',
    spreadsheetIdStatus: syncSummary,
    lastSyncedAt: lastEnterpriseSyncAt ? new Date(lastEnterpriseSyncAt).toISOString() : null,
    syncedEnterpriseCount: lastEnterpriseSyncCount,
    tabs: [
      {
        tabName: 'Enterprises_Master',
        purpose: 'ทะเบียนผู้ประกอบการ OTOP กาฬสินธุ์ (ซิงค์จริงผ่าน Google Apps Script Cache ฝั่ง Server)',
        rowCount: enterprisesStore.length,
        columns: [
          'otop_code',
          'enterprise_name',
          'district_code',
          'district_name',
          'category',
          'verified',
        ],
      },
      {
        tabName: 'Officers_Registry',
        purpose: 'ทะเบียนเจ้าหน้าที่และสิทธิ์ 18 อำเภอ (เก็บเฉพาะ password_hash ไม่เก็บ plaintext)',
        rowCount: usersStore.filter((u) => Boolean(u.username)).length,
        columns: ['officer_id', 'username', 'role', 'district_code', 'mfa_required', 'active'],
      },
      {
        tabName: 'Service_Logs',
        purpose: 'บันทึกการใช้บริการและสรุปแชทบอต 4 ด้าน สำหรับแดชบอร์ด Super Admin / Admin',
        rowCount: serviceLogsStore.length,
        columns: [
          'log_id',
          'created_at',
          'applicant_type',
          'otop_code',
          'contact_name_masked',
          'phone_masked',
          'district_code',
          'district_name',
          'service_category',
          'chat_summary',
          'handled_by_officer',
        ],
      },
      {
        tabName: 'Knowledge_Approved',
        purpose: 'คลังความรู้ที่ผ่านการอนุมัติแล้วสำหรับแชทบอต RAG',
        rowCount: knowledgeStore.filter((k) => k.status === 'approved').length,
        columns: [
          'doc_id',
          'title',
          'service_category',
          'district_scope',
          'source_name',
          'effective_date',
          'access_level',
        ],
      },
      {
        tabName: 'OTOP_Products',
        purpose: 'แค็ตตาล็อกสินค้า OTOP ทั้ง 5 หมวด (18 อำเภอ) เชื่อมโยงร้านค้า https://ohk-shop.com/',
        rowCount: otopProductsStore.length,
        columns: [
          'product_id',
          'otop_code',
          'product_name_th',
          'category',
          'enterprise_name_th',
          'district_code',
          'district_name_th',
          'star_level',
          'image_url',
          'external_shop_url',
          'status',
        ],
      },
      {
        tabName: 'Audit_Logs',
        purpose: 'บันทึกการเข้าถึง การเปลี่ยนสิทธิ์ และการปฏิเสธสิทธิ์ข้ามเขตอำเภอ',
        rowCount: auditLogsStore.length,
        columns: ['timestamp', 'actor_id', 'role', 'action', 'target_id', 'outcome', 'detail'],
      },
    ],
    districtsCount: KALASIN_DISTRICTS.length,
  };
}
