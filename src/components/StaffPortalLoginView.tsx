import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import type { UserAccount } from '../types/otop';

export type StaffPortalKey = 'province' | 'editorial' | 'admin';

interface StaffPortalLoginViewProps {
  portalKey: StaffPortalKey;
  onAuthenticated: (token: string, user: UserAccount) => void;
  onExitPortal: () => void;
}

const PORTAL_META: Record<
  StaffPortalKey,
  {
    titleTh: string;
    subtitleTh: string;
    scopeNoteTh: string;
    urlPath: string;
  }
> = {
  province: {
    titleTh: 'พอร์ทัลเจ้าหน้าที่พัฒนาชุมชนจังหวัดและส่วนกลาง',
    subtitleTh: 'สำหรับเจ้าหน้าที่จังหวัดและเจ้าหน้าที่ส่วนกลางที่ได้รับมอบหมายสิทธิ์',
    scopeNoteTh: 'ตรวจสอบคำขอระดับจังหวัด อนุมัติเอกสารเผยแพร่เข้าคลัง RAG และกำกับดูแลภาพรวม',
    urlPath: '/staff/province',
  },
  editorial: {
    titleTh: 'พอร์ทัลผู้ดูแลเนื้อหาคลังความรู้ (Editorial)',
    subtitleTh: 'สำหรับผู้จัดทำและปรับปรุงฉบับร่างเอกสารความรู้ OTOP',
    scopeNoteTh: 'เข้าถึงเฉพาะส่วนจัดทำฉบับร่างเอกสาร (ไม่สามารถดูข้อมูลธุรกิจผู้ประกอบการหรืออนุมัติเผยแพร่เองได้)',
    urlPath: '/staff/editorial',
  },
  admin: {
    titleTh: 'พอร์ทัลผู้ดูแลระบบ (Admin / Super Admin)',
    subtitleTh: 'สำหรับผู้ดูแลระบบสารสนเทศและผู้ดูแลระบบสูงสุด 18 อำเภอ',
    scopeNoteTh: 'เข้าถึงแดชบอร์ดสถิติ 18 อำเภอ จัดการสิทธิ์บัญชี ตรวจสอบ Audit Log และโครงสร้าง Google Sheet',
    urlPath: '/admin/console',
  },
};

