import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { UserAccount } from '../types/otop';

export type AppRoute =
  | 'landing'
  | 'services'
  | 'chat'
  | 'request'
  | 'track'
  | 'knowledge'
  | 'profile'
  | 'workbench'
  | 'blueprint';

interface TopNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  currentUser: UserAccount | null;
  onOpenAuth: () => void;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string }> = [
  { id: 'landing', label: 'หน้าหลัก' },
  { id: 'chat', label: 'เลือกบริการ' },
  { id: 'track', label: 'ติดตามสถานะ' },
  { id: 'knowledge', label: 'คลังความรู้' },
];

export function TopNav({ activeRoute, onNavigate, currentUser, onOpenAuth }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-sm border-b border-[#DFD3C3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Logo + Stacked Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          aria-label="หน้าหลัก OTOP Kalasin One Stop Service"
          className="flex items-center gap-2.5 shrink-0 hover:opacity-90 transition-opacity cursor-pointer focus:outline-none text-left"
        >
          <img
            src="/assets/aistudio/______OTOP________________________9c2319aa.png"
            alt="OTOP Kalasin"
            className="h-10 sm:h-11 w-auto object-contain shrink-0"
          />
          <span className="flex flex-col leading-tight">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1B2A4A] whitespace-nowrap">
              OTOP Kalasin
            </span>
            <span className="text-[11px] sm:text-xs font-medium tracking-wide text-[#882020] whitespace-nowrap">
              One Stop Service
            </span>
          </span>
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-6 text-[15px] font-medium text-[#3D4A61]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#B84A24] text-[#1B2A4A] font-semibold'
                    : 'border-transparent hover:text-[#1B2A4A] hover:border-[#DFD3C3]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button (+ mobile menu button) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 text-sm font-medium text-[#FFFDF9] bg-[#1B2A4A] hover:bg-[#263B66] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {currentUser ? `บทบาท: ${currentUser.roleLabelTh}` : 'เข้าสู่ระบบ'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#1B2A4A] hover:bg-[#F2EADF] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#DFD3C3] bg-[#FFFDF9] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#F2EADF] text-[#1B2A4A] font-semibold'
                    : 'text-[#3D4A61] hover:bg-[#FAF6EE]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
