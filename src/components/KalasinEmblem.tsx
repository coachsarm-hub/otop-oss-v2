export function KalasinPhraeWaDivider() {
  return (
    <div className="w-full overflow-hidden py-1" aria-hidden="true">
      <svg
        viewBox="0 0 1200 18"
        className="w-full h-3.5 text-[#A67721]/60"
        preserveAspectRatio="none"
      >
        <pattern id="phrae-wa-motif" x="0" y="0" width="48" height="18" patternUnits="userSpaceOnUse">
          <path
            d="M0 9 L12 2 L24 9 L12 16 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <circle cx="12" cy="9" r="1.8" fill="#882020" />
          <path d="M24 9 L36 2 L48 9 L36 16 Z" fill="none" stroke="#B84A24" strokeWidth="1" />
          <circle cx="36" cy="9" r="1.5" fill="#1B2A4A" />
        </pattern>
        <rect x="0" y="0" width="1200" height="18" fill="url(#phrae-wa-motif)" />
      </svg>
    </div>
  );
}

export function KalasinCulturalMark({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="สัญลักษณ์ลายทอแพรวากาฬสินธุ์ (ตัวอย่างอัตลักษณ์ท้องถิ่น)"
    >
      <rect x="2" y="2" width="44" height="44" rx="8" fill="#1B2A4A" />
      <path d="M24 8 L40 24 L24 40 L8 24 Z" fill="none" stroke="#C9932E" strokeWidth="2" />
      <path d="M24 14 L34 24 L24 34 L14 24 Z" fill="#882020" stroke="#FAF6EE" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="3.5" fill="#C9932E" />
    </svg>
  );
}

export function CddKalasinEmblem({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <a
      href="https://kalasin.cdd.go.th/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="เว็บไซต์สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์"
      className="inline-block group focus:outline-none shrink-0"
    >
      <svg
        viewBox="0 0 100 100"
        className={`${className} transition-transform group-hover:scale-105`}
        role="img"
        aria-label="ตราสัญลักษณ์กรมการพัฒนาชุมชน สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์"
      >
        {/* 4-segment circular outer ring (CDD emblem colors: Yellow top, Blue right, Gray bottom, Red left) */}
        <circle cx="50" cy="50" r="47" fill="#FFFDF9" stroke="#DFD3C3" strokeWidth="1.5" />
        <path
          d="M 22.5 22.5 A 39 39 0 0 1 77.5 22.5"
          fill="none"
          stroke="#E5A912"
          strokeWidth="8"
          strokeLinecap="butt"
        />
        <path
          d="M 79.5 24.5 A 39 39 0 0 1 79.5 75.5"
          fill="none"
          stroke="#1B2A4A"
          strokeWidth="8"
          strokeLinecap="butt"
        />
        <path
          d="M 77.5 77.5 A 39 39 0 0 1 22.5 77.5"
          fill="none"
          stroke="#7A8B9E"
          strokeWidth="8"
          strokeLinecap="butt"
        />
        <path
          d="M 20.5 75.5 A 39 39 0 0 1 20.5 24.5"
          fill="none"
          stroke="#D82E2E"
          strokeWidth="8"
          strokeLinecap="butt"
        />

        {/* Inner circular emblem */}
        <circle cx="50" cy="50" r="33" fill="#1B2A4A" />

        {/* Thai gable house roof & frame */}
        <path
          d="M 33 42 L 50 24 L 67 42"
          fill="none"
          stroke="#E5A912"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 38 42 H 62 M 40 42 V 53 M 60 42 V 53 M 35 53 H 65"
          fill="none"
          stroke="#E5A912"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="46.5" y="43.5" width="7" height="6" rx="0.8" fill="#E5A912" />

        {/* Flanking Kanok leaf flames */}
        <path d="M 29 53 C 26 46.5 29.5 41.5 33 44 C 31 47 31.5 50.5 34 53 Z" fill="#E5A912" />
        <path d="M 71 53 C 74 46.5 70.5 41.5 67 44 C 69 47 68.5 50.5 66 53 Z" fill="#E5A912" />

        {/* Stylized พช monogram */}
        <text
          x="50"
          y="71.5"
          textAnchor="middle"
          fill="#E5A912"
          fontSize="17"
          fontWeight="800"
          fontFamily="Noto Sans Thai, sans-serif"
        >
          พช
        </text>
      </svg>
    </a>
  );
}
