import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileText,
  Lock,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { api, type MetaResponse } from '../lib/api';
import type {
  AuditLogEntry,
  KnowledgeAccessLevel,
  KnowledgeDocument,
  RequestStatus,
  ServiceRequest,
  ServiceType,
  StagingDryRunReport,
  UserAccount,
} from '../types/otop';
import { AdminDashboardView } from './AdminDashboardView';

interface OfficerWorkbenchProps {
  meta: MetaResponse | null;
  currentUser: UserAccount | null;
  token: string | null;
  onOpenAuth: () => void;
}

const TRANSITION_OPTIONS: Record<RequestStatus, RequestStatus[]> = {
  ฉบับร่าง: [],
  ส่งคำขอแล้ว: ['รอตรวจสอบ', 'ไม่รับคำขอ'],
  รอตรวจสอบ: ['มอบหมายแล้ว', 'รอข้อมูลเพิ่มเติม', 'ไม่รับคำขอ'],
  มอบหมายแล้ว: ['กำลังดำเนินการ', 'รอข้อมูลเพิ่มเติม', 'ไม่รับคำขอ'],
  กำลังดำเนินการ: ['รอข้อมูลเพิ่มเติม', 'เสร็จสิ้น', 'ไม่รับคำขอ'],
  รอข้อมูลเพิ่มเติม: ['รอตรวจสอบ', 'กำลังดำเนินการ', 'ไม่รับคำขอ'],
  เสร็จสิ้น: ['ปิดคำขอ'],
  ปิดคำขอ: [],
  ไม่รับคำขอ: [],
};

