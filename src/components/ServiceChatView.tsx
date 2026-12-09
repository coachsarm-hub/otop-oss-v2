import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquare,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { api, type MetaResponse } from '../lib/api';
import type {
  KnowledgeDocument,
  ServiceChatMessage,
  ServiceLogEntry,
  ServiceType,
  UserAccount,
} from '../types/otop';
import type { ActiveChatContext } from './LandingPage';
import type { AppRoute } from './TopNav';

interface ServiceChatViewProps {
  meta: MetaResponse | null;
  currentUser: UserAccount | null;
  token: string | null;
  chatContext: ActiveChatContext | null;
  onNavigate: (route: AppRoute) => void;
  onSelectService: (serviceType: ServiceType) => void;
  onOpenAuth: () => void;
}

const QUICK_PROMPTS: Record<ServiceType, string[]> = {
  knowledge_product: [
    'ขอแนวทางพัฒนาบรรจุภัณฑ์และการเล่าเรื่องสินค้าผ้าไหมแพรวา',
    'ควรเตรียมข้อมูลอะไรบ้างเพื่อยกระดับสินค้า OTOP 3–5 ดาว',
  ],
  standards_certification: [
    'ก่อนยื่นขอ มผช. หรือ อย. ต้องเตรียมเอกสารและฉลากอะไรบ้าง',
    'ระบบนี้สามารถออกใบรับรองมาตรฐาน อย. หรือ มผช. ให้เลยหรือไม่',
  ],
  benefits_funding: [
    'มีขั้นตอนการเตรียมแผนและบัญชีเบื้องต้นสำหรับขอรับการสนับสนุนทุนอย่างไร',
    'การยื่นคำขอผ่านระบบนี้รับประกันว่าจะได้รับอนุมัติทุนหรือไม่',
  ],
  marketing_pr: [
    'ขอคำแนะนำการถ่ายภาพสินค้าและเตรียมข้อมูลลงตลาดออนไลน์',
    'ระบบคำปรึกษาการตลาดนี้เชื่อมคำสั่งซื้อจาก OHK Shop โดยตรงหรือไม่',
  ],
};

const SERVICE_LIST: ServiceType[] = [
  'knowledge_product',
  'standards_certification',
  'benefits_funding',
  'marketing_pr',
];

