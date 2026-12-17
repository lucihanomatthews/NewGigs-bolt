import React from 'react';

interface IconProps {
  className?: string;
  active?: boolean;
}

export const RealisticCompassIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" className={active ? 'text-blue-600' : 'text-slate-700'} />
    <polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" className={active ? 'fill-blue-100 text-blue-600' : 'fill-slate-100 text-slate-700'} strokeWidth="1.5" />
  </svg>
);

export const RealisticGiftIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 12 20 22 4 22 4 12" className={active ? 'text-blue-600' : 'text-slate-700'} />
    <rect x="2" y="7" width="20" height="5" rx="1" className={active ? 'fill-blue-50 text-blue-600' : 'fill-slate-50 text-slate-700'} strokeWidth="1.5" />
    <line x1="12" y1="22" x2="12" y2="7" className={active ? 'text-blue-600' : 'text-slate-700'} />
    <path d="M12 7H7.5C5.5 7 4.5 5.5 5.5 4C6.5 2.5 9 3 12 7Z" className={active ? 'fill-blue-100 text-blue-600' : 'fill-slate-100 text-slate-700'} />
    <path d="M12 7H16.5C18.5 7 19.5 5.5 18.5 4C17.5 2.5 15 3 12 7Z" className={active ? 'fill-blue-100 text-blue-600' : 'fill-slate-100 text-slate-700'} />
  </svg>
);

export const RealisticGigsBoltIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" className={active ? 'fill-blue-100 text-blue-600' : 'fill-amber-50 text-amber-500'} strokeWidth="1.8" />
  </svg>
);

export const RealisticGigsIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="7" width="20" height="14" rx="2" className={active ? 'fill-blue-50 text-blue-600' : 'fill-slate-50 text-slate-700'} strokeWidth="1.8" />
    <path d="M16 7V5C16 4 15 3 14 3H10C9 3 8 4 8 5V7" className={active ? 'text-blue-600' : 'text-slate-700'} />
    <line x1="12" y1="12" x2="12" y2="15" className={active ? 'text-blue-600' : 'text-slate-700'} />
  </svg>
);

export const RealisticStoreIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 9L5 3H19L21 9V20C21 20.6 20.6 21 20 21H4C3.4 21 3 20.6 3 20V9Z" className={active ? 'fill-blue-50 text-blue-600' : 'fill-slate-50 text-slate-700'} strokeWidth="1.8" />
    <path d="M3 9H21" className={active ? 'text-blue-600' : 'text-slate-700'} />
    <path d="M9 21V12H15V21" className={active ? 'text-blue-600' : 'text-slate-700'} />
  </svg>
);

export const RealisticProfileIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 21V19C20 17.9 19.1 17 18 17H6C4.9 17 4 17.9 4 19V21" className={active ? 'text-blue-600' : 'text-slate-700'} />
    <circle cx="12" cy="7" r="4" className={active ? 'fill-blue-100 text-blue-600' : 'fill-slate-100 text-slate-700'} strokeWidth="1.8" />
  </svg>
);

export const RealisticSubscriptionIcon: React.FC<IconProps> = ({ className = 'w-6 h-6', active = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="2" className={active ? 'fill-emerald-50 text-emerald-600' : 'fill-slate-50 text-slate-700'} strokeWidth="1.8" />
    <line x1="2" y1="10" x2="22" y2="10" className={active ? 'text-emerald-600' : 'text-slate-700'} />
    <circle cx="17" cy="15" r="2" className="fill-amber-400 text-amber-600" />
  </svg>
);

export const RealisticBellIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8A6 6 0 0 0 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8Z" className="fill-amber-50 text-amber-600" />
    <path d="M13.73 21A2 2 0 0 1 10.27 21" className="text-amber-700" />
  </svg>
);

export const RealisticCrosshairIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" className="fill-blue-50 text-blue-600" />
    <line x1="12" y1="3" x2="12" y2="7" className="text-blue-700" />
    <line x1="12" y1="17" x2="12" y2="21" className="text-blue-700" />
    <line x1="3" y1="12" x2="7" y2="12" className="text-blue-700" />
    <line x1="17" y1="12" x2="21" y2="12" className="text-blue-700" />
  </svg>
);

export const RealisticGlobeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" className="fill-sky-50 text-sky-600" />
    <line x1="2" y1="12" x2="22" y2="12" className="text-sky-600" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" className="text-sky-600" />
  </svg>
);

export const RealisticSearchIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8" className="fill-slate-50 text-slate-700" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" className="text-slate-700" />
  </svg>
);

export const RealisticFilterIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" className="fill-blue-50 text-blue-600" />
  </svg>
);

export const RealisticSettingsIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" className="fill-slate-100 text-slate-700" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z" className="text-slate-700" />
  </svg>
);

export const RealisticCameraIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" className="fill-slate-50 text-slate-700" />
    <circle cx="12" cy="13" r="4" className="fill-blue-50 text-blue-600" />
  </svg>
);