export function OfficerWorkbench({
  meta,
  currentUser,
  token,
  onOpenAuth,
}: OfficerWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'requests' | 'content' | 'admin'>(
    'dashboard'
  );
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [selectedReq, setSelectedReq] = useState<ServiceRequest | null>(null);
  const [districtFilter, setDistrictFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [nextStatus, setNextStatus] = useState<RequestStatus>('รอตรวจสอบ');
  const [transitionReason, setTransitionReason] = useState('');
  const [assignOfficerId, setAssignOfficerId] = useState('');
  const [internalNote, setInternalNote] = useState('');

  // Content editor & provincial approver state
  const [docs, setDocs] = useState<KnowledgeDocument[]>([]);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSource, setDraftSource] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftService, setDraftService] = useState<ServiceType>('knowledge_product');
  const [draftAccess, setDraftAccess] = useState<KnowledgeAccessLevel>('public');
  const [draftScope, setDraftScope] = useState('all');

  // Admin state
  const [adminUsers, setAdminUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [stagingReport, setStagingReport] = useState<StagingDryRunReport | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'super_admin' || currentUser.role === 'system_admin') {
      setActiveTab('dashboard');
    } else if (currentUser.role === 'content_editor') {
      setActiveTab('content');
    } else if (
      ['district_officer', 'provincial_officer', 'central_officer'].includes(currentUser.role)
    ) {
      setActiveTab('requests');
    }
  }, [currentUser?.id, currentUser?.role]);

  const loadScopedData = async () => {
    if (!token || !currentUser) return;
    setErrorMsg('');
    setLoading(true);
    try {
      if (activeTab === 'requests') {
        const res = await api.getRequests(token, {
          districtCode: districtFilter,
          status: statusFilter,
        });
        setRequests(res.requests);
        setSelectedReq((prev) =>
          prev ? res.requests.find((r) => r.id === prev.id) || res.requests[0] || null : res.requests[0] || null
        );
      } else if (activeTab === 'content') {
        const res = await api.getKnowledge(token, { includeDrafts: true });
        setDocs(res.documents);
      } else if (activeTab === 'admin') {
        const [usersRes, logsRes] = await Promise.all([
          api.getAdminUsers(token),
          api.getAuditLogs(token),
        ]);
        setAdminUsers(usersRes.users);
        setAuditLogs(logsRes.logs);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลตามสิทธิ์ได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScopedData();
  }, [token, currentUser?.id, activeTab, districtFilter, statusFilter]);

  useEffect(() => {
    if (selectedReq) {
      const options = TRANSITION_OPTIONS[selectedReq.status] || [];
      if (options.length > 0) setNextStatus(options[0]);
    }
  }, [selectedReq?.id, selectedReq?.status]);

  if (
    !currentUser ||
    !token ||
    ![
      'district_officer',
      'provincial_officer',
      'central_officer',
      'content_editor',
      'system_admin',
      'super_admin',
    ].includes(currentUser.role)
  ) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#882020]">
            <Lock className="w-5 h-5" />
            <h1 className="font-display text-xl font-bold text-[#1B2A4A]">
              พื้นที่ปฏิบัติงานเจ้าหน้าที่ประจำอำเภอ (Deny by Default)
            </h1>
          </div>
          <p className="text-sm text-[#3D4A61] leading-relaxed">
            ระบบตรวจสอบอำเภอและสิทธิ์ที่ฝั่งเซิร์ฟเวอร์ทุกครั้ง
            กรุณาเข้าสู่ระบบด้วยบัญชีเจ้าหน้าที่ประจำอำเภอ (18 อำเภอ) พร้อมผ่านขั้นตอนยืนยัน MFA
            สำหรับเจ้าหน้าที่จังหวัด ส่วนกลาง ผู้ดูแลเนื้อหา หรือผู้ดูแลระบบ กรุณาเข้าใช้งานผ่านลิงก์พอร์ทัลเฉพาะสายงานที่ได้รับมอบหมาย
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
          >
            เข้าสู่ระบบเจ้าหน้าที่ประจำอำเภอ (MFA)
          </button>
        </div>
      </div>
    );
  }

  const handleTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await api.transitionRequest(token, selectedReq.id, {
        toStatus: nextStatus,
        reason: transitionReason,
        assignOfficerId: nextStatus === 'มอบหมายแล้ว' ? assignOfficerId : undefined,
      });
      setRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setSelectedReq(res.request);
      setTransitionReason('');
      setSuccessMsg(`เปลี่ยนสถานะคำขอ ${res.request.trackingCode} เป็น "${res.request.status}" เรียบร้อย`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะได้');
    }
  };

  const handleAddOfficerComment = async (internalOnly: boolean) => {
    if (!selectedReq || !internalNote.trim()) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await api.addComment(token, selectedReq.id, internalNote.trim(), internalOnly);
      setRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setSelectedReq(res.request);
      setInternalNote('');
      setSuccessMsg(internalOnly ? 'บันทึกหมายเหตุภายในเรียบร้อย' : 'ส่งข้อความถึงผู้ประกอบการเรียบร้อย');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อความได้');
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.createKnowledgeDraft(token, {
        title: draftTitle,
        serviceType: draftService,
        districtScope: draftScope,
        sourceName: draftSource,
        effectiveDate: '2569-12-05',
        accessLevel: draftAccess,
        summary: draftSummary,
        content: draftContent,
        submitForApproval: true,
      });
      setDraftTitle('');
      setDraftSource('');
      setDraftSummary('');
      setDraftContent('');
      setSuccessMsg('บันทึกฉบับร่างและส่งคิวรออนุมัติเผยแพร่เรียบร้อย (ยังไม่เผยแพร่จนกว่าเจ้าหน้าที่จังหวัดจะอนุมัติ)');
      loadScopedData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกฉบับร่างได้');
    }
  };

  const handleApproveDoc = async (docId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.approveKnowledgeDoc(token, docId);
      setSuccessMsg('อนุมัติเผยแพร่เอกสารเข้าสู่คลังความรู้ RAG เรียบร้อย');
      loadScopedData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถอนุมัติเอกสารได้');
    }
  };

  const handleToggleUser = async (u: UserAccount) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.updateUserScope(token, u.id, { active: !u.active });
      setSuccessMsg(`ปรับปรุงสถานะบัญชี ${u.displayName} และบันทึก Audit Log แล้ว`);
      loadScopedData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถแก้ไขสิทธิ์ได้');
    }
  };

  const handleReissueCredential = async (u: UserAccount) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.reissueOfficerCredential(token, u.id);
      setSuccessMsg(`ออก Credential ใหม่ให้ ${u.displayName} (สถานะ: รอยืนยันตัวตน) และบันทึก Audit Log แล้ว`);
      loadScopedData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถออก Credential ใหม่ได้');
    }
  };

  const handleRunStagingDryRun = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await api.runStagingDryRun(token);
      setStagingReport(res.report);
      setSuccessMsg('รัน Staging Dry-Run 1,442 รายการสำเร็จ (ไม่รวมรายการซ้ำอัตโนมัติ)');
      loadScopedData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถรัน Staging Dry-Run ได้');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Role Scope Summary */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#882020] font-medium">
            <ShieldCheck className="w-4 h-4" />
            <span>{currentUser.roleLabelTh}</span>
            {currentUser.assignedDistrictCode && (
              <>
                <span aria-hidden="true">·</span>
                <span>ขอบเขตอำเภอรหัส {currentUser.assignedDistrictCode}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1B2A4A]">
            {currentUser.displayName}
          </h1>
        </div>

        {/* Workspace Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-[#F2EADF] p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                : 'text-[#3D4A61] hover:text-[#1B2A4A]'
            }`}
          >
            แดชบอร์ด 18 อำเภอ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'requests'
                ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                : 'text-[#3D4A61] hover:text-[#1B2A4A]'
            }`}
          >
            คิวคำขอตามพื้นที่
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('content')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'content'
                ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                : 'text-[#3D4A61] hover:text-[#1B2A4A]'
            }`}
          >
            จัดการเนื้อหาและอนุมัติ RAG
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'admin'
                ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                : 'text-[#3D4A61] hover:text-[#1B2A4A]'
            }`}
          >
            ผู้ใช้ / Staging 1,442 / Audit Log
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-[#1B2A4A]/5 border border-[#1B2A4A]/30 text-sm text-[#1B2A4A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#B84A24] shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* TAB 0: 18-District Service Analytics Dashboard */}
      {activeTab === 'dashboard' && (
        <AdminDashboardView meta={meta} currentUser={currentUser} token={token} />
      )}

      {/* TAB 1: Scoped Requests */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-4">
            <select
              aria-label="กรองตามอำเภอ"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            >
              <option value="all">ทุกอำเภอในขอบเขตสิทธิ์</option>
              {meta?.districts.map((d) => (
                <option key={d.code} value={d.code}>
                  อ.{d.nameTh} ({d.code})
                </option>
              ))}
            </select>

            <select
              aria-label="กรองตามสถานะ"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="ส่งคำขอแล้ว">ส่งคำขอแล้ว</option>
              <option value="รอตรวจสอบ">รอตรวจสอบ</option>
              <option value="มอบหมายแล้ว">มอบหมายแล้ว</option>
              <option value="กำลังดำเนินการ">กำลังดำเนินการ</option>
              <option value="รอข้อมูลเพิ่มเติม">รอข้อมูลเพิ่มเติม</option>
              <option value="เสร็จสิ้น">เสร็จสิ้น</option>
              <option value="ปิดคำขอ">ปิดคำขอ</option>
            </select>
          </div>

          {loading ? (
            <p className="text-sm text-[#646D7A]">กำลังโหลดคิวงานตามสิทธิ์...</p>
          ) : requests.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#FFFDF9] border border-[#DFD3C3] text-sm text-[#646D7A]">
              ไม่พบคำขอที่ตรงตามเงื่อนไขหรืออยู่ในขอบเขตสิทธิ์ของท่าน
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-2.5">
                {requests.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedReq(r)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      selectedReq?.id === r.id
                        ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                        : 'bg-[#FFFDF9] text-[#1B2A4A] border-[#DFD3C3] hover:bg-[#FAF6EE]'
                    }`}
                  >
                    <div className="flex justify-between text-xs font-mono opacity-80">
                      <span>{r.trackingCode}</span>
                      <span>{r.status}</span>
                    </div>
                    <div className="font-semibold text-sm mt-1">{r.title}</div>
                    <div className="text-xs opacity-75 mt-1">
                      {r.enterpriseNameTh} · อ.{r.districtNameTh}
                    </div>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-7">
                {selectedReq && (
                  <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-5">
                    <div className="space-y-1.5 border-b border-[#DFD3C3] pb-4">
                      <div className="text-xs font-mono text-[#646D7A]">
                        {selectedReq.trackingCode} · {selectedReq.serviceTitleTh} · อ.
                        {selectedReq.districtNameTh}
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#1B2A4A]">
                        {selectedReq.title}
                      </h2>
                      <p className="text-sm text-[#3D4A61]">{selectedReq.description}</p>
                      <p className="text-xs text-[#882020]">
                        สถานะปัจจุบัน: <strong>{selectedReq.status}</strong> · ผู้รับผิดชอบ:{' '}
                        {selectedReq.assignedOfficerName || 'ยังไม่มอบหมาย'}
                      </p>
                    </div>

                    {TRANSITION_OPTIONS[selectedReq.status]?.length > 0 && (
                      <form onSubmit={handleTransition} className="space-y-3 bg-[#FAF6EE] p-4 rounded-xl border border-[#DFD3C3]">
                        <h3 className="text-sm font-bold text-[#1B2A4A]">
                          อัปเดตสถานะ / คัดกรอง / มอบหมายงาน
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#3D4A61] mb-1">
                              เปลี่ยนเป็นสถานะ
                            </label>
                            <select
                              value={nextStatus}
                              onChange={(e) => setNextStatus(e.target.value as RequestStatus)}
                              className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
                            >
                              {TRANSITION_OPTIONS[selectedReq.status].map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>

                          {nextStatus === 'มอบหมายแล้ว' && (
                            <div>
                              <label className="block text-xs font-medium text-[#3D4A61] mb-1">
                                มอบหมายให้เจ้าหน้าที่
                              </label>
                              <select
                                value={assignOfficerId}
                                onChange={(e) => setAssignOfficerId(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
                              >
                                <option value="">เลือกผู้รับผิดชอบ (ค่าเริ่มต้น: ผู้ดำเนินการ)</option>
                                <option value="usr-dist-4610">เจ้าหน้าที่ อ.คำม่วง (4610)</option>
                                <option value="usr-dist-4601">เจ้าหน้าที่ อ.เมืองกาฬสินธุ์ (4601)</option>
                                <option value="usr-prov-01">เจ้าหน้าที่จังหวัดกาฬสินธุ์</option>
                              </select>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#3D4A61] mb-1">
                            เหตุผลหรือบันทึกผลการดำเนินงาน (บันทึกใน Audit Trail)
                          </label>
                          <input
                            type="text"
                            required
                            value={transitionReason}
                            onChange={(e) => setTransitionReason(e.target.value)}
                            placeholder="ระบุเหตุผลประกอบการเปลี่ยนสถานะ..."
                            className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
                          />
                        </div>

                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
                        >
                          บันทึกการเปลี่ยนสถานะ
                        </button>
                      </form>
                    )}

                    <div className="space-y-2.5">
                      <h3 className="text-sm font-bold text-[#1B2A4A]">บันทึกข้อความ / ข้อคิดเห็น</h3>
                      <textarea
                        rows={2}
                        value={internalNote}
                        onChange={(e) => setInternalNote(e.target.value)}
                        placeholder="พิมพ์ข้อแนะนำถึงผู้ประกอบการ หรือหมายเหตุภายในเจ้าหน้าที่..."
                        className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddOfficerComment(false)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-xs font-medium cursor-pointer"
                        >
                          ส่งข้อความถึงผู้ประกอบการ
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddOfficerComment(true)}
                          className="px-3.5 py-1.5 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] text-xs font-medium cursor-pointer"
                        >
                          บันทึกเฉพาะเจ้าหน้าที่ (Internal)
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Content Editor & Provincial Approval */}
      {activeTab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateDraft}
            className="lg:col-span-5 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#1B2A4A] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#B84A24]" />
              ร่างเนื้อหาคลังความรู้ใหม่ (Draft Workflow)
            </h2>
            <p className="text-xs text-[#646D7A]">
              ผู้ดูแลเนื้อหาสามารถสร้างและแก้ไขเป็นฉบับร่างเท่านั้น การอนุมัติเผยแพร่เข้าสู่ RAG
              ต้องดำเนินการโดยเจ้าหน้าที่จังหวัด
            </p>
            <input
              type="text"
              required
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="หัวข้อเอกสารความรู้"
              className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm"
            />
            <input
              type="text"
              required
              value={draftSource}
              onChange={(e) => setDraftSource(e.target.value)}
              placeholder="แหล่งที่มาอ้างอิง (เช่น คู่มือพัฒนาชุมชนฉบับทางการ)"
              className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={draftService}
                onChange={(e) => setDraftService(e.target.value as ServiceType)}
                className="px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs"
              >
                <option value="knowledge_product">พัฒนาผลิตภัณฑ์</option>
                <option value="standards_certification">มาตรฐาน/รับรอง</option>
                <option value="benefits_funding">สิทธิประโยชน์/ทุน</option>
                <option value="marketing_pr">การตลาด/PR</option>
              </select>
              <select
                value={draftAccess}
                onChange={(e) => setDraftAccess(e.target.value as KnowledgeAccessLevel)}
                className="px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs"
              >
                <option value="public">ระดับ: สาธารณะ</option>
                <option value="entrepreneur">ระดับ: ผู้ประกอบการ</option>
                <option value="officer">ระดับ: เจ้าหน้าที่</option>
              </select>
            </div>
            <select
              value={draftScope}
              onChange={(e) => setDraftScope(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs"
            >
              <option value="all">พื้นที่: ทั้งจังหวัดกาฬสินธุ์ (18 อำเภอ)</option>
              {meta?.districts.map((d) => (
                <option key={d.code} value={d.code}>
                  เฉพาะ อ.{d.nameTh} ({d.code})
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              required
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              placeholder="สรุปย่อเอกสาร"
              className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm"
            />
            <textarea
              rows={4}
              required
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder="เนื้อหาข้อเท็จจริงสำหรับการสืบค้น RAG"
              className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
            >
              บันทึกฉบับร่างและส่งขออนุมัติ
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#1B2A4A]">
              รายการเอกสารความรู้และคิวรออนุมัติเผยแพร่
            </h2>
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#646D7A]">
                  <span>
                    สถานะ:{' '}
                    <strong
                      className={
                        doc.status === 'approved' ? 'text-[#1B2A4A]' : 'text-[#882020]'
                      }
                    >
                      {doc.status === 'approved'
                        ? 'อนุมัติเผยแพร่แล้ว'
                        : doc.status === 'pending_approval'
                          ? 'รออนุมัติเผยแพร่'
                          : 'ฉบับร่าง'}
                    </strong>{' '}
                    · ระดับสิทธิ์: {doc.accessLevel} · พื้นที่: {doc.districtScope}
                  </span>
                  <span className="font-mono">{doc.effectiveDate}</span>
                </div>
                <h3 className="font-semibold text-[#1B2A4A]">{doc.title}</h3>
                <p className="text-xs text-[#3D4A61]">{doc.summary}</p>
                {doc.status !== 'approved' && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleApproveDoc(doc.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#B84A24] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      อนุมัติเผยแพร่ (เฉพาะเจ้าหน้าที่จังหวัด)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: User Management, 1442 Staging Dry-Run & Audit Logs */}
      {activeTab === 'admin' && (
        <div className="space-y-6">
          {(currentUser.role === 'super_admin' || currentUser.role === 'system_admin') && (
            <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-3">
              <h2 className="font-display text-base font-bold text-[#1B2A4A]">
                ลิงก์เข้าสู่ระบบแยกตามสายงาน (Separated Staff Portals — 3 URLs, noindex)
              </h2>
              <p className="text-xs text-[#646D7A]">
                ลิงก์เหล่านี้ไม่ปรากฏในเมนูสาธารณะ เพื่อป้องกันการเห็นรายชื่อบทบาทระดับสูงจากหน้าหลัก
                และแยกการตรวจสอบสิทธิ์ตามแต่ละสายงาน
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {[
                  {
                    label: '1. เจ้าหน้าที่จังหวัด / ส่วนกลาง',
                    path: '/staff/province',
                    roles: 'provincial_officer, central_officer',
                  },
                  {
                    label: '2. ผู้ดูแลเนื้อหาคลังความรู้',
                    path: '/staff/editorial',
                    roles: 'content_editor',
                  },
                  {
                    label: '3. Admin / Super Admin',
                    path: '/admin/console',
                    roles: 'system_admin, super_admin',
                  },
                ].map((item) => (
                  <div
                    key={item.path}
                    className="p-3.5 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5"
                  >
                    <div className="font-semibold text-[#1B2A4A]">{item.label}</div>
                    <div className="font-mono text-[#B84A24]">{item.path}</div>
                    <div className="text-[11px] text-[#646D7A]">สิทธิ์: {item.roles}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Staging Dry-Run Simulator for 1,442 rows */}
          <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1B2A4A] flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#B84A24]" />
                  จำลองตรวจนำเข้าทะเบียนผู้ประกอบการ 1,442 ราย (Snapshot 3 ธ.ค. 2569 — Staging Dry-Run)
                </h2>
                <p className="text-xs text-[#646D7A] mt-0.5">
                  ตรวจรหัสผู้ประกอบการ อำเภอ 18 แห่ง และวันที่ผิดปกติโดยห้ามรวมรายการซ้ำอัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunStagingDryRun}
                className="px-4 py-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                รัน Staging Dry-Run
              </button>
            </div>

            {stagingReport && (
              <div className="space-y-4 pt-2 border-t border-[#DFD3C3]">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3]">
                    <div className="text-xs text-[#646D7A]">สแกนทั้งหมด</div>
                    <div className="font-mono text-lg font-bold text-[#1B2A4A] tabular-nums">
                      {stagingReport.totalRowsScanned}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3]">
                    <div className="text-xs text-[#646D7A]">ผ่านเกณฑ์เบื้องต้น</div>
                    <div className="font-mono text-lg font-bold text-[#1B2A4A] tabular-nums">
                      {stagingReport.validRows}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3]">
                    <div className="text-xs text-[#646D7A]">รอตรวจชื่อ/เบอร์คล้ายกัน</div>
                    <div className="font-mono text-lg font-bold text-[#882020] tabular-nums">
                      {stagingReport.flaggedDuplicateCandidates}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3]">
                    <div className="text-xs text-[#646D7A]">อำเภอ/วันที่ผิดปกติ</div>
                    <div className="font-mono text-lg font-bold text-[#882020] tabular-nums">
                      {stagingReport.flaggedInvalidDistrict + stagingReport.flaggedAbnormalDate}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#1B2A4A] text-[#FFFDF9]">
                    <div className="text-xs opacity-80">รวมซ้ำอัตโนมัติ</div>
                    <div className="font-mono text-lg font-bold tabular-nums">
                      {stagingReport.autoMergedCount}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#DFD3C3] text-[#646D7A]">
                        <th className="py-2 pr-3">แถว</th>
                        <th className="py-2 pr-3">รหัสตัวอย่าง</th>
                        <th className="py-2 pr-3">ค่าอำเภอในไฟล์</th>
                        <th className="py-2 pr-3">ประเด็นที่พบ</th>
                        <th className="py-2">แนวทางจัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFD3C3]/60">
                      {stagingReport.sampleAnomalies.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="py-2 pr-3 font-mono tabular-nums">{row.rowNumber}</td>
                          <td className="py-2 pr-3 font-mono">{row.enterpriseCode}</td>
                          <td className="py-2 pr-3">{row.districtRaw}</td>
                          <td className="py-2 pr-3 text-[#882020]">{row.issue}</td>
                          <td className="py-2 text-[#3D4A61]">{row.resolution}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Users & Role Scope */}
            <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#1B2A4A] flex items-center gap-2">
                <UserCog className="w-4 h-4 text-[#B84A24]" />
                จัดการบัญชีและสิทธิ์ (ไม่เปิดเผยข้อมูลธุรกิจในหน้านี้)
              </h2>
              <div className="divide-y divide-[#DFD3C3]">
                {adminUsers.map((u) => (
                  <div key={u.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1B2A4A] truncate">{u.displayName}</div>
                      <div className="text-xs text-[#646D7A]">
                        {u.roleLabelTh}
                        {u.assignedDistrictCode ? ` · อ.${u.assignedDistrictCode}` : ''}
                        {' · '}
                        {u.active ? 'เปิดใช้งาน' : 'ระงับสิทธิ์'}
                        {u.accountStatus === 'pending_verification'
                          ? ' · รอยืนยันตัวตน'
                          : u.accountStatus === 'active'
                          ? ' · ยืนยันตัวตนแล้ว'
                          : ''}
                      </div>
                    </div>
                    {(currentUser.role === 'super_admin' || currentUser.role === 'system_admin') &&
                      u.id !== currentUser.id && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReissueCredential(u)}
                          className="px-3 py-1 rounded border border-[#DFD3C3] text-xs font-medium text-[#1B2A4A] hover:bg-[#FAF6EE] cursor-pointer"
                        >
                          ออก Credential ใหม่
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u)}
                          className="px-3 py-1 rounded border border-[#DFD3C3] text-xs font-medium hover:bg-[#FAF6EE] cursor-pointer"
                        >
                          {u.active ? 'ระงับบัญชี' : 'เปิดใช้งาน'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Audit Log */}
            <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#1B2A4A]">
                บันทึกการใช้งานและความปลอดภัย (Audit Log)
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#1B2A4A]">
                        {log.action} ({log.outcome})
                      </span>
                      <span className="font-mono text-[#646D7A] tabular-nums">
                        {new Date(log.timestamp).toLocaleTimeString('th-TH')}
                      </span>
                    </div>
                    <p className="text-[#3D4A61]">{log.detail}</p>
                    <p className="text-[#646D7A]">ผู้กระทำ: {log.actorName}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
