import { BookOpen, Home, LayoutGrid, UserCircle } from 'lucide-react';
import type { AppRoute } from './TopNav';

interface MobileBottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const MOBILE_TABS: Array<{
  id: 'landing' | 'services' | 'knowledge' | 'profile';
  label: string;
  matchRoutes: AppRoute[];
  Icon: typeof Home;
}> = [
  {
    id: 'landing',
    label: 'หน้าแรก',
    matchRoutes: ['landing'],
    Icon: Home,
  },
  {
    id: 'services',
    label: 'เลือกบริการ',
    matchRoutes: ['services', 'chat', 'request'],
    Icon: LayoutGrid,
  },
  {
    id: 'knowledge',
    label: 'คลังความรู้',
    matchRoutes: ['knowledge'],
    Icon: BookOpen,
  },
  {
    id: 'profile',
    label: 'โปรไฟล์',
    matchRoutes: ['profile', 'track', 'workbench'],
    Icon: UserCircle,
  },
];

export function MobileBottomNav({ activeRoute, onNavigate }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="เมนูนำทางหลักบนมือถือ"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-sm border-t border-[#DFD3C3]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-4 h-16">
        {MOBILE_TABS.map(({ id, label, matchRoutes, Icon }) => {
          const isActive = matchRoutes.includes(activeRoute);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors cursor-pointer ${
                isActive ? 'text-[#B84A24] font-semibold' : 'text-[#3D4A61] hover:text-[#1B2A4A]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 bg-[#B84A24] rounded-b"
                />
              )}
              <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className="text-[11px] leading-none whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
