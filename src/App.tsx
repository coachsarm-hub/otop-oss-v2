import { Suspense, lazy, useEffect, useState } from 'react';
import { ExternalLink, Mail, MapPin, Phone, Printer, X } from 'lucide-react';
import { api, type MetaResponse } from './lib/api';
import { CddKalasinEmblem } from './components/KalasinEmblem';
import type { KnowledgeDocument, ServiceType, UserAccount } from './types/otop';
import { TopNav, type AppRoute } from './components/TopNav';
import { AuthModal } from './components/AuthModal';
import { LandingPage, type ActiveChatContext } from './components/LandingPage';
import { ServicePickerView } from './components/ServicePickerView';
import { ServiceChatView } from './components/ServiceChatView';
import { ServiceRequestView } from './components/ServiceRequestView';
import { TrackingView } from './components/TrackingView';
const OfficerWorkbench = lazy(() =>
  import('./components/OfficerWorkbench').then((m) => ({ default: m.OfficerWorkbench }))
);
const KnowledgeRagView = lazy(() =>
  import('./components/KnowledgeRagView').then((m) => ({ default: m.KnowledgeRagView }))
);
import { MobileProfileView } from './components/MobileProfileView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/PWAInstallBanner';
const BlueprintDocsView = lazy(() =>
  import('./components/BlueprintDocsView').then((m) => ({ default: m.BlueprintDocsView }))
);
import { StaffPortalLoginView, type StaffPortalKey } from './components/StaffPortalLoginView';

function resolvePortalFromPath(pathname: string): StaffPortalKey | null {
  if (pathname === '/staff/province') return 'province';
  if (pathname === '/staff/editorial') return 'editorial';
  if (pathname === '/admin/console') return 'admin';
  return null;
}

const PORTAL_ROLE_ALLOWLIST: Record<StaffPortalKey, UserAccount['role'][]> = {
  province: ['provincial_officer', 'central_officer'],
  editorial: ['content_editor'],
  admin: ['system_admin', 'super_admin'],
};

