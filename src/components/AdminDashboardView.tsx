import { useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  api,
  type DashboardSummaryResponse,
  type MetaResponse,
  type SheetsSnapshotResponse,
} from '../lib/api';
import type { ServiceType, UserAccount } from '../types/otop';

interface AdminDashboardViewProps {
  meta: MetaResponse | null;
  currentUser: UserAccount;
  token: string;
}

const SERVICE_KEYS: ServiceType[] = [
  'knowledge_product',
  'standards_certification',
  'benefits_funding',
  'marketing_pr',
];

export function AdminDashboardView({
  meta,
  currentUser,
  token,
}: AdminDashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [sheets, setSheets] = useState<SheetsSnapshotResponse | null>(null);
  const [onlyActiveDistricts, setOnlyActiveDistricts] = useState(false);
  const [districtSearch, setDistrictSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const canViewSheetSnapshot = [
    'super_admin',
    'system_admin',
    'provincial_officer',
  ].includes(currentUser.role);

  const loadDashboard = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const dashRes = await api.getDashboardSummary(token);
      setSummary(dashRes);
      if (canViewSheetSnapshot) {
        const sheetRes = await api.getSheetsSnapshot(token);
        setSheets(sheetRes);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลแดชบอร์ดได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [token, currentUser.id]);

  const handleSyncSheets = async () => {
    setSyncingSheets(true);
    try {
      const res = await api.syncGoogleSheetEnterprises(token);
      setSheets(res.snapshot);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถซิงค์ Google Sheet ได้');
    } finally {
      setSyncingSheets(false);
    }
  };

  const handleExportCsv = () => {
    if (!summary) return;
    const headers = [
      'รหัสอำเภอ',
      'อำเภอ',
      'รวมทั้งหมด',
      'ผู้ประกอบการ OTOP',
      'ประชาชนทั่วไป',
      'เจ้าหน้าที่ให้บริการแทน',
      'พัฒนาผลิตภัณฑ์',
      'มาตรฐานและการรับรอง',
      'สิทธิประโยชน์และแหล่งทุน',
      'การตลาดและประชาสัมพันธ์',
    ];
    const rows = summary.districts.map((d) => [
      d.districtCode,
      d.districtNameTh,
      d.totalSessions,
      d.entrepreneurCount,
      d.citizenCount,
      d.officerAssistedCount,
      d.byService.knowledge_product,
      d.byService.standards_certification,
      d.byService.benefits_funding,
      d.byService.marketing_pr,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kalasin-otop-service-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading && !summary) {
    return (
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 text-sm text-[#646D7A]">
        กำลังโหลดรายงานสรุปการใช้บริการ 18 อำเภอ...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div
        role="alert"
        className="p-4 rounded-xl bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
      >
        {errorMsg}
      </div>
    );
  }

  if (!summary) return null;

  const filteredDistricts = summary.districts.filter((d) => {
    if (onlyActiveDistricts && d.totalSessions === 0) return false;
    if (districtSearch.trim()) {
      const q = districtSearch.trim().toLowerCase();
      return d.districtNameTh.toLowerCase().includes(q) || d.districtCode.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Scope & Actions Banner */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#882020]">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {summary.scopeMode === 'province_all_18'
                ? 'ขอบเขตแดชบอร์ด: ภาพรวมทั้งจังหวัดกาฬสินธุ์ (18 อำเภอ)'
                : `ขอบเขตแดชบอร์ด: เฉพาะอำเภอรหัส ${summary.scopedDistrictCode} (District Isolation)`}
            </span>
          </div>
          <h2 className="font-display text-xl font-bold text-[#1B2A4A] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#B84A24]" />
            แดชบอร์ดรายงานผลการใช้บริการ OTOP One Stop Service
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs font-semibold text-[#1B2A4A] hover:bg-[#F2EADF] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            รีเฟรชข้อมูล
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-xs font-semibold text-[#FFFDF9] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก CSV (Google Sheet)
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5">
          <p className="text-xs text-[#646D7A]">การเข้าใช้บริการทั้งหมด</p>
          <p className="font-display text-3xl font-bold text-[#1B2A4A] tabular-nums mt-1">
            {summary.totals.totalSessions}
          </p>
          <p className="text-xs text-[#646D7A] mt-1">ครั้ง (บันทึกใน Service_Logs)</p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5">
          <p className="text-xs text-[#646D7A]">ผู้ประกอบการ OTOP</p>
          <p className="font-display text-3xl font-bold text-[#B84A24] tabular-nums mt-1">
            {summary.totals.entrepreneurCount}
          </p>
          <p className="text-xs text-[#646D7A] mt-1">เข้าใช้งานด้วยเลขทะเบียน OTOP</p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5">
          <p className="text-xs text-[#646D7A]">ประชาชนทั่วไป</p>
          <p className="font-display text-3xl font-bold text-[#1B2A4A] tabular-nums mt-1">
            {summary.totals.citizenCount}
          </p>
          <p className="text-xs text-[#646D7A] mt-1">เลือกอำเภอและขอรับคำปรึกษา</p>
        </div>

        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5">
          <p className="text-xs text-[#646D7A]">เจ้าหน้าที่ให้บริการแทน</p>
          <p className="font-display text-3xl font-bold text-[#A67721] tabular-nums mt-1">
            {summary.totals.officerAssistedCount}
          </p>
          <p className="text-xs text-[#646D7A] mt-1">ช่วยคีย์และให้คำปรึกษาหน้าจุดบริการ</p>
        </div>
      </div>

      {/* 4 Services Breakdown */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-[#1B2A4A]">
          สัดส่วนการใช้บริการแยกตาม 4 ด้านหลัก
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SERVICE_KEYS.map((svcKey) => {
            const count = summary.totals.byService[svcKey] || 0;
            const pct =
              summary.totals.totalSessions > 0
                ? Math.round((count / summary.totals.totalSessions) * 100)
                : 0;
            return (
              <div
                key={svcKey}
                className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-2"
              >
                <div className="text-xs font-medium text-[#3D4A61]">
                  {meta?.services[svcKey]?.shortTitleTh || svcKey}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-bold text-[#1B2A4A] tabular-nums">
                    {count}
                  </span>
                  <span className="font-mono text-xs text-[#882020] tabular-nums">{pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#E6D7C3] overflow-hidden">
                  <div
                    className="h-full bg-[#B84A24]"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 18-District Table */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-[#1B2A4A]">
            รายงานจำนวนผู้ใช้บริการแยกรายอำเภอ ({filteredDistricts.length} อำเภอ)
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={districtSearch}
              onChange={(e) => setDistrictSearch(e.target.value)}
              placeholder="ค้นหาชื่อหรือรหัสอำเภอ..."
              className="px-3 py-1.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs text-[#1B2A4A]"
            />
            <label className="flex items-center gap-1.5 text-xs text-[#3D4A61] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyActiveDistricts}
                onChange={(e) => setOnlyActiveDistricts(e.target.checked)}
                className="accent-[#B84A24]"
              />
              <span>เฉพาะอำเภอที่มีการใช้งาน</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DFD3C3] text-[#646D7A]">
                <th className="py-2.5 pr-3">รหัส</th>
                <th className="py-2.5 pr-3">อำเภอ</th>
                <th className="py-2.5 pr-3 text-right">รวม (ครั้ง)</th>
                <th className="py-2.5 pr-3 text-right">ผู้ประกอบการ</th>
                <th className="py-2.5 pr-3 text-right">ประชาชน</th>
                <th className="py-2.5 pr-3 text-right">จนท.ช่วยบริการ</th>
                <th className="py-2.5 pr-3 text-right">พัฒนาสินค้า</th>
                <th className="py-2.5 pr-3 text-right">มาตรฐาน</th>
                <th className="py-2.5 pr-3 text-right">แหล่งทุน</th>
                <th className="py-2.5 text-right">การตลาด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFD3C3]/60">
              {filteredDistricts.map((row) => (
                <tr key={row.districtCode} className="hover:bg-[#FAF6EE]/70">
                  <td className="py-2.5 pr-3 font-mono tabular-nums text-[#646D7A]">
                    {row.districtCode}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#1B2A4A]">อ.{row.districtNameTh}</td>
                  <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums text-[#1B2A4A]">
                    {row.totalSessions}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                    {row.entrepreneurCount}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                    {row.citizenCount}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                    {row.officerAssistedCount}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#3D4A61]">
                    {row.byService.knowledge_product}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#3D4A61]">
                    {row.byService.standards_certification}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#3D4A61]">
                    {row.byService.benefits_funding}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-[#3D4A61]">
                    {row.byService.marketing_pr}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Service Logs & 5-Tab Sheet Blueprint */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className={`${canViewSheetSnapshot ? 'lg:col-span-7' : 'lg:col-span-12'} bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3`}
        >
          <h3 className="font-display text-base font-bold text-[#1B2A4A]">
            บันทึกรายการแชทรับบริการล่าสุด (Service_Logs — ปกปิดเบอร์โทรตามหลัก PDPA)
          </h3>
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {summary.recentLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#1B2A4A]">
                    {log.id} · อ.{log.districtNameTh} ({log.districtCode})
                  </span>
                  <span className="font-mono text-[#646D7A] tabular-nums">
                    {new Date(log.createdAt).toLocaleString('th-TH')}
                  </span>
                </div>
                <div className="text-[#882020] font-medium">
                  {log.serviceTitleTh} ·{' '}
                  {log.applicantType === 'entrepreneur'
                    ? `ผู้ประกอบการ (${log.otopCode || '-'})`
                    : log.applicantType === 'citizen'
                      ? 'ประชาชนทั่วไป'
                      : `เจ้าหน้าที่ให้บริการแทน (${log.handledByOfficerName || 'เจ้าหน้าที่'})`}
                </div>
                <p className="text-[#3D4A61]">{log.chatSummary}</p>
                <div className="text-[11px] text-[#646D7A]">
                  ผู้ติดต่อ: {log.contactNameMasked} · โทร: {log.phoneMasked} · สถานะ Sheet:{' '}
                  <span className="font-mono">{log.sheetSyncStatus}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {canViewSheetSnapshot && sheets && (
          <div className="lg:col-span-5 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#1B2A4A]">
                <FileSpreadsheet className="w-5 h-5 text-[#B84A24]" />
                <h3 className="font-display text-base font-bold">
                  โครงสร้าง Google Sheet กลาง (5 แท็บ)
                </h3>
              </div>
              <button
                type="button"
                onClick={handleSyncSheets}
                disabled={syncingSheets}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] hover:bg-[#F2EADF] text-[11px] font-semibold text-[#1B2A4A] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${syncingSheets ? 'animate-spin' : ''}`} />
                {syncingSheets ? 'กำลังซิงค์...' : 'ซิงค์ชีตล่าสุด'}
              </button>
            </div>
            <p className="text-xs text-[#646D7A]">{sheets.spreadsheetIdStatus}</p>

            <div className="space-y-2.5">
              {sheets.tabs.map((tab) => (
                <div
                  key={tab.tabName}
                  className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#1B2A4A]">{tab.tabName}</span>
                    <span className="font-mono text-[#B84A24] tabular-nums">
                      {tab.rowCount} แถว
                    </span>
                  </div>
                  <p className="text-[#3D4A61]">{tab.purpose}</p>
                  <p className="font-mono text-[10px] text-[#646D7A] break-all">
                    คอลัมน์: {tab.columns.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
