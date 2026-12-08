import { useEffect, useState } from 'react';
import { CheckCircle2, FilePlus2, Paperclip, ShieldAlert, Trash2 } from 'lucide-react';
import { api, type MetaResponse } from '../lib/api';
import type { Enterprise, ServiceRequest, ServiceType, UserAccount } from '../types/otop';

interface ServiceRequestViewProps {
  meta: MetaResponse | null;
  selectedService: ServiceType;
  onChangeService: (svc: ServiceType) => void;
  currentUser: UserAccount | null;
  token: string | null;
  onOpenAuth: () => void;
  onCreated: (req: ServiceRequest) => void;
}

const SERVICE_FIELDS: Record<
  ServiceType,
  Array<{ key: string; label: string; placeholder: string }>
> = {
  knowledge_product: [
    {
      key: 'productName',
      label: 'ชื่อผลิตภัณฑ์ที่ต้องการพัฒนา (ตัวอย่าง)',
      placeholder: 'เช่น ผ้าคลุมไหล่ไหมแพรวา / ข้าวฮางงอกแปรรูป',
    },
    {
      key: 'targetGoal',
      label: 'เป้าหมายการพัฒนาที่ต้องการปรึกษา',
      placeholder: 'เช่น ออกแบบบรรจุภัณฑ์ใหม่ เล่าเรื่องภูมิปัญญา หรือปรับสูตร',
    },
    {
      key: 'currentStage',
      label: 'สถานะสินค้าปัจจุบัน',
      placeholder: 'เช่น มีสินค้าต้นแบบแล้ว / จำหน่ายในชุมชนอยู่แล้ว',
    },
  ],
  standards_certification: [
    {
      key: 'targetStandard',
      label: 'มาตรฐานที่ต้องการเตรียมความพร้อม',
      placeholder: 'เช่น อย., มผช., ฮาลาล หรือ GAP (ตรวจความพร้อมเบื้องต้น)',
    },
    {
      key: 'productCategory',
      label: 'หมวดหมู่สินค้า',
      placeholder: 'เช่น อาหารแปรรูป เครื่องดื่ม สมุนไพร หรือหัตถกรรม',
    },
    {
      key: 'facilityReadiness',
      label: 'สภาพสถานที่ผลิตและฉลากที่มีอยู่',
      placeholder: 'ระบุข้อมูลสถานที่ผลิตเบื้องต้น (งดกรอกข้อมูลส่วนบุคคลเกินจำเป็น)',
    },
  ],
  benefits_funding: [
    {
      key: 'fundingObjective',
      label: 'วัตถุประสงค์การเตรียมข้อมูลขอรับการสนับสนุน',
      placeholder: 'เช่น ปรับปรุงเครื่องมือผลิต พัฒนาโรงเรือน หรือทุนหมุนเวียนกลุ่ม',
    },
    {
      key: 'groupType',
      label: 'รูปแบบการจดทะเบียนกิจการ',
      placeholder: 'เช่น กลุ่มผู้ผลิตชุมชน / วิสาหกิจชุมชน / OTOP รายเดี่ยว',
    },
    {
      key: 'accountingReady',
      label: 'ความพร้อมด้านบัญชีรายรับ-รายจ่าย',
      placeholder: 'เช่น มีสมุดบัญชีกลุ่มย้อนหลัง 6 เดือนแล้ว',
    },
  ],
  marketing_pr: [
    {
      key: 'channelInterest',
      label: 'ช่องทางการตลาดที่สนใจรับคำแนะนำ',
      placeholder: 'เช่น ช่องทางออนไลน์ e-Commerce งานแสดงสินค้า หรือสื่อประชาสัมพันธ์',
    },
    {
      key: 'readinessNote',
      label: 'ความพร้อมด้านภาพถ่ายและข้อมูลสินค้า',
      placeholder: 'เช่น มีรูปถ่ายสินค้าเบื้องต้น ต้องการแนวทางเขียนคำอธิบายสินค้า',
    },
    {
      key: 'ohkNote',
      label: 'หมายเหตุการแยกจากร้านค้า OHK Shop',
      placeholder: 'รับทราบว่าบริการนี้เป็นการให้คำปรึกษา ไม่ใช่ระบบสั่งซื้อ/ชำระเงินของ OHK Shop',
    },
  ],
};

