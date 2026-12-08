import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api, type MetaResponse, type OtopLookupResponse } from '../lib/api';
import type {
  OtopProduct,
  OtopProductCategory,
  ServiceType,
  UserAccount,
} from '../types/otop';
import type { AppRoute } from './TopNav';
import { KalasinCulturalMark, KalasinPhraeWaDivider } from './KalasinEmblem';
import { PWAInstallButton } from './PWAInstallBanner';

export interface ActiveChatContext {
  serviceCategory: ServiceType;
  districtCode: string;
  districtNameTh: string;
  otopCode?: string;
  enterpriseNameTh?: string;
  assistedTargetType?: 'entrepreneur' | 'citizen';
  contactName?: string;
  phone?: string;
}

interface LandingPageProps {
  meta: MetaResponse | null;
  currentUser: UserAccount | null;
  token: string | null;
  onNavigate: (route: AppRoute) => void;
  onOpenAuth: () => void;
  onOpenOfficerAuth?: () => void;
  onStartDirectChat: (
    newToken: string,
    user: UserAccount,
    context: ActiveChatContext
  ) => void;
  onOfficerStartChat: (context: ActiveChatContext) => void;
  fontScale: 'normal' | 'large' | 'xlarge';
  onChangeFontScale: (scale: 'normal' | 'large' | 'xlarge') => void;
}

const HERO_IMG = '/assets/aistudio/2569_10_45_59_8259e25b.png';

