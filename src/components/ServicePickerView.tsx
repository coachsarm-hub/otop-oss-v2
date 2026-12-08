import { ArrowRight, FilePlus2, MessageSquare, Search, ShieldAlert } from 'lucide-react';
import type { MetaResponse } from '../lib/api';
import type { ServiceType } from '../types/otop';
import type { AppRoute } from './TopNav';

interface ServicePickerViewProps {
  meta: MetaResponse | null;
  onStartServiceChat: (serviceType: ServiceType) => void;
  onSelectServiceRequest: (serviceType: ServiceType) => void;
  onNavigate: (route: AppRoute) => void;
}

const SERVICE_ORDER: ServiceType[] = [
  'knowledge_product',
  'standards_certification',
  'benefits_funding',
  'marketing_pr',
];

export function ServicePickerView({
  meta,
  onStartServiceChat,
  onSelectServiceRequest,
  onNavigate,
}: ServicePickerViewProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-5 sm:p-6 space-y-2">
        <p className="text-xs font-medium text-[#882020]">บริการ 4 ด้านหลัก OTOP กาฬสินธุ์</p>
        <h1 className="font-display text-2xl font-bold text-[#1B2A4A]">
          เลือกบริการที่ต้องการรับคำปรึกษาหรือยื่นคำขอ
        </h1>
        <p className="text-sm text-[#3D4A61] leading-relaxed">
          เลือกด้านบริการเพื่อพูดคุยกับแชทบอตให้คำปรึกษา หรือส่งแบบฟอร์มคำขอรับบริการถึงเจ้าหน้าที่
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SERVICE_ORDER.map((svcKey, idx) => {
          const svc = meta?.services[svcKey];
          if (!svc) return null;
          return (
            <div
              key={svcKey}
              className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="text-xs font-mono font-semibold text-[#A67721]">
                  ด้านที่ 0{idx + 1}
                </div>
                <h2 className="font-display text-lg font-bold text-[#1B2A4A]">{svc.titleTh}</h2>
                <p className="text-sm text-[#3D4A61] leading-relaxed">{svc.summaryTh}</p>
                {svc.disclaimerTh && (
                  <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] flex items-start gap-2 text-xs text-[#882020]">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{svc.disclaimerTh}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#DFD3C3]/70 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onStartServiceChat(svcKey)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  แชทปรึกษาด้านนี้
                </button>
                <button
                  type="button"
                  onClick={() => onSelectServiceRequest(svcKey)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4 shrink-0" />
                  ยื่นคำขอรับบริการ
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-[#FAF6EE] border border-[#DFD3C3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-base font-bold text-[#1B2A4A]">
            ส่งคำขอไว้แล้วและต้องการติดตามความคืบหน้า?
          </h2>
          <p className="text-xs text-[#646D7A]">
            ตรวจสอบสถานะทั้ง 9 ขั้นตอนด้วยรหัสคำขอ (เช่น KSN-2569-0001)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('track')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          ติดตามสถานะคำขอ
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