export function ServiceRequestView({
  meta,
  selectedService,
  onChangeService,
  currentUser,
  token,
  onOpenAuth,
  onCreated,
}: ServiceRequestViewProps) {
  const [enterprises, setEnterprises] = useState<Enterprise[]>([]);
  const [loadingEnt, setLoadingEnt] = useState(false);
  const [enterpriseId, setEnterpriseId] = useState('');
  const [districtCode, setDistrictCode] = useState('4610');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formPayload, setFormPayload] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<
    Array<{ fileName: string; mimeType: string; sizeBytes: number }>
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdReq, setCreatedReq] = useState<ServiceRequest | null>(null);

  const isApplicant =
    Boolean(token && currentUser) &&
    (currentUser?.role === 'entrepreneur' ||
      (currentUser?.role === 'public' && currentUser?.applicantType === 'citizen'));

  useEffect(() => {
    if (!token || currentUser?.role !== 'entrepreneur') {
      setEnterprises([]);
      if (currentUser?.assignedDistrictCode) {
        setDistrictCode(currentUser.assignedDistrictCode);
      }
      return;
    }
    setLoadingEnt(true);
    api
      .getMyEnterprises(token)
      .then((res) => {
        setEnterprises(res.enterprises);
        if (res.enterprises.length > 0) {
          setEnterpriseId(res.enterprises[0].id);
          setDistrictCode(res.enterprises[0].districtCode);
        }
      })
      .catch((err: unknown) => {
        setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลกิจการได้');
      })
      .finally(() => setLoadingEnt(false));
  }, [token, currentUser?.id, currentUser?.role]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const files = Array.from(e.target.files || []);
    const next: Array<{ fileName: string; mimeType: string; sizeBytes: number }> = [];
    for (const file of files) {
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        setErrorMsg(`ไฟล์ "${file.name}" ไม่รองรับ (อนุญาตเฉพาะ PDF, JPG, PNG)`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg(`ไฟล์ "${file.name}" มีขนาดเกิน 5 MB`);
        continue;
      }
      next.push({ fileName: file.name, mimeType: file.type, sizeBytes: file.size });
    }
    setAttachments((prev) => [...prev, ...next].slice(0, 5));
    e.target.value = '';
  };

  const handleSubmit = async (asDraft: boolean) => {
    if (!isApplicant || !token) {
      onOpenAuth();
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.createRequest(token, {
        serviceType: selectedService,
        enterpriseId,
        districtCode,
        title,
        description,
        asDraft,
        formPayload,
        attachments,
      });
      setCreatedReq(res.request);
      setTitle('');
      setDescription('');
      setFormPayload({});
      setAttachments([]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกคำขอได้');
    } finally {
      setSubmitting(false);
    }
  };

  const activeServiceMeta = meta?.services[selectedService];
  const serviceOrder: ServiceType[] = [
    'knowledge_product',
    'standards_certification',
    'benefits_funding',
    'marketing_pr',
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#882020]">แบบฟอร์มรับบริการ 4 ประเภท</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A4A]">
          เลือกประเภทบริการและยื่นคำขอรับบริการ
        </h1>
        <p className="text-sm text-[#3D4A61]">
          ข้อมูลทั้งหมดในระบบต้นแบบนี้เป็นข้อมูลตัวอย่าง ห้ามกรอกเลขบัตรประชาชนหรือข้อมูลส่วนบุคคลจริงในขั้นพัฒนา
        </p>
      </div>

      {/* Segmented Service Type Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {serviceOrder.map((svcKey, idx) => {
          const svc = meta?.services[svcKey];
          const active = selectedService === svcKey;
          return (
            <button
              key={svcKey}
              type="button"
              onClick={() => {
                onChangeService(svcKey);
                setCreatedReq(null);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                  : 'bg-[#FFFDF9] text-[#1B2A4A] border-[#DFD3C3] hover:bg-[#FAF6EE]'
              }`}
            >
              <div
                className={`text-xs font-mono ${active ? 'text-[#C9932E]' : 'text-[#A67721]'}`}
              >
                0{idx + 1}.
              </div>
              <div className="font-display text-sm font-semibold mt-1">
                {svc?.titleTh || svcKey}
              </div>
            </button>
          );
        })}
      </div>

      {activeServiceMeta?.disclaimerTh && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FAF6EE] border border-[#882020]/30 text-sm text-[#882020]">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{activeServiceMeta.disclaimerTh}</span>
        </div>
      )}

      {createdReq && (
        <div className="p-5 rounded-xl bg-[#FFFDF9] border border-[#1B2A4A] space-y-3">
          <div className="flex items-center gap-2 text-[#1B2A4A] font-display font-bold text-lg">
            <CheckCircle2 className="w-5 h-5 text-[#B84A24]" />
            <span>บันทึกคำขอเรียบร้อยแล้ว</span>
          </div>
          <p className="text-sm text-[#3D4A61]">
            เลขที่ติดตามคำขอ:{' '}
            <span className="font-mono font-bold text-[#1B2A4A]">{createdReq.trackingCode}</span> ·
            สถานะปัจจุบัน: <strong>{createdReq.status}</strong> · {createdReq.slaLabel}
          </p>
          <button
            type="button"
            onClick={() => onCreated(createdReq)}
            className="px-4 py-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-medium cursor-pointer"
          >
            ไปที่หน้าติดตามสถานะคำขอนี้
          </button>
        </div>
      )}

      {/* Auth Gate for Open Applicants (Entrepreneur or Citizen) */}
      {!isApplicant ? (
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1B2A4A]">
            ยืนยันตัวตนผู้ขอใช้บริการก่อนยื่นคำขอ (เปิดให้ทุกคนเข้าใช้งานได้)
          </h2>
          <p className="text-sm text-[#3D4A61] leading-relaxed">
            ท่านสามารถลงทะเบียนเข้าใช้งานได้ทันที โดยเลือกเป็น <strong>ผู้ประกอบการ OTOP</strong>{' '}
            (กรอกเลขผู้ประกอบการ OTOP + ชื่อ-สกุล + เบอร์โทร) หรือ <strong>ประชาชนทั่วไป</strong>{' '}
            (กรอกชื่อ-สกุล + เบอร์โทร)
            {currentUser
              ? ` (ขณะนี้ท่านเข้าสู่ระบบในบทบาท "${currentUser.roleLabelTh}")`
              : ''}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
          >
            กรอกข้อมูลผู้ขอใช้บริการเพื่อเริ่มยื่นคำขอ
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(false);
          }}
          className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-5"
        >
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentUser?.role === 'entrepreneur' ? (
              <div>
                <label htmlFor="ent-select" className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
                  กิจการผู้ประกอบการ OTOP ที่ผูกกับบัญชี
                </label>
                <select
                  id="ent-select"
                  value={enterpriseId}
                  disabled={loadingEnt}
                  onChange={(e) => {
                    setEnterpriseId(e.target.value);
                    const found = enterprises.find((x) => x.id === e.target.value);
                    if (found) setDistrictCode(found.districtCode);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                >
                  {enterprises.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.nameTh} ({ent.registrationCode})
                      {!ent.verified ? ' · รอยืนยันทะเบียน' : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]">
                <div className="text-xs text-[#646D7A]">ผู้ขอรับบริการ (ประชาชนทั่วไป)</div>
                <div className="font-semibold mt-0.5">{currentUser?.displayName}</div>
                <div className="text-xs text-[#646D7A]">{currentUser?.phoneMasked}</div>
              </div>
            )}

            <div>
              <label htmlFor="dist-select" className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
                อำเภอที่รับผิดชอบ (18 อำเภอกาฬสินธุ์)
              </label>
              <select
                id="dist-select"
                value={districtCode}
                onChange={(e) => setDistrictCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
              >
                {meta?.districts.map((d) => (
                  <option key={d.code} value={d.code}>
                    อ.{d.nameTh} (รหัส {d.code} · รอยืนยัน)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="req-title" className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
              หัวข้อคำขอรับบริการ <span className="text-[#882020]">*</span>
            </label>
            <input
              id="req-title"
              type="text"
              required
              minLength={5}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`ระบุหัวข้อคำขอ (${activeServiceMeta?.shortTitleTh || ''})`}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            />
          </div>

          {/* Service-specific fields */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            {SERVICE_FIELDS[selectedService].map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`field-${field.key}`}
                  className="block text-xs font-semibold text-[#3D4A61] mb-1.5"
                >
                  {field.label}
                </label>
                <input
                  id={`field-${field.key}`}
                  type="text"
                  value={formPayload[field.key] || ''}
                  onChange={(e) =>
                    setFormPayload((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  placeholder={field.placeholder}
                  className="w-full px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                />
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="req-desc" className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
              รายละเอียดความต้องการและปัญหาที่พบ <span className="text-[#882020]">*</span>
            </label>
            <textarea
              id="req-desc"
              rows={4}
              required
              minLength={10}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="อธิบายรายละเอียดสินค้า ขั้นตอนที่ต้องการคำแนะนำ หรือเอกสารที่เตรียมไว้เบื้องต้น..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
            />
          </div>

          {/* Attachment Validation */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#1B2A4A]">
                เอกสารแนบประกอบคำขอ (ตรวจสอบชนิด PDF/JPG/PNG ขนาดไม่เกิน 5 MB)
              </span>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] hover:bg-[#F2EADF] text-xs font-medium text-[#1B2A4A] cursor-pointer">
                <Paperclip className="w-3.5 h-3.5" />
                เลือกไฟล์แนบ
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFilePick}
                  className="sr-only"
                />
              </label>
            </div>
            {attachments.length > 0 && (
              <ul className="divide-y divide-[#DFD3C3] border border-[#DFD3C3] rounded-lg bg-[#FAF6EE]">
                {attachments.map((att, idx) => (
                  <li
                    key={`${att.fileName}-${idx}`}
                    className="px-3.5 py-2 flex items-center justify-between text-xs text-[#3D4A61]"
                  >
                    <span className="truncate">
                      {att.fileName} · {(att.sizeBytes / 1024).toFixed(1)} KB
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`ลบไฟล์ ${att.fileName}`}
                      className="text-[#882020] hover:underline inline-flex items-center gap-1 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      ลบ
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-[#DFD3C3] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              className="px-4 py-2.5 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              บันทึกฉบับร่าง (Draft)
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              {submitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอรับบริการ'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
