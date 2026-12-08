import { useEffect, useState } from 'react';
import { Clock, MessageSquare, Search, Send, Star } from 'lucide-react';
import { api, type PublicTrackResponse } from '../lib/api';
import type { ServiceRequest, UserAccount } from '../types/otop';

interface TrackingViewProps {
  initialCode?: string;
  currentUser: UserAccount | null;
  token: string | null;
  onOpenAuth: () => void;
}

const WORKFLOW_STAGES = [
  'ส่งคำขอแล้ว',
  'รอตรวจสอบ',
  'มอบหมายแล้ว',
  'กำลังดำเนินการ',
  'เสร็จสิ้น',
  'ปิดคำขอ',
];

function formatThaiDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function TrackingView({
  initialCode,
  currentUser,
  token,
  onOpenAuth,
}: TrackingViewProps) {
  const [searchCode, setSearchCode] = useState(initialCode || 'KSN-2569-0001');
  const [publicResult, setPublicResult] = useState<PublicTrackResponse | null>(null);
  const [myRequests, setMyRequests] = useState<ServiceRequest[]>([]);
  const [selectedReq, setSelectedReq] = useState<ServiceRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [commentText, setCommentText] = useState('');
  const [rating, setRating] = useState(5);
  const [evalComment, setEvalComment] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const runPublicLookup = async (code: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.publicTrack(code.trim());
      setPublicResult(res);
    } catch (err: unknown) {
      setPublicResult(null);
      setErrorMsg(err instanceof Error ? err.message : 'ไม่พบข้อมูลคำขอ');
    } finally {
      setLoading(false);
    }
  };

  const isApplicant =
    Boolean(token && currentUser) &&
    (currentUser?.role === 'entrepreneur' ||
      (currentUser?.role === 'public' && currentUser?.applicantType === 'citizen'));

  const loadMyRequests = async () => {
    if (!token || !isApplicant) {
      setMyRequests([]);
      setSelectedReq(null);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.getRequests(token);
      setMyRequests(res.requests);
      if (res.requests.length > 0) {
        const match = initialCode
          ? res.requests.find((r) => r.trackingCode === initialCode)
          : null;
        setSelectedReq(match || res.requests[0]);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดคำขอของท่านได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setSearchCode(initialCode);
      runPublicLookup(initialCode);
    } else {
      runPublicLookup('KSN-2569-0001');
    }
  }, [initialCode]);

  useEffect(() => {
    loadMyRequests();
  }, [token, currentUser?.id, currentUser?.role]);

  const handleSubmitDraftOrResponse = async (
    reqItem: ServiceRequest,
    toStatus: 'ส่งคำขอแล้ว' | 'รอตรวจสอบ'
  ) => {
    if (!token) return;
    setActionBusy(true);
    setErrorMsg('');
    try {
      const reason =
        toStatus === 'ส่งคำขอแล้ว'
          ? 'ผู้ประกอบการยืนยันส่งคำขอฉบับร่างเข้าสู่ระบบ'
          : 'ผู้ประกอบการส่งข้อมูลเพิ่มเติมประกอบการพิจารณา';
      const res = await api.transitionRequest(token, reqItem.id, { toStatus, reason });
      setMyRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setSelectedReq(res.request);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถส่งข้อมูลได้');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedReq || !commentText.trim()) return;
    setActionBusy(true);
    setErrorMsg('');
    try {
      const res = await api.addComment(token, selectedReq.id, commentText.trim(), false);
      setMyRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setSelectedReq(res.request);
      setCommentText('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถส่งข้อความได้');
    } finally {
      setActionBusy(false);
    }
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedReq) return;
    setActionBusy(true);
    setErrorMsg('');
    try {
      const res = await api.evaluateRequest(token, selectedReq.id, rating, evalComment);
      setMyRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setSelectedReq(res.request);
      setEvalComment('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลประเมินได้');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#882020]">ติดตามความคืบหน้าและประวัติการดำเนินการ</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A4A]">
          ติดตามสถานะคำขอและไทม์ไลน์ (Timeline)
        </h1>
      </div>

      {/* Public Masked Search */}
      <section className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runPublicLookup(searchCode);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1">
            <label htmlFor="track-search-input" className="block text-xs font-medium text-[#3D4A61] mb-1.5">
              ค้นหาด้วยรหัสติดตามคำขอ (ตัวอย่าง: KSN-2569-0001, KSN-2569-0002, KSN-2569-0003)
            </label>
            <input
              id="track-search-input"
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
            />
          </div>
          <div className="sm:self-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
            >
              <Search className="w-4 h-4" />
              ตรวจสอบสถานะ
            </button>
          </div>
        </form>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
          >
            {errorMsg}
          </div>
        )}

        {publicResult && (
          <div className="border-t border-[#DFD3C3] pt-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#646D7A]">
                  <span className="font-mono font-semibold text-[#1B2A4A]">
                    {publicResult.trackingCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>อ.{publicResult.districtNameTh}</span>
                  <span aria-hidden="true">·</span>
                  <span>{publicResult.serviceTitleTh}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#1B2A4A]">
                  สถานะปัจจุบัน: {publicResult.status}
                </h2>
                <p className="text-xs text-[#882020]">เกณฑ์ SLA: {publicResult.slaLabel}</p>
              </div>
              <div className="text-xs text-[#646D7A] font-mono tabular-nums">
                อัปเดตล่าสุด: {formatThaiDateTime(publicResult.updatedAt)}
              </div>
            </div>

            {/* Horizontal Stage Stepper */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              {WORKFLOW_STAGES.map((stage, i) => {
                const currentIdx = WORKFLOW_STAGES.indexOf(publicResult.status);
                const passed = currentIdx >= i;
                return (
                  <div
                    key={stage}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium ${
                      passed
                        ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                        : 'bg-[#FAF6EE] text-[#646D7A] border-[#DFD3C3]'
                    }`}
                  >
                    <div className="font-mono text-[11px] opacity-75">ขั้นที่ {i + 1}</div>
                    <div className="mt-0.5 truncate">{stage}</div>
                  </div>
                );
              })}
            </div>

            {/* Masked Timeline */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[#1B2A4A]">ไทม์ไลน์สถานะโดยย่อ</h3>
              <ol className="space-y-2 border-l border-[#DFD3C3] ml-2 pl-4">
                {publicResult.maskedTimeline.map((item) => (
                  <li key={item.id} className="text-sm">
                    <span className="font-semibold text-[#1B2A4A]">{item.toStatus}</span>
                    <span className="mx-2 text-[#646D7A]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono text-[#646D7A] tabular-nums">
                      {formatThaiDateTime(item.timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-[#646D7A] pt-1">{publicResult.privacyNotice}</p>
            </div>
          </div>
        )}
      </section>

      {/* Applicant Detailed Tracking Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#1B2A4A]">
            รายการคำขอของท่าน (ผู้ประกอบการ OTOP / ประชาชนทั่วไปที่ยืนยันตัวตนแล้ว)
          </h2>
          {!isApplicant && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-medium cursor-pointer"
            >
              ยืนยันตัวตนผู้ขอใช้บริการเพื่อดูรายละเอียดเต็ม
            </button>
          )}
        </div>

        {isApplicant && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-2.5">
              {myRequests.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#FFFDF9] border border-[#DFD3C3] text-sm text-[#646D7A]">
                  ยังไม่มีคำขอรับบริการในบัญชีนี้
                </div>
              ) : (
                myRequests.map((reqItem) => {
                  const active = selectedReq?.id === reqItem.id;
                  return (
                    <button
                      key={reqItem.id}
                      type="button"
                      onClick={() => setSelectedReq(reqItem)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                          : 'bg-[#FFFDF9] text-[#1B2A4A] border-[#DFD3C3] hover:bg-[#FAF6EE]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono opacity-80">
                        <span>{reqItem.trackingCode}</span>
                        <span>{reqItem.status}</span>
                      </div>
                      <div className="font-semibold text-sm mt-1 line-clamp-2">{reqItem.title}</div>
                      <div className="text-xs opacity-75 mt-1">
                        {reqItem.serviceTitleTh} · อ.{reqItem.districtNameTh}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-8">
              {selectedReq ? (
                <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-6">
                  <div className="space-y-2 border-b border-[#DFD3C3] pb-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#646D7A]">
                      <span className="font-mono font-semibold text-[#1B2A4A]">
                        {selectedReq.trackingCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedReq.enterpriseNameTh}</span>
                      <span aria-hidden="true">·</span>
                      <span>อ.{selectedReq.districtNameTh}</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#1B2A4A]">
                      {selectedReq.title}
                    </h3>
                    <p className="text-sm text-[#3D4A61] leading-relaxed">
                      {selectedReq.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                      <span className="font-semibold text-[#882020]">
                        สถานะ: {selectedReq.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#646D7A]">{selectedReq.slaLabel}</span>
                    </div>
                  </div>

                  {/* Entrepreneur action triggers for draft / awaiting additional info */}
                  {selectedReq.status === 'ฉบับร่าง' && (
                    <div className="p-4 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] flex items-center justify-between gap-3">
                      <span className="text-sm text-[#3D4A61]">
                        คำขอนี้ยังอยู่ในสถานะฉบับร่าง ท่านสามารถส่งเข้าสู่คิวรับเรื่องได้
                      </span>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleSubmitDraftOrResponse(selectedReq, 'ส่งคำขอแล้ว')}
                        className="px-4 py-2 rounded-lg bg-[#B84A24] text-[#FFFDF9] text-sm font-medium cursor-pointer"
                      >
                        ยืนยันส่งคำขอ
                      </button>
                    </div>
                  )}

                  {selectedReq.status === 'รอข้อมูลเพิ่มเติม' && (
                    <div className="p-4 rounded-lg bg-[#882020]/5 border border-[#882020]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-sm text-[#882020]">
                        เจ้าหน้าที่ขอข้อมูลเพิ่มเติม กรุณาตอบกลับในช่องข้อความด้านล่างแล้วกดยืนยันส่งข้อมูลเพิ่ม
                      </span>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleSubmitDraftOrResponse(selectedReq, 'รอตรวจสอบ')}
                        className="px-4 py-2 rounded-lg bg-[#882020] text-[#FFFDF9] text-sm font-medium shrink-0 cursor-pointer"
                      >
                        ส่งข้อมูลเพิ่มเติมแล้ว
                      </button>
                    </div>
                  )}

                  {/* Detailed Audit Timeline */}
                  <div className="space-y-3">
                    <h4 className="font-display text-sm font-bold text-[#1B2A4A] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#B84A24]" />
                      ประวัติการเปลี่ยนสถานะ (บันทึกผู้ดำเนินการ เวลา และเหตุผล)
                    </h4>
                    <div className="space-y-3">
                      {selectedReq.history.map((h) => (
                        <div
                          key={h.id}
                          className="p-3.5 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-sm space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#1B2A4A]">
                              {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                            </span>
                            <span className="text-xs font-mono text-[#646D7A] tabular-nums">
                              {formatThaiDateTime(h.timestamp)}
                            </span>
                          </div>
                          <p className="text-xs text-[#3D4A61]">เหตุผล: {h.reason}</p>
                          <p className="text-xs text-[#646D7A]">ผู้ดำเนินการ: {h.actorName}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Comments */}
                  <div className="space-y-3 pt-2 border-t border-[#DFD3C3]">
                    <h4 className="font-display text-sm font-bold text-[#1B2A4A] flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#B84A24]" />
                      การสื่อสารระหว่างผู้ประกอบการและเจ้าหน้าที่
                    </h4>
                    <div className="space-y-2">
                      {selectedReq.comments
                        .filter((c) => !c.internalOnly)
                        .map((c) => (
                          <div
                            key={c.id}
                            className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-sm"
                          >
                            <div className="flex items-center justify-between text-xs text-[#646D7A]">
                              <span className="font-semibold text-[#1B2A4A]">{c.authorName}</span>
                              <span className="font-mono tabular-nums">
                                {formatThaiDateTime(c.createdAt)}
                              </span>
                            </div>
                            <p className="text-[#3D4A61] mt-1">{c.message}</p>
                          </div>
                        ))}
                    </div>
                    <form onSubmit={handleAddComment} className="flex gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="พิมพ์ข้อความหรือคำชี้แจงเพิ่มเติม..."
                        className="flex-1 px-3.5 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy || !commentText.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-sm font-medium disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        ส่งข้อความ
                      </button>
                    </form>
                  </div>

                  {/* Satisfaction Evaluation */}
                  {['เสร็จสิ้น', 'ปิดคำขอ'].includes(selectedReq.status) && (
                    <div className="pt-4 border-t border-[#DFD3C3] space-y-3">
                      <h4 className="font-display text-sm font-bold text-[#1B2A4A] flex items-center gap-2">
                        <Star className="w-4 h-4 text-[#C9932E]" />
                        ประเมินความพึงพอใจการให้บริการ
                      </h4>
                      {selectedReq.evaluation ? (
                        <div className="p-4 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-sm">
                          <p className="font-semibold text-[#1B2A4A]">
                            คะแนนที่ประเมินแล้ว: {selectedReq.evaluation.rating} / 5
                          </p>
                          {selectedReq.evaluation.comment && (
                            <p className="text-[#3D4A61] mt-1">
                              ข้อเสนอแนะ: {selectedReq.evaluation.comment}
                            </p>
                          )}
                        </div>
                      ) : (
                        <form onSubmit={handleEvaluate} className="space-y-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[#3D4A61]">ระดับความพึงพอใจ:</span>
                            {[1, 2, 3, 4, 5].map((num) => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setRating(num)}
                                className={`px-3 py-1 rounded border text-xs font-mono cursor-pointer ${
                                  rating === num
                                    ? 'bg-[#C9932E] text-[#1B2A4A] border-[#C9932E] font-bold'
                                    : 'bg-[#FAF6EE] text-[#3D4A61] border-[#DFD3C3]'
                                }`}
                              >
                                {num}
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={evalComment}
                              onChange={(e) => setEvalComment(e.target.value)}
                              placeholder="ข้อเสนอแนะเพิ่มเติม (ไม่บังคับ)"
                              className="flex-1 px-3.5 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm"
                            />
                            <button
                              type="submit"
                              disabled={actionBusy}
                              className="px-4 py-2 rounded-lg bg-[#B84A24] text-[#FFFDF9] text-sm font-medium cursor-pointer"
                            >
                              ส่งผลประเมิน
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