function CoreServicesSection({
  meta,
  onNavigate,
  onSelectService,
}: {
  meta: MetaResponse | null;
  onNavigate: (route: AppRoute) => void;
  onSelectService: (serviceType: ServiceType) => void;
}) {
  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#882020]">บริการ 4 ด้านหลัก</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A4A] mt-1">
            เลือกบริการที่ตรงกับความต้องการของกิจการ
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('request')}
          className="text-sm font-semibold text-[#B84A24] hover:underline self-start sm:self-auto cursor-pointer"
        >
          เปิดหน้าแบบฟอร์มคำขอทั้งหมด →
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {SERVICE_LIST.map((key, idx) => {
          const svc = meta?.services[key];
          if (!svc) return null;
          return (
            <div
              key={key}
              className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="text-xs font-mono text-[#A67721] font-semibold">
                  0{idx + 1}. บริการให้คำปรึกษาและประสานงาน
                </div>
                <h3 className="font-display text-xl font-bold text-[#1B2A4A]">{svc.titleTh}</h3>
                <p className="text-sm sm:text-base text-[#3D4A61] leading-relaxed">
                  {svc.summaryTh}
                </p>
                {svc.disclaimerTh && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-xs text-[#882020] leading-relaxed">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{svc.disclaimerTh}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#DFD3C3]/70 flex items-center justify-between gap-2">
                <span className="text-xs text-[#646D7A]">ค่าธรรมเนียม: รอยืนยัน / ไม่มีค่าบริการ</span>
                <button
                  type="button"
                  onClick={() => onSelectService(key)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ยื่นคำขอรับบริการนี้
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ServiceChatView({
  meta,
  currentUser,
  token,
  chatContext,
  onNavigate,
  onSelectService,
  onOpenAuth,
}: ServiceChatViewProps) {
  const [activeService, setActiveService] = useState<ServiceType>(
    chatContext?.serviceCategory || 'knowledge_product'
  );
  const [messages, setMessages] = useState<ServiceChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'bot',
      text: 'สวัสดีครับ ยินดีต้อนรับสู่แชทบอตให้คำปรึกษา OTOP One Stop Service จังหวัดกาฬสินธุ์ ท่านสามารถเลือกด้านบริการทั้ง 4 ด้านด้านบน แล้วพิมพ์คำถามเพื่อสืบค้นจากคลังความรู้ที่ผ่านการอนุมัติแล้วได้เลยครับ',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const [approvedDocs, setApprovedDocs] = useState<KnowledgeDocument[]>([]);
  const [summaryText, setSummaryText] = useState('');
  const [completing, setCompleting] = useState(false);
  const [completedLog, setCompletedLog] = useState<ServiceLogEntry | null>(null);

  useEffect(() => {
    api
      .getKnowledge(token, { serviceType: activeService })
      .then((res) => setApprovedDocs(res.documents))
      .catch(() => setApprovedDocs([]));
  }, [token, activeService]);

  const effectiveDistrictCode =
    chatContext?.districtCode || currentUser?.assignedDistrictCode || '4610';
  const effectiveDistrictName =
    chatContext?.districtNameTh ||
    meta?.districts.find((d) => d.code === effectiveDistrictCode)?.nameTh ||
    'คำม่วง';

  const handleSendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? inputText).trim();
    if (!content || !token) return;
    setChatError('');

    const userMsg: ServiceChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: content,
      serviceCategory: activeService,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInputText('');

    if (!summaryText) {
      setSummaryText(content.slice(0, 160));
    }

    setSending(true);
    const botMsgId = `b-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: botMsgId,
        sender: 'bot',
        text: '',
        serviceCategory: activeService,
        citations: [],
        grounded: true,
        timestamp: new Date().toISOString(),
      },
    ]);

    try {
      await api.streamChatMessage(
        token,
        {
          message: content,
          serviceCategory: activeService,
          history: nextHistory.map((m) => ({ sender: m.sender, text: m.text })),
        },
        {
          onChunk: (chunkText) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === botMsgId ? { ...m, text: m.text + chunkText } : m))
            );
          },
          onDone: (meta) => {
            if (meta.citations && meta.citations.length > 0) {
              setMessages((prev) =>
                prev.map((m) => (m.id === botMsgId ? { ...m, citations: meta.citations } : m))
              );
            }
          },
        }
      );
    } catch (err: unknown) {
      const errText = err instanceof Error ? err.message : 'ไม่สามารถส่งข้อความได้';
      setMessages((prev) => prev.filter((m) => m.id !== botMsgId || m.text.length > 0));
      setChatError(errText);
    } finally {
      setSending(false);
    }
  };

  const handleCompleteChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setChatError('');
    setCompleting(true);
    try {
      const finalSummary =
        summaryText.trim() ||
        messages
          .filter((m) => m.sender === 'user')
          .map((m) => m.text)
          .join(' / ')
          .slice(0, 300) ||
        `ขอรับคำปรึกษาด้าน ${meta?.services[activeService]?.titleTh || activeService}`;

      const res = await api.completeServiceChat(token, {
        serviceCategory: activeService,
        districtCode: effectiveDistrictCode,
        chatSummary: finalSummary,
        otopCode: chatContext?.otopCode || currentUser?.otopRegistrationCode,
        assistedTargetType: chatContext?.assistedTargetType,
        contactName: chatContext?.contactName || currentUser?.displayName,
        phone: chatContext?.phone,
        messageCount: messages.length,
      });
      setCompletedLog(res.log);
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกการใช้บริการได้');
    } finally {
      setCompleting(false);
    }
  };

  if (!currentUser || !token) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        <div className="max-w-4xl mx-auto bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#882020]">
            <MessageSquare className="w-5 h-5" />
            <h1 className="font-display text-2xl font-bold text-[#1B2A4A]">
              กรุณายืนยันข้อมูลหน้าแรกก่อนเข้าสู่แชทรับบริการ 4 ด้าน
            </h1>
          </div>
          <p className="text-sm text-[#3D4A61] leading-relaxed">
            เพื่อความปลอดภัยและการนับสถิติแยกรายอำเภออย่างถูกต้อง ผู้ประกอบการ OTOP ประชาชนทั่วไป
            และเจ้าหน้าที่ต้องผ่านการยืนยันตัวตน (PDPA + ไม่ใช่หุ่นยนต์ หรือ Officer Login) ก่อนเริ่มสนทนา
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
            >
              กลับไปกรอกข้อมูลหน้าแรก
            </button>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] text-sm font-semibold cursor-pointer"
            >
              เข้าสู่ระบบเจ้าหน้าที่ / MFA
            </button>
          </div>
        </div>

        <CoreServicesSection
          meta={meta}
          onNavigate={onNavigate}
          onSelectService={onSelectService}
        />
      </div>
    );
  }

  const serviceList = SERVICE_LIST;
  const currentServiceInfo = meta?.services[activeService];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Active Session Context Bar */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#882020]">
            <span>{currentUser.roleLabelTh}</span>
            <span aria-hidden="true">·</span>
            <span>อ.{effectiveDistrictName} (รหัส {effectiveDistrictCode})</span>
            {(chatContext?.otopCode || currentUser.otopRegistrationCode) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">
                  รหัส OTOP: {chatContext?.otopCode || currentUser.otopRegistrationCode}
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1B2A4A]">
            แชทบอตให้บริการ OTOP One Stop Service ทั้ง 4 ด้าน
          </h1>
          {chatContext?.enterpriseNameTh && (
            <p className="text-xs text-[#3D4A61]">
              กิจการ / ผู้รับบริการ: <strong>{chatContext.enterpriseNameTh}</strong>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('request')}
          className="px-4 py-2 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          ต้องการส่งเอกสารคำขอจริง →
        </button>
      </div>

      {/* 4 Service Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {serviceList.map((svcKey, idx) => {
          const info = meta?.services[svcKey];
          const isActive = activeService === svcKey;
          return (
            <button
              key={svcKey}
              type="button"
              onClick={() => setActiveService(svcKey)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                  : 'bg-[#FFFDF9] text-[#1B2A4A] border-[#DFD3C3] hover:bg-[#FAF6EE]'
              }`}
            >
              <div
                className={`text-[11px] font-mono ${isActive ? 'text-[#E6D7C3]' : 'text-[#A67721]'}`}
              >
                ด้านที่ 0{idx + 1}
              </div>
              <div className="font-display font-bold text-sm mt-1">
                {info?.shortTitleTh || svcKey}
              </div>
            </button>
          );
        })}
      </div>

      {currentServiceInfo?.disclaimerTh && (
        <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] flex items-start gap-2.5 text-xs text-[#882020]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{currentServiceInfo.disclaimerTh}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chat Stream + Input */}
        <div className="lg:col-span-8 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DFD3C3] bg-[#FAF6EE] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1B2A4A]">
              <MessageSquare className="w-4 h-4 text-[#B84A24]" />
              <span>{currentServiceInfo?.titleTh || 'สนทนาสอบถาม'}</span>
            </div>
            <span className="text-[11px] text-[#646D7A]">
              ตอบอ้างอิงเฉพาะเอกสารที่ผ่านการอนุมัติ ({approvedDocs.length} ฉบับ)
            </span>
          </div>

          <div className="p-5 space-y-4 max-h-[460px] overflow-y-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    msg.sender === 'user'
                      ? 'bg-[#1B2A4A] text-[#FFFDF9]'
                      : 'bg-[#FAF6EE] border border-[#DFD3C3] text-[#1B2A4A]'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[88%]">
                    {msg.citations.map((c) => (
                      <span
                        key={c.docId}
                        className="text-[11px] px-2 py-0.5 rounded bg-[#F2EADF] text-[#3D4A61] border border-[#DFD3C3]"
                      >
                        อ้างอิง: {c.title} ({c.sourceName})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {chatError && (
            <div
              role="alert"
              className="mx-5 mb-3 p-3 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-xs text-[#882020]"
            >
              {chatError}
            </div>
          )}

          {/* Quick prompts */}
          <div className="px-5 py-2.5 border-t border-[#DFD3C3]/70 bg-[#FAF6EE]/60 flex flex-wrap gap-2">
            {QUICK_PROMPTS[activeService].map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => handleSendMessage(q)}
                className="text-xs px-3 py-1 rounded-lg bg-[#FFFDF9] border border-[#DFD3C3] text-[#3D4A61] hover:border-[#B84A24] hover:text-[#1B2A4A] cursor-pointer text-left"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-4 border-t border-[#DFD3C3] flex gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`พิมพ์คำถามเกี่ยวกับ ${currentServiceInfo?.shortTitleTh || 'บริการ'}...`}
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            />
            <button
              type="submit"
              disabled={sending || inputText.trim().length < 2}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              {sending ? 'กำลังตอบ...' : 'ส่งข้อความ'}
            </button>
          </form>
        </div>

        {/* Right Sidebar: Completion & Log + Approved Docs */}
        <div className="lg:col-span-4 space-y-5">
          {/* Complete & Log Service */}
          <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#1B2A4A]">
              <ClipboardCheck className="w-5 h-5 text-[#B84A24]" />
              <h2 className="font-display text-base font-bold">
                จบการสนทนาและบันทึกการใช้บริการ
              </h2>
            </div>

            {completedLog ? (
              <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-[#1B2A4A] font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-[#B84A24]" />
                  <span>บันทึกสถิติลง Google Sheet Mirror สำเร็จ</span>
                </div>
                <p className="font-mono text-[#882020]">รหัสบันทึก: {completedLog.id}</p>
                <p className="text-[#3D4A61]">
                  ด้านบริการ: {completedLog.serviceTitleTh} · อ.{completedLog.districtNameTh}
                </p>
                <p className="text-[#646D7A]">สรุป: {completedLog.chatSummary}</p>
                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCompletedLog(null)}
                    className="px-3 py-1.5 rounded border border-[#DFD3C3] bg-[#FFFDF9] text-[#1B2A4A] font-medium cursor-pointer"
                  >
                    สนทนาเรื่องอื่นต่อ
                  </button>
                  {['district_officer', 'provincial_officer', 'system_admin', 'super_admin'].includes(
                    currentUser.role
                  ) && (
                    <button
                      type="button"
                      onClick={() => onNavigate('workbench')}
                      className="px-3 py-1.5 rounded bg-[#1B2A4A] text-[#FFFDF9] font-medium cursor-pointer"
                    >
                      ดูในแดชบอร์ด
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleCompleteChat} className="space-y-3">
                <p className="text-xs text-[#646D7A] leading-relaxed">
                  เมื่อสอบถามเสร็จสิ้น กรุณากดบันทึกเพื่อรวบรวมจำนวนผู้รับบริการแยกตามอำเภอและ 4 ด้านบริการเข้าสู่แดชบอร์ดรายงาน
                </p>
                <div>
                  <label
                    htmlFor="chat-summary-input"
                    className="block text-xs font-semibold text-[#1B2A4A] mb-1"
                  >
                    สรุปเรื่องที่ขอรับคำปรึกษา
                  </label>
                  <textarea
                    id="chat-summary-input"
                    rows={3}
                    required
                    value={summaryText}
                    onChange={(e) => setSummaryText(e.target.value)}
                    placeholder={`เช่น ขอคำปรึกษาด้าน${currentServiceInfo?.shortTitleTh || 'บริการ'} สำหรับผลิตภัณฑ์ชุมชน`}
                    className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs text-[#1B2A4A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={completing}
                  className="w-full py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {completing ? 'กำลังบันทึก...' : 'จบการสนทนาและบันทึกการใช้บริการ'}
                </button>
              </form>
            )}
          </div>

          {/* Approved Reference Documents */}
          <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1B2A4A]">
              <BookOpen className="w-4 h-4 text-[#B84A24]" />
              <span>เอกสารอ้างอิงที่อนุมัติแล้ว</span>
            </div>
            {approvedDocs.length === 0 ? (
              <p className="text-xs text-[#646D7A]">ไม่มีเอกสารเพิ่มเติมในหมวดและสิทธิ์นี้</p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {approvedDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] space-y-1"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B2A4A]">
                      <FileText className="w-3.5 h-3.5 text-[#B84A24] shrink-0" />
                      <span>{doc.title}</span>
                    </div>
                    <p className="text-xs text-[#3D4A61] leading-relaxed">{doc.summary}</p>
                    <p className="text-[11px] text-[#646D7A]">
                      ที่มา: {doc.sourceName} · {doc.effectiveDate}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <CoreServicesSection
        meta={meta}
        onNavigate={onNavigate}
        onSelectService={onSelectService}
      />
    </div>
  );
}
