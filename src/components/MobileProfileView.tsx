import {
  FileText,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Smartphone,
  UserCircle,
  UserCog,
} from 'lucide-react';
import { api, type MetaResponse } from '../lib/api';
import type { UserAccount } from '../types/otop';
import { PWAInstallButton } from './PWAInstallBanner';
import type { AppRoute } from './TopNav';

interface MobileProfileViewProps {
  meta: MetaResponse | null;
  currentUser: UserAccount | null;
  token: string | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onNavigate: (route: AppRoute) => void;
  fontScale: 'normal' | 'large' | 'xlarge';
  onChangeFontScale: (scale: 'normal' | 'large' | 'xlarge') => void;
}

export function MobileProfileView({
  meta,
  currentUser,
  token,
  onOpenAuth,
  onLogout,
  onNavigate,
  fontScale,
  onChangeFontScale,
}: MobileProfileViewProps) {
  const districtName = currentUser?.assignedDistrictCode
    ? meta?.districts.find((d) => d.code === currentUser.assignedDistrictCode)?.nameTh
    : undefined;

  const isStaff =
    currentUser &&
    [
      'district_officer',
      'provincial_officer',
      'central_officer',
      'content_editor',
      'system_admin',
      'super_admin',
    ].includes(currentUser.role);

  const handleSignOut = async () => {
    try {
      await api.logout(token);
    } catch {
      // ignore
    } finally {
      onLogout();
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* User Identity Card */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#1B2A4A] text-[#FAF6EE] flex items-center justify-center shrink-0">
            <UserCircle className="w-7 h-7" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium text-[#882020]">บัญชีผู้ใช้งานปัจจุบัน</p>
            <h1 className="font-display text-xl font-bold text-[#1B2A4A] truncate">
              {currentUser ? currentUser.displayName : 'ผู้เยี่ยมชมทั่วไป (ยังไม่เข้าสู่ระบบ)'}
            </h1>
            <p className="text-xs text-[#3D4A61]">
              {currentUser ? (
                <>
                  บทบาท: <strong>{currentUser.roleLabelTh}</strong>
                  {districtName ? ` · อ.${districtName} (${currentUser.assignedDistrictCode})` : ''}
                  {currentUser.otopRegistrationCode
                    ? ` · เลข OTOP: ${currentUser.otopRegistrationCode}`
                    : ''}
                </>
              ) : (
                'ท่านสามารถยืนยันตัวตนผู้ประกอบการ ประชาชนทั่วไป หรือเจ้าหน้าที่ประจำอำเภอได้จากปุ่มด้านล่าง'
              )}
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-2.5">
          {currentUser ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#882020] text-[#882020] hover:bg-[#882020]/5 text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              ออกจากระบบ
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              เข้าสู่ระบบ / ยืนยันตัวตน
            </button>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-[#1B2A4A]">
          เมนูลัดสำหรับบัญชีของท่าน
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] text-left hover:border-[#B84A24] transition-colors cursor-pointer space-y-1"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]">
              <Search className="w-4 h-4 text-[#B84A24]" />
              <span>ติดตามสถานะคำขอ</span>
            </div>
            <p className="text-xs text-[#646D7A]">ดูความคืบหน้าคำขอทั้ง 9 ขั้นตอน</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('request')}
            className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] text-left hover:border-[#B84A24] transition-colors cursor-pointer space-y-1"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]">
              <FileText className="w-4 h-4 text-[#B84A24]" />
              <span>แบบฟอร์มยื่นคำขอ</span>
            </div>
            <p className="text-xs text-[#646D7A]">ส่งคำขอรับคำปรึกษาพร้อมเอกสารแนบ</p>
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={() => onNavigate('workbench')}
              className="p-3.5 rounded-xl bg-[#1B2A4A] text-[#FFFDF9] text-left sm:col-span-2 cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <UserCog className="w-4 h-4 text-[#E6D7C3]" />
                <span>เปิดพื้นที่ปฏิบัติงานเจ้าหน้าที่ / แดชบอร์ด</span>
              </div>
              <p className="text-xs text-[#FAF6EE]/80">
                จัดการคิวคำขอในเขตพื้นที่รับผิดชอบและรายงานสถิติ
              </p>
            </button>
          )}
        </div>
      </div>

      {/* PWA Install Card */}
      <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#1B2A4A]">
          <Smartphone className="w-5 h-5 text-[#B84A24]" />
          <h2 className="font-display text-base font-bold">ติดตั้งเป็นแอปบนหน้าจอมือถือ (PWA)</h2>
        </div>
        <p className="text-xs text-[#3D4A61] leading-relaxed">
          เพิ่มไอคอน <strong>ศูนย์ OTOP กาฬสินธุ์</strong> ลงบนหน้าจอหลักมือถือ เพื่อเปิดใช้งานแบบเต็มหน้าจอได้ทันที
        </p>
        <PWAInstallButton />
      </div>

      {/* Accessibility & Security Notice */}
      <div className="bg-[#FAF6EE] border border-[#DFD3C3] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs font-semibold text-[#1B2A4A]">ปรับขนาดตัวอักษร</span>
          <div className="flex items-center gap-1.5">
            {(['normal', 'large', 'xlarge'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onChangeFontScale(sz)}
                className={`px-3 py-1 rounded border text-xs cursor-pointer ${
                  fontScale === sz
                    ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                    : 'bg-[#FFFDF9] text-[#3D4A61] border-[#DFD3C3]'
                }`}
              >
                {sz === 'normal' ? 'ปกติ' : sz === 'large' ? 'ใหญ่' : 'ใหญ่พิเศษ'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-start gap-2 pt-2 border-t border-[#DFD3C3] text-xs text-[#646D7A] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#882020] shrink-0 mt-0.5" />
          <span>
            ระบบเก็บสิทธิ์การเข้าใช้งานไว้ในหน่วยความจำชั่วคราวเท่านั้น (ไม่บันทึกโทเค็นลง LocalStorage)
            เพื่อความปลอดภัยหากใช้งานจากอุปกรณ์สาธารณะ
          </span>
        </div>
      </div>
    </div>
  );
}
