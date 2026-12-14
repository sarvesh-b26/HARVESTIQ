import { useState } from 'react';
import { Sprout } from 'lucide-react';

export const GENERATED_ASSETS = {
  heroValley: '/src/assets/images/hero_harvest_valley_1796891291089.jpg',
  ricePaddy: '/src/assets/images/crop_rice_paddy_1796891289364.jpg',
  tomatoHarvest: '/src/assets/images/crop_tomato_harvest_1796891290628.jpg',
  wheatGrain: '/src/assets/images/crop_wheat_grain_1796891290690.jpg',
  farmerAvatar: '/src/assets/images/farmer_avatar_portrait_1796891291395.jpg',
  arecanutHarvest: '/src/assets/images/crop_arecanut_harvest_1797012667931.jpg',
  bananaHarvest: '/src/assets/images/crop_banana_harvest_1797012669162.jpg',
  greenVegetables: '/src/assets/images/crop_green_vegetables_1797012668878.jpg',
  pulsesHarvest: '/src/assets/images/crop_pulses_harvest_1797012669663.jpg',
  brinjalCarrot: '/src/assets/images/crop_brinjal_carrot_1797012670114.jpg',
  cardamomPods: '/src/assets/images/crop_cardamom_pods_1797012669740.jpg',
};

export function HarvestLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#14532D" />
      <path
        d="M18 28V15M18 19C14.5 19 11.5 16.5 11.5 12.5C15 12.5 18 15 18 19ZM18 16C21.5 16 24.5 13.5 24.5 9.5C21 9.5 18 12 18 16Z"
        stroke="#FACC15"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="10" r="1.8" fill="#86EFAC" />
    </svg>
  );
}

export function FloatingLeavesBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg
        className="animate-leaf-float absolute top-14 left-[8%] w-10 h-10 text-emerald-700/20"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
      </svg>
      <svg
        className="animate-leaf-float absolute top-40 right-[12%] w-12 h-12 text-amber-500/20"
        style={{ animationDelay: '2.1s' }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
      </svg>
      <svg
        className="animate-leaf-float absolute bottom-20 left-[18%] w-8 h-8 text-emerald-600/15"
        style={{ animationDelay: '4s' }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
      </svg>
    </div>
  );
}

export function CropBotanicalSvg({ cropName }: { cropName: string }) {
  const lower = cropName.toLowerCase();
  if (lower.includes('tomato') || lower.includes('chilli')) {
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <circle cx="32" cy="36" r="16" fill="#DC2626" opacity="0.9" />
        <path d="M32 20c-2-5-7-6-10-4M32 20c2-5 7-6 10-4M32 20v-6" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (lower.includes('wheat') || lower.includes('rice') || lower.includes('maize') || lower.includes('ragi')) {
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <path d="M32 52V14" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="26" cy="24" rx="5" ry="3" transform="rotate(-30 26 24)" fill="#EAB308" />
        <ellipse cx="38" cy="24" rx="5" ry="3" transform="rotate(30 38 24)" fill="#EAB308" />
        <ellipse cx="26" cy="34" rx="5" ry="3" transform="rotate(-30 26 34)" fill="#F59E0B" />
        <ellipse cx="38" cy="34" rx="5" ry="3" transform="rotate(30 38 34)" fill="#F59E0B" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="18" fill="#16A34A" opacity="0.16" />
      <path
        d="M32 46V24M32 30c-5 0-9-4-9-9 5 0 9 4 9 9zm0-4c5 0 9-4 9-9-5 0-9 4-9 9z"
        stroke="#15803D"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CropImage({
  src,
  alt,
  cropName,
  className = 'w-full h-44 object-cover',
}: {
  src?: string;
  alt: string;
  cropName: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-lime-50 to-amber-50 border-b border-emerald-950/10`}
      >
        <CropBotanicalSvg cropName={cropName} />
        <span className="mt-1.5 text-xs font-medium text-emerald-900 flex items-center gap-1">
          <Sprout className="w-3.5 h-3.5 text-emerald-700" />
          {cropName}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
