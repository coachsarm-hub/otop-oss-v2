import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { api, type MetaResponse, type RagQueryResponse } from '../lib/api';
import type { KnowledgeDocument, ServiceType, UserAccount } from '../types/otop';
import type { AppRoute } from './TopNav';

interface KnowledgeRagViewProps {
  meta: MetaResponse | null;
  publicDocs: KnowledgeDocument[];
  currentUser: UserAccount | null;
  token: string | null;
  onNavigate: (route: AppRoute) => void;
}

export function KnowledgeRagView({
  meta,
  publicDocs,
  currentUser,
  token,
  onNavigate,
}: KnowledgeRagViewProps) {
  const [serviceFilter, setServiceFilter] = useState<ServiceType | 'all'>('all');
  const [keyword, setKeyword] = useState('');
  const [docs, setDocs] = useState<KnowledgeDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [ragQuestion, setRagQuestion] = useState('');
  const [ragResult, setRagResult] = useState<RagQueryResponse | null>(null);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState('');

  const loadApprovedDocs = async () => {
    setLoadingDocs(true);
    try {
      const res = await api.getKnowledge(token, {
        serviceType: serviceFilter,
        q: keyword,
      });
      setDocs(res.documents);
    } catch {
      setDocs([]);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    loadApprovedDocs();
  }, [token, currentUser?.id, serviceFilter]);

  const handleAskRag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ragQuestion.trim()) return;
    setRagLoading(true);
    setRagError('');
    setRagResult(null);
    try {
      const res = await api.queryRag(token, ragQuestion.trim(), serviceFilter);
      setRagResult(res);
    } catch (err: unknown) {
      setRagError(
        err instanceof Error ? err.message : 'ไม่สามารถสืบค้นคำตอบจากผู้ช่วยความรู้ได้'
      );
    } finally {
      setRagLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#882020]">
          คลังความรู้และระบบสืบค้นอ้างอิงเอกสารที่ผ่านการอนุมัติ (RAG)
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A4A]">
          ค้นหาความรู้ OTOP กาฬสินธุ์ พร้อมอ้างอิงแหล่งที่มาและวันที่
        </h1>
        <p className="text-sm text-[#3D4A61]">
          ระบบกรองเอกสารตามสิทธิ์ ({currentUser?.roleLabelTh || 'ประชาชนทั่วไป'})
          และขอบเขตพื้นที่ก่อนสืบค้นเสมอ มองข้อความในเอกสารเป็นข้อมูลอ้างอิงไม่ใช่คำสั่ง
          และไม่แต่งเงื่อนไขทุนหรือรับรองผลมาตรฐานแทนหน่วยงานที่มีอำนาจ
        </p>
      </div>

      {/* Grounded RAG Q&A Box */}
      <section className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]">
          <ShieldCheck className="w-4 h-4 text-[#B84A24]" />
          <span>สอบถามผู้ช่วยความรู้ (ตอบเฉพาะจากเอกสารที่ผ่านการอนุมัติในขอบเขตสิทธิ์ของท่าน)</span>
        </div>

        <form onSubmit={handleAskRag} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              aria-label="ขอบเขตกลุ่มบริการ"
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value as ServiceType | 'all')}
              className="px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            >
              <option value="all">ทุกกลุ่มบริการ (4 ด้าน)</option>
              <option value="knowledge_product">01. พัฒนาผลิตภัณฑ์</option>
              <option value="standards_certification">02. มาตรฐานและการรับรอง</option>
              <option value="benefits_funding">03. สิทธิประโยชน์และแหล่งทุน</option>
              <option value="marketing_pr">04. การตลาดและประชาสัมพันธ์</option>
            </select>
            <input
              type="text"
              value={ragQuestion}
              onChange={(e) => setRagQuestion(e.target.value)}
              placeholder="เช่น เตรียมเอกสารอะไรบ้างก่อนขอตรวจความพร้อม มผช. หรือ อย.?"
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            />
            <button
              type="submit"
              disabled={ragLoading || ragQuestion.trim().length < 3}
              className="px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ragLoading ? 'กำลังค้นคืนข้อมูล...' : 'สืบค้นคำตอบ'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-[#646D7A]">ตัวอย่างคำถาม:</span>
            <button
              type="button"
              onClick={() =>
                setRagQuestion('ระบบนี้รับรองผล อย. หรือ มผช. แทนหน่วยงานอนุญาตได้หรือไม่?')
              }
              className="text-[#1B2A4A] underline hover:text-[#B84A24] cursor-pointer"
            >
              ตรวจความพร้อม อย./มผช. รับรองผลแทนได้หรือไม่
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setRagQuestion('การออกแบบบรรจุภัณฑ์ OTOP ควรระบุข้อมูลใดบ้าง?')}
              className="text-[#1B2A4A] underline hover:text-[#B84A24] cursor-pointer"
            >
              หลักการบรรจุภัณฑ์ OTOP
            </button>
          </div>
        </form>

        {ragError && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
          >
            {ragError}
          </div>
        )}

        {ragResult && (
          <div className="p-5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#646D7A]">
              <span>
                สถานะหลักฐาน:{' '}
                <strong className={ragResult.grounded ? 'text-[#1B2A4A]' : 'text-[#882020]'}>
                  {ragResult.grounded
                    ? 'อ้างอิงจากเอกสารอนุมัติแล้ว'
                    : 'ไม่พบหลักฐานยืนยันเพียงพอ'}
                </strong>
              </span>
              <span className="font-mono tabular-nums">
                เอกสารที่ผ่านสิทธิ์: {ragResult.filteredDocCount} ฉบับ
              </span>
            </div>

            <p className="text-sm sm:text-base text-[#1B2A4A] leading-relaxed">
              {ragResult.answerTh}
            </p>

            {ragResult.missingEvidenceNotice && (
              <p className="text-xs text-[#882020]">
                หมายเหตุ: {ragResult.missingEvidenceNotice}
              </p>
            )}

            {ragResult.citations.length > 0 && (
              <div className="pt-3 border-t border-[#DFD3C3] space-y-2">
                <p className="text-xs font-semibold text-[#1B2A4A]">เอกสารอ้างอิง:</p>
                <ul className="space-y-1.5 text-xs text-[#3D4A61]">
                  {ragResult.citations.map((c) => (
                    <li key={c.docId}>
                      <strong>{c.title}</strong> · {c.sourceName} · วันที่มีผล{' '}
                      <span className="font-mono">{c.effectiveDate}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Deterministic Approved Knowledge Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#1B2A4A] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#B84A24]" />
            เอกสารความรู้ที่ผ่านการอนุมัติในสิทธิ์ของท่าน ({docs.length} ฉบับ)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadApprovedDocs();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="ค้นคำสำคัญในเอกสาร..."
              className="px-3 py-1.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-xs font-medium cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              ค้นหา
            </button>
          </form>
        </div>

        {loadingDocs ? (
          <p className="text-sm text-[#646D7A]">กำลังโหลดเอกสาร...</p>
        ) : docs.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#FFFDF9] border border-[#DFD3C3] text-sm text-[#646D7A]">
            ไม่พบเอกสารความรู้ที่ผ่านการอนุมัติตามเงื่อนไขและสิทธิ์ของท่าน
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {docs.map((doc) => (
              <article
                key={doc.id}
                className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#646D7A]">
                  <span>{meta?.services[doc.serviceType]?.shortTitleTh || doc.serviceType}</span>
                  <span aria-hidden="true">·</span>
                  <span>สิทธิ์: {doc.accessLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">มีผล {doc.effectiveDate}</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#1B2A4A]">{doc.title}</h3>
                <p className="text-sm text-[#3D4A61] leading-relaxed">{doc.content}</p>
                <p className="text-xs text-[#646D7A] pt-1 border-t border-[#DFD3C3]/60">
                  ที่มา: {doc.sourceName}
                  {doc.approvedByName ? ` · อนุมัติโดย ${doc.approvedByName}` : ''}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Approved Knowledge Highlights (Moved from Landing) */}
      {publicDocs.length > 0 && (
        <section className="space-y-5 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#882020]">คลังความรู้ที่ผ่านการอนุมัติ</p>
              <h2 className="font-display text-2xl font-bold text-[#1B2A4A] mt-1">
                ข่าวสารและคู่มือแนะนำสำหรับผู้ประกอบการ
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {publicDocs.slice(0, 2).map((doc) => (
              <article
                key={doc.id}
                className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#646D7A]">
                  <span>{meta?.services[doc.serviceType]?.shortTitleTh || doc.serviceType}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">มีผล {doc.effectiveDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>อนุมัติแล้ว</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#1B2A4A] leading-snug">
                  {doc.title}
                </h3>
                <p className="text-sm text-[#3D4A61] leading-relaxed">{doc.summary}</p>
                <p className="text-xs text-[#646D7A] pt-1">แหล่งที่มา: {doc.sourceName}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Verified Contact Channels & Blueprint Link (Moved from Landing) */}
      <section>
        <div className="bg-[#1B2A4A] text-[#FAF6EE] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold">
              {meta?.officialContactNotice.officeName ||
                'สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์ (OTOP One Stop Service)'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#FAF6EE]/85 pt-2">
              <p>
                ที่ตั้งจุดบริการ:{' '}
                {meta?.officialContactNotice.addressStatus ||
                  'ศาลากลางจังหวัดกาฬสินธุ์ (หลังใหม่) ชั้น 3 ถนนเลี่ยงเมืองหัวคู ต.กาฬสินธุ์ อ.เมืองกาฬสินธุ์ จ.กาฬสินธุ์ 46000'}
              </p>
              <p>
                โทรศัพท์หน่วยงาน:{' '}
                {meta?.officialContactNotice.phoneStatus ||
                  '0-4381-1274 ต่อ 115 (โทรสาร 0-4381-1274)'}
              </p>
              <p>อีเมลทางการ: {meta?.officialContactNotice.emailStatus || 'cddkalasin@gmail.com'}</p>
              <p>
                เวลาทำการและ SLA:{' '}
                {meta?.officialContactNotice.officeHoursStatus ||
                  'วันจันทร์–ศุกร์ 08.30–16.30 น. (เกณฑ์ SLA รอยืนยัน)'}
              </p>
            </div>
            <p className="text-xs text-[#E6D7C3] pt-2">
              ข้อมูลติดต่อหน่วยงานอ้างอิงจากสำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์ สำหรับการให้บริการคำปรึกษา OTOP One Stop Service
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
            <button
              type="button"
              onClick={() => onNavigate('blueprint')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9932E] hover:bg-[#B48224] text-[#1B2A4A] font-semibold text-sm transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              ดูพิมพ์เขียวระบบ, Wireframe & Schema
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