export function StaffPortalLoginView({
  portalKey,
  onAuthenticated,
  onExitPortal,
}: StaffPortalLoginViewProps) {
  const info = PORTAL_META[portalKey];
  const [officerInitialized, setOfficerInitialized] = useState(true);
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  // Intentionally empty by default: no pre-filled username and no role dropdown
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<{
    challengeId: string;
    displayName: string;
    roleLabelTh: string;
    sandboxCode?: string;
  } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Inject noindex meta while dedicated staff portal is active
    let metaTag = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const created = !metaTag;
    const prevContent = metaTag?.getAttribute('content') || '';
    if (!metaTag) {
      metaTag = document.createElement('meta');
      metaTag.name = 'robots';
      document.head.appendChild(metaTag);
    }
    metaTag.content = 'noindex, nofollow, noarchive';

    api
      .getOfficerBootstrapStatus()
      .then((res) => setOfficerInitialized(res.initialized))
      .catch(() => {});

    return () => {
      if (created && metaTag?.parentNode) {
        metaTag.parentNode.removeChild(metaTag);
      } else if (metaTag) {
        metaTag.content = prevContent;
      }
    };
  }, [portalKey]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await api.bootstrapOfficerPassword(bootstrapPassword);
      setOfficerInitialized(true);
      setPassword(bootstrapPassword);
      setBootstrapPassword('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถตั้งรหัสผ่านได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePortalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.createPortalChallenge(portalKey, {
        username: username.trim(),
        password,
      });
      setChallenge({
        challengeId: res.challengeId,
        displayName: res.displayName,
        roleLabelTh: res.roleLabelTh,
        sandboxCode: res.sandboxCode,
      });
      if (res.sandboxCode) setOtpInput(res.sandboxCode);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบพอร์ทัลได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.verifyChallenge(challenge.challengeId, otpInput);
      onAuthenticated(res.token, res.user);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'รหัสยืนยัน MFA ไม่ถูกต้อง');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EE] flex flex-col justify-center px-4 py-12">
      <div className="max-w-lg w-full mx-auto space-y-6">
        <button
          type="button"
          onClick={onExitPortal}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D4A61] hover:text-[#1B2A4A] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          กลับสู่หน้าหลักบริการสาธารณะ OTOP กาฬสินธุ์
        </button>

        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2 border-b border-[#DFD3C3] pb-4">
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#882020]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                พอร์ทัลเฉพาะสายงาน (noindex)
              </span>
              <span>{info.urlPath}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1B2A4A]">
              {info.titleTh}
            </h1>
            <p className="text-xs text-[#3D4A61] leading-relaxed">{info.subtitleTh}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] text-xs text-[#3D4A61] space-y-1">
            <div className="font-semibold text-[#1B2A4A] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#882020]" />
              <span>ขอบเขตสิทธิ์ของช่องทางนี้</span>
            </div>
            <p className="leading-relaxed">{info.scopeNoteTh}</p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-xs sm:text-sm text-[#882020]"
            >
              {errorMsg}
            </div>
          )}

          {!officerInitialized ? (
            <form
              onSubmit={handleBootstrap}
              className="p-4 rounded-xl bg-[#FAF6EE] border border-[#B84A24]/40 space-y-3"
            >
              <div className="text-sm font-semibold text-[#1B2A4A]">
                ตั้งรหัสผ่านเจ้าหน้าที่สำหรับโหมดพัฒนาครั้งแรก
              </div>
              <p className="text-xs text-[#3D4A61]">
                กรุณากำหนดรหัสผ่านอย่างน้อย 6 ตัวอักษร (ระบบแฮชด้วย scrypt บนเซิร์ฟเวอร์)
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={bootstrapPassword}
                  onChange={(e) => setBootstrapPassword(e.target.value)}
                  placeholder="รหัสผ่านอย่างน้อย 6 ตัวอักษร"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
                >
                  บันทึก
                </button>
              </div>
            </form>
          ) : !challenge ? (
            <form onSubmit={handlePortalLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="portal-username"
                  className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                >
                  ชื่อผู้ใช้งาน (Username)
                </label>
                <input
                  id="portal-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ระบุชื่อผู้ใช้งานที่ได้รับมอบหมาย"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
                />
              </div>

              <div>
                <label
                  htmlFor="portal-password"
                  className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                >
                  รหัสผ่าน
                </label>
                <input
                  id="portal-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'กำลังตรวจสอบสิทธิ์...' : 'ยืนยันเข้าสู่ระบบและรับรหัส MFA'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="p-4 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]">
                  <KeyRound className="w-4 h-4 text-[#B84A24]" />
                  <span>ยืนยันตัวตนขั้นที่ 2 (MFA)</span>
                </div>
                <p className="text-xs text-[#3D4A61]">
                  บัญชี: {challenge.displayName} ({challenge.roleLabelTh})
                </p>
                {challenge.sandboxCode && (
                  <p className="text-xs font-mono text-[#882020] pt-1">
                    รหัส MFA จำลองสำหรับโหมดพัฒนา: <strong>{challenge.sandboxCode}</strong>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="portal-otp"
                  className="block text-sm font-medium text-[#1B2A4A] mb-1.5"
                >
                  กรอกรหัสยืนยัน 6 หลัก
                </label>
                <input
                  id="portal-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] font-mono text-base tracking-widest text-[#1B2A4A]"
                />
              </div>

              <div className="flex justify-between items-center pt-1">
                <button
                  type="button"
                  onClick={() => setChallenge(null)}
                  className="text-xs text-[#3D4A61] hover:text-[#1B2A4A] underline cursor-pointer"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  disabled={submitting || otpInput.trim().length < 6}
                  className="px-5 py-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