function ResilientImage({
  src,
  alt,
  aspectClass,
  fallbackTitle,
  className = 'rounded-xl border border-[#DFD3C3]',
}: {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-gradient-to-br from-[#F2EADF] via-[#FAF6EE] to-[#E6D7C3] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <KalasinCulturalMark className="w-12 h-12 mb-3" />
        <p className="font-display text-sm font-semibold text-[#1B2A4A]">{fallbackTitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${aspectClass} w-full object-cover ${className}`}
    />
  );
}

export function LandingPage({
  meta,
  currentUser,
  token,
  onNavigate,
  onOpenAuth,
  onOpenOfficerAuth,
  onStartDirectChat,
  onOfficerStartChat,
  fontScale,
  onChangeFontScale,
}: LandingPageProps) {
  const [showDistricts, setShowDistricts] = useState(false);

  // OTOP Product Search state (5 categories across 18 districts, linking to https://ohk-shop.com/)
  const [productQuery, setProductQuery] = useState('');
  const [productDistrictFilter, setProductDistrictFilter] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('');
  const [productResults, setProductResults] = useState<OtopProduct[]>([]);
  const [productCategories, setProductCategories] = useState<OtopProductCategory[]>([
    'อาหาร',
    'เครื่องดื่ม',
    'ผ้าและเครื่องแต่งกาย',
    'ของใช้ ของตกแต่ง ของที่ระลึก',
    'สมุนไพรที่ไม่ใช่อาหาร',
  ]);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState('');
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<OtopProduct | null>(null);

  useEffect(() => {
    void api
      .searchOtopProducts()
      .then((res) => {
        setProductResults(res.products);
        if (res.categories.length > 0) {
          setProductCategories(res.categories);
        }
      })
      .catch(() => {});
  }, []);

  // 3-Path Entry Gate state
  const [entryPath, setEntryPath] = useState<'entrepreneur' | 'citizen' | 'officer'>('entrepreneur');
  const [otopCode, setOtopCode] = useState('');
  const [lookupResult, setLookupResult] = useState<OtopLookupResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [districtCode, setDistrictCode] = useState('4610');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [pdpaConsent, setPdpaConsent] = useState(false);
  const [notRobotChecked, setNotRobotChecked] = useState(false);
  const [humanChallenge, setHumanChallenge] = useState<{
    challengeId: string;
    questionTh: string;
  } | null>(null);
  const [humanAnswer, setHumanAnswer] = useState('');
  const [gateError, setGateError] = useState('');
  const [gateSubmitting, setGateSubmitting] = useState(false);

  // Officer assistance state (Path 3 when logged in as officer)
  const [officerTargetType, setOfficerTargetType] = useState<'entrepreneur' | 'citizen'>(
    'entrepreneur'
  );
  const [officerEnterprises, setOfficerEnterprises] = useState<
    Array<{
      id: string;
      registrationCode: string;
      nameTh: string;
      districtCode: string;
      districtNameTh: string;
      category: string;
      verified: boolean;
    }>
  >([]);
  const [selectedOfficerEntCode, setSelectedOfficerEntCode] = useState('');
  const [officerCitizenName, setOfficerCitizenName] = useState('');
  const [officerCitizenPhone, setOfficerCitizenPhone] = useState('');
  const [officerCitizenDistrict, setOfficerCitizenDistrict] = useState('4610');

  const isStaffOfficer =
    currentUser &&
    ['district_officer', 'provincial_officer', 'central_officer'].includes(currentUser.role);
  const isAdminUser =
    currentUser && ['super_admin', 'system_admin'].includes(currentUser.role);

  useEffect(() => {
    if (!token || !isStaffOfficer) {
      setOfficerEnterprises([]);
      return;
    }
    api
      .getOfficerEnterprises(token)
      .then((res) => {
        setOfficerEnterprises(res.enterprises);
        if (res.enterprises.length > 0) {
          setSelectedOfficerEntCode(res.enterprises[0].registrationCode);
        }
        if (currentUser?.assignedDistrictCode) {
          setOfficerCitizenDistrict(currentUser.assignedDistrictCode);
        }
      })
      .catch(() => {});
  }, [token, currentUser?.id, isStaffOfficer]);

  const loadHumanChallenge = async () => {
    try {
      const ch = await api.getHumanChallenge();
      setHumanChallenge(ch);
      setHumanAnswer('');
    } catch {
      setGateError('ไม่สามารถโหลดคำถามยืนยันตัวตนมนุษย์ได้ กรุณาลองใหม่');
    }
  };

  const handleToggleNotRobot = async (checked: boolean) => {
    setNotRobotChecked(checked);
    setGateError('');
    if (checked) {
      await loadHumanChallenge();
    } else {
      setHumanChallenge(null);
      setHumanAnswer('');
    }
  };

  const handleLookupOtop = async (codeOverride?: string) => {
    const clean = (codeOverride ?? otopCode).trim();
    if (clean.length < 4) {
      setLookupResult(null);
      return;
    }
    setLookupLoading(true);
    setGateError('');
    try {
      const res = await api.lookupOtop(clean);
      setLookupResult(res);
      if (res.found && res.districtCode) {
        setDistrictCode(res.districtCode);
      }
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'ไม่สามารถค้นหาเลขผู้ประกอบการได้');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleDirectGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError('');
    if (!pdpaConsent) {
      setGateError('กรุณาติ๊กยืนยันการให้ข้อมูลและการเก็บข้อมูล (PDPA) ก่อนเข้าใช้บริการ');
      return;
    }
    if (!notRobotChecked || !humanChallenge) {
      setGateError('กรุณาติ๊กช่อง "ไม่ใช่หุ่นยนต์" และตอบคำถามยืนยันก่อนเข้าใช้บริการ');
      return;
    }

    setGateSubmitting(true);
    try {
      let effectiveDistrict = districtCode;
      if (entryPath === 'entrepreneur') {
        const cleanCode = otopCode.trim().toUpperCase();
        if (cleanCode.length < 4) {
          setGateError('กรุณากรอกเลขผู้ประกอบการ OTOP และกด "ตรวจสอบเลขผู้ประกอบการ"');
          setGateSubmitting(false);
          return;
        }
        let verifiedLookup = lookupResult;
        if (!verifiedLookup || verifiedLookup.otopCode !== cleanCode) {
          verifiedLookup = await api.lookupOtop(cleanCode);
          setLookupResult(verifiedLookup);
          if (verifiedLookup.found && verifiedLookup.districtCode) {
            setDistrictCode(verifiedLookup.districtCode);
          }
        }
        if (!verifiedLookup.found || !verifiedLookup.districtCode) {
          setGateError(
            'ไม่พบเลขผู้ประกอบการ OTOP นี้ในระบบ กรุณาตรวจสอบเลขทะเบียนอีกครั้งหรือเลือกใช้บริการแบบ "ผู้ใช้ทั่วไป"'
          );
          setGateSubmitting(false);
          return;
        }
        effectiveDistrict = verifiedLookup.districtCode;
      }

      const res = await api.startDirectApplicantSession({
        applicantType: entryPath === 'citizen' ? 'citizen' : 'entrepreneur',
        otopCode: entryPath === 'entrepreneur' ? otopCode : undefined,
        fullName,
        phone: entryPath === 'citizen' ? phone : undefined,
        districtCode: effectiveDistrict,
        pdpaConsent,
        humanChallengeId: humanChallenge.challengeId,
        humanAnswer,
      });

      onStartDirectChat(res.token, res.user, {
        serviceCategory: 'knowledge_product',
        districtCode: res.user.assignedDistrictCode || effectiveDistrict,
        districtNameTh: res.districtNameTh,
        otopCode: res.user.otopRegistrationCode,
        enterpriseNameTh: res.enterpriseNameTh,
        contactName: fullName,
        phone: entryPath === 'citizen' ? phone : undefined,
      });
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'ไม่สามารถเริ่มการสนทนาได้');
      await loadHumanChallenge();
    } finally {
      setGateSubmitting(false);
    }
  };

  const handleOfficerLaunchChat = (e: React.FormEvent) => {
    e.preventDefault();
    setGateError('');
    if (!currentUser) {
      (onOpenOfficerAuth || onOpenAuth)();
      return;
    }
    if (officerTargetType === 'entrepreneur') {
      const ent = officerEnterprises.find((x) => x.registrationCode === selectedOfficerEntCode);
      if (!ent) {
        setGateError('กรุณาเลือกผู้ประกอบการในเขตพื้นที่รับผิดชอบ');
        return;
      }
      onOfficerStartChat({
        serviceCategory: 'knowledge_product',
        districtCode: ent.districtCode,
        districtNameTh: ent.districtNameTh,
        otopCode: ent.registrationCode,
        enterpriseNameTh: ent.nameTh,
        assistedTargetType: 'entrepreneur',
        contactName: ent.nameTh,
      });
    } else {
      const dist = meta?.districts.find((d) => d.code === officerCitizenDistrict);
      if (!officerCitizenName.trim() || !dist) {
        setGateError('กรุณากรอกชื่อประชาชนทั่วไปและเลือกอำเภอ');
        return;
      }
      onOfficerStartChat({
        serviceCategory: 'knowledge_product',
        districtCode: dist.code,
        districtNameTh: dist.nameTh,
        assistedTargetType: 'citizen',
        contactName: officerCitizenName.trim(),
        phone: officerCitizenPhone.trim(),
      });
    }
  };

  const runProductSearch = async (overrides?: {
    q?: string;
    districtCode?: string;
    category?: string;
  }) => {
    setProductLoading(true);
    setProductError('');
    try {
      const res = await api.searchOtopProducts({
        q: overrides?.q !== undefined ? overrides.q : productQuery,
        districtCode:
          overrides?.districtCode !== undefined ? overrides.districtCode : productDistrictFilter,
        category:
          overrides?.category !== undefined ? overrides.category : productCategoryFilter,
      });
      setProductResults(res.products);
      setShowAllProducts(false);
      if (res.categories.length > 0) {
        setProductCategories(res.categories);
      }
    } catch (err: unknown) {
      setProductError(err instanceof Error ? err.message : 'ไม่สามารถค้นหาสินค้า OTOP ได้');
    } finally {
      setProductLoading(false);
    }
  };

  const handleProductSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runProductSearch();
  };

  const handleJumpToProductSearch = () => {
    const el = document.getElementById('otop-product-search');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    void runProductSearch();
  };

  return (
    <div className="space-y-12 pb-12">
      {/* Utility & Accessibility Bar */}
      <div className="bg-[#F2EADF]/70 border-b border-[#DFD3C3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-end gap-3 text-xs text-[#3D4A61]">
          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton compact />
            <div className="flex items-center gap-2" role="group" aria-label="ปรับขนาดตัวอักษร">
              <span className="text-[#646D7A]">ขนาดอักษร:</span>
              {(['normal', 'large', 'xlarge'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeFontScale(sz)}
                  className={`px-2 py-0.5 rounded border text-xs transition-colors cursor-pointer ${
                    fontScale === sz
                      ? 'bg-[#1B2A4A] text-[#FFFDF9] border-[#1B2A4A]'
                      : 'bg-[#FFFDF9] text-[#3D4A61] border-[#DFD3C3] hover:bg-[#FAF6EE]'
                  }`}
                >
                  {sz === 'normal' ? 'ปกติ' : sz === 'large' ? 'ใหญ่' : 'ใหญ่พิเศษ'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section: Asymmetric Split with Clear Focal Anchor & Zero Text Over Image */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-6 sm:p-10">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#882020]">
                <span>สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์</span>
                <span aria-hidden="true">·</span>
                <span>ครอบคลุม 18 อำเภอ</span>
              </div>

              <h1
                className="font-display font-bold text-[#1B2A4A] leading-tight tracking-tight"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.85rem)', textWrap: 'balance' }}
              >
                ศูนย์บริการเบ็ดเสร็จ OTOP One Stop Service จังหวัดกาฬสินธุ์
              </h1>

              <p className="text-base sm:text-lg text-[#3D4A61] leading-relaxed max-w-2xl">
                เลือกช่องทางเข้าใช้บริการด้านล่างเพื่อเชื่อมต่อแชทบอตให้คำปรึกษาทั้ง 4 ด้าน
                สำหรับผู้ประกอบการ OTOP ประชาชนทั่วไป และเจ้าหน้าที่พัฒนาชุมชน 18 อำเภอ
              </p>
            </div>

            <div className="pt-8 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#entry-gate"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] font-semibold text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  เข้าใช้บริการ
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={handleJumpToProductSearch}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 font-semibold text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  ดูสินค้า OTOP
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            <ResilientImage
              src={HERO_IMG}
              alt="ผ้าไหมแพรวาจังหวัดกาฬสินธุ์ทอมือบนกี่ไม้ สื่อถึงภูมิปัญญาท้องถิ่น OTOP กาฬสินธุ์"
              aspectClass="aspect-[16/10] lg:h-full"
              fallbackTitle="อัตลักษณ์ผ้าไหมแพรวากาฬสินธุ์"
            />
            <p className="text-xs text-[#646D7A] px-1">
              ภาพอัตลักษณ์ภูมิปัญญาผ้าไหมแพรวากาฬสินธุ์ · จัดวางแยกส่วนข้อความเพื่อความชัดเจนในการอ่าน
            </p>
          </div>
        </div>
      </section>

      {/* 3-Path Entry Gate: ผู้ประกอบการ OTOP / ผู้ใช้ทั่วไป / เจ้าหน้าที่ */}
      <section id="entry-gate" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#DFD3C3] pb-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#882020]">
                ช่องทางเริ่มรับบริการ (3 ประเภทผู้ใช้งาน)
              </p>
              <h2 className="font-display text-2xl font-bold text-[#1B2A4A]">
                ยืนยันใช้บริการ OTOP One Stop Service
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F2EADF] w-full lg:w-auto">
              <button
                type="button"
                onClick={() => {
                  setEntryPath('entrepreneur');
                  setGateError('');
                }}
                className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  entryPath === 'entrepreneur'
                    ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                    : 'text-[#3D4A61] hover:text-[#1B2A4A]'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                ผู้ประกอบการ
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryPath('citizen');
                  setGateError('');
                }}
                className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  entryPath === 'citizen'
                    ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                    : 'text-[#3D4A61] hover:text-[#1B2A4A]'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                ผู้ใช้ทั่วไป
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryPath('officer');
                  setGateError('');
                }}
                className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  entryPath === 'officer'
                    ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm'
                    : 'text-[#3D4A61] hover:text-[#1B2A4A]'
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                เจ้าหน้าที่
              </button>
            </div>
          </div>

          {gateError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]"
            >
              {gateError}
            </div>
          )}

          {/* PATH 1 & PATH 2: ผู้ประกอบการ OTOP และ ผู้ใช้ทั่วไป */}
          {(entryPath === 'entrepreneur' || entryPath === 'citizen') && (
            <form onSubmit={handleDirectGateSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                {entryPath === 'entrepreneur' && (
                  <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-3">
                    <label
                      htmlFor="gate-otop-code"
                      className="block text-sm font-semibold text-[#1B2A4A]"
                    >
                      1. กรอกเลขผู้ประกอบการ OTOP
                    </label>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="gate-otop-code"
                        type="text"
                        required
                        value={otopCode}
                        onChange={(e) => {
                          setOtopCode(e.target.value);
                          setLookupResult(null);
                          setGateError('');
                        }}
                        placeholder="กรอกเลขทะเบียนผู้ประกอบการ OTOP"
                        className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] font-mono text-sm text-[#1B2A4A]"
                      />
                      <button
                        type="button"
                        disabled={lookupLoading || otopCode.trim().length < 4}
                        onClick={() => handleLookupOtop()}
                        className="px-4 py-2.5 rounded-lg border border-[#1B2A4A] bg-[#FFFDF9] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {lookupLoading ? 'กำลังตรวจสอบ...' : 'ตรวจสอบเลขผู้ประกอบการ'}
                      </button>
                    </div>

                    {lookupResult && (
                      <div className="pt-1">
                        {lookupResult.found ? (
                          <div className="p-3 rounded-lg bg-[#FFFDF9] border border-[#B84A24]/30 text-xs text-[#1B2A4A] flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#B84A24] shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <div>
                                ชื่อผู้ประกอบการ: <strong>{lookupResult.enterpriseNameTh}</strong>
                              </div>
                              <div>
                                อำเภอ: <strong>อ.{lookupResult.districtNameTh}</strong>{' '}
                                (รหัส {lookupResult.districtCode})
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-xs text-[#882020] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <span>
                              ไม่พบเลขผู้ประกอบการ OTOP นี้ในระบบ (อนุญาตเฉพาะผู้ประกอบการที่มีเลขทะเบียนในฐานข้อมูลเท่านั้น)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEntryPath('citizen');
                                setOtopCode('');
                                setLookupResult(null);
                                setGateError('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto"
                            >
                              <Users className="w-3.5 h-3.5" />
                              ไปใช้บริการ &quot;ผู้ใช้ทั่วไป&quot;
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="gate-district"
                      className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                    >
                      {entryPath === 'entrepreneur'
                        ? 'อำเภอของผู้ประกอบการ'
                        : '1. เลือกอำเภอที่ขอใช้บริการ (18 อำเภอ)'}
                    </label>
                    <select
                      id="gate-district"
                      value={
                        entryPath === 'entrepreneur' && !lookupResult?.found ? '' : districtCode
                      }
                      onChange={(e) => setDistrictCode(e.target.value)}
                      disabled={entryPath === 'entrepreneur'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A] disabled:opacity-85"
                    >
                      {entryPath === 'entrepreneur' && !lookupResult?.found && (
                        <option value="">รอตรวจสอบเลขผู้ประกอบการ</option>
                      )}
                      {meta?.districts.map((d) => (
                        <option key={d.code} value={d.code}>
                          อ.{d.nameTh} (รหัส {d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {entryPath === 'citizen' ? (
                    <div>
                      <label
                        htmlFor="gate-phone"
                        className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                      >
                        เบอร์โทรศัพท์ติดต่อ <span className="text-[#882020]">*</span>
                      </label>
                      <input
                        id="gate-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="กรอกเบอร์โทร 9–10 หลัก (ตัวอย่าง: 0800000001)"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="gate-fullname"
                        className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                      >
                        ชื่อ-สกุล ผู้ขอรับบริการ <span className="text-[#882020]">*</span>
                      </label>
                      <input
                        id="gate-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="กรอกชื่อ-สกุล ผู้ติดต่อรับบริการ"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                      />
                    </div>
                  )}
                </div>

                {entryPath === 'citizen' && (
                  <div>
                    <label
                      htmlFor="gate-fullname"
                      className="block text-sm font-semibold text-[#1B2A4A] mb-1"
                    >
                      ชื่อ-สกุล ผู้ขอรับบริการ <span className="text-[#882020]">*</span>
                    </label>
                    <input
                      id="gate-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="กรอกชื่อ-สกุล ผู้ติดต่อรับบริการ"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                    />
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between bg-[#FAF6EE] border border-[#DFD3C3] rounded-xl p-5 space-y-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#1B2A4A]">
                    <ShieldCheck className="w-4 h-4 text-[#882020]" />
                    <span>การตรวจสอบความปลอดภัยก่อนเข้าแชท</span>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#3D4A61] leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdpaConsent}
                      onChange={(e) => setPdpaConsent(e.target.checked)}
                      className="mt-0.5 accent-[#B84A24] w-4 h-4 shrink-0"
                    />
                    <span>
                      <strong>ยืนยันการให้ข้อมูลและการเก็บข้อมูล (PDPA):</strong>{' '}
                      {entryPath === 'entrepreneur'
                        ? 'ยินยอมให้จัดเก็บชื่อ-สกุล เลขผู้ประกอบการ อำเภอ และประวัติการรับคำปรึกษาเพื่อจัดทำสถิติการให้บริการจังหวัดกาฬสินธุ์'
                        : 'ยินยอมให้จัดเก็บชื่อ เบอร์โทร (ปกปิดบางส่วนในรายงาน) อำเภอ และประวัติการรับคำปรึกษาเพื่อจัดทำสถิติการให้บริการจังหวัดกาฬสินธุ์'}
                    </span>
                  </label>

                  <div className="p-3.5 rounded-lg bg-[#FFFDF9] border border-[#DFD3C3] space-y-2.5">
                    <label className="flex items-center gap-2.5 text-sm font-semibold text-[#1B2A4A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notRobotChecked}
                        onChange={(e) => handleToggleNotRobot(e.target.checked)}
                        className="accent-[#1B2A4A] w-4 h-4 shrink-0"
                      />
                      <Bot className="w-4 h-4 text-[#B84A24]" />
                      <span>ไม่ใช่หุ่นยนต์ (Human Verification)</span>
                    </label>

                    {notRobotChecked && humanChallenge && (
                      <div className="pt-2 border-t border-[#DFD3C3]/70 flex items-center gap-2">
                        <span className="text-xs font-medium text-[#3D4A61] whitespace-nowrap">
                          กรุณาตอบ: <strong className="font-mono text-[#1B2A4A]">{humanChallenge.questionTh}</strong>
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          value={humanAnswer}
                          onChange={(e) => setHumanAnswer(e.target.value)}
                          placeholder="คำตอบ"
                          aria-label="คำตอบยืนยันว่าไม่ใช่หุ่นยนต์"
                          className="w-24 px-2.5 py-1.5 rounded border border-[#DFD3C3] bg-[#FAF6EE] font-mono text-sm text-[#1B2A4A]"
                        />
                        <button
                          type="button"
                          onClick={loadHumanChallenge}
                          title="เปลี่ยนโจทย์ใหม่"
                          className="p-1.5 rounded border border-[#DFD3C3] text-[#3D4A61] hover:bg-[#FAF6EE] cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={gateSubmitting}
                  className="w-full py-3 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  {gateSubmitting ? 'กำลังเปิดห้องแชทบริการ...' : 'เข้าสู่แชทรับบริการ 4 ด้าน'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* PATH 3: เจ้าหน้าที่ (เลือกอำเภอ + Login -> เลือกผู้ประกอบการที่มีอยู่แล้ว หรือ ประชาชนทั่วไป) */}
          {entryPath === 'officer' && (
            <div className="space-y-4">
              {!currentUser || (!isStaffOfficer && !isAdminUser) ? (
                <div className="p-5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-[#1B2A4A]">
                      เข้าสู่ระบบสำหรับเจ้าหน้าที่พัฒนาชุมชน 18 อำเภอ / ผู้ดูแลระบบ
                    </h3>
                    <p className="text-xs text-[#3D4A61] leading-relaxed">
                      เลือกอำเภอที่ปฏิบัติงานและเข้าสู่ระบบด้วยรหัสเจ้าหน้าที่จากทะเบียน + MFA
                      จากนั้นสามารถเลือกผู้ประกอบการในระบบหรือประชาชนทั่วไปเพื่อให้บริการผ่านแชทบอตได้ทันที
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onOpenOfficerAuth ? onOpenOfficerAuth() : onOpenAuth())}
                    className="px-5 py-2.5 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    เลือกอำเภอและเข้าสู่ระบบเจ้าหน้าที่
                  </button>
                </div>
              ) : isAdminUser ? (
                <div className="p-5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#882020]">{currentUser.roleLabelTh}</p>
                    <h3 className="font-display text-lg font-bold text-[#1B2A4A]">
                      {currentUser.displayName}
                    </h3>
                    <p className="text-xs text-[#3D4A61]">
                      ท่านได้รับสิทธิ์เข้าถึงแดชบอร์ดสรุปผลการใช้บริการแยกตาม 18 อำเภอและตาราง Google Sheet
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('workbench')}
                    className="px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    เปิดแดชบอร์ด 18 อำเภอ
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleOfficerLaunchChat}
                  className="p-5 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFD3C3] pb-3">
                    <div>
                      <p className="text-xs text-[#882020] font-medium">
                        {currentUser.roleLabelTh}
                        {currentUser.assignedDistrictCode
                          ? ` · เขตอำเภอรหัส ${currentUser.assignedDistrictCode}`
                          : ''}
                      </p>
                      <h3 className="font-display text-base font-bold text-[#1B2A4A]">
                        {currentUser.displayName} — เลือกผู้ขอรับบริการเพื่อเริ่มแชท 4 ด้าน
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('workbench')}
                      className="text-xs font-semibold text-[#1B2A4A] underline cursor-pointer"
                    >
                      ไปหน้าแดชบอร์ด / คิวคำขอ →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-start gap-2.5 p-3.5 rounded-lg border cursor-pointer ${
                        officerTargetType === 'entrepreneur'
                          ? 'border-[#B84A24] bg-[#FFFDF9]'
                          : 'border-[#DFD3C3] bg-[#FFFDF9]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="officerTargetType"
                        checked={officerTargetType === 'entrepreneur'}
                        onChange={() => setOfficerTargetType('entrepreneur')}
                        className="mt-1 accent-[#B84A24]"
                      />
                      <div>
                        <div className="text-sm font-semibold text-[#1B2A4A]">
                          เลือกผู้ประกอบการที่มีอยู่แล้ว
                        </div>
                        <div className="text-xs text-[#646D7A]">
                          แสดงเฉพาะรายชื่อผู้ประกอบการในเขตพื้นที่ที่เจ้าหน้าที่รับผิดชอบ
                        </div>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-2.5 p-3.5 rounded-lg border cursor-pointer ${
                        officerTargetType === 'citizen'
                          ? 'border-[#B84A24] bg-[#FFFDF9]'
                          : 'border-[#DFD3C3] bg-[#FFFDF9]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="officerTargetType"
                        checked={officerTargetType === 'citizen'}
                        onChange={() => setOfficerTargetType('citizen')}
                        className="mt-1 accent-[#B84A24]"
                      />
                      <div>
                        <div className="text-sm font-semibold text-[#1B2A4A]">
                          ให้บริการประชาชนทั่วไป
                        </div>
                        <div className="text-xs text-[#646D7A]">
                          ระบุชื่อผู้ติดต่อเพื่อบันทึกสถิติการให้คำปรึกษาประจำอำเภอ
                        </div>
                      </div>
                    </label>
                  </div>

                  {officerTargetType === 'entrepreneur' ? (
                    <div>
                      <label className="block text-sm font-semibold text-[#1B2A4A] mb-1">
                        ผู้ประกอบการ OTOP ในความดูแล ({officerEnterprises.length} ราย)
                      </label>
                      <select
                        value={selectedOfficerEntCode}
                        onChange={(e) => setSelectedOfficerEntCode(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm text-[#1B2A4A]"
                      >
                        {officerEnterprises.map((ent) => (
                          <option key={ent.id} value={ent.registrationCode}>
                            [{ent.registrationCode}] {ent.nameTh} — อ.{ent.districtNameTh}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={officerCitizenName}
                        onChange={(e) => setOfficerCitizenName(e.target.value)}
                        placeholder="ชื่อ-สกุล ประชาชนทั่วไป"
                        className="px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm"
                      />
                      <input
                        type="tel"
                        value={officerCitizenPhone}
                        onChange={(e) => setOfficerCitizenPhone(e.target.value)}
                        placeholder="เบอร์โทร (ไม่บังคับ)"
                        className="px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] font-mono text-sm"
                      />
                      <select
                        value={officerCitizenDistrict}
                        onChange={(e) => setOfficerCitizenDistrict(e.target.value)}
                        disabled={currentUser.role === 'district_officer'}
                        className="px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FFFDF9] text-sm disabled:opacity-80"
                      >
                        {meta?.districts.map((d) => (
                          <option key={d.code} value={d.code}>
                            อ.{d.nameTh} ({d.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      เริ่มแชทรับบริการแทนผู้ขอใช้บริการ
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Full-Width Provincial Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5">
          <div>
            <p className="text-xs text-[#646D7A]">พื้นที่ให้บริการ</p>
            <p className="font-display text-xl font-bold text-[#1B2A4A] tabular-nums mt-0.5">
              18 อำเภอ
            </p>
            <button
              type="button"
              onClick={() => setShowDistricts((p) => !p)}
              className="text-xs text-[#B84A24] hover:underline mt-1 cursor-pointer"
            >
              {showDistricts ? 'ซ่อนรายชื่ออำเภอ' : 'ดูรายชื่อ 18 อำเภอ'}
            </button>
          </div>
          <div>
            <p className="text-xs text-[#646D7A]">กลุ่มงานบริการหลัก</p>
            <p className="font-display text-xl font-bold text-[#1B2A4A] tabular-nums mt-0.5">
              4 ด้าน
            </p>
            <p className="text-xs text-[#646D7A] mt-1">พัฒนาสินค้า · มาตรฐาน · ทุน · ตลาด</p>
          </div>
          <div>
            <p className="text-xs text-[#646D7A]">สถานะติดตามคำขอ</p>
            <p className="font-display text-xl font-bold text-[#1B2A4A] tabular-nums mt-0.5">
              9 สถานะ
            </p>
            <p className="text-xs text-[#646D7A] mt-1">บันทึกผู้ดำเนินการ เวลา และเหตุผล</p>
          </div>
          <div>
            <p className="text-xs text-[#646D7A]">เกณฑ์ระยะเวลา (SLA)</p>
            <p className="font-display text-base font-bold text-[#882020] mt-1">
              รอยืนยันจากจังหวัด
            </p>
            <p className="text-xs text-[#646D7A] mt-1">กำหนดหลังผู้รับผิดชอบยืนยันเท่านั้น</p>
          </div>
        </div>

        {showDistricts && meta && (
          <div className="mt-4 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#1B2A4A] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#B84A24]" />
                รายชื่อ 18 อำเภอ จังหวัดกาฬสินธุ์
              </h2>
              <span className="text-xs text-[#882020]">
                หมายเหตุ: รหัสอำเภออ้างอิงต้องให้ผู้รับผิดชอบจังหวัดยืนยันก่อนเปิดใช้งานจริง
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-sm">
              {meta.districts.map((d) => (
                <div
                  key={d.code}
                  className="px-3 py-2 rounded-lg bg-[#FAF6EE] border border-[#DFD3C3] text-[#1B2A4A]"
                >
                  <div className="font-medium">อ.{d.nameTh}</div>
                  <div className="text-[11px] font-mono text-[#646D7A] tabular-nums">
                    รหัส {d.code} (รอยืนยัน)
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <KalasinPhraeWaDivider />
      </div>

      {/* OTOP Product Search + Immediate Catalog Showcase */}
      <section
        id="otop-product-search"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Search & Filters */}
          <div className="lg:col-span-5 bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#882020]">
                ฐานข้อมูลผลิตภัณฑ์ชุมชน · 5 หมวด OTOP
              </p>
              <h2 className="font-display text-2xl font-bold text-[#1B2A4A]">
                ค้นหาสินค้า OTOP จังหวัดกาฬสินธุ์
              </h2>
              <p className="text-sm text-[#3D4A61] leading-relaxed">
                ค้นหาสินค้าเด่นจากผู้ประกอบการทั้ง 18 อำเภอ ครบ 5 หมวดหมู่ พร้อมเชื่อมต่อไปยังร้านค้าออนไลน์ ohk-shop.com
              </p>
            </div>

            <form onSubmit={handleProductSearchSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="landing-product-q" className="block text-xs font-medium text-[#3D4A61] mb-1">
                  คำค้นหา (ชื่อสินค้า หรือ กลุ่มผู้ผลิต)
                </label>
                <input
                  id="landing-product-q"
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="เช่น ผ้าไหมแพรวา, ข้าวฮาง, จักสาน, สมุนไพร"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-sm text-[#1B2A4A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  aria-label="กรองตามหมวดสินค้า OTOP"
                  value={productCategoryFilter}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setProductCategoryFilter(nextCat);
                    void runProductSearch({ category: nextCat });
                  }}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs sm:text-sm text-[#1B2A4A]"
                >
                  <option value="">ทุกหมวดสินค้า (5 หมวด)</option>
                  {productCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="กรองตามอำเภอ"
                  value={productDistrictFilter}
                  onChange={(e) => {
                    const nextDist = e.target.value;
                    setProductDistrictFilter(nextDist);
                    void runProductSearch({ districtCode: nextDist });
                  }}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DFD3C3] bg-[#FAF6EE] text-xs sm:text-sm text-[#1B2A4A]"
                >
                  <option value="">ทุกอำเภอ (18 อำเภอ)</option>
                  {meta?.districts.map((d) => (
                    <option key={d.code} value={d.code}>
                      อ.{d.nameTh}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={productLoading}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Search className="w-4 h-4" />
                  {productLoading ? 'กำลังค้นหา...' : 'ค้นหาสินค้า OTOP'}
                </button>
                <a
                  href="https://ohk-shop.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4" />
                  ช็อปสินค้า Oh-K Shop
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </form>

            {(productQuery || productCategoryFilter || productDistrictFilter) && (
              <div className="pt-2 border-t border-[#DFD3C3]/70 flex items-center justify-between text-xs text-[#646D7A]">
                <span>กำลังกรองข้อมูลสินค้าตามเงื่อนไขที่เลือก</span>
                <button
                  type="button"
                  onClick={() => {
                    setProductQuery('');
                    setProductDistrictFilter('');
                    setProductCategoryFilter('');
                    void runProductSearch({ q: '', districtCode: '', category: '' });
                  }}
                  className="font-semibold text-[#B84A24] hover:underline cursor-pointer"
                >
                  ล้างตัวกรอง
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Live Product Showcase & Search Results (Replaces Static Promo Cards) */}
          <div className="lg:col-span-7 bg-[#FAF6EE] border border-[#DFD3C3] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#882020]">
                  คัดสรรผลิตภัณฑ์ชุมชน · ข้อมูลตัวอย่างเพื่อการทดสอบ
                </p>
                <h3 className="font-display text-xl font-bold text-[#1B2A4A] mt-0.5">
                  สินค้า OTOP จังหวัดกาฬสินธุ์ ({productResults.length} รายการ)
                </h3>
              </div>

              {productResults.length > 2 && (
                <button
                  type="button"
                  onClick={() => setShowAllProducts((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#B84A24] hover:underline self-start sm:self-auto cursor-pointer"
                >
                  {showAllProducts
                    ? 'แสดงแบบย่อ (2 รายการ)'
                    : `ดูทั้งหมด (${productResults.length} รายการ)`}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick 5-Category Switcher Tabs */}
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="เลือกหมวดสินค้า OTOP">
              <button
                type="button"
                onClick={() => {
                  setProductCategoryFilter('');
                  void runProductSearch({ category: '' });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  productCategoryFilter === ''
                    ? 'bg-[#1B2A4A] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] text-[#3D4A61] border border-[#DFD3C3] hover:border-[#1B2A4A]/40'
                }`}
              >
                ทั้งหมด
              </button>
              {productCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setProductCategoryFilter(cat);
                    void runProductSearch({ category: cat });
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    productCategoryFilter === cat
                      ? 'bg-[#1B2A4A] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] text-[#3D4A61] border border-[#DFD3C3] hover:border-[#1B2A4A]/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {productError && (
              <div className="p-3 rounded-lg bg-[#882020]/10 border border-[#882020]/30 text-sm text-[#882020]">
                {productError}
              </div>
            )}

            {!productLoading && productResults.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#FFFDF9] border border-[#DFD3C3] text-center space-y-2.5">
                <p className="text-sm font-semibold text-[#1B2A4A]">
                  ไม่พบสินค้า OTOP ที่ตรงกับคำค้นหาในขณะนี้
                </p>
                <p className="text-xs text-[#646D7A]">
                  ลองเปลี่ยนคำค้นหา หรือกดปุ่มด้านล่างเพื่อแสดงสินค้าตัวอย่างทั้ง 5 หมวด
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setProductQuery('');
                    setProductDistrictFilter('');
                    setProductCategoryFilter('');
                    void runProductSearch({ q: '', districtCode: '', category: '' });
                  }}
                  className="px-4 py-2 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  แสดงสินค้าทั้งหมด (5 หมวด)
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(showAllProducts ? productResults : productResults.slice(0, 2)).map((item) => (
                  <article
                    key={item.id}
                    className="group rounded-xl border border-[#DFD3C3] bg-[#FFFDF9] overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:border-[#B84A24]/60 hover:shadow-sm"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className="relative block w-full text-left cursor-pointer"
                      >
                        <ResilientImage
                          src={item.imageUrl}
                          alt={item.productNameTh}
                          aspectClass="aspect-[16/10]"
                          fallbackTitle={item.productNameTh}
                          className="border-b border-[#DFD3C3]"
                        />
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-[#1B2A4A]/85 text-[#FFFDF9] text-[11px] font-medium">
                          อ.{item.districtNameTh}
                        </span>
                      </button>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#882020] truncate">
                            {item.category}
                          </span>
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            aria-label={item.starLevel}
                            title={item.starLevel}
                          >
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className={`w-3.5 h-3.5 ${
                                  idx < item.starCount
                                    ? 'fill-[#A67721] text-[#A67721]'
                                    : 'text-[#DFD3C3]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedProduct(item)}
                          className="block text-left font-display text-base font-bold text-[#1B2A4A] group-hover:text-[#B84A24] transition-colors leading-snug cursor-pointer"
                        >
                          {item.productNameTh}
                        </button>

                        <p className="text-xs text-[#646D7A] truncate">{item.enterpriseNameTh}</p>

                        <div className="text-sm font-bold text-[#882020] pt-0.5">
                          {item.priceRangeSample}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2.5 border-t border-[#DFD3C3]/70">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        ดูรายละเอียดสินค้า
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Product Detail Pop-up Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B2A4A]/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="w-full max-w-lg bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFD3C3] bg-[#FAF6EE]">
              <div>
                <p className="text-xs font-medium text-[#882020]">{selectedProduct.category}</p>
                <h3 id="product-modal-title" className="font-display text-lg font-bold text-[#1B2A4A]">
                  {selectedProduct.productNameTh}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="ปิดรายละเอียดสินค้า"
                className="p-1.5 rounded-lg text-[#3D4A61] hover:bg-[#F2EADF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-[#3D4A61] overflow-y-auto">
              <ResilientImage
                src={selectedProduct.imageUrl}
                alt={selectedProduct.productNameTh}
                aspectClass="aspect-[16/9]"
                fallbackTitle={selectedProduct.productNameTh}
                className="rounded-xl border border-[#DFD3C3]"
              />

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-4 h-4 ${
                        idx < selectedProduct.starCount
                          ? 'fill-[#A67721] text-[#A67721]'
                          : 'text-[#DFD3C3]'
                      }`}
                    />
                  ))}
                  <span className="text-xs text-[#646D7A] ml-1">{selectedProduct.starLevel}</span>
                </div>
                <span className="text-base font-bold text-[#882020]">
                  {selectedProduct.priceRangeSample}
                </span>
              </div>

              <p className="leading-relaxed">{selectedProduct.description}</p>

              <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5 text-xs">
                <div>
                  ผู้ประกอบการ: <strong className="text-[#1B2A4A]">{selectedProduct.enterpriseNameTh}</strong>
                </div>
                <div>
                  อำเภอ: <strong className="text-[#1B2A4A]">อ.{selectedProduct.districtNameTh}</strong>{' '}
                  (รหัส OTOP: <span className="font-mono">{selectedProduct.otopCode}</span>)
                </div>
                <div>ช่องทางจำหน่าย: {selectedProduct.publicSalesChannel}</div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="px-4 py-2 rounded-lg border border-[#DFD3C3] text-xs font-semibold text-[#3D4A61] hover:bg-[#FAF6EE] cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
                <a
                  href={selectedProduct.externalShopUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] text-sm font-semibold"
                >
                  <ShoppingBag className="w-4 h-4" />
                  ไปยังร้านค้า
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
