import { useEffect, useState } from 'react';
import { KeyRound, LogOut, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { api, type MetaResponse } from '../lib/api';
import type { UserAccount, UserRole } from '../types/otop';

interface AuthModalProps {
  open: boolean;
  officerOnly?: boolean;
  onClose: () => void;
  meta: MetaResponse | null;
  currentUser: UserAccount | null;
  token: string | null;
  onAuthenticated: (token: string, user: UserAccount) => void;
  onLogout: () => void;
}

export function AuthModal({
  open,
  officerOnly = false,
  onClose,
  meta,
  currentUser,
  token,
  onAuthenticated,
  onLogout,
}: AuthModalProps) {
  const [authTab, setAuthTab] = useState<'applicant' | 'officer'>(
    officerOnly ? 'officer' : 'applicant'
  );

  // Applicant tab state (ผู้ประกอบการ OTOP vs ประชาชนทั่วไป)
  const [applicantType, setApplicantType] = useState<'entrepreneur' | 'citizen'>('entrepreneur');
  const [otopCode, setOtopCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [applicantDistrict, setApplicantDistrict] = useState('4610');
  const [pdpaConsent, setPdpaConsent] = useState(true);

  // District officer tab state (strictly limited to 18 district officers on public modal)
  const [officerInitialized, setOfficerInitialized] = useState<boolean>(true);
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  const [officerDistrict, setOfficerDistrict] = useState('4610');
  const [officerUsername, setOfficerUsername] = useState('officer.4610');
  const [officerPassword, setOfficerPassword] = useState('');
  const [officerDirectory, setOfficerDirectory] = useState<UserAccount[]>([]);

  // Shared OTP/MFA challenge state
  const [challenge, setChallenge] = useState<{
    challengeId: string;
    displayName: string;
    roleLabelTh: string;
    enterpriseStatusNote?: string;
    mfaRequired: boolean;
    sandboxCode?: string;
  } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setAuthTab(officerOnly ? 'officer' : 'applicant');
    setErrorMsg('');
    setChallenge(null);
    setOtpInput('');
    api
      .getOfficerBootstrapStatus()
      .then((res) => setOfficerInitialized(res.initialized))
      .catch(() => {});
    api
      .getOfficerDirectory()
      .then((res) => setOfficerDirectory(res.officers))
      .catch(() => {});
  }, [open, officerOnly]);

  if (!open) return null;

  const handleOfficerDistrictChange = (districtCode: string) => {
    setOfficerDistrict(districtCode);
    setErrorMsg('');
    const match = officerDirectory.find(
      (o) => o.role === 'district_officer' && o.assignedDistrictCode === districtCode
    );
    setOfficerUsername(match?.username || `officer.${districtCode}`);
  };

  const handleApplicantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.createApplicantChallenge({
        applicantType,
        otopCode: applicantType === 'entrepreneur' ? otopCode : undefined,
        fullName,
        phone,
        districtCode: applicantDistrict,
        pdpaConsent,
      });
      setChallenge({
        challengeId: res.challengeId,
        displayName: res.displayName,
        roleLabelTh: res.roleLabelTh,
        enterpriseStatusNote: res.enterpriseStatusNote,
        mfaRequired: res.mfaRequired,
        sandboxCode: res.sandboxCode,
      });
      if (res.sandboxCode) setOtpInput(res.sandboxCode);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเริ่มยืนยันตัวตนได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapOfficerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await api.bootstrapOfficerPassword(bootstrapPassword);
      setOfficerInitialized(true);
      setOfficerPassword(bootstrapPassword);
      setBootstrapPassword('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถตั้งรหัสผ่านได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfficerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.createOfficerChallenge({
        districtCode: officerDistrict,
        username: officerUsername,
        password: officerPassword,
      });
      if ((res as { directLogin?: boolean; token?: string; user?: UserAccount }).directLogin) {
        const direct = res as unknown as { token: string; user: UserAccount };
        onAuthenticated(direct.token, direct.user);
        return;
      }
      setChallenge({
        challengeId: res.challengeId,
        displayName: res.displayName,
        roleLabelTh: res.roleLabelTh,
        mfaRequired: res.mfaRequired,
        sandboxCode: res.sandboxCode,
      });
      if (res.sandboxCode) setOtpInput(res.sandboxCode);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบเจ้าหน้าที่ได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.verifyChallenge(challenge.challengeId, otpInput);
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'รหัสยืนยันตัวตนไม่ถูกต้อง');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await api.logout(token);
    } catch {
      // Clear local memory state regardless
    } finally {
      onLogout();
      setSubmitting(false);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B2A4A]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-xl bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFD3C3] bg-[#FAF6EE]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#882020]" />
            <h2 id="auth-modal-title" className="font-display text-lg font-semibold text-[#1B2A4A]">
              {officerOnly ? 'เข้าสู่ระบบเจ้าหน้าที่ประจำอำเภอ' : 'ยืนยันตัวตนและจัดการสิทธิ์การใช้งาน'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างยืนยันตัวตน"
            className="p-1.5 rounded-lg text-[#3D4A61] hover:bg-[#F2EADF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[84vh] overflow-y-auto">
          {currentUser && (
            <div className="p-4 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#646D7A]">กำลังใช้งานในชื่อ</p>
                <p className="font-semibold text-[#1B2A4A] mt-0.5">{currentUser.displayName}</p>
                <p className="text-xs text-[#3D4A61] mt-0.5">
                  บทบาท: {currentUser.roleLabelTh}
                  {currentUser.otopRegistrationCode
                    ? ` · เลข OTOP: ${currentUser.otopRegistrationCode}`
                    : ''}
                  {currentUser.assignedDistrictCode
                    ? ` · อำเภอ ${currentUser.assignedDistrictCode}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSignOut}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#882020] text-[#882020] hover:bg-[#882020]/5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                ออกจากระบบ
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
            >
              {errorMsg}
            </div>
          )}

          {!challenge ? (
            <>
              {/* Segmented Main Tabs: ผู้ขอใช้บริการ vs เจ้าหน้าที่ (ซ่อนเมื่อเปิดตรงเข้าสู่ระบบเจ้าหน้าที่) */}
              {!officerOnly && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F2EADF]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('applicant');
                      setErrorMsg('');
                    }}
                    className={`flex items-center justify-center gap-2 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                      authTab === 'applicant'
                        ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                        : 'text-[#3D4A61] hover:text-[#1B2A4A]'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    ผู้ขอใช้บริการ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('officer');
                      setErrorMsg('');
                    }}
                    className={`flex items-center justify-center gap-2 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                      authTab === 'officer'
                        ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                        : 'text-[#3D4A61] hover:text-[#1B2A4A]'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    เจ้าหน้าที่
                  </button>
                </div>
              )}

              {/* TAB 1: ผู้ขอใช้บริการ (เปิดให้ทุกคนใช้งานได้: ผู้ประกอบการ OTOP หรือ ประชาชนทั่วไป) */}
              {!officerOnly && authTab === 'applicant' && (
                <form onSubmit={handleApplicantSubmit} className="space-y-4">
                  <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-xs text-[#3D4A61]">
                    เปิดให้ผู้ขอใช้บริการทุกคนเข้าใช้งานได้ ทั้งผู้ประกอบการ OTOP และประชาชนทั่วไป
                    (ในโหมดพัฒนา กรุณาใช้ชื่อและเบอร์โทรสมมติเพื่อความปลอดภัยข้อมูล)
                  </div>

                  {/* Radio Selector: ผู้ประกอบการ OTOP vs ประชาชนทั่วไป */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer ${
                        applicantType === 'entrepreneur'
                          ? 'border-[#B84A24] bg-[#FAF6EE]'
                          : 'border-[#DFD3C3]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="applicantType"
                        checked={applicantType === 'entrepreneur'}
                        onChange={() => setApplicantType('entrepreneur')}
                        className="mt-1 accent-[#B84A24]"
                      />
                      <div>
                        <div className="text-sm font-semibold text-[#1B2A4A]">ผู้ประกอบการ OTOP</div>
                        <div className="text-xs text-[#646D7A]">กรอกเลขผู้ประกอบการ ชื่อ-สกุล และเบอร์โทร</div>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer ${
                        applicantType === 'citizen'
                          ? 'border-[#B84A24] bg-[#FAF6EE]'
                          : 'border-[#DFD3C3]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="applicantType"
                        checked={applicantType === 'citizen'}
                        onChange={() => setApplicantType('citizen')}
                        className="mt-1 accent-[#B84A24]"
                      />
                      <div>
                        <div className="text-sm font-semibold text-[#1B2A4A]">ประชาชนทั่วไป</div>
                        <div className="text-xs text-[#646D7A]">กรอกชื่อ-สกุล และเบอร์โทรเพื่อขอรับบริการ</div>
                      </div>
                    </label>
                  </div>

                  {applicantType === 'entrepreneur' && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="otop-code-input"
                          className="text-sm font-semibold text-[#1B2A4A]"
                        >
                          เลขผู้ประกอบการ OTOP <span className="text-[#882020]">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setOtopCode('SAMPLE-4610-001');
                            setFullName('ผู้ประกอบการตัวอย่าง (คำม่วง)');
                            setPhone('0800000001');
                            setApplicantDistrict('4610');
                          }}
                          className="text-xs text-[#B84A24] hover:underline cursor-pointer"
                        >
                          เติมข้อมูลตัวอย่าง
                        </button>
                      </div>
                      <input
                        id="otop-code-input"
                        type="text"
                        required
                        value={otopCode}
                        onChange={(e) => setOtopCode(e.target.value)}
                        placeholder="ระบุเลขทะเบียนผู้ประกอบการ OTOP (เช่น SAMPLE-4610-001)"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="applicant-fullname"
                        className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                      >
                        ชื่อ-สกุล ผู้ขอใช้บริการ <span className="text-[#882020]">*</span>
                      </label>
                      <input
                        id="applicant-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="เช่น นางสาวสมมติ ใจดี"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="applicant-phone"
                        className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                      >
                        เบอร์โทรศัพท์ <span className="text-[#882020]">*</span>
                      </label>
                      <input
                        id="applicant-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="เช่น 0800000000"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="applicant-district"
                      className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                    >
                      อำเภอที่ติดต่อรับบริการ (18 อำเภอกาฬสินธุ์)
                    </label>
                    <select
                      id="applicant-district"
                      value={applicantDistrict}
                      onChange={(e) => setApplicantDistrict(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                    >
                      {meta?.districts.map((d) => (
                        <option key={d.code} value={d.code}>
                          อ.{d.nameTh} (รหัส {d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#3D4A61] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdpaConsent}
                      onChange={(e) => setPdpaConsent(e.target.checked)}
                      className="mt-0.5 accent-[#B84A24]"
                    />
                    <span>
                      ยินยอมให้ใช้ข้อมูลเพื่อการประสานงานคำขอรับบริการ OTOP One Stop Service
                      จังหวัดกาฬสินธุ์ (ห้ามรวมรายการซ้ำจากชื่อหรือเบอร์โทรอัตโนมัติ)
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="text-xs text-[#3D4A61] hover:text-[#1B2A4A] underline cursor-pointer"
                    >
                      เข้าชมแบบผู้เยี่ยมชม (อ่านความรู้/เช็กเลขคำขอ)
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'กำลังส่งรหัส OTP...' : 'ยืนยันข้อมูลและขอรหัส OTP'}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: เจ้าหน้าที่ (เลือกอำเภอ + Login เข้าใช้งาน + MFA) */}
              {authTab === 'officer' && (
                <div className="space-y-4">
                  {!officerInitialized ? (
                    <form
                      onSubmit={handleBootstrapOfficerPassword}
                      className="p-4 rounded-xl bg-[#FAF6EE] border border-[#B84A24]/40 space-y-3"
                    >
                      <div className="text-sm font-semibold text-[#1B2A4A]">
                        ตั้งรหัสผ่านทดสอบสำหรับเจ้าหน้าที่ครั้งแรก (First-Run Setup)
                      </div>
                      <p className="text-xs text-[#3D4A61] leading-relaxed">
                        ระบบไม่นำรหัสผ่านเก่าจากไฟล์ต้นทางมาใช้ และไม่ฝังรหัสผ่านตายตัวในโค้ด
                        กรุณากำหนดรหัสผ่านสำหรับทดสอบโหมดพัฒนาอย่างน้อย 6 ตัวอักษร (ระบบจะแฮชด้วย scrypt บนเซิร์ฟเวอร์)
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={bootstrapPassword}
                          onChange={(e) => setBootstrapPassword(e.target.value)}
                          placeholder="กำหนดรหัสผ่านเจ้าหน้าที่ (อย่างน้อย 6 ตัวอักษร)"
                          className="flex-1 px-3 py-2 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
                        />
                        <button
                          type="submit"
                          disabled={submitting}
                          className="px-4 py-2 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-sm font-semibold shrink-0 cursor-pointer"
                        >
                          บันทึกรหัสผ่าน
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleOfficerSubmit} className="space-y-4">
                      <div className="p-3 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-xs text-[#3D4A61]">
                        ช่องทางนี้สำหรับ <strong>เจ้าหน้าที่ประจำอำเภอ (18 อำเภอ)</strong> เท่านั้น
                        กรุณาเลือกอำเภอที่ปฏิบัติงานและยืนยันตัวตนด้วย MFA
                      </div>

                      <div>
                        <label
                          htmlFor="officer-district-select"
                          className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                        >
                          เลือกอำเภอที่ปฏิบัติงาน (18 อำเภอ)
                        </label>
                        <select
                          id="officer-district-select"
                          value={officerDistrict}
                          onChange={(e) => handleOfficerDistrictChange(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                        >
                          {meta?.districts.map((d) => (
                            <option key={d.code} value={d.code}>
                              อ.{d.nameTh} (รหัส {d.code})
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-[#646D7A] mt-1">
                          บัญชีตัวอย่างประจำอำเภอ: officer.4610 (คำม่วง), officer.4601 (เมืองกาฬสินธุ์)
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="officer-username"
                            className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                          >
                            ชื่อผู้ใช้งาน (Username)
                          </label>
                          <input
                            id="officer-username"
                            type="text"
                            required
                            value={officerUsername}
                            onChange={(e) => setOfficerUsername(e.target.value)}
                            placeholder="เช่น officer.4610"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="officer-password"
                            className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                          >
                            รหัสผ่าน
                          </label>
                          <input
                            id="officer-password"
                            type="password"
                            required
                            value={officerPassword}
                            onChange={(e) => setOfficerPassword(e.target.value)}
                            placeholder="กรอกรหัสผ่านเจ้าหน้าที่"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="px-5 py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {submitting ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบเจ้าหน้าที่'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="p-4 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]">
                  <KeyRound className="w-4 h-4 text-[#B84A24]" />
                  <span>
                    {challenge.mfaRequired
                      ? 'ยืนยันตัวตนขั้นที่ 2 สำหรับเจ้าหน้าที่ (MFA)'
                      : 'ยืนยันรหัส OTP ผู้ขอใช้บริการ'}
                  </span>
                </div>
                <p className="text-xs text-[#3D4A61]">
                  ผู้ใช้งาน: {challenge.displayName} ({challenge.roleLabelTh})
                </p>
                {challenge.enterpriseStatusNote && (
                  <p className="text-xs text-[#1B2A4A]">{challenge.enterpriseStatusNote}</p>
                )}
                {challenge.sandboxCode && (
                  <p className="text-xs font-mono text-[#882020] pt-1">
                    รหัสยืนยันจำลองสำหรับโหมดพัฒนา: <strong>{challenge.sandboxCode}</strong>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="otp-input" className="block text-sm font-medium text-[#1B2A4A] mb-1.5">
                  กรอกรหัสยืนยัน 6 หลัก
                </label>
                <input
                  id="otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] font-mono text-base tracking-widest text-[#1B2A4A]"
                />
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setChallenge(null)}
                  className="text-sm text-[#3D4A61] hover:text-[#1B2A4A] underline cursor-pointer"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  disabled={submitting || otpInput.trim().length < 6}
                  className="px-5 py-2 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังตรวจสอบ...' : 'ยืนยันเข้าใช้งาน'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
