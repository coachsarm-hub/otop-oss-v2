import { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 right-4 md:right-auto z-50 flex items-center gap-2 rounded-lg bg-[#882020] px-3.5 py-2 text-xs font-medium text-[#FFFDF9] shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>ไม่มีการเชื่อมต่ออินเทอร์เน็ต — แสดงเฉพาะหน้าจอที่แคชไว้ (ระบบคำขอและแชทต้องออนไลน์)</span>
    </div>
  );
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return compact ? null : (
      <div className="inline-flex items-center gap-2 text-xs text-[#1B2A4A] font-medium">
        <Smartphone className="w-4 h-4 text-[#B84A24]" />
        <span>เปิดใช้งานในโหมดแอปพลิเคชัน (Standalone) แล้ว</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#B84A24] hover:bg-[#9C3D1C] text-[#FFFDF9] font-semibold transition-colors cursor-pointer ${
          compact ? 'px-3.5 py-2 text-xs' : 'w-full sm:w-auto px-5 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        ติดตั้งเว็บแอปลงหน้าจอมือถือ
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#1B2A4A] text-[#1B2A4A] hover:bg-[#1B2A4A]/5 font-semibold transition-colors cursor-pointer ${
            compact ? 'px-3.5 py-2 text-xs' : 'w-full sm:w-auto px-5 py-2.5 text-sm'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          วิธีเพิ่มแอปบน iPhone / iPad
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B2A4A]/50 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-xl bg-[#FFFDF9] border border-[#DFD3C3] p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#1B2A4A]">
                  ติดตั้งบนหน้าจอ iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="ปิดคำแนะนำ"
                  className="p-1 rounded hover:bg-[#F2EADF]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-[#3D4A61] space-y-2 list-decimal list-inside leading-relaxed">
                <li>เปิดหน้านี้ด้วยเบราว์เซอร์ <strong>Safari</strong></li>
                <li>แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบเครื่องมือด้านล่าง</li>
                <li>เลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#1B2A4A] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (compact) return null;

  return (
    <p className="text-xs text-[#646D7A] leading-relaxed">
      เปิดหน้านี้ผ่าน Chrome บน Android หรือ Safari บน iOS เพื่อเพิ่มไอคอนแอปลงหน้าจอโฮม
      (หรือใช้เมนู "ติดตั้งแอป / Add to Home Screen" ของเบราว์เซอร์)
    </p>
  );
}