export default function App() {
  const [activePortal, setActivePortal] = useState<StaffPortalKey | null>(() =>
    resolvePortalFromPath(window.location.pathname)
  );
  const [route, setRoute] = useState<AppRoute>(() =>
    resolvePortalFromPath(window.location.pathname) ? 'workbench' : 'landing'
  );
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [publicDocs, setPublicDocs] = useState<KnowledgeDocument[]>([]);
  const [selectedService, setSelectedService] = useState<ServiceType>('knowledge_product');
  const [trackCode, setTrackCode] = useState<string>('KSN-2569-0001');
  const [chatContext, setChatContext] = useState<ActiveChatContext | null>(null);

  // Session token held strictly in React state memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authOfficerOnly, setAuthOfficerOnly] = useState(false);

  const openAuthModal = (officerOnly = false) => {
    setAuthOfficerOnly(officerOnly);
    setAuthModalOpen(true);
  };

  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xlarge'>('normal');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const portal = resolvePortalFromPath(window.location.pathname);
      setActivePortal(portal);
      if (portal) setRoute('workbench');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    api.getMeta().then(setMeta).catch(() => {});
    api
      .getKnowledge(null)
      .then((res) => setPublicDocs(res.documents))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (fontScale === 'large') {
      root.style.fontSize = '18px';
    } else if (fontScale === 'xlarge') {
      root.style.fontSize = '20px';
    } else {
      root.style.fontSize = '16px';
    }
  }, [fontScale]);

  const handleSelectServiceFromLanding = (svc: ServiceType) => {
    setSelectedService(svc);
    setRoute('request');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (nextRoute: AppRoute) => {
    if (activePortal && nextRoute !== 'workbench') {
      window.history.pushState({}, '', '/');
      setActivePortal(null);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartDirectChat = (
    newToken: string,
    user: UserAccount,
    context: ActiveChatContext
  ) => {
    setToken(newToken);
    setCurrentUser(user);
    setChatContext(context);
    setRoute('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOfficerStartChat = (context: ActiveChatContext) => {
    setChatContext(context);
    setRoute('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const portalAuthenticated =
    activePortal &&
    currentUser &&
    token &&
    PORTAL_ROLE_ALLOWLIST[activePortal].includes(currentUser.role);

  if (activePortal && !portalAuthenticated) {
    return (
      <StaffPortalLoginView
        portalKey={activePortal}
        onAuthenticated={(newToken, user) => {
          setToken(newToken);
          setCurrentUser(user);
          setRoute('workbench');
        }}
        onExitPortal={() => {
          window.history.pushState({}, '', '/');
          setActivePortal(null);
          setRoute('landing');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#1B2A4A] pb-20 md:pb-0">
      <TopNav
        activeRoute={route}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        onOpenAuth={() => openAuthModal(false)}
      />

      <main className="flex-1">
        {route === 'landing' && (
          <LandingPage
            meta={meta}
            currentUser={currentUser}
            token={token}
            onNavigate={handleNavigate}
            onOpenAuth={() => openAuthModal(false)}
            onOpenOfficerAuth={() => openAuthModal(true)}
            onStartDirectChat={handleStartDirectChat}
            onOfficerStartChat={handleOfficerStartChat}
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
          />
        )}

        {route === 'services' && (
          <ServicePickerView
            meta={meta}
            onStartServiceChat={(svc) => {
              const distCode = currentUser?.assignedDistrictCode || '4610';
              const distName =
                meta?.districts.find((d) => d.code === distCode)?.nameTh || 'คำม่วง';
              setChatContext({
                serviceCategory: svc,
                districtCode: distCode,
                districtNameTh: distName,
                otopCode: currentUser?.otopRegistrationCode,
                contactName: currentUser?.displayName,
              });
              handleNavigate('chat');
            }}
            onSelectServiceRequest={handleSelectServiceFromLanding}
            onNavigate={handleNavigate}
            />
          </Suspense>
        )}

        {route === 'chat' && (
          <ServiceChatView
            meta={meta}
            currentUser={currentUser}
            token={token}
            chatContext={chatContext}
            onNavigate={handleNavigate}
            onSelectService={handleSelectServiceFromLanding}
            onOpenAuth={() => openAuthModal(true)}
          />
        )}

        {route === 'request' && (
          <ServiceRequestView
            meta={meta}
            selectedService={selectedService}
            onChangeService={setSelectedService}
            currentUser={currentUser}
            token={token}
            onOpenAuth={() => setAuthModalOpen(true)}
            onCreated={(created) => {
              setTrackCode(created.trackingCode);
              setRoute('track');
            }}
          />
        )}

        {route === 'track' && (
          <TrackingView
            initialCode={trackCode}
            currentUser={currentUser}
            token={token}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {route === 'knowledge' && (
          <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">กำลังโหลดคลังความรู้...</div>}>
            <KnowledgeRagView
            meta={meta}
            publicDocs={publicDocs}
            currentUser={currentUser}
            token={token}
            onNavigate={handleNavigate}
            />
          </Suspense>
        )}

        {route === 'profile' && (
          <MobileProfileView
            meta={meta}
            currentUser={currentUser}
            token={token}
            onOpenAuth={() => setAuthModalOpen(true)}
            onLogout={() => {
              setToken(null);
              setCurrentUser(null);
            }}
            onNavigate={handleNavigate}
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
          />
        )}

        {route === 'workbench' && (
          <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">กำลังโหลดระบบเจ้าหน้าที่...</div>}>
            <OfficerWorkbench
              meta={meta}
              currentUser={currentUser}
              token={token}
              onOpenAuth={() => openAuthModal(true)}
            />
          </Suspense>
        )}

        {route === 'blueprint' && (
          <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">กำลังโหลดเอกสารระบบ...</div>}>
            <BlueprintDocsView />
          </Suspense>
        )}
      </main>

      <footer className="border-t border-[#DFD3C3] bg-[#FFFDF9] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Official Agency & Address */}
            <div className="lg:col-span-7 flex items-start gap-4">
              <a
                href="https://kalasin.cdd.go.th/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เว็บไซต์สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์"
                className="shrink-0 hover:opacity-90 transition-opacity focus:outline-none"
              >
                <img
                  src="/assets/aistudio/logo 01.png"
                  alt="สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์"
                  className="h-14 sm:h-16 w-auto object-contain"
                />
              </a>
              <div className="space-y-1.5 pt-1">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1B2A4A]">
                  สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์
                </h2>
                <p className="text-xs sm:text-sm text-[#3D4A61] leading-relaxed flex items-start gap-1.5">
                  <MapPin className="w-4 h-4 text-[#B84A24] shrink-0 mt-0.5" />
                  <span>
                    ศาลากลางจังหวัดกาฬสินธุ์ (หลังใหม่) ชั้น 3 ถนนเลี่ยงเมืองหัวคู ตำบลกาฬสินธุ์
                    อำเภอเมืองกาฬสินธุ์ จังหวัดกาฬสินธุ์ 46000
                  </span>
                </p>
              </div>
            </div>

            {/* Contact Channels */}
            <div className="lg:col-span-5 bg-[#FAF6EE] border border-[#E6D7C3] rounded-xl p-4 space-y-2 text-xs sm:text-sm text-[#1B2A4A]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[#3D4A61]">
                  <Printer className="w-3.5 h-3.5 text-[#882020]" />
                  <span>โทรสาร :</span>
                  <span className="font-mono font-medium text-[#1B2A4A]">0-4381-1274</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#3D4A61]">
                  <Phone className="w-3.5 h-3.5 text-[#882020]" />
                  <span>โทรศัพท์ :</span>
                  <a
                    href="tel:043811274"
                    className="font-mono font-medium text-[#1B2A4A] hover:text-[#B84A24] underline-offset-2 hover:underline"
                  >
                    0-4381-1274 ต่อ 115
                  </a>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[#3D4A61]">
                <Mail className="w-3.5 h-3.5 text-[#882020] shrink-0" />
                <span>E-mail :</span>
                <a
                  href="mailto:cddkalasin@gmail.com"
                  className="font-mono font-medium text-[#1B2A4A] hover:text-[#B84A24] underline underline-offset-2"
                >
                  cddkalasin@gmail.com
                </a>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6D7C3] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#646D7A]">
            <p className="font-semibold text-[#1B2A4A]">
              OTOP One Stop Service จังหวัดกาฬสินธุ์
            </p>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-[#1B2A4A] underline cursor-pointer"
              >
                ความเป็นส่วนตัว
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-[#1B2A4A] underline cursor-pointer"
              >
                เงื่อนไขการใช้บริการ
              </button>
              <a
                href="https://kalasin.cdd.go.th/th/page/item/index/id/23"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#1B2A4A] underline"
              >
                <span>เว็บไซต์</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {!activePortal && <MobileBottomNav activeRoute={route} onNavigate={handleNavigate} />}
      <OfflineIndicator />

      <AuthModal
        open={authModalOpen}
        officerOnly={authOfficerOnly}
        onClose={() => setAuthModalOpen(false)}
        meta={meta}
        currentUser={currentUser}
        token={token}
        onAuthenticated={(newToken, user) => {
          setToken(newToken);
          setCurrentUser(user);
        }}
        onLogout={() => {
          setToken(null);
          setCurrentUser(null);
        }}
      />

      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 bg-[#1B2A4A]/60 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#882020]">
                  สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์
                </p>
                <h2
                  id="legal-modal-title"
                  className="font-display text-xl font-bold text-[#1B2A4A] mt-0.5"
                >
                  {legalModal === 'privacy'
                    ? 'นโยบายความเป็นส่วนตัว (PDPA)'
                    : 'เงื่อนไขการใช้บริการ'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="ปิดหน้าต่าง"
                className="p-1.5 rounded-lg text-[#646D7A] hover:text-[#1B2A4A] hover:bg-[#FAF6EE] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {legalModal === 'privacy' ? (
              <div className="space-y-3 text-sm text-[#3D4A61] leading-relaxed">
                <p>
                  ระบบบริการ OTOP One Stop Service จังหวัดกาฬสินธุ์
                  เก็บรวบรวมและใช้ข้อมูลเฉพาะที่จำเป็นต่อการให้คำปรึกษา การตรวจสอบทะเบียนผู้ประกอบการ
                  และการติดตามสถานะคำขอรับบริการตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล (PDPA)
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    หน้าสาธารณะและการค้นหาคำขอจะไม่เปิดเผยข้อมูลส่วนบุคคล (เช่น เบอร์โทรศัพท์เต็ม)
                  </li>
                  <li>
                    ข้อมูลการติดต่อของผู้ขอใช้บริการเข้าถึงได้เฉพาะเจ้าหน้าที่อำเภอที่รับผิดชอบและผู้ดูแลระดับจังหวัดตามสิทธิ์
                  </li>
                  <li>
                    ผู้ใช้งานสามารถติดต่อขอตรวจสอบ แก้ไข หรือลบข้อมูลได้ที่สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์ โทร. 0-4381-1274 ต่อ 115 หรืออีเมล cddkalasin@gmail.com
                  </li>
                </ul>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#3D4A61] leading-relaxed">
                <p>
                  ระบบนี้จัดทำขึ้นเพื่อเป็นช่องทางให้คำปรึกษา แนะนำแนวทางการพัฒนาผลิตภัณฑ์
                  มาตรฐานสินค้า แหล่งทุน และการตลาดสำหรับผู้ประกอบการ OTOP และประชาชนทั่วไปในจังหวัดกาฬสินธุ์
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    คำแนะนำและข้อมูลในระบบเป็นการแนะแนวเบื้องต้น มิใช่การออกใบอนุญาตหรืออนุมัติแทนหน่วยงานที่มีอำนาจตามกฎหมาย (เช่น อย., มผช., ฮาลาล)
                  </li>
                  <li>
                    ผู้ขอใช้บริการต้องระบุข้อมูลที่ถูกต้องตามความเป็นจริง และไม่ใช้ระบบในการส่งข้อมูลเท็จหรือข้อมูลที่ไม่เกี่ยวข้องกับการรับบริการ
                  </li>
                  <li>
                    การสั่งซื้อสินค้าผ่านช่องทางภายนอก (เช่น ohk-shop.com) อยู่ภายใต้ข้อกำหนดของระบบร้านค้าปลายทางโดยเฉพาะ
                  </li>
                </ul>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-lg bg-[#1B2A4A] hover:bg-[#263B66] text-[#FFFDF9] text-sm font-medium transition-colors cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
