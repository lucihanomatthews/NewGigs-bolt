import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Crosshair, Search, MapPin, X, Loader2, 
  Plus, Minus, Zap, Globe, Compass, UserCircle, Star, MessageCircle, Briefcase, CheckCircle2, PlusCircle, Maximize2, Check, Send, AlertCircle, Lock, Edit3, Camera, Phone, Link2, Trash2, Filter, Gift, Store, Copy, Tag, ThumbsUp, ThumbsDown,
  ChevronLeft, ChevronRight, Calendar, ShoppingBag, Eye, EyeOff, User, Bell, Settings, Volume2, VolumeX, Wallet, MoreVertical, Landmark, DollarSign, Users,
  ShieldCheck, FileText, Upload, Sparkles, PartyPopper, RotateCcw, ArrowLeft, Clock, ShieldAlert,
  Wrench, Hammer, Paintbrush, Drill, Axe, Ruler, Scissors, HardHat, Pickaxe, Shovel, Cog, Flashlight, PencilRuler, PaintBucket, Construction
} from 'lucide-react';
import {
  CurrencyInfo,
  detectInitialCountryAndCurrency,
  formatInputPriceWithCurrency,
  getCurrencyInfoByCountry,
  localizeMoneyString,
} from './currency';
import {
  auth,
  onAuthStateChanged,
  signInWithGooglePopup,
  signOutFirebaseUser,
  syncFirebaseUserAccount,
  type User as FirebaseUser,
} from './firebase';
import {
  RealisticCompassIcon,
  RealisticGiftIcon,
  RealisticGigsIcon,
  RealisticStoreIcon,
  RealisticProfileIcon,
  RealisticBellIcon,
  RealisticCrosshairIcon,
  RealisticGlobeIcon,
  RealisticSearchIcon,
  RealisticFilterIcon,
  RealisticSettingsIcon,
  RealisticCameraIcon,
  RealisticSubscriptionIcon,
} from './components/RealisticIcons';

const DEFAULT_USER_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400';

const sanitizeImageUrl = (url?: string): string => {
  if (!url) return '';
  if (url.startsWith('data:image/') || url.startsWith('https://') || url.startsWith('http://')) {
    return url.replace(/["'<>]/g, '');
  }
  return '';
};

const createUserLocationMarkerIcon = (logoUrl?: string, withPing = true): L.DivIcon => {
  const safeLogo = sanitizeImageUrl(logoUrl);
  if (safeLogo) {
    return L.divIcon({
      className: 'user-marker',
      html: `<div style="position: relative; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center;">
        ${withPing ? `<div style="position: absolute; inset: -4px; border-radius: 50%; background-color: rgba(37,99,235,0.28); animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>` : ''}
        <div style="position: relative; width: 38px; height: 38px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 4px 14px rgba(37,99,235,0.65); overflow: hidden; background: #2563eb;">
          <img src="${safeLogo}" alt="Location Logo" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
        </div>
        <div style="position: absolute; bottom: -5px; left: 50%; transform: translateX(-50%); width: 10px; height: 10px; background: #2563eb; border: 2px solid #ffffff; border-radius: 50%; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>`,
      iconSize: [42, 46],
      iconAnchor: [21, 23],
    });
  }
  return L.divIcon({
    className: 'user-marker',
    html: `<div style="position: relative;"><div style="background-color: #2563eb; width: 22px; height: 22px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 12px rgba(37,99,235,0.7); animation: pulse 2s infinite;"></div>${withPing ? `<div style="position: absolute; top: -11px; left: -11px; width: 44px; height: 44px; background-color: rgba(37,99,235,0.25); border-radius: 50%; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>` : ''}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
};

// Fix Leaflet default marker icon
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});
L.Marker.prototype.options.icon = DefaultIcon;

const MAP_LAYERS = {
  standard: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  osmBackup: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
};

const createFastTileLayer = (satelliteMode: boolean): L.TileLayer => {
  const layer = L.tileLayer(satelliteMode ? MAP_LAYERS.satellite : MAP_LAYERS.standard, {
    subdomains: satelliteMode ? [] : ['a', 'b', 'c'],
    maxZoom: 19,
    maxNativeZoom: satelliteMode ? 18 : 19,
    keepBuffer: 1,
    updateWhenIdle: true,
    updateWhenZooming: false,
    detectRetina: false,
  });

  if (!satelliteMode) {
    let fellBack = false;
    layer.on('tileerror', () => {
      if (!fellBack) {
        fellBack = true;
        layer.setUrl(MAP_LAYERS.osmBackup);
      }
    });
  }

  return layer;
};

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    country_code?: string;
    country?: string;
  };
}

interface SeekerService {
  id: number;
  name: string;
  role: string;
  workTrade: string;
  rating: number;
  reviewsCount: number;
  distance: string;
  avatar: string;
  hourlyRate: string;
  servicesOffered: string[];
  bio: string;
  verified: boolean;
  status: 'available' | 'busy';
  lat?: number;
  lng?: number;
  locationAddress?: string;
  isUserCreated?: boolean;
}

interface UserProfileData {
  avatar: string;
  firstName: string;
  surname: string;
  email: string;
  locationAddress: string;
  locationLat: number | null;
  locationLng: number | null;
  contactInfo: string;
  socialLinks: string[];
  workTrade: string;
  customWorkTrade: string;
  experiences: string[];
  references: string[];
  isLocked: boolean;
}

interface ReferralRecord {
  id: number;
  name: string;
  contact: string;
  workTrade: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Transferred';
  reward: string;
  createdAt: string;
  inviteLink: string;
  invitedVia: 'link';
  email?: string;
  phone?: string;
  location?: string;
  experience?: string;
  reference?: string;
  rejectionReason?: string;
  trialDays?: number;
  warningIssued24h?: boolean;
  deadline5h?: number;
  transferredToMain?: boolean;
}

interface BankTransferDetails {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  routingOrSortCode: string;
}

interface UserSignupRecord {
  hasSignedUp: boolean;
  step: 'signup' | 'selfie' | 'documents' | 'terms' | 'completed';
  fullName: string;
  email: string;
  phone: string;
  selfieDataUrl: string;
  idDocumentName: string;
  idDocumentDataUrl: string;
  acceptedTerms: boolean;
  submittedAt?: string;
  reviewStatus: 'none' | 'under_review' | 'verified';
  authProvider?: 'email' | 'google';
  firebaseUid?: string;
}

const MAX_REFERRAL_INVITES = 100;

interface MarketItem {
  id: number;
  title: string;
  category: string;
  price: string;
  condition: string;
  sellerName: string;
  sellerEmail?: string;
  location: string;
  lat?: number;
  lng?: number;
  description: string;
  image: string;
  images: string[];
  isUserOwned?: boolean;
}

interface MarketRequest {
  id: number;
  listingId: number;
  listingTitle: string;
  listingPrice: string;
  listingImage: string;
  pickupLocation: string;
  type: 'viewing' | 'buy';
  status: 'pending' | 'accepted' | 'rejected';
  preferredTime?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledTimestamp?: number;
  navigationStarted?: boolean;
  note?: string;
  createdAt: string;
  buyerProfile: {
    avatar: string;
    firstName: string;
    surname: string;
    email: string;
    locationAddress: string;
    contactInfo: string;
    socialLinks: string[];
    workTrade: string;
    experiences: string[];
    references: string[];
  };
}

interface AppNotification {
  id: number;
  category: 'item' | 'service' | 'referral';
  title: string;
  message: string;
  time: string;
  read: boolean;
  targetId?: number;
}

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 101,
    category: 'item',
    title: 'Latest Market Item',
    message: 'Heavy-Duty Cordless Drill & Bit Kit ($85) listed in Central District.',
    time: 'Just now',
    read: false,
    targetId: 1,
  },
  {
    id: 102,
    category: 'service',
    title: 'Nearby Service Available',
    message: 'Carlos Rivera (Driver) is available nearby for scheduled trips & hauls.',
    time: '5m ago',
    read: false,
    targetId: 7,
  },
  {
    id: 103,
    category: 'referral',
    title: 'Referral Network Update',
    message: 'Share your Referral Link Board to invite trades and unlock $15 credit.',
    time: '12m ago',
    read: false,
  },
];

const resizeImageFileToDataUrl = (file: File, maxDim = 720): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image file'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(reader.result as string);
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
};

const CASUAL_WORK_TRADES: string[] = [
  'Driver',
  'Construction',
  'Security',
  'Package & Grocery Delivery',
  'Home Repair & Handyman',
  'Tech & Wi-Fi Setup',
  'Dog Walking & Pet Sitting',
  'Car Washing & Detailing',
  'Express Errands & Shopping',
  'House Cleaning & Organizing',
  'Lawn Mowing & Yard Work',
  'Furniture Assembly',
  'Moving & Heavy Lifting',
  'Babysitting & Childcare',
  'Tutoring & Homework Help',
  'Laundry & Ironing',
  'Painting & Touch-Ups',
  'Trash & Junk Hauling',
  'Event Setup & Catering Help',
  'Gardening & Weeding',
  'Plant & House Sitting',
  'Snow Shoveling & Salting',
  'Pool & Patio Cleaning',
  'Photography & Video Help'
];

interface ActiveGig extends SeekerService {
  totalDistanceKm: number;
  remainingDistanceKm: number;
  etaMinutes: number;
  arrivalTimeText: string;
  progress: number;
  arrived: boolean;
  routeColor: string;
}

const ROUTE_COLORS = ['#2563eb', '#9333ea', '#059669', '#ea580c', '#db2777', '#0891b2'];

const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatArrivalClock = (minutesFromNow: number) => {
  const target = new Date(Date.now() + minutesFromNow * 60000);
  return target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const INITIAL_SEEKERS: SeekerService[] = [
  { 
    id: 1, 
    name: 'Alex Johnson', 
    role: 'Local Delivery & Courier Expert', 
    workTrade: 'Package & Grocery Delivery',
    rating: 4.9, 
    reviewsCount: 128,
    distance: '0.8 km away', 
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
    hourlyRate: '$25/hr',
    servicesOffered: ['Same-day Package Delivery', 'Document Courier', 'Grocery Pickup & Drop', 'Fragile Item Transport'],
    bio: 'Professional courier with 3+ years experience navigating local districts. Fast, secure, and reliable service guaranteed.',
    verified: true,
    status: 'available',
    lat: 48.8640,
    lng: 2.3380
  },
  { 
    id: 2, 
    name: 'Sarah Jenkins', 
    role: 'Home Repair & Handyman Specialist', 
    workTrade: 'Home Repair & Handyman',
    rating: 4.8, 
    reviewsCount: 94,
    distance: '1.4 km away', 
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400',
    hourlyRate: '$40/hr',
    servicesOffered: ['Furniture Assembly', 'Fixture Installation', 'Drywall Patching', 'Smart Lock Setup'],
    bio: 'Certified handyman offering precision home improvement and repair solutions. Fully equipped with professional tools.',
    verified: true,
    status: 'available',
    lat: 48.8490,
    lng: 2.3650
  },
  { 
    id: 3, 
    name: 'Marcus Chen', 
    role: 'Tech Support & Smart Home Setup', 
    workTrade: 'Tech & Wi-Fi Setup',
    rating: 5.0, 
    reviewsCount: 210,
    distance: '2.1 km away', 
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
    hourlyRate: '$50/hr',
    servicesOffered: ['Wi-Fi Network Optimization', 'Smart TV Mounting', 'Computer Troubleshooting', 'Smart Security Hubs'],
    bio: 'Senior IT technician specializing in seamless smart home integration and troubleshooting for residential and office clients.',
    verified: true,
    status: 'available',
    lat: 48.8720,
    lng: 2.3310
  },
  { 
    id: 4, 
    name: 'Elena Rostova', 
    role: 'Pet Care & Professional Dog Walker', 
    workTrade: 'Dog Walking & Pet Sitting',
    rating: 4.9, 
    reviewsCount: 156,
    distance: '3.0 km away', 
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
    hourlyRate: '$22/hr',
    servicesOffered: ['Daily Dog Walking', 'In-Home Pet Sitting', 'Pet Grooming Transport', 'Overnight Care'],
    bio: 'Passionate animal lover and certified pet care specialist. Providing loving, attentive care for your furry family members.',
    verified: true,
    status: 'available',
    lat: 48.8410,
    lng: 2.3190
  },
  { 
    id: 5, 
    name: 'David Kim', 
    role: 'Mobile Auto Detailing & Wash', 
    workTrade: 'Car Washing & Detailing',
    rating: 4.9, 
    reviewsCount: 87,
    distance: '2.5 km away', 
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
    hourlyRate: '$35/hr',
    servicesOffered: ['Exterior Express Wash', 'Interior Deep Clean', 'Headlight Restoration', 'Wax & Polish'],
    bio: 'Eco-friendly mobile car care arriving directly at your location with waterless detailing gear.',
    verified: true,
    status: 'available',
    lat: 48.8670,
    lng: 2.3760
  },
  { 
    id: 6, 
    name: 'Maya Patel', 
    role: 'Express Errands & Personal Shopper', 
    workTrade: 'Express Errands & Shopping',
    rating: 4.8, 
    reviewsCount: 112,
    distance: '1.9 km away', 
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400',
    hourlyRate: '$28/hr',
    servicesOffered: ['Pharmacy Pickup', 'Dry Cleaning Drop-off', 'Gift Shopping', 'Queue Waiting'],
    bio: 'Dependable personal assistant ready to handle your daily errands quickly across the city.',
    verified: true,
    status: 'available',
    lat: 48.8440,
    lng: 2.3490
  },
  {
    id: 7,
    name: 'Carlos Rivera',
    role: 'Licensed City & Airport Driver',
    workTrade: 'Driver',
    rating: 4.9,
    reviewsCount: 164,
    distance: '1.2 km away',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400',
    hourlyRate: '$32/hr',
    servicesOffered: ['Private Rides', 'Airport Transfers', 'Cargo & Van Runs', 'Scheduled Commutes'],
    bio: 'Clean driving record with commercial license and spacious SUV ready for passenger trips or local cargo hauls.',
    verified: true,
    status: 'available',
    lat: 48.8615,
    lng: 2.3620
  },
  {
    id: 8,
    name: 'Victor Novak',
    role: 'General Construction & Site Helper',
    workTrade: 'Construction',
    rating: 4.8,
    reviewsCount: 141,
    distance: '2.3 km away',
    avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400',
    hourlyRate: '$42/hr',
    servicesOffered: ['Framing & Carpentry', 'Concrete & Masonry Prep', 'Drywall & Tiling', 'Site Cleanup'],
    bio: 'Experienced construction tradesperson equipped with PPE and power tools for residential and commercial projects.',
    verified: true,
    status: 'available',
    lat: 48.8475,
    lng: 2.3340
  },
  {
    id: 9,
    name: 'Derrick Vance',
    role: 'Event & Property Security Officer',
    workTrade: 'Security',
    rating: 5.0,
    reviewsCount: 179,
    distance: '1.7 km away',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400',
    hourlyRate: '$38/hr',
    servicesOffered: ['Event Access Control', 'Overnight Site Watch', 'VIP Escort', 'Storefront Security'],
    bio: 'Licensed and certified security specialist trained in crowd safety, de-escalation, and rapid incident response.',
    verified: true,
    status: 'available',
    lat: 48.8695,
    lng: 2.3450
  }
];

const INITIAL_MARKET_ITEMS: MarketItem[] = [
  {
    id: 1,
    title: 'Heavy-Duty Cordless Drill & Bit Kit',
    category: 'Construction Tools',
    price: '$85',
    condition: 'Like New',
    sellerName: 'Victor Novak',
    location: 'Central District',
    lat: 48.8588,
    lng: 2.3469,
    description: '20V brushless drill with 2 batteries, fast charger, and 40-piece bit set.',
    image: '/src/assets/images/cordless_drill_kit_1797490851532.jpg',
    images: ['/src/assets/images/cordless_drill_kit_1797490851532.jpg']
  },
  {
    id: 2,
    title: '4K Dual Dashcam + Magnetic Phone Mount',
    category: 'Driver Gear',
    price: '$60',
    condition: 'New',
    sellerName: 'Carlos Rivera',
    location: 'North Station',
    lat: 48.8768,
    lng: 2.3592,
    description: 'Wide-angle front & cabin dashcam with night vision and windshield suction mount.',
    image: '/src/assets/images/car_dashcam_mount_1797490851004.jpg',
    images: ['/src/assets/images/car_dashcam_mount_1797490851004.jpg']
  },
  {
    id: 3,
    title: 'Pro Tactical Flashlight & Two-Way Radio Pair',
    category: 'Security Equipment',
    price: '$75',
    condition: 'Used - Good',
    sellerName: 'Derrick Vance',
    location: 'West End',
    lat: 48.8529,
    lng: 2.3210,
    description: 'Long-range rechargeable LED flashlight with dual-channel walkie-talkie set and earpieces.',
    image: '/src/assets/images/security_radio_flashlight_1797490850495.jpg',
    images: ['/src/assets/images/security_radio_flashlight_1797490850495.jpg']
  },
  {
    id: 4,
    title: 'Insulated Hot/Cold Delivery Backpack',
    category: 'Driver Gear',
    price: '$35',
    condition: 'Like New',
    sellerName: 'Alex Johnson',
    location: 'Downtown',
    lat: 48.8495,
    lng: 2.3685,
    description: 'Waterproof thermal courier bag with dividers and reflective safety strips.',
    image: '/src/assets/images/insulated_delivery_bag_1797490851888.jpg',
    images: ['/src/assets/images/insulated_delivery_bag_1797490851888.jpg']
  }
];

const MARKET_CATEGORIES = [
  'All',
  'Driver Gear',
  'Construction Tools',
  'Security Equipment',
  'Handyman & Home',
  'Electronics & Tech'
];

export default function App() {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLinesRef = useRef<{ [id: number]: L.Polyline }>({});
  const carMarkersRef = useRef<{ [id: number]: L.Marker }>({});
  const marketMarkersRef = useRef<{ [id: number]: L.Marker }>({});
  const animationTimersRef = useRef<{ [id: number]: number }>({});

  // App State
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; address?: string } | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isSatellite, setIsSatellite] = useState<boolean>(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [activeModal, setActiveModal] = useState<'seekers' | 'referrals' | 'gigs' | 'market' | 'profile'>('gigs');

  // Seekers state
  const [seekers, setSeekers] = useState<SeekerService[]>(() => {
    try {
      const saved = localStorage.getItem('geopulse_seekers_v3');
      if (saved) {
        const parsed: SeekerService[] = JSON.parse(saved);
        const existingIds = new Set(parsed.map(s => s.id));
        const missingDefaults = INITIAL_SEEKERS.filter(init => !existingIds.has(init.id));
        // Reset busy status on fresh page load since active routes start fresh
        return [...parsed, ...missingDefaults].map(s => ({ ...s, status: 'available', workTrade: s.workTrade || s.role }));
      }
      return INITIAL_SEEKERS;
    } catch {
      return INITIAL_SEEKERS;
    }
  });
  const [seekerQuery, setSeekerQuery] = useState<string>('');
  const [seekerTradeFilter, setSeekerTradeFilter] = useState<string>('all');
  const [selectedSeeker, setSelectedSeeker] = useState<SeekerService | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  // Chat state
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<{ sender: 'user' | 'seeker'; text: string }[]>([]);
  const [chatInput, setChatInput] = useState<string>('');

  // Active Gigs state
  const [activeGigs, setActiveGigs] = useState<ActiveGig[]>([]);
  const [selectedGigId, setSelectedGigId] = useState<number | null>(null);

  // Hiring & Rating state
  const [hiringState, setHiringState] = useState<'idle' | 'waiting'>('idle');
  const [pendingSeeker, setPendingSeeker] = useState<SeekerService | null>(null);
  const [ratingModalOpen, setRatingModalOpen] = useState<boolean>(false);
  const [ratingTargetSeeker, setRatingTargetSeeker] = useState<ActiveGig | null>(null);
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [popupMessage, setPopupMessage] = useState<{ title: string; subtitle: string; badge?: string } | null>(null);
  const [queuedPopup, setQueuedPopup] = useState<{ title: string; subtitle: string; badge?: string } | null>(null);

  // Cancel Navigation state
  const [cancelModalOpen, setCancelModalOpen] = useState<boolean>(false);
  const [cancelTargetGig, setCancelTargetGig] = useState<ActiveGig | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  // Create Service Form state
  const [showCreateServiceModal, setShowCreateServiceModal] = useState<boolean>(false);
  const [newServiceName, setNewServiceName] = useState<string>('');
  const [newServiceRole, setNewServiceRole] = useState<string>('');
  const [newServiceWorkTrade, setNewServiceWorkTrade] = useState<string>(CASUAL_WORK_TRADES[0]);
  const [newServiceCustomTrade, setNewServiceCustomTrade] = useState<string>('');
  const [newServiceRate, setNewServiceRate] = useState<string>('30/hr');
  const [newServiceBio, setNewServiceBio] = useState<string>('');
  const [newServiceOfferings, setNewServiceOfferings] = useState<string>('');
  const [newServiceLocationQuery, setNewServiceLocationQuery] = useState<string>('');
  const [newServiceLocationSuggestions, setNewServiceLocationSuggestions] = useState<SearchResult[]>([]);
  const [newServiceCoords, setNewServiceCoords] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [isSearchingServiceLoc, setIsSearchingServiceLoc] = useState<boolean>(false);
  const [isAutoLocatingService, setIsAutoLocatingService] = useState<boolean>(false);
  const [serviceLocationError, setServiceLocationError] = useState<string>('');
  const serviceLocTimeoutRef = useRef<number | null>(null);

  // Subscription & Proof of Payment state
  const [showSubscriptionModal, setShowSubscriptionModal] = useState<boolean>(false);
  const [subscriptionProofName, setSubscriptionProofName] = useState<string>(() => {
    try {
      return localStorage.getItem('geopulse_sub_proof_name_v1') || '';
    } catch {
      return '';
    }
  });
  const [subscriptionProofDataUrl, setSubscriptionProofDataUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('geopulse_sub_proof_url_v1') || '';
    } catch {
      return '';
    }
  });
  const [subscriptionStatusNotice, setSubscriptionStatusNotice] = useState<string>('');
  const subscriptionMarkerRef = useRef<L.Marker | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData>(() => {
    try {
      const saved = localStorage.getItem('geopulse_user_profile_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // use defaults
    }
    return {
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400',
      firstName: '',
      surname: '',
      email: '',
      locationAddress: '',
      locationLat: null,
      locationLng: null,
      contactInfo: '',
      socialLinks: [''],
      workTrade: CASUAL_WORK_TRADES[0],
      customWorkTrade: '',
      experiences: [''],
      references: [''],
      isLocked: false,
    };
  });
  const [profileLocSuggestions, setProfileLocSuggestions] = useState<SearchResult[]>([]);
  const [isSearchingProfileLoc, setIsSearchingProfileLoc] = useState<boolean>(false);
  const [isAutoLocatingProfile, setIsAutoLocatingProfile] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string>('');
  const profileLocTimeoutRef = useRef<number | null>(null);

  // New User Signup & Identity Verification Flow (Profile Gate)
  const [signupState, setSignupState] = useState<UserSignupRecord>(() => {
    try {
      const saved = localStorage.getItem('geopulse_user_signup_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.hasSignedUp === 'boolean') {
          return parsed;
        }
      }
    } catch {
      // default fresh signup state
    }
    return {
      hasSignedUp: false,
      step: 'signup',
      fullName: '',
      email: '',
      phone: '',
      selfieDataUrl: '',
      idDocumentName: '',
      idDocumentDataUrl: '',
      acceptedTerms: false,
      reviewStatus: 'none',
    };
  });
  const [signupPassword, setSignupPassword] = useState<string>('');
  const [showSignupPassword, setShowSignupPassword] = useState<boolean>(false);
  const [signupError, setSignupError] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const [showSignupCongratsModal, setShowSignupCongratsModal] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState<boolean>(false);
  const selfieVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfieCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const activeSelfieLogo =
    signupState.selfieDataUrl ||
    (userProfile.avatar && !userProfile.avatar.includes('unsplash.com') ? userProfile.avatar : '');
  const activeProfileLogo = activeSelfieLogo || userProfile.avatar || DEFAULT_USER_AVATAR;
  const activeLocationLogoRef = useRef<string>(activeSelfieLogo);

  // Referrals state (strictly referrals invited by user via link)
  const [referrals, setReferrals] = useState<ReferralRecord[]>(() => {
    try {
      const saved = localStorage.getItem('geopulse_link_referrals_v1');
      if (saved) {
        const parsed: Array<Omit<ReferralRecord, 'status'> & { status: string }> = JSON.parse(saved);
        return parsed
          .filter(r => r.invitedVia === 'link' && Boolean(r.inviteLink))
          .map(r => ({
            ...r,
            status: (r.status === 'Joined' ? 'Approved' : r.status) as 'Pending' | 'Approved' | 'Rejected',
          }));
      }
    } catch {
      // defaults
    }
    return [];
  });
  const [referralName, setReferralName] = useState<string>('');
  const [referralEmail, setReferralEmail] = useState<string>('');
  const [referralLocation, setReferralLocation] = useState<string>('');
  const [referralExperience, setReferralExperience] = useState<string>('');
  const [referralTrade, setReferralTrade] = useState<string>(CASUAL_WORK_TRADES[0]);
  const [referralQuery, setReferralQuery] = useState<string>('');
  const [referralFilter, setReferralFilter] = useState<string>('all');
  const [selectedReferral, setSelectedReferral] = useState<ReferralRecord | null>(null);
  const [showCreateReferralModal, setShowCreateReferralModal] = useState<boolean>(false);
  const [rejectModalOpen, setRejectModalOpen] = useState<boolean>(false);
  const [rejectTargetReferral, setRejectTargetReferral] = useState<ReferralRecord | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>('');
  const [copiedReferralCode, setCopiedReferralCode] = useState<boolean>(false);
  const [socialShareNotice, setSocialShareNotice] = useState<string>('');
  const [showReferralBoard, setShowReferralBoard] = useState<boolean>(false);
  const [showReferralMenu, setShowReferralMenu] = useState<boolean>(false);
  const [userWarnings, setUserWarnings] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('geopulse_user_warnings_v1');
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed)) return parsed;
      }
    } catch {}
    return 0;
  });
  const [isAccountFrozen, setIsAccountFrozen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('geopulse_account_frozen_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return false;
  });
  const [referralWarningModalOpen, setReferralWarningModalOpen] = useState<boolean>(false);
  const [referralWarningTitle, setReferralWarningTitle] = useState<string>('');
  const [referralWarningText, setReferralWarningText] = useState<string>('');
  const [subscriptionMonthlyFee, setSubscriptionMonthlyFee] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('geopulse_subscription_monthly_fee_v1');
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    } catch {
      // default
    }
    return 15;
  });
  const [monthlyFeeInput, setMonthlyFeeInput] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('geopulse_subscription_monthly_fee_v1');
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > 0) return String(parsed);
      }
    } catch {
      // default
    }
    return '15';
  });
  const [feeSavedNotice, setFeeSavedNotice] = useState<boolean>(false);
  const [referralTrialDays, setReferralTrialDays] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('geopulse_referral_trial_days_v1');
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
      }
    } catch {
      // default
    }
    return 7;
  });
  const [trialDaysInput, setTrialDaysInput] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('geopulse_referral_trial_days_v1');
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0) return String(Math.floor(parsed));
      }
    } catch {
      // default
    }
    return '7';
  });
  const [trialSavedNotice, setTrialSavedNotice] = useState<boolean>(false);
  const [bankDetails, setBankDetails] = useState<BankTransferDetails>(() => {
    try {
      const saved = localStorage.getItem('geopulse_referral_bank_details_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          accountHolderName: typeof parsed.accountHolderName === 'string' ? parsed.accountHolderName : '',
          bankName: typeof parsed.bankName === 'string' ? parsed.bankName : '',
          accountNumber: typeof parsed.accountNumber === 'string' ? parsed.accountNumber : '',
          routingOrSortCode: typeof parsed.routingOrSortCode === 'string' ? parsed.routingOrSortCode : '',
        };
      }
    } catch {
      // default
    }
    return {
      accountHolderName: '',
      bankName: '',
      accountNumber: '',
      routingOrSortCode: '',
    };
  });
  const [showBankDetailsModal, setShowBankDetailsModal] = useState<boolean>(false);
  const [bankAccountHolderInput, setBankAccountHolderInput] = useState<string>('');
  const [bankNameInput, setBankNameInput] = useState<string>('');
  const [bankAccountNumberInput, setBankAccountNumberInput] = useState<string>('');
  const [bankRoutingCodeInput, setBankRoutingCodeInput] = useState<string>('');

  // Market state
  const [marketItems, setMarketItems] = useState<MarketItem[]>(() => {
    try {
      const saved = localStorage.getItem('geopulse_market_v1');
      if (saved) {
        const parsed: MarketItem[] = JSON.parse(saved);
        const defaultById = new Map(INITIAL_MARKET_ITEMS.map(item => [item.id, item]));
        return parsed.map(item => {
          const def = defaultById.get(item.id);
          const resolvedImages =
            Array.isArray(item.images) && item.images.length > 0
              ? item.images.slice(0, 4)
              : [def ? def.image : item.image];
          return def
            ? {
                ...item,
                image: def.image,
                images: [def.image],
                lat: item.lat ?? def.lat,
                lng: item.lng ?? def.lng,
              }
            : {
                ...item,
                images: resolvedImages,
                image: resolvedImages[0] || item.image,
              };
        });
      }
    } catch {
      // defaults
    }
    return INITIAL_MARKET_ITEMS;
  });
  const [marketCategoryFilter, setMarketCategoryFilter] = useState<string>('All');
  const [marketSearch, setMarketSearch] = useState<string>('');
  const [selectedMarketItem, setSelectedMarketItem] = useState<MarketItem | null>(null);
  const [marketModalSlideIndex, setMarketModalSlideIndex] = useState<number>(0);
  const [marketSlideTick, setMarketSlideTick] = useState<number>(0);
  const [showCreateMarketModal, setShowCreateMarketModal] = useState<boolean>(false);
  const [newMarketTitle, setNewMarketTitle] = useState<string>('');
  const [newMarketPrice, setNewMarketPrice] = useState<string>('');
  const [newMarketCategory, setNewMarketCategory] = useState<string>(MARKET_CATEGORIES[1]);
  const [newMarketCondition, setNewMarketCondition] = useState<string>('Like New');
  const [newMarketDescription, setNewMarketDescription] = useState<string>('');
  const [newMarketImages, setNewMarketImages] = useState<string[]>([]);
  const [marketImageError, setMarketImageError] = useState<string>('');
  const [newMarketLocationQuery, setNewMarketLocationQuery] = useState<string>('');
  const [newMarketLocationSuggestions, setNewMarketLocationSuggestions] = useState<SearchResult[]>([]);
  const [newMarketCoords, setNewMarketCoords] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [isSearchingMarketLoc, setIsSearchingMarketLoc] = useState<boolean>(false);
  const [isAutoLocatingMarket, setIsAutoLocatingMarket] = useState<boolean>(false);
  const [marketLocationError, setMarketLocationError] = useState<string>('');
  const marketLocTimeoutRef = useRef<number | null>(null);

  // Market Viewing / Purchase Requests & Item Owner Pop-ups
  const [marketRequests, setMarketRequests] = useState<MarketRequest[]>(() => {
    try {
      const saved = localStorage.getItem('geopulse_market_requests_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // defaults
    }
    return [];
  });
  const [marketActionModal, setMarketActionModal] = useState<{ type: 'viewing' | 'buy'; item: MarketItem } | null>(null);
  const [viewingDate, setViewingDate] = useState<string>(() => {
    try {
      return new Date().toISOString().split('T')[0];
    } catch {
      return '2026-12-17';
    }
  });
  const [viewingTime, setViewingTime] = useState<string>(() => {
    try {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch {
      return '16:00';
    }
  });
  const [marketActionPreferredTime, setMarketActionPreferredTime] = useState<string>('Today, 4:00 PM');
  const [marketActionNote, setMarketActionNote] = useState<string>('');
  const [viewingInterestPrompt, setViewingInterestPrompt] = useState<{
    item: MarketItem;
    date: string;
    time: string;
    note?: string;
    req?: MarketRequest;
    isExactTimeReached?: boolean;
  } | null>(null);
  const [ownerViewingAlert, setOwnerViewingAlert] = useState<{
    buyerName: string;
    itemTitle: string;
    location: string;
    scheduledTime: string;
    etaMinutes: number;
  } | null>(null);
  const [activeOwnerPopupRequest, setActiveOwnerPopupRequest] = useState<MarketRequest | null>(null);
  const [viewingBuyerProfileRequest, setViewingBuyerProfileRequest] = useState<MarketRequest | null>(null);
  const [showOwnerRequestsModal, setShowOwnerRequestsModal] = useState<boolean>(false);

  // Map Zoom, Notifications & Sound Settings state
  const [mapZoom, setMapZoom] = useState<number>(13);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('geopulse_sound_enabled_v1');
      if (saved !== null) return JSON.parse(saved);
    } catch {
      // default true
    }
    return true;
  });
  const [bellSoundEnabled, setBellSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('geopulse_bell_sound_enabled_v1');
      if (saved !== null) return JSON.parse(saved);
    } catch {
      // default true
    }
    return true;
  });
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const bellSoundEnabledRef = useRef<boolean>(bellSoundEnabled);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [isBellRinging, setIsBellRinging] = useState<boolean>(false);
  const bellRingTimeoutRef = useRef<number | null>(null);

  // User Country & Currency state (strictly automatic from browser timezone/locale & GPS country)
  const [currencyInfo, setCurrencyInfo] = useState<CurrencyInfo>(() => {
    try {
      localStorage.removeItem('geopulse_currency_manual_v1');
      const saved = localStorage.getItem('geopulse_currency_info_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.currencyCode && parsed?.currencySymbol && parsed?.countryCode) {
          return parsed;
        }
      }
    } catch {
      // fallback to locale/timezone
    }
    return detectInitialCountryAndCurrency();
  });
  const [isDetectingCurrency, setIsDetectingCurrency] = useState<boolean>(false);
  const currencySymbol = currencyInfo.currencySymbol;
  const fmtMoney = (text: string) => localizeMoneyString(text, currencySymbol);

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const saved = localStorage.getItem('geopulse_notifications_v1');
      if (saved !== null) return JSON.parse(saved);
    } catch {
      // defaults
    }
    return INITIAL_NOTIFICATIONS;
  });
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(false);

  const floatingTools = useMemo(() => {
    const toolComponents = [
      Wrench,
      Hammer,
      Paintbrush,
      Drill,
      Axe,
      Ruler,
      Scissors,
      HardHat,
      Pickaxe,
      Shovel,
      Cog,
      Flashlight,
      PencilRuler,
      PaintBucket,
      Construction,
    ];
    const slotPositions = [
      'top-[5%] left-[6%]',
      'top-[8%] left-[26%]',
      'top-[6%] left-[52%]',
      'top-[9%] left-[76%]',
      'top-[14%] left-[90%]',
      'top-[18%] left-[12%]',
      'top-[21%] left-[38%]',
      'top-[19%] left-[64%]',
      'top-[25%] left-[84%]',
      'top-[30%] left-[4%]',
      'top-[33%] left-[22%]',
      'top-[31%] left-[48%]',
      'top-[35%] left-[72%]',
      'top-[41%] left-[91%]',
      'top-[45%] left-[11%]',
      'top-[48%] left-[34%]',
      'top-[46%] left-[58%]',
      'top-[52%] left-[81%]',
      'top-[57%] left-[5%]',
      'top-[60%] left-[27%]',
      'top-[59%] left-[49%]',
      'top-[63%] left-[69%]',
      'top-[68%] left-[88%]',
      'top-[73%] left-[15%]',
      'top-[76%] left-[41%]',
      'top-[74%] left-[63%]',
      'top-[82%] left-[7%]',
      'top-[84%] left-[79%]',
    ];
    const sizeClasses = ['w-7 h-7', 'w-8 h-8', 'w-9 h-9', 'w-10 h-10', 'w-11 h-11', 'w-12 h-12'];
    const colorClasses = [
      'text-sky-300/25',
      'text-blue-200/25',
      'text-cyan-300/25',
      'text-amber-300/25',
      'text-emerald-300/20',
      'text-indigo-200/25',
      'text-white/20',
    ];
    const rotateClasses = ['-rotate-12', 'rotate-6', 'rotate-12', '-rotate-6', 'rotate-45', '-rotate-45', 'rotate-0'];
    const animClasses = [
      'animate-tool-float-1',
      'animate-tool-float-2',
      'animate-tool-float-3',
      'animate-tool-float-4',
    ];

    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    return slotPositions.map((pos, idx) => ({
      id: idx,
      Icon: pick(toolComponents),
      pos,
      size: pick(sizeClasses),
      color: pick(colorClasses),
      rotate: pick(rotateClasses),
      anim: pick(animClasses),
      hasCardBadge: Math.random() > 0.55,
    }));
  }, [activeModal]);

  const isMapVisible = activeModal === 'gigs';
  const isNonMapTabActive = !isMapVisible;

  useEffect(() => {
    if (activeModal === 'gigs' && mapRef.current) {
      mapRef.current.invalidateSize({ animate: false });
    }
  }, [activeModal]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      localStorage.setItem('geopulse_sound_enabled_v1', JSON.stringify(soundEnabled));
    } catch (e) {
      console.error('Failed to save sound preference', e);
    }
  }, [soundEnabled]);

  useEffect(() => {
    bellSoundEnabledRef.current = bellSoundEnabled;
    try {
      localStorage.setItem('geopulse_bell_sound_enabled_v1', JSON.stringify(bellSoundEnabled));
    } catch (e) {
      console.error('Failed to save bell sound preference', e);
    }
  }, [bellSoundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_notifications_v1', JSON.stringify(notifications));
    } catch (e) {
      console.error('Failed to save notifications', e);
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_currency_info_v1', JSON.stringify(currencyInfo));
    } catch (e) {
      console.error('Failed to save currency info', e);
    }
  }, [currencyInfo]);

  const detectCountryCurrencyFromCoords = async (lat: number, lng: number) => {
    setIsDetectingCurrency(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=3&addressdetails=1`);
      const data = await res.json();
      const cc = data?.address?.country_code;
      const countryName = data?.address?.country;
      if (cc) {
        setCurrencyInfo(getCurrencyInfoByCountry(cc, countryName));
      }
    } catch {
      // Keep current locale/cached currency on network error
    } finally {
      setIsDetectingCurrency(false);
    }
  };

  const playClickSound = (force = false) => {
    if (!force && !soundEnabledRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.052);
    } catch {
      // Ignore if audio API restricted
    }
  };

  const playCoinsSound = () => {
    if (!soundEnabledRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const playTone = (freq: number, delay: number, dur: number) => {
        const t = now + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.25, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.01);
      };
      playTone(1567.98, 0, 0.12);
      playTone(2093.00, 0.06, 0.18);
      playTone(2637.02, 0.12, 0.25);
    } catch {
      // Ignore if audio API restricted
    }
  };

  const playNotificationBellSound = (force = false) => {
    if (!force && !bellSoundEnabledRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;

      const triggerLoudBellChime = () => {
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-10, ctx.currentTime);
        compressor.knee.setValueAtTime(12, ctx.currentTime);
        compressor.ratio.setValueAtTime(6, ctx.currentTime);
        compressor.attack.setValueAtTime(0.002, ctx.currentTime);
        compressor.release.setValueAtTime(0.15, ctx.currentTime);
        compressor.connect(ctx.destination);

        const strikeBell = (startOffset: number, baseFreq: number, peakGain: number, decay: number) => {
          const t0 = ctx.currentTime + startOffset;
          const harmonics: Array<{ mult: number; amp: number; wave: OscillatorType }> = [
            { mult: 1, amp: 1.0, wave: 'triangle' },
            { mult: 1.5, amp: 0.65, wave: 'sine' },
            { mult: 2.0, amp: 0.55, wave: 'sine' },
            { mult: 2.756, amp: 0.35, wave: 'sine' },
          ];
          harmonics.forEach(({ mult, amp, wave }) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = wave;
            osc.frequency.setValueAtTime(baseFreq * mult, t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(peakGain * amp, t0 + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0008, t0 + decay);
            osc.connect(gain);
            gain.connect(compressor);
            osc.start(t0);
            osc.stop(t0 + decay + 0.02);
          });
        };

        // Loud two-tone resonant bell alert ("Ding-Dong!")
        strikeBell(0, 987.77, 0.72, 0.42);
        strikeBell(0.17, 1318.51, 0.85, 0.68);
      };

      if (ctx.state === 'suspended') {
        ctx.resume().then(triggerLoudBellChime).catch(() => {});
      } else {
        triggerLoudBellChime();
      }
    } catch {
      // Ignore if audio API restricted
    }
  };

  const pushNotification = (
    category: 'item' | 'service' | 'referral',
    title: string,
    message: string,
    targetId?: number
  ) => {
    setNotifications(prev => [
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        category,
        title,
        message,
        time: 'Just now',
        read: false,
        targetId,
      },
      ...prev,
    ]);
    playNotificationBellSound();
    setIsBellRinging(true);
    if (bellRingTimeoutRef.current) {
      window.clearTimeout(bellRingTimeoutRef.current);
    }
    bellRingTimeoutRef.current = window.setTimeout(() => {
      setIsBellRinging(false);
    }, 1800);
  };

  const handleOpenNotificationSource = (n: AppNotification) => {
    playClickSound();
    setNotifications(prev => prev.map(item => (item.id === n.id ? { ...item, read: true } : item)));
    setShowNotificationsModal(false);

    if (n.category === 'item') {
      const matchedItem =
        (n.targetId !== undefined ? marketItems.find(m => m.id === n.targetId) : undefined) ||
        marketItems.find(m => n.message.toLowerCase().includes(m.title.toLowerCase())) ||
        marketItems[0];

      setActiveModal('market');
      if (matchedItem) {
        setMarketModalSlideIndex(0);
        setSelectedMarketItem(matchedItem);
        if (matchedItem.lat !== undefined && matchedItem.lng !== undefined && mapRef.current) {
          mapRef.current.setView([matchedItem.lat, matchedItem.lng], 15, { animate: true });
        }
      }
      return;
    }

    if (n.category === 'service') {
      const matchedSeeker =
        (n.targetId !== undefined ? seekers.find(s => s.id === n.targetId) : undefined) ||
        seekers.find(s => n.message.toLowerCase().includes(s.name.toLowerCase())) ||
        seekers[0];

      setActiveModal('seekers');
      if (matchedSeeker) {
        setSelectedSeeker(matchedSeeker);
        if (matchedSeeker.lat !== undefined && matchedSeeker.lng !== undefined && mapRef.current) {
          mapRef.current.setView([matchedSeeker.lat, matchedSeeker.lng], 15, { animate: true });
        }
      }
      return;
    }

    // Referral notification -> Referrals view (or specific referral profile / Referral Link Board)
    const matchedReferral =
      (n.targetId !== undefined ? referrals.find(r => r.id === n.targetId) : undefined) ||
      referrals.find(r => n.message.toLowerCase().includes(r.name.toLowerCase()));

    setActiveModal('referrals');
    if (matchedReferral) {
      setSelectedReferral(matchedReferral);
    } else {
      setShowReferralBoard(true);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_link_referrals_v1', JSON.stringify(referrals));
    } catch (e) {
      console.error('Failed to save referrals', e);
    }
  }, [referrals]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_market_v1', JSON.stringify(marketItems));
    } catch (e) {
      console.error('Failed to save market items', e);
    }
  }, [marketItems]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_market_requests_v1', JSON.stringify(marketRequests));
    } catch (e) {
      console.error('Failed to save market requests', e);
    }
  }, [marketRequests]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_seekers_v3', JSON.stringify(seekers));
    } catch (e) {
      console.error('Failed to save seekers', e);
    }
  }, [seekers]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_subscription_monthly_fee_v1', String(subscriptionMonthlyFee));
    } catch (e) {
      console.error('Failed to save subscription monthly fee', e);
    }
  }, [subscriptionMonthlyFee]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_referral_trial_days_v1', String(referralTrialDays));
    } catch (e) {
      console.error('Failed to save referral trial days', e);
    }
  }, [referralTrialDays]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_referral_bank_details_v1', JSON.stringify(bankDetails));
    } catch (e) {
      console.error('Failed to save bank transfer details', e);
    }
  }, [bankDetails]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_user_signup_v1', JSON.stringify(signupState));
    } catch (e) {
      console.error('Failed to save signup verification state', e);
    }
  }, [signupState]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_user_warnings_v1', String(userWarnings));
    } catch {}
  }, [userWarnings]);

  useEffect(() => {
    try {
      localStorage.setItem('geopulse_account_frozen_v1', JSON.stringify(isAccountFrozen));
    } catch {}
  }, [isAccountFrozen]);

  // Referral response accountability timer (24h warning, 5h grace period -> transfer to main account Lucihanomatthews@gmail.com)
  useEffect(() => {
    const interval = setInterval(() => {
      if (isAccountFrozen) return;
      setReferrals(prev => {
        let changed = false;
        const now = Date.now();
        const updated = prev.map(r => {
          if (r.status !== 'Pending' || r.transferredToMain) return r;
          const createdTime = r.createdAt ? new Date(r.createdAt).getTime() : now;
          const elapsedHours = (now - createdTime) / (1000 * 60 * 60);

          // 24 hours warning check
          if (elapsedHours >= 24 && elapsedHours < 29 && !r.warningIssued24h) {
            changed = true;
            setReferralWarningTitle('Referral Response Warning (24h)');
            setReferralWarningText(`You have pending referral "${r.name}" waiting for your response for over 24 hours. Please approve or reject it within 5 hours, or it will be transferred to the main account (Lucihanomatthews@gmail.com) and you will receive a warning.`);
            setReferralWarningModalOpen(true);
            return { ...r, warningIssued24h: true };
          }

          // 5 hours after warning (total 29 hours) expiration check -> transfer to main account Lucihanomatthews@gmail.com & 1 warning
          if (elapsedHours >= 29) {
            changed = true;
            setUserWarnings(prevWarn => {
              const nextWarn = Math.min(3, prevWarn + 1);
              if (nextWarn >= 3) {
                setIsAccountFrozen(true);
              }
              return nextWarn;
            });
            setReferralWarningTitle('Referral Transferred & Warning Issued');
            setReferralWarningText(`Your pending referral "${r.name}" was not approved or rejected within 24+5 hours and has been transferred to the main account (Lucihanomatthews@gmail.com). You have received 1 warning.`);
            setReferralWarningModalOpen(true);

            pushNotification(
              'referral',
              'Referral Transferred to Main Account',
              `Referral "${r.name}" transferred to Lucihanomatthews@gmail.com due to no response in 29 hours. Warning issued.`,
              Date.now()
            );

            return { ...r, status: 'Transferred' as const, transferredToMain: true };
          }

          return r;
        });

        if (changed) {
          try {
            localStorage.setItem('geopulse_link_referrals_v1', JSON.stringify(updated));
          } catch {}
        }
        return changed ? updated : prev;
      });
    }, 15000);

    return () => clearInterval(interval);
  }, [isAccountFrozen]);

  // Check scheduled viewings: prompt user and start navigation at the exact arranged time and date
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setMarketRequests(prev => {
        const targetReq = prev.find(
          req =>
            req.type === 'viewing' &&
            req.scheduledTimestamp &&
            req.scheduledTimestamp <= now &&
            !req.navigationStarted &&
            req.status !== 'rejected'
        );

        if (!targetReq) return prev;

        const matched = marketItems.find(m => m.id === targetReq.listingId) || {
          id: targetReq.listingId,
          title: targetReq.listingTitle,
          category: 'Viewing',
          price: targetReq.listingPrice,
          condition: 'Good',
          sellerName: 'Item Owner',
          location: targetReq.pickupLocation,
          description: 'Viewing item',
          image: targetReq.listingImage,
          images: [targetReq.listingImage]
        };

        const targetDate = targetReq.scheduledDate || 'Today';
        const targetTime = targetReq.scheduledTime || 'Scheduled Time';
        const updatedReq: MarketRequest = { ...targetReq, navigationStarted: true };

        playNotificationBellSound(true);
        setViewingInterestPrompt({
          item: matched,
          date: targetDate,
          time: targetTime,
          note: targetReq.note,
          req: updatedReq,
          isExactTimeReached: true,
        });

        pushNotification(
          'item',
          'Arranged Viewing Time Arrived!',
          `It is now ${targetTime}. Your arranged viewing for "${matched.title}" is ready. Confirm interest to start navigation.`,
          matched.id
        );

        return prev.map(r => (r.id === targetReq.id ? updatedReq : r));
      });
    }, 1500);

    return () => clearInterval(timer);
  }, [marketItems]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    activeLocationLogoRef.current = activeSelfieLogo;
    if (userMarkerRef.current) {
      userMarkerRef.current.setIcon(createUserLocationMarkerIcon(activeSelfieLogo));
    }
  }, [activeSelfieLogo]);

  const applySelfieAsAppLogo = (dataUrl: string) => {
    if (!dataUrl) return;
    activeLocationLogoRef.current = dataUrl;
    if (userMarkerRef.current) {
      userMarkerRef.current.setIcon(createUserLocationMarkerIcon(dataUrl));
    }
    setUserProfile(prev => {
      const updated = { ...prev, avatar: dataUrl };
      try {
        localStorage.setItem('geopulse_user_profile_v1', JSON.stringify(updated));
      } catch {
        // ignore storage quota
      }
      return updated;
    });
    setSeekers(prev =>
      prev.map(s => (s.isUserCreated ? { ...s, avatar: dataUrl } : s))
    );
  };

  useEffect(() => {
    if (signupState.selfieDataUrl && userProfile.avatar.includes('unsplash.com')) {
      applySelfieAsAppLogo(signupState.selfieDataUrl);
    }
  }, []);

  const handleGoogleSignIn = async () => {
    setSignupError('');
    setIsGoogleSigningIn(true);
    playClickSound();
    try {
      const user = await signInWithGooglePopup();
      const fullName =
        user.displayName?.trim() ||
        signupState.fullName.trim() ||
        user.email?.split('@')[0] ||
        'GeoPulse User';
      const email = user.email?.trim() || signupState.email.trim();
      const phone = user.phoneNumber?.trim() || signupState.phone.trim();

      const nameParts = fullName.split(/\s+/);
      const firstName = nameParts[0] || fullName;
      const surname = nameParts.slice(1).join(' ') || '';

      setUserProfile(prev => {
        const updated: UserProfileData = {
          ...prev,
          firstName: prev.firstName || firstName,
          surname: prev.surname || surname,
          email: prev.email || email,
          contactInfo: prev.contactInfo || phone,
        };
        try {
          localStorage.setItem('geopulse_user_profile_v1', JSON.stringify(updated));
        } catch {
          // ignore storage quota
        }
        return updated;
      });

      setSignupState(prev => ({
        ...prev,
        fullName,
        email,
        phone,
        authProvider: 'google',
        firebaseUid: user.uid,
        step: prev.selfieDataUrl
          ? prev.idDocumentDataUrl
            ? 'terms'
            : 'documents'
          : 'selfie',
      }));

      try {
        await syncFirebaseUserAccount(user, {
          fullName,
          email,
          phone,
          authProvider: 'google',
          hasSelfie: Boolean(signupState.selfieDataUrl),
          hasIdDocument: Boolean(signupState.idDocumentDataUrl),
          acceptedTerms: signupState.acceptedTerms,
          reviewStatus: signupState.reviewStatus,
        });
      } catch (syncErr) {
        console.error('Firestore profile sync warning:', syncErr);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setSignupError('Google sign-in popup was closed. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setSignupError('Popup was blocked by your browser. Please allow popups for Google sign-in.');
      } else {
        setSignupError('Google sign-in failed. Please try again or use email sign-up.');
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    playClickSound();
    try {
      await signOutFirebaseUser();
      setSignupState(prev => ({
        ...prev,
        hasSignedUp: false,
        step: 'signup',
        authProvider: undefined,
        firebaseUid: undefined,
      }));
    } catch {
      // ignore sign-out error
    }
  };

  const stopSelfieCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    if (selfieVideoRef.current) {
      selfieVideoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const startSelfieCamera = async () => {
    setCameraError('');
    setSignupError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera is not supported on this browser. Please upload a selfie photo below.');
      return;
    }
    try {
      stopSelfieCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (selfieVideoRef.current) {
        selfieVideoRef.current.srcObject = stream;
        await selfieVideoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
    } catch {
      setIsCameraActive(false);
      setCameraError('Camera access is needed to capture your face selfie. Allow camera access or take/upload a selfie below.');
    }
  };

  useEffect(() => {
    const shouldRunCamera =
      activeModal === 'profile' &&
      !signupState.hasSignedUp &&
      signupState.step === 'selfie' &&
      !signupState.selfieDataUrl;

    if (shouldRunCamera) {
      const timer = window.setTimeout(() => {
        startSelfieCamera();
      }, 60);
      return () => {
        window.clearTimeout(timer);
        stopSelfieCamera();
      };
    } else {
      stopSelfieCamera();
    }
    return () => {
      stopSelfieCamera();
    };
  }, [activeModal, signupState.hasSignedUp, signupState.step, signupState.selfieDataUrl]);

  const handleCaptureSelfie = () => {
    const video = selfieVideoRef.current;
    const canvas = selfieCanvasRef.current;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera feed is not ready yet. Wait a second or upload a selfie photo below.');
      return;
    }
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopSelfieCamera();
    setSignupState(prev => ({ ...prev, selfieDataUrl: dataUrl }));
    applySelfieAsAppLogo(dataUrl);
    setSignupError('');
    playClickSound();
  };

  const handleUploadSelfieFallback = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      stopSelfieCamera();
      setSignupState(prev => ({ ...prev, selfieDataUrl: dataUrl }));
      applySelfieAsAppLogo(dataUrl);
      setSignupError('');
      setCameraError('');
      playClickSound();
    } catch {
      setSignupError('Could not read the selected selfie image. Please try another photo.');
    }
  };

  const handleUploadIdDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSignupError('');
    try {
      if (file.type.startsWith('image/')) {
        const dataUrl = await resizeImageFileToDataUrl(file);
        setSignupState(prev => ({
          ...prev,
          idDocumentName: file.name,
          idDocumentDataUrl: dataUrl,
        }));
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Failed to read file'));
          };
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        setSignupState(prev => ({
          ...prev,
          idDocumentName: file.name,
          idDocumentDataUrl: dataUrl,
        }));
      }
      playClickSound();
    } catch {
      setSignupError('Could not upload the selected ID document. Please try again.');
    }
  };

  const playCongratsSound = () => {
    if (!soundEnabledRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.35);
      });
    } catch {
      // ignore audio restrictions
    }
  };

  // Collapse referral board, menu & modals when switching away from referrals tab
  useEffect(() => {
    if (activeModal !== 'referrals') {
      setShowReferralBoard(false);
      setShowReferralMenu(false);
      setShowBankDetailsModal(false);
    }
  }, [activeModal]);

  // Advance market slideshow tick every 2.8s only while map or market is visible
  useEffect(() => {
    if (activeModal !== 'gigs' && activeModal !== 'market') return;
    const id = window.setInterval(() => {
      setMarketSlideTick(prev => prev + 1);
    }, 2800);
    return () => window.clearInterval(id);
  }, [activeModal]);

  // Cleanup animation timers on unmount
  useEffect(() => {
    return () => {
      Object.values(animationTimersRef.current).forEach(id => window.clearInterval(id));
      Object.values(marketMarkersRef.current).forEach(m => m.remove());
    };
  }, []);

  // Ensure default destination marker when map mounts so hiring works even without GPS
  const ensureDestinationLocation = () => {
    if (userLocation) return userLocation;
    const center = mapRef.current?.getCenter();
    const fallback = {
      lat: center ? center.lat : 48.8566,
      lng: center ? center.lng : 2.3522,
      address: 'Selected Map Destination'
    };
    setUserLocation(fallback);
    if (mapRef.current && !userMarkerRef.current) {
      const userIcon = createUserLocationMarkerIcon(activeLocationLogoRef.current, false);
      userMarkerRef.current = L.marker([fallback.lat, fallback.lng], { icon: userIcon }).addTo(mapRef.current);
    }
    return fallback;
  };

  // Voice speech helper
  const speakVoice = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.1;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Initialize Leaflet Map (fast cached center, canvas renderer, buffered tiles, no fade delay)
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapRef.current) return;

    let initialLat = 48.8566;
    let initialLng = 2.3522;
    let initialZoom = 13;
    let hasCachedGps = false;

    try {
      const cached = localStorage.getItem('geopulse_last_gps_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
          initialLat = parsed.lat;
          initialLng = parsed.lng;
          initialZoom = 15;
          hasCachedGps = true;
        }
      } else if (userProfile.locationLat !== null && userProfile.locationLng !== null) {
        initialLat = userProfile.locationLat;
        initialLng = userProfile.locationLng;
        initialZoom = 15;
        hasCachedGps = true;
      }
    } catch {
      // fallback default coordinates
    }

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
      fadeAnimation: false,
      zoomAnimationThreshold: 4,
    });

    const tileLayer = createFastTileLayer(false).addTo(map);

    tileLayerRef.current = tileLayer;
    mapRef.current = map;
    setMapZoom(map.getZoom());

    if (hasCachedGps) {
      setUserLocation({ lat: initialLat, lng: initialLng, address: 'Current GPS Location' });
      const userIcon = createUserLocationMarkerIcon(activeLocationLogoRef.current, true);
      userMarkerRef.current = L.marker([initialLat, initialLng], { icon: userIcon }).addTo(map);
    }

    const handleZoomChange = () => {
      setMapZoom(map.getZoom());
    };
    map.on('zoomend', handleZoomChange);

    handleFindMe(map, true);

    return () => {
      map.off('zoomend', handleZoomChange);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync Market listings onto the map as zoom-scaled, non-touching slideshow markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const getMarkerSizeForZoom = (zoom: number) => {
      if (zoom >= 15) return 64;
      if (zoom === 14) return 52;
      if (zoom === 13) return 42;
      if (zoom === 12) return 32;
      if (zoom === 11) return 26;
      return 20;
    };

    const cardSize = getMarkerSizeForZoom(mapZoom);
    const borderPx = cardSize >= 48 ? 3 : 2;
    const pointerH = cardSize >= 48 ? 7 : cardSize >= 32 ? 5 : 4;
    const pointerW = cardSize >= 48 ? 6 : 4;
    const radiusPx = cardSize >= 48 ? 14 : cardSize >= 32 ? 10 : 7;
    const minSpacingPx = cardSize + 16; // Prevent any two items from touching each other at any zoom

    const currentIds = new Set(marketItems.filter(m => m.lat !== undefined && m.lng !== undefined).map(m => m.id));
    Object.keys(marketMarkersRef.current).forEach(key => {
      const id = Number(key);
      if (!currentIds.has(id)) {
        marketMarkersRef.current[id].remove();
        delete marketMarkersRef.current[id];
      }
    });

    const placedPoints: Array<{ x: number; y: number }> = [];

    marketItems.forEach((item) => {
      if (item.lat === undefined || item.lng === undefined) return;

      // Project into pixel coordinates at current zoom and push apart if overlapping
      const basePt = map.project([item.lat, item.lng], mapZoom);
      let px = basePt.x;
      let py = basePt.y;
      let spiralAngle = 0;
      let spiralRadius = 0;

      while (placedPoints.some(p => Math.hypot(p.x - px, p.y - py) < minSpacingPx)) {
        spiralAngle += 0.85;
        spiralRadius += 5;
        px = basePt.x + Math.cos(spiralAngle) * spiralRadius;
        py = basePt.y + Math.sin(spiralAngle) * spiralRadius;
      }
      placedPoints.push({ x: px, y: py });

      const displayLatLng = map.unproject(L.point(px, py), mapZoom);

      const imgs = item.images && item.images.length > 0 ? item.images.slice(0, 4) : [item.image];
      const firstImg = imgs[0] || item.image;
      const safeTitle = item.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const localizedPrice = localizeMoneyString(item.price, currencySymbol);
      const safePrice = localizedPrice.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const showDots = imgs.length > 1 && cardSize >= 36;
      const showPrice = cardSize >= 36;
      const dotsHtml = showDots
        ? `<div id="market-pin-dots-${item.id}" style="position:absolute;top:4px;right:4px;display:flex;gap:2px;background:rgba(15,23,42,0.7);padding:2px 4px;border-radius:9999px;">
            ${imgs.map((_, idx) => `<span style="width:3.5px;height:3.5px;border-radius:50%;background:${idx === 0 ? '#ffffff' : 'rgba(255,255,255,0.4)'};display:block;"></span>`).join('')}
           </div>`
        : '';
      const priceHtml = showPrice
        ? `<div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(to top, rgba(15,23,42,0.9), transparent);padding:8px 4px 2px 4px;display:flex;align-items:center;">
            <span style="color:#ffffff;font-size:${cardSize >= 50 ? 10 : 8}px;font-weight:800;letter-spacing:-0.01em;line-height:1;">${safePrice}</span>
          </div>`
        : '';

      const html = `<div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="box-sizing:border-box;position:relative;width:${cardSize}px;height:${cardSize}px;border-radius:${radiusPx}px;overflow:hidden;border:${borderPx}px solid #ffffff;box-shadow:0 6px 16px rgba(15,23,42,0.36);background:#0f172a;">
          <img id="market-pin-img-${item.id}" src="${firstImg}" alt="${safeTitle}" style="width:100%;height:100%;object-fit:cover;display:block;" />
          ${dotsHtml}
          ${priceHtml}
        </div>
        <div style="width:0;height:0;border-left:${pointerW}px solid transparent;border-right:${pointerW}px solid transparent;border-top:${pointerH}px solid #ffffff;margin-top:-1px;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.22));"></div>
      </div>`;

      const totalH = cardSize + pointerH;
      const iconPin = L.divIcon({
        className: 'market-slideshow-marker',
        html,
        iconSize: [cardSize, totalH],
        iconAnchor: [Math.round(cardSize / 2), totalH - 1],
      });

      const existing = marketMarkersRef.current[item.id];
      if (existing) {
        existing.setLatLng([displayLatLng.lat, displayLatLng.lng]);
        existing.setIcon(iconPin);
        existing.off('click');
        existing.on('click', () => {
          playClickSound();
          setMarketModalSlideIndex(0);
          setSelectedMarketItem(item);
        });
      } else {
        const marker = L.marker([displayLatLng.lat, displayLatLng.lng], { icon: iconPin, zIndexOffset: 240 }).addTo(map);
        marker.on('click', () => {
          playClickSound();
          setMarketModalSlideIndex(0);
          setSelectedMarketItem(item);
        });
        marketMarkersRef.current[item.id] = marker;
      }
    });
  }, [marketItems, mapZoom, currencySymbol]);

  // Smoothly cycle slideshow images on map markers without recreating Leaflet markers
  useEffect(() => {
    marketItems.forEach((item) => {
      const imgs = item.images && item.images.length > 0 ? item.images.slice(0, 4) : [item.image];
      if (imgs.length <= 1) return;
      const activeIdx = marketSlideTick % imgs.length;
      const imgEl = document.getElementById(`market-pin-img-${item.id}`) as HTMLImageElement | null;
      if (imgEl && imgEl.src !== imgs[activeIdx]) {
        imgEl.src = imgs[activeIdx];
      }
      const dotsWrap = document.getElementById(`market-pin-dots-${item.id}`);
      if (dotsWrap) {
        Array.from(dotsWrap.children).forEach((dot, idx) => {
          (dot as HTMLElement).style.background = idx === activeIdx ? '#ffffff' : 'rgba(255,255,255,0.4)';
        });
      }
    });
  }, [marketSlideTick, marketItems]);

  const toggleSatelliteView = () => {
    if (!mapRef.current || !tileLayerRef.current) return;
    const nextState = !isSatellite;
    setIsSatellite(nextState);

    mapRef.current.removeLayer(tileLayerRef.current);
    tileLayerRef.current = createFastTileLayer(nextState).addTo(mapRef.current);
  };

  const handleFindMe = (customMap?: L.Map, isInitialAuto = false) => {
    const map = customMap || mapRef.current;
    if (!map) return;

    if (!isInitialAuto) setIsLocating(true);
    if (!navigator.geolocation) {
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const center = map.getCenter();
        const movedKm = haversineKm(center.lat, center.lng, latitude, longitude);

        try {
          localStorage.setItem('geopulse_last_gps_v1', JSON.stringify({ lat: latitude, lng: longitude }));
        } catch {
          // ignore storage quota
        }

        setUserLocation({ lat: latitude, lng: longitude, address: 'Current GPS Location' });
        detectCountryCurrencyFromCoords(latitude, longitude);
        setIsLocating(false);

        if (userMarkerRef.current) {
          userMarkerRef.current.setLatLng([latitude, longitude]);
        } else {
          const userIcon = createUserLocationMarkerIcon(activeLocationLogoRef.current, true);
          userMarkerRef.current = L.marker([latitude, longitude], { icon: userIcon }).addTo(map);
        }

        if (!isInitialAuto || movedKm > 1.0) {
          map.setView([latitude, longitude], 15, { animate: !isInitialAuto });
        }
      },
      () => {
        setIsLocating(false);
      },
      { enableHighAccuracy: false, timeout: 2500, maximumAge: 300000 }
    );
  };

  const handleSearchChange = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=6`);
      const data = await res.json();
      setSearchResults(data);
    } catch (err) {
      console.error('Search error:', err);
    }
  };

  const selectSearchResult = (item: SearchResult) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    const name = item.display_name;

    setSearchQuery(name);
    setUserLocation({ lat, lng, address: name });
    setSearchResults([]);

    if (mapRef.current) {
      mapRef.current.setView([lat, lng], 15, { animate: true });

      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([lat, lng]);
      } else {
        const userIcon = createUserLocationMarkerIcon(activeLocationLogoRef.current, true);
        userMarkerRef.current = L.marker([lat, lng], { icon: userIcon }).addTo(mapRef.current);
      }
    }
  };

  const handleZoomIn = () => {
    if (mapRef.current) mapRef.current.zoomIn();
  };

  const handleZoomOut = () => {
    if (mapRef.current) mapRef.current.zoomOut();
  };

  const cleanupGigMapLayers = (gigId: number) => {
    if (animationTimersRef.current[gigId]) {
      window.clearInterval(animationTimersRef.current[gigId]);
      delete animationTimersRef.current[gigId];
    }
    if (routeLinesRef.current[gigId]) {
      routeLinesRef.current[gigId].remove();
      delete routeLinesRef.current[gigId];
    }
    if (carMarkersRef.current[gigId]) {
      carMarkersRef.current[gigId].remove();
      delete carMarkersRef.current[gigId];
    }
  };

  const focusOnGig = (gigId: number) => {
    if (!mapRef.current) return;
    const line = routeLinesRef.current[gigId];
    const car = carMarkersRef.current[gigId];
    if (line) {
      mapRef.current.fitBounds(line.getBounds(), { padding: [70, 70], maxZoom: 16 });
    } else if (car) {
      mapRef.current.setView(car.getLatLng(), 15, { animate: true });
    }
  };

  const fitAllActiveGigs = () => {
    if (!mapRef.current) return;
    const layers: L.Layer[] = [
      ...Object.values(routeLinesRef.current),
      ...Object.values(carMarkersRef.current),
    ];
    if (userMarkerRef.current) layers.push(userMarkerRef.current);
    if (layers.length > 0) {
      const group = L.featureGroup(layers);
      mapRef.current.fitBounds(group.getBounds(), { padding: [70, 70], maxZoom: 16 });
    }
  };

  // Fetch real road directions with cartoon car animation following every road turn to user destination
  const addRouteAndCarForSeeker = async (
    seeker: SeekerService,
    dest: { lat: number; lng: number },
    routeColor: string,
    originOverride?: { lat: number; lng: number }
  ) => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    // If seeker is too far (> 40 km) from current map destination or missing coords, spawn them locally nearby at a distinct angle
    let seekerLat = originOverride ? originOverride.lat : seeker.lat;
    let seekerLng = originOverride ? originOverride.lng : seeker.lng;
    const distFromDest =
      seekerLat !== undefined && seekerLng !== undefined
        ? haversineKm(seekerLat, seekerLng, dest.lat, dest.lng)
        : 999;

    if (seekerLat === undefined || seekerLng === undefined || distFromDest > 40 || distFromDest < 0.15) {
      const angle = ((seeker.id * 67) % 360) * (Math.PI / 180);
      const radiusDeg = 0.014 + ((seeker.id % 4) * 0.006); // ~1.5 - 3.5 km
      seekerLat = dest.lat + Math.cos(angle) * radiusDeg;
      seekerLng = dest.lng + Math.sin(angle) * radiusDeg;

      setSeekers(prev =>
        prev.map(s => (s.id === seeker.id ? { ...s, lat: seekerLat, lng: seekerLng } : s))
      );
    }

    let coords: [number, number][] = [];
    let totalDistanceKm = haversineKm(seekerLat, seekerLng, dest.lat, dest.lng);
    let totalDurationMin = Math.max(2, Math.round((totalDistanceKm / 28) * 60));

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${seekerLng},${seekerLat};${dest.lng},${dest.lat}?overview=full&geometries=geojson&steps=true`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        const stepCoords: [number, number][] = [];

        if (Array.isArray(route.legs)) {
          for (const leg of route.legs) {
            if (Array.isArray(leg.steps)) {
              for (const step of leg.steps) {
                const rawPts = step?.geometry?.coordinates;
                if (Array.isArray(rawPts)) {
                  for (const c of rawPts as [number, number][]) {
                    const pt: [number, number] = [c[1], c[0]];
                    const prevPt = stepCoords[stepCoords.length - 1];
                    if (!prevPt || prevPt[0] !== pt[0] || prevPt[1] !== pt[1]) {
                      stepCoords.push(pt);
                    }
                  }
                }
              }
            }
          }
        }

        if (stepCoords.length >= 2) {
          coords = stepCoords;
        } else if (route.geometry?.coordinates) {
          coords = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]) as [number, number][];
        }

        totalDistanceKm = Math.max(0.2, +(route.distance / 1000).toFixed(1));
        totalDurationMin = Math.max(1, Math.round(route.duration / 60));
      }
    } catch (err) {
      console.error('OSRM Road Routing error, using fallback path:', err);
    }

    // Fallback multi-step route if OSRM was unreachable
    if (coords.length < 2) {
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        coords.push([
          seekerLat + (dest.lat - seekerLat) * t,
          seekerLng + (dest.lng - seekerLng) * t,
        ]);
      }
    }

    // Ensure final point connects right into the user's destination marker
    const lastPt = coords[coords.length - 1];
    if (haversineKm(lastPt[0], lastPt[1], dest.lat, dest.lng) > 0.005) {
      coords.push([dest.lat, dest.lng]);
    }

    // Precompute cumulative road distances along every segment so the car follows every turn accurately
    const cumDistances: number[] = [0];
    for (let i = 1; i < coords.length; i++) {
      const segKm = haversineKm(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
      cumDistances.push(cumDistances[i - 1] + segKm);
    }
    const polyTotalKm = cumDistances[cumDistances.length - 1] || totalDistanceKm;

    const getBearingDeg = (from: [number, number], to: [number, number]) => {
      const dLng = ((to[1] - from[1]) * Math.PI) / 180;
      const lat1 = (from[0] * Math.PI) / 180;
      const lat2 = (to[0] * Math.PI) / 180;
      const y = Math.sin(dLng) * Math.cos(lat2);
      const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
      return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    };

    const initialHeading = coords.length > 1 ? getBearingDeg(coords[0], coords[1]) : 0;

    cleanupGigMapLayers(seeker.id);

    const line = L.polyline(coords, {
      color: routeColor,
      weight: 5,
      opacity: 0.92,
      lineJoin: 'round',
      lineCap: 'round'
    }).addTo(map);
    routeLinesRef.current[seeker.id] = line;

    // Fit all active routes cleanly on the map
    setTimeout(() => fitAllActiveGigs(), 100);

    const badgeId = `car-badge-${seeker.id}`;
    const vehicleId = `car-vehicle-${seeker.id}`;

    const carIcon = L.divIcon({
      className: 'realistic-car-marker',
      html: `<div style="display: flex; flex-direction: column; align-items: center; transform: translateY(-10px);">
        <div id="${badgeId}" style="background: rgba(255,255,255,0.96); color: #0f172a; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 9999px; box-shadow: 0 4px 10px rgba(15,23,42,0.28); border: 1.5px solid ${routeColor}; white-space: nowrap; margin-bottom: 3px;">
          ${seeker.name.split(' ')[0]} • ${totalDistanceKm.toFixed(1)} km • ${totalDurationMin}m
        </div>
        <div id="${vehicleId}" style="width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; transform: rotate(${initialHeading}deg); filter: drop-shadow(0 4px 6px rgba(15,23,42,0.55));">
          <svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="car-body-${seeker.id}" x1="10" y1="3" x2="30" y2="37" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#F8FAFC"/>
                <stop offset="45%" stop-color="#CBD5E1"/>
                <stop offset="100%" stop-color="#64748B"/>
              </linearGradient>
              <linearGradient id="car-glass-${seeker.id}" x1="13" y1="11" x2="27" y2="27" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#334155"/>
                <stop offset="50%" stop-color="#0F172A"/>
                <stop offset="100%" stop-color="#1E293B"/>
              </linearGradient>
              <radialGradient id="car-beam-${seeker.id}" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#FEF9C3" stop-opacity="1"/>
                <stop offset="100%" stop-color="#FDE047" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect x="8.5" y="9" width="2.2" height="5.5" rx="1" fill="#0F172A"/>
            <rect x="29.3" y="9" width="2.2" height="5.5" rx="1" fill="#0F172A"/>
            <rect x="8.5" y="25.5" width="2.2" height="5.5" rx="1" fill="#0F172A"/>
            <rect x="29.3" y="25.5" width="2.2" height="5.5" rx="1" fill="#0F172A"/>
            <path d="M7.5 14.2L10 13.5V15.5L7.5 15.2V14.2Z" fill="#94A3B8"/>
            <path d="M32.5 14.2L30 13.5V15.5L32.5 15.2V14.2Z" fill="#94A3B8"/>
            <rect x="10.2" y="3.8" width="19.6" height="32.4" rx="7.5" fill="url(#car-body-${seeker.id})" stroke="#FFFFFF" stroke-width="1"/>
            <path d="M13.5 6.5C16.5 5.6 23.5 5.6 26.5 6.5" stroke="#94A3B8" stroke-width="0.9" stroke-linecap="round"/>
            <path d="M12.6 11.2C14.8 9.6 25.2 9.6 27.4 11.2L26.1 17H13.9L12.6 11.2Z" fill="url(#car-glass-${seeker.id})"/>
            <rect x="13.8" y="17.2" width="12.4" height="7.4" rx="2.5" fill="#E2E8F0" stroke="#94A3B8" stroke-width="0.7"/>
            <path d="M14.2 18.6L16.5 17.5" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="1" stroke-linecap="round"/>
            <path d="M13.9 24.8H26.1L27 29C24.5 30.2 15.5 30.2 13 29L13.9 24.8Z" fill="url(#car-glass-${seeker.id})"/>
            <circle cx="13.4" cy="5.6" r="2.1" fill="url(#car-beam-${seeker.id})"/>
            <circle cx="26.6" cy="5.6" r="2.1" fill="url(#car-beam-${seeker.id})"/>
            <rect x="12" y="5.2" width="2.8" height="1.4" rx="0.7" fill="#FEF08A"/>
            <rect x="25.2" y="5.2" width="2.8" height="1.4" rx="0.7" fill="#FEF08A"/>
            <rect x="12.2" y="34.2" width="3.2" height="1.4" rx="0.7" fill="#EF4444"/>
            <rect x="24.6" y="34.2" width="3.2" height="1.4" rx="0.7" fill="#EF4444"/>
          </svg>
        </div>
      </div>`,
      iconSize: [148, 62],
      iconAnchor: [74, 44]
    });

    const carMarker = L.marker(coords[0], { icon: carIcon, zIndexOffset: 500 }).addTo(map);
    carMarker.on('click', () => {
      setSelectedGigId(seeker.id);
      focusOnGig(seeker.id);
    });
    carMarkersRef.current[seeker.id] = carMarker;

    // Initialize ActiveGig metrics
    setActiveGigs(prev =>
      prev.map(g =>
        g.id === seeker.id
          ? {
              ...g,
              totalDistanceKm,
              remainingDistanceKm: totalDistanceKm,
              etaMinutes: totalDurationMin,
              arrivalTimeText: formatArrivalClock(totalDurationMin),
              progress: 0,
              arrived: false,
            }
          : g
      )
    );

    // Move smoothly along every single road segment by distance (~45s total)
    const targetDurationMs = 45000;
    const tickMs = 80;
    const startTime = Date.now();
    let segIndex = 0;
    let lastUiSync = 0;

    const timerId = window.setInterval(() => {
      const marker = carMarkersRef.current[seeker.id];
      if (!marker) {
        window.clearInterval(timerId);
        return;
      }

      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / targetDurationMs);
      const targetDistKm = progress * polyTotalKm;

      // Advance along exact cumulative road segments
      while (segIndex < cumDistances.length - 2 && cumDistances[segIndex + 1] < targetDistKm) {
        segIndex += 1;
      }

      const segStartDist = cumDistances[segIndex];
      const segEndDist = cumDistances[segIndex + 1];
      const segLen = segEndDist - segStartDist;
      const segT = segLen > 0 ? Math.min(1, Math.max(0, (targetDistKm - segStartDist) / segLen)) : 1;

      const fromPt = coords[segIndex];
      const toPt = coords[Math.min(coords.length - 1, segIndex + 1)];
      const currentLat = fromPt[0] + (toPt[0] - fromPt[0]) * segT;
      const currentLng = fromPt[1] + (toPt[1] - fromPt[1]) * segT;

      marker.setLatLng([currentLat, currentLng]);

      // Rotate cartoon car SVG along current road segment direction
      const vehicleEl = document.getElementById(vehicleId);
      if (vehicleEl && (fromPt[0] !== toPt[0] || fromPt[1] !== toPt[1])) {
        const heading = getBearingDeg(fromPt, toPt);
        vehicleEl.style.transform = `rotate(${heading}deg)`;
      }

      const remainingKm = Math.max(0, +(totalDistanceKm * (1 - progress)).toFixed(1));
      const etaLeft = Math.max(0, Math.ceil(totalDurationMin * (1 - progress)));
      const arrived = progress >= 1;

      // Sync badge text and React state ~3x/sec or on arrival
      const now = Date.now();
      if (arrived || now - lastUiSync >= 320) {
        lastUiSync = now;

        const badgeEl = document.getElementById(badgeId);
        if (badgeEl) {
          badgeEl.textContent = `${seeker.name.split(' ')[0]} • ${arrived ? 'Arrived' : `${remainingKm.toFixed(1)} km • ${etaLeft}m`}`;
          if (arrived) {
            badgeEl.style.background = '#10b981';
            badgeEl.style.color = '#ffffff';
          }
        }

        setActiveGigs(prev =>
          prev.map(g =>
            g.id === seeker.id
              ? {
                  ...g,
                  remainingDistanceKm: remainingKm,
                  etaMinutes: etaLeft,
                  arrivalTimeText: arrived ? 'Arrived' : formatArrivalClock(etaLeft),
                  progress,
                  arrived,
                }
              : g
          )
        );
      }

      if (arrived) {
        window.clearInterval(timerId);
        delete animationTimersRef.current[seeker.id];
        speakVoice('Arrived');
      }
    }, tickMs);

    animationTimersRef.current[seeker.id] = timerId;
  };

  const handleHireService = (seeker: SeekerService) => {
    if (seeker.status === 'busy') {
      setPopupMessage({
        title: 'Service Currently Busy',
        subtitle: `${seeker.name} is already hired and on an active gig. Please choose another available service provider.`
      });
      return;
    }

    const dest = ensureDestinationLocation();
    const colorIndex = activeGigs.length % ROUTE_COLORS.length;
    const routeColor = ROUTE_COLORS[colorIndex];
    const initialDistKm =
      seeker.lat && seeker.lng
        ? Math.min(8, Math.max(0.5, +haversineKm(seeker.lat, seeker.lng, dest.lat, dest.lng).toFixed(1)))
        : 1.5;
    const initialEta = Math.max(2, Math.round((initialDistKm / 25) * 60));

    setSeekers(prev => prev.map(s => s.id === seeker.id ? { ...s, status: 'busy' } : s));
    setSelectedSeeker(null);
    setActiveModal('gigs');
    setPendingSeeker(seeker);
    setHiringState('waiting');

    setTimeout(() => {
      setHiringState('idle');
      const newGig: ActiveGig = {
        ...seeker,
        status: 'busy',
        totalDistanceKm: initialDistKm,
        remainingDistanceKm: initialDistKm,
        etaMinutes: initialEta,
        arrivalTimeText: formatArrivalClock(initialEta),
        progress: 0,
        arrived: false,
        routeColor,
      };
      setActiveGigs(prev => [...prev, newGig]);
      setActiveModal('gigs');
      speakVoice("Start navigation");

      addRouteAndCarForSeeker(seeker, dest, routeColor);
      setPendingSeeker(null);
    }, 1800);
  };

  const handleCompleteGig = (seeker: ActiveGig) => {
    speakVoice("Arrived");
    setRatingTargetSeeker(seeker);
    setSelectedRating(5);
    setRatingModalOpen(true);
  };

  const handleRatingSubmit = () => {
    if (!ratingTargetSeeker) return;
    playCoinsSound();
    const target = ratingTargetSeeker;

    setSeekers(prev => prev.map(s => {
      if (s.id === target.id) {
        const newCount = s.reviewsCount + 1;
        const newRating = +(((s.rating * s.reviewsCount) + selectedRating) / newCount).toFixed(1);
        return { ...s, rating: newRating, reviewsCount: newCount, status: 'available' };
      }
      return s;
    }));

    // Cleanup active gig, route line, car marker, timer
    setActiveGigs(prev => prev.filter(g => g.id !== target.id));
    cleanupGigMapLayers(target.id);

    setRatingModalOpen(false);
    setPopupMessage({
      title: target.workTrade === 'Market Pickup' ? 'Trip Completed!' : 'Gig Completed!',
      subtitle: `Thank you for rating ${target.name} (${selectedRating} ⭐)!`,
      badge: 'User Confirmation'
    });
    setQueuedPopup({
      title: `Congratulations ${target.name}!`,
      subtitle:
        target.workTrade === 'Market Pickup'
          ? `Your market ${target.role.toLowerCase()} completed with a ${selectedRating}-star rating!`
          : `You successfully completed the gig and received a ${selectedRating}-star rating! Your updated rating now appears in Seekers.`,
      badge: target.workTrade === 'Market Pickup' ? 'Market Notification' : 'Seeker Notification'
    });

    setRatingTargetSeeker(null);
  };

  const startViewingNavigation = (
    item: MarketItem,
    dateStr: string,
    timeStr: string,
    existingReq?: MarketRequest
  ) => {
    playCoinsSound();

    const activeTrade =
      userProfile.workTrade === '__manual__'
        ? userProfile.customWorkTrade.trim()
        : userProfile.workTrade.trim();

    setSelectedMarketItem(null);
    setMarketActionModal(null);

    const req: MarketRequest = existingReq
      ? { ...existingReq, navigationStarted: true, status: 'accepted' as const }
      : {
          id: Date.now(),
          listingId: item.id,
          listingTitle: item.title,
          listingPrice: item.price,
          listingImage: item.images?.[0] || item.image,
          pickupLocation: item.location,
          type: 'viewing',
          status: 'accepted',
          preferredTime: `${dateStr} at ${timeStr}`,
          scheduledDate: dateStr,
          scheduledTime: timeStr,
          scheduledTimestamp: Date.now(),
          navigationStarted: true,
          createdAt: 'Just now',
      buyerProfile: {
        avatar: activeProfileLogo,
        firstName: userProfile.firstName.trim() || 'Jordan',
        surname: userProfile.surname.trim() || 'Blake',
        email: userProfile.email.trim() || 'jordan.blake@geopulse.app',
        locationAddress: userProfile.locationAddress.trim() || userLocation?.address || 'Local Area',
        contactInfo: userProfile.contactInfo.trim() || '+1 (555) 284-9910',
        socialLinks: userProfile.socialLinks.map(l => l.trim()).filter(Boolean),
        workTrade: activeTrade || 'Driver',
        experiences: userProfile.experiences.map(x => x.trim()).filter(Boolean).length > 0
          ? userProfile.experiences.map(x => x.trim()).filter(Boolean)
          : ['Verified GeoPulse member'],
        references: userProfile.references.map(r => r.trim()).filter(Boolean).length > 0
          ? userProfile.references.map(r => r.trim()).filter(Boolean)
          : ['GeoPulse Community Reference'],
      }
    };

    setMarketRequests(prev => [req, ...prev.filter(r => r.id !== req.id)]);

    const userPos = ensureDestinationLocation();
    const hasValidItemCoords = item.lat !== undefined && item.lng !== undefined;
    const distToItem = hasValidItemCoords
      ? haversineKm(userPos.lat, userPos.lng, item.lat!, item.lng!)
      : 999;
    const usePickupAsDest = hasValidItemCoords && distToItem <= 40 && distToItem >= 0.15;
    const navOrigin = usePickupAsDest ? { lat: userPos.lat, lng: userPos.lng } : undefined;
    const navDest = usePickupAsDest
      ? { lat: item.lat!, lng: item.lng!, address: item.location }
      : userPos;

    const colorIndex = activeGigs.length % ROUTE_COLORS.length;
    const routeColor = ROUTE_COLORS[colorIndex];
    const initialDistKm = usePickupAsDest ? Math.max(0.5, +distToItem.toFixed(1)) : 1.8;
    const initialEta = Math.max(2, Math.round((initialDistKm / 25) * 60));

    const navTarget: SeekerService = {
      id: req.id,
      name: item.sellerName || item.title,
      role: `Viewing • ${item.title}`,
      workTrade: 'Market Pickup',
      rating: 5.0,
      reviewsCount: 1,
      distance: `${initialDistKm} km away`,
      avatar: req.listingImage || activeProfileLogo,
      hourlyRate: item.price,
      servicesOffered: [item.title],
      bio: `Viewing scheduled for ${dateStr} at ${timeStr} at ${item.location}.`,
      verified: true,
      status: 'busy',
      lat: item.lat,
      lng: item.lng,
      locationAddress: item.location,
    };

    const buyerName = `${req.buyerProfile.firstName} ${req.buyerProfile.surname}`.trim();

    // Let item owner know that navigation has started
    pushNotification(
      'item',
      'Navigation Started for Viewing',
      `Buyer ${buyerName} started navigation to view "${item.title}" (${dateStr} at ${timeStr}). ETA: ~${initialEta}m.`,
      item.id
    );

    setOwnerViewingAlert({
      buyerName,
      itemTitle: item.title,
      location: item.location,
      scheduledTime: `${dateStr} at ${timeStr}`,
      etaMinutes: initialEta,
    });

    setPopupMessage({
      title: 'Viewing Navigation Started!',
      subtitle: `Turn-by-turn navigation started to "${item.title}". The item owner (${item.sellerName || 'Seller'}) has been notified that you are on your way for viewing (${dateStr} at ${timeStr})!`,
      badge: 'Owner Notified'
    });

    setActiveModal('gigs');
    setPendingSeeker(navTarget);
    setHiringState('waiting');

    setTimeout(() => {
      setHiringState('idle');
      const newGig: ActiveGig = {
        ...navTarget,
        status: 'busy',
        totalDistanceKm: initialDistKm,
        remainingDistanceKm: initialDistKm,
        etaMinutes: initialEta,
        arrivalTimeText: formatArrivalClock(initialEta),
        progress: 0,
        arrived: false,
        routeColor,
      };
      setActiveGigs(prev => [...prev.filter(g => g.id !== req.id), newGig]);
      setActiveModal('gigs');
      speakVoice('Navigation started. Item owner has been notified.');
      addRouteAndCarForSeeker(navTarget, navDest, routeColor, navOrigin);
      setPendingSeeker(null);
    }, 1800);
  };

  const handleAcceptMarketRequest = (req: MarketRequest) => {
    playClickSound();
    setMarketRequests(prev => prev.map(r => (r.id === req.id ? { ...r, status: 'accepted' } : r)));
    setActiveOwnerPopupRequest(null);
    setShowOwnerRequestsModal(false);

    if (activeGigs.some(g => g.id === req.id)) {
      setActiveModal('gigs');
      focusOnGig(req.id);
      return;
    }

    if (req.type === 'viewing') {
      const matched = marketItems.find(m => m.id === req.listingId) || {
        id: req.listingId,
        title: req.listingTitle,
        category: 'Viewing',
        price: req.listingPrice,
        condition: 'Good',
        sellerName: 'Item Owner',
        location: req.pickupLocation,
        description: 'Viewing item',
        image: req.listingImage,
        images: [req.listingImage]
      };
      const scheduledDate = req.scheduledDate || (req.preferredTime?.includes(' at ') ? req.preferredTime.split(' at ')[0] : 'Scheduled Date');
      const scheduledTime = req.scheduledTime || (req.preferredTime?.includes(' at ') ? req.preferredTime.split(' at ')[1] : (req.preferredTime || 'Scheduled Time'));
      const isPastOrCurrent = Boolean(req.scheduledTimestamp && req.scheduledTimestamp <= Date.now());
      setViewingInterestPrompt({
        item: matched,
        date: scheduledDate,
        time: scheduledTime,
        note: req.note,
        req,
        isExactTimeReached: isPastOrCurrent,
      });
      return;
    }

    const matchedItem = marketItems.find(m => m.id === req.listingId);
    const userPos = ensureDestinationLocation();
    const hasValidItemCoords = matchedItem?.lat !== undefined && matchedItem?.lng !== undefined;
    const distToItem = hasValidItemCoords
      ? haversineKm(userPos.lat, userPos.lng, matchedItem!.lat!, matchedItem!.lng!)
      : 999;

    // Route user -> item pickup area if within 40 km, otherwise spawn local road route to user destination
    const usePickupAsDest = hasValidItemCoords && distToItem <= 40 && distToItem >= 0.15;
    const navOrigin = usePickupAsDest ? { lat: userPos.lat, lng: userPos.lng } : undefined;
    const navDest = usePickupAsDest
      ? { lat: matchedItem!.lat!, lng: matchedItem!.lng!, address: req.pickupLocation }
      : userPos;

    const colorIndex = activeGigs.length % ROUTE_COLORS.length;
    const routeColor = ROUTE_COLORS[colorIndex];
    const initialDistKm = usePickupAsDest ? Math.max(0.5, +distToItem.toFixed(1)) : 1.8;
    const initialEta = Math.max(2, Math.round((initialDistKm / 25) * 60));

    const navTarget: SeekerService = {
      id: req.id,
      name: matchedItem?.sellerName || req.listingTitle,
      role: `Buy Pickup • ${req.listingTitle}`,
      workTrade: 'Market Pickup',
      rating: 5.0,
      reviewsCount: 1,
      distance: `${initialDistKm} km away`,
      avatar: req.listingImage || req.buyerProfile.avatar,
      hourlyRate: req.listingPrice,
      servicesOffered: [req.listingTitle],
      bio: `Confirmed purchase pickup at ${req.pickupLocation}.`,
      verified: true,
      status: 'busy',
      lat: matchedItem?.lat,
      lng: matchedItem?.lng,
      locationAddress: req.pickupLocation,
    };

    pushNotification(
      'item',
      'Request Accepted — Navigation Ready',
      `Confirmed purchase for "${req.listingTitle}" at ${req.pickupLocation}.`,
      req.listingId
    );

    setActiveModal('gigs');
    setPendingSeeker(navTarget);
    setHiringState('waiting');

    setTimeout(() => {
      setHiringState('idle');
      const newGig: ActiveGig = {
        ...navTarget,
        status: 'busy',
        totalDistanceKm: initialDistKm,
        remainingDistanceKm: initialDistKm,
        etaMinutes: initialEta,
        arrivalTimeText: formatArrivalClock(initialEta),
        progress: 0,
        arrived: false,
        routeColor,
      };
      setActiveGigs(prev => [...prev, newGig]);
      setActiveModal('gigs');
      speakVoice('Start navigation');

      addRouteAndCarForSeeker(navTarget, navDest, routeColor, navOrigin);
      setPendingSeeker(null);
    }, 1800);
  };

  const handleCancelNavigationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetGig || !cancelReason.trim()) return;
    const liveGig = activeGigs.find(g => g.id === cancelTargetGig.id) || cancelTargetGig;

    if (liveGig.arrived) {
      setCancelModalOpen(false);
      setCancelTargetGig(null);
      setCancelReason('');
      setPopupMessage({
        title: 'Cannot Cancel Navigation',
        subtitle: `${liveGig.name} has already arrived at the destination. Navigation cannot be cancelled once arrived; please complete the gig.`,
        badge: 'Arrived'
      });
      return;
    }

    const target = liveGig;

    // Reset seeker status to available
    setSeekers(prev => prev.map(s => s.id === target.id ? { ...s, status: 'available' } : s));
    setActiveGigs(prev => prev.filter(g => g.id !== target.id));
    cleanupGigMapLayers(target.id);

    setCancelModalOpen(false);
    setPopupMessage({
      title: `Navigation Cancelled`,
      subtitle: `Navigation with ${target.name} has been cancelled. Reason sent to both parties: "${cancelReason.trim()}"`,
      badge: 'Cancellation Notice'
    });
    setCancelTargetGig(null);
    setCancelReason('');
  };

  const handleNewServiceLocationInput = (query: string) => {
    setNewServiceLocationQuery(query);
    setNewServiceCoords(null);
    setServiceLocationError('');

    if (serviceLocTimeoutRef.current) {
      window.clearTimeout(serviceLocTimeoutRef.current);
    }

    if (!query.trim()) {
      setNewServiceLocationSuggestions([]);
      setIsSearchingServiceLoc(false);
      return;
    }

    setIsSearchingServiceLoc(true);
    serviceLocTimeoutRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`);
        const data = await res.json();
        setNewServiceLocationSuggestions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Create service location search error:', err);
        setNewServiceLocationSuggestions([]);
      } finally {
        setIsSearchingServiceLoc(false);
      }
    }, 300);
  };

  const selectNewServiceLocation = (item: SearchResult) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    setNewServiceCoords({ lat, lng, address: item.display_name });
    setNewServiceLocationQuery(item.display_name);
    setNewServiceLocationSuggestions([]);
    setServiceLocationError('');
  };

  const handleAutoDetectServiceLocation = async () => {
    setIsAutoLocatingService(true);
    setServiceLocationError('');
    setNewServiceLocationSuggestions([]);

    const resolveCoordinates = async (lat: number, lng: number) => {
      let address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await res.json();
        if (data?.display_name) {
          address = data.display_name;
        }
      } catch {
        // Keep lat/lng fallback string
      }
      setNewServiceCoords({ lat, lng, address });
      setNewServiceLocationQuery(address);
      setIsAutoLocatingService(false);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolveCoordinates(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          const fallback = ensureDestinationLocation();
          resolveCoordinates(fallback.lat, fallback.lng);
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
      );
    } else {
      const fallback = ensureDestinationLocation();
      await resolveCoordinates(fallback.lat, fallback.lng);
    }
  };

  const resetCreateServiceForm = () => {
    setShowCreateServiceModal(false);
    setNewServiceName('');
    setNewServiceRole('');
    setNewServiceWorkTrade(CASUAL_WORK_TRADES[0]);
    setNewServiceCustomTrade('');
    setNewServiceRate(`${currencySymbol}30/hr`);
    setNewServiceBio('');
    setNewServiceOfferings('');
    setNewServiceLocationQuery('');
    setNewServiceLocationSuggestions([]);
    setNewServiceCoords(null);
    setServiceLocationError('');
  };

  const handleCreateServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim() || !newServiceRole.trim()) return;

    if (!newServiceCoords) {
      if (newServiceLocationQuery.trim()) {
        setIsSearchingServiceLoc(true);
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(newServiceLocationQuery)}&limit=5`);
          const data = await res.json();
          setNewServiceLocationSuggestions(Array.isArray(data) ? data : []);
          setServiceLocationError(
            Array.isArray(data) && data.length > 0
              ? 'Please choose 1 location from the suggestions below (or click Auto).'
              : 'No matching location found. Try another address or click Auto.'
          );
        } catch {
          setServiceLocationError('Please choose a suggested location or click Auto.');
        } finally {
          setIsSearchingServiceLoc(false);
        }
      } else {
        setServiceLocationError('Please type a location and choose 1 suggestion, or click Auto.');
      }
      return;
    }

    const chosenTrade =
      newServiceWorkTrade === '__manual__'
        ? newServiceCustomTrade.trim() || newServiceRole.trim()
        : newServiceWorkTrade;

    const dest = ensureDestinationLocation();
    const distKm = Math.max(0.1, +haversineKm(newServiceCoords.lat, newServiceCoords.lng, dest.lat, dest.lng).toFixed(1));

    const newService: SeekerService = {
      id: Date.now(),
      name: newServiceName,
      role: newServiceRole,
      workTrade: chosenTrade,
      rating: 5.0,
      reviewsCount: 1,
      distance: `${distKm} km away`,
      avatar: activeProfileLogo,
      hourlyRate: formatInputPriceWithCurrency(newServiceRate || '30/hr', currencySymbol),
      servicesOffered: newServiceOfferings ? newServiceOfferings.split(',').map(s => s.trim()) : ['General Professional Service'],
      bio: newServiceBio || 'Newly listed service provider ready to assist app users.',
      verified: true,
      status: 'available',
      lat: newServiceCoords.lat,
      lng: newServiceCoords.lng,
      locationAddress: newServiceCoords.address,
      isUserCreated: true,
    };

    setSeekers([newService, ...seekers]);
    pushNotification(
      'service',
      'New Service Published',
      `${newService.name} (${newService.workTrade}) is now available at ${newService.locationAddress}.`,
      newService.id
    );
    resetCreateServiceForm();
    setPopupMessage({
      title: 'Service Published!',
      subtitle: `${newService.name} is now live in Seekers at ${newService.locationAddress} for all users to see and hire.`
    });
  };

  // Profile Location & Save Handlers
  const syncUserLocationPin = (lat: number, lng: number, address: string) => {
    setUserLocation({ lat, lng, address });
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], 15, { animate: true });
      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([lat, lng]);
      } else {
        const userIcon = createUserLocationMarkerIcon(activeLocationLogoRef.current, true);
        userMarkerRef.current = L.marker([lat, lng], { icon: userIcon }).addTo(mapRef.current);
      }
    }
  };

  const handleProfileLocationInput = (query: string) => {
    setUserProfile(prev => ({ ...prev, locationAddress: query, locationLat: null, locationLng: null }));
    setProfileError('');

    if (profileLocTimeoutRef.current) {
      window.clearTimeout(profileLocTimeoutRef.current);
    }

    if (!query.trim()) {
      setProfileLocSuggestions([]);
      setIsSearchingProfileLoc(false);
      return;
    }

    setIsSearchingProfileLoc(true);
    profileLocTimeoutRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(query)}&limit=5`);
        const data = await res.json();
        setProfileLocSuggestions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Profile location search error:', err);
        setProfileLocSuggestions([]);
      } finally {
        setIsSearchingProfileLoc(false);
      }
    }, 300);
  };

  const selectProfileLocation = (item: SearchResult) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    setUserProfile(prev => ({
      ...prev,
      locationAddress: item.display_name,
      locationLat: lat,
      locationLng: lng,
    }));
    setProfileLocSuggestions([]);
    setProfileError('');
    syncUserLocationPin(lat, lng, item.display_name);
    if (item.address?.country_code) {
      setCurrencyInfo(getCurrencyInfoByCountry(item.address.country_code, item.address.country));
    } else {
      detectCountryCurrencyFromCoords(lat, lng);
    }
  };

  const handleAutoDetectProfileLocation = async () => {
    setIsAutoLocatingProfile(true);
    setProfileError('');
    setProfileLocSuggestions([]);

    const resolveCoords = async (lat: number, lng: number) => {
      let address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await res.json();
        if (data?.display_name) {
          address = data.display_name;
        }
        if (data?.address?.country_code) {
          setCurrencyInfo(getCurrencyInfoByCountry(data.address.country_code, data.address.country));
        }
      } catch {
        // Fallback coordinates
      }
      setUserProfile(prev => ({
        ...prev,
        locationAddress: address,
        locationLat: lat,
        locationLng: lng,
      }));
      syncUserLocationPin(lat, lng, address);
      setIsAutoLocatingProfile(false);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolveCoords(pos.coords.latitude, pos.coords.longitude),
        () => {
          const fallback = ensureDestinationLocation();
          resolveCoords(fallback.lat, fallback.lng);
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
      );
    } else {
      const fallback = ensureDestinationLocation();
      await resolveCoords(fallback.lat, fallback.lng);
    }
  };

  const handleProfileLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      applySelfieAsAppLogo(dataUrl);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          applySelfieAsAppLogo(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');

    if (!userProfile.firstName.trim() || !userProfile.surname.trim()) {
      setProfileError('Please enter your Name and Surname.');
      return;
    }
    if (!userProfile.email.trim()) {
      setProfileError('Please enter your Email.');
      return;
    }
    if (!userProfile.locationAddress.trim() || userProfile.locationLat === null || userProfile.locationLng === null) {
      setProfileError('Please set your location by choosing 1 suggestion or clicking Set Automatically.');
      return;
    }
    if (!userProfile.contactInfo.trim()) {
      setProfileError('Please enter your Contact Information.');
      return;
    }

    const activeTrade =
      userProfile.workTrade === '__manual__'
        ? userProfile.customWorkTrade.trim()
        : userProfile.workTrade.trim();

    if (!activeTrade) {
      setProfileError('Please choose a work trade or type one manually.');
      return;
    }

    const validExperiences = userProfile.experiences.map(x => x.trim()).filter(Boolean);
    if (validExperiences.length < 1) {
      setProfileError('Please add at least 1 Experience supporting your work trade.');
      return;
    }

    const validReferences = userProfile.references.map(r => r.trim()).filter(Boolean);
    if (validReferences.length < 1) {
      setProfileError('Please add at least 1 Reference supporting your work trade.');
      return;
    }

    const cleanedProfile: UserProfileData = {
      ...userProfile,
      socialLinks: userProfile.socialLinks.map(l => l.trim()).filter(Boolean),
      experiences: validExperiences,
      references: validReferences,
      isLocked: true,
    };

    setUserProfile(cleanedProfile);
    try {
      localStorage.setItem('geopulse_user_profile_v1', JSON.stringify(cleanedProfile));
    } catch (err) {
      console.error('Failed to save profile:', err);
    }
  };

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedSeeker) return;

    const newMsg = { sender: 'user' as const, text: chatInput };
    setChatMessages(prev => [...prev, newMsg]);
    const currentInput = chatInput;
    setChatInput('');

    setTimeout(() => {
      setChatMessages(prev => [...prev, { sender: 'seeker', text: `Hi! Thanks for reaching out regarding "${currentInput}". I'm available to assist you right away!` }]);
    }, 1000);
  };

  // Market Location Picker (Same function as Create Service), Image Upload (up to 4), and Viewing/Buy Requests
  const handleNewMarketLocationInput = (query: string) => {
    setNewMarketLocationQuery(query);
    setNewMarketCoords(null);
    setMarketLocationError('');

    if (marketLocTimeoutRef.current) {
      window.clearTimeout(marketLocTimeoutRef.current);
    }

    if (!query.trim()) {
      setNewMarketLocationSuggestions([]);
      setIsSearchingMarketLoc(false);
      return;
    }

    setIsSearchingMarketLoc(true);
    marketLocTimeoutRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`);
        const data = await res.json();
        setNewMarketLocationSuggestions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Market pickup location search error:', err);
        setNewMarketLocationSuggestions([]);
      } finally {
        setIsSearchingMarketLoc(false);
      }
    }, 300);
  };

  const selectNewMarketLocation = (item: SearchResult) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    setNewMarketCoords({ lat, lng, address: item.display_name });
    setNewMarketLocationQuery(item.display_name);
    setNewMarketLocationSuggestions([]);
    setMarketLocationError('');
  };

  const handleAutoDetectMarketLocation = async () => {
    setIsAutoLocatingMarket(true);
    setMarketLocationError('');
    setNewMarketLocationSuggestions([]);

    const resolveCoordinates = async (lat: number, lng: number) => {
      let address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await res.json();
        if (data?.display_name) {
          address = data.display_name;
        }
      } catch {
        // Keep lat/lng fallback string
      }
      setNewMarketCoords({ lat, lng, address });
      setNewMarketLocationQuery(address);
      setIsAutoLocatingMarket(false);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolveCoordinates(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          const fallback = ensureDestinationLocation();
          resolveCoordinates(fallback.lat, fallback.lng);
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
      );
    } else {
      const fallback = ensureDestinationLocation();
      await resolveCoordinates(fallback.lat, fallback.lng);
    }
  };

  const resetCreateMarketForm = () => {
    setShowCreateMarketModal(false);
    setNewMarketTitle('');
    setNewMarketPrice('');
    setNewMarketCategory(MARKET_CATEGORIES[1]);
    setNewMarketCondition('Like New');
    setNewMarketDescription('');
    setNewMarketImages([]);
    setMarketImageError('');
    setNewMarketLocationQuery('');
    setNewMarketLocationSuggestions([]);
    setNewMarketCoords(null);
    setMarketLocationError('');
  };

  const handleMarketImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setMarketImageError('');
    const remainingSlots = 4 - newMarketImages.length;
    if (remainingSlots <= 0) {
      setMarketImageError('Maximum 4 images allowed per listing.');
      return;
    }

    const acceptedFiles = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setMarketImageError(`Only up to 4 images allowed. Added ${acceptedFiles.length} image(s).`);
    }

    try {
      const encoded = await Promise.all(acceptedFiles.map(file => resizeImageFileToDataUrl(file)));
      setNewMarketImages(prev => [...prev, ...encoded].slice(0, 4));
    } catch {
      setMarketImageError('Could not load one or more selected images.');
    }
  };

  const handleCreateMarketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMarketTitle.trim() || !newMarketPrice.trim()) return;

    if (!newMarketCoords) {
      if (newMarketLocationQuery.trim()) {
        setIsSearchingMarketLoc(true);
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(newMarketLocationQuery)}&limit=5`);
          const data = await res.json();
          setNewMarketLocationSuggestions(Array.isArray(data) ? data : []);
          setMarketLocationError(
            Array.isArray(data) && data.length > 0
              ? 'Please choose 1 location from the suggestions below (or click Set Automatically).'
              : 'No matching location found. Try another address or click Set Automatically.'
          );
        } catch {
          setMarketLocationError('Please choose a suggested location or click Set Automatically.');
        } finally {
          setIsSearchingMarketLoc(false);
        }
      } else {
        setMarketLocationError('Please type Pickup Area and choose 1 suggestion, or click Set Automatically.');
      }
      return;
    }

    const formattedPrice = formatInputPriceWithCurrency(newMarketPrice, currencySymbol);
    const finalImages =
      newMarketImages.length > 0
        ? newMarketImages.slice(0, 4)
        : ['/src/assets/images/cordless_drill_kit_1797490851532.jpg'];

    const item: MarketItem = {
      id: Date.now(),
      title: newMarketTitle.trim(),
      category: newMarketCategory,
      price: formattedPrice,
      condition: newMarketCondition,
      sellerName: userProfile.firstName ? `${userProfile.firstName} ${userProfile.surname}`.trim() : 'Local Seller',
      sellerEmail: userProfile.email || undefined,
      location: newMarketCoords.address,
      lat: newMarketCoords.lat,
      lng: newMarketCoords.lng,
      description: newMarketDescription.trim() || 'Available for local pickup.',
      image: finalImages[0],
      images: finalImages,
      isUserOwned: true,
    };

    setMarketItems(prev => [item, ...prev]);
    pushNotification(
      'item',
      'New Market Item Listed',
      `${item.title} (${item.price}) listed for pickup at ${item.location}.`,
      item.id
    );
    resetCreateMarketForm();
    setActiveModal('gigs');

    if (mapRef.current && item.lat !== undefined && item.lng !== undefined) {
      mapRef.current.setView([item.lat, item.lng], 15, { animate: true });
    }

    setPopupMessage({
      title: 'Item Slideshow Live on Map!',
      subtitle: `${item.title} (${item.price}) with ${finalImages.length} photo(s) is now showing on the map at ${item.location} for users to view, arrange viewing, or buy.`,
      badge: 'Market Slideshow'
    });
  };

  const handleSubmitMarketAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!marketActionModal) return;
    playClickSound();

    const { type, item } = marketActionModal;

    if (type === 'viewing') {
      const formattedDate = viewingDate || 'Today';
      const formattedTime = viewingTime || '4:00 PM';
      const note = marketActionNote.trim();
      setMarketActionModal(null);
      setSelectedMarketItem(null);
      setMarketActionNote('');

      // Calculate scheduled timestamp for the exact arranged date and time
      let scheduledTimestamp = Date.now();
      if (viewingDate && viewingTime) {
        const parsed = new Date(`${viewingDate}T${viewingTime}`).getTime();
        if (!isNaN(parsed)) {
          scheduledTimestamp = parsed;
        }
      }

      const activeTrade =
        userProfile.workTrade === '__manual__'
          ? userProfile.customWorkTrade.trim()
          : userProfile.workTrade.trim();

      const newViewingReq: MarketRequest = {
        id: Date.now(),
        listingId: item.id,
        listingTitle: item.title,
        listingPrice: item.price,
        listingImage: item.images?.[0] || item.image,
        pickupLocation: item.location,
        type: 'viewing',
        status: 'pending',
        preferredTime: `${formattedDate} at ${formattedTime}`,
        scheduledDate: formattedDate,
        scheduledTime: formattedTime,
        scheduledTimestamp,
        navigationStarted: false,
        note: note || undefined,
        createdAt: 'Just now',
        buyerProfile: {
          avatar: activeProfileLogo,
          firstName: userProfile.firstName.trim() || 'Jordan',
          surname: userProfile.surname.trim() || 'Blake',
          email: userProfile.email.trim() || 'jordan.blake@geopulse.app',
          locationAddress: userProfile.locationAddress.trim() || userLocation?.address || 'Local Area',
          contactInfo: userProfile.contactInfo.trim() || '+1 (555) 284-9910',
          socialLinks: userProfile.socialLinks.map(l => l.trim()).filter(Boolean),
          workTrade: activeTrade || 'Driver',
          experiences: userProfile.experiences.map(x => x.trim()).filter(Boolean).length > 0
            ? userProfile.experiences.map(x => x.trim()).filter(Boolean)
            : ['Verified GeoPulse member'],
          references: userProfile.references.map(r => r.trim()).filter(Boolean).length > 0
            ? userProfile.references.map(r => r.trim()).filter(Boolean)
            : ['GeoPulse Community Reference'],
        }
      };

      setMarketRequests(prev => [newViewingReq, ...prev]);

      const isCurrentOrPast = scheduledTimestamp <= Date.now() + 60000;

      if (isCurrentOrPast) {
        // Time is current or within 1 minute: prompt immediately
        setViewingInterestPrompt({
          item,
          date: formattedDate,
          time: formattedTime,
          note: note || undefined,
          req: newViewingReq,
          isExactTimeReached: true,
        });
      } else {
        // Scheduled for the future: navigation will prompt at the exact arranged time and date
        pushNotification(
          'item',
          'Viewing Scheduled',
          `Viewing arranged for "${item.title}" on ${formattedDate} at ${formattedTime}. Turn-by-turn navigation will prompt at the exact arranged time.`,
          item.id
        );
        setPopupMessage({
          title: 'Viewing Scheduled!',
          subtitle: `Viewing arranged for "${item.title}" on ${formattedDate} at ${formattedTime}. When this exact time arrives, GeoPulse will confirm your interest, launch navigation, and alert the item owner!`,
          badge: 'Exact Time Navigation'
        });
      }
      return;
    }

    const activeTrade =
      userProfile.workTrade === '__manual__'
        ? userProfile.customWorkTrade.trim()
        : userProfile.workTrade.trim();

    const newReq: MarketRequest = {
      id: Date.now(),
      listingId: item.id,
      listingTitle: item.title,
      listingPrice: item.price,
      listingImage: item.images?.[0] || item.image,
      pickupLocation: item.location,
      type,
      status: 'pending',
      preferredTime: undefined,
      note: marketActionNote.trim() || undefined,
      createdAt: 'Just now',
      buyerProfile: {
        avatar: activeProfileLogo,
        firstName: userProfile.firstName.trim() || 'Jordan',
        surname: userProfile.surname.trim() || 'Blake',
        email: userProfile.email.trim() || 'jordan.blake@geopulse.app',
        locationAddress: userProfile.locationAddress.trim() || userLocation?.address || 'Local Area',
        contactInfo: userProfile.contactInfo.trim() || '+1 (555) 284-9910',
        socialLinks: userProfile.socialLinks.map(l => l.trim()).filter(Boolean),
        workTrade: activeTrade || 'Driver',
        experiences: userProfile.experiences.map(x => x.trim()).filter(Boolean).length > 0
          ? userProfile.experiences.map(x => x.trim()).filter(Boolean)
          : ['Verified GeoPulse network member & local buyer'],
        references: userProfile.references.map(r => r.trim()).filter(Boolean).length > 0
          ? userProfile.references.map(r => r.trim()).filter(Boolean)
          : ['GeoPulse Community Reference'],
      }
    };

    setMarketRequests(prev => [newReq, ...prev]);
    pushNotification(
      'item',
      'Purchase Request Sent',
      `${newReq.buyerProfile.firstName} ${newReq.buyerProfile.surname} requested to buy "${item.title}" (${item.price}).`,
      item.id
    );
    setMarketActionModal(null);
    setSelectedMarketItem(null);
    setMarketActionNote('');

    // Pop up incoming request for the item owner to review buyer profile and Accept or Reject
    window.setTimeout(() => {
      setActiveOwnerPopupRequest(newReq);
    }, 350);
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-slate-100 font-sans relative">
      
      {/* MAP CONTAINER (Shown ONLY in GiGs icon feature) */}
      <div
        ref={mapContainerRef}
        className={`w-full h-full z-0 bg-[#e8eef5] ${
          !isMapVisible ? 'invisible opacity-0 pointer-events-none' : ''
        }`}
      />

      {/* FLOATING 3-DOT MENU BAR AT TOP IN REFERRALS FEATURE */}
      {activeModal === 'referrals' && (() => {
        const linkReferrals = referrals.filter(r => r.invitedVia === 'link' && Boolean(r.inviteLink));
        const approvedCount = linkReferrals.filter(r => r.status === 'Approved').length;
        const pendingCount = linkReferrals.filter(r => r.status === 'Pending').length;
        const totalSubscriptionProfit = approvedCount * subscriptionMonthlyFee;
        const remainingInvites = Math.max(0, MAX_REFERRAL_INVITES - linkReferrals.length);
        const isInviteLimitReached = linkReferrals.length >= MAX_REFERRAL_INVITES;
        const hasBankDetails = Boolean(bankDetails.bankName.trim() && bankDetails.accountNumber.trim());
        const maskedAccount =
          bankDetails.accountNumber.trim().length > 4
            ? `••••${bankDetails.accountNumber.trim().slice(-4)}`
            : bankDetails.accountNumber.trim();

        const handleSaveMonthlyFee = (e: React.FormEvent) => {
          e.preventDefault();
          const parsedFee = Number(monthlyFeeInput);
          if (!Number.isFinite(parsedFee) || parsedFee <= 0) return;
          const normalizedFee = Math.round(parsedFee * 100) / 100;
          setSubscriptionMonthlyFee(normalizedFee);
          setMonthlyFeeInput(String(normalizedFee));
          setFeeSavedNotice(true);
          window.setTimeout(() => setFeeSavedNotice(false), 1800);
          playClickSound();
        };

        const handleSaveTrialDays = (e: React.FormEvent) => {
          e.preventDefault();
          const parsedDays = Number(trialDaysInput);
          if (!Number.isFinite(parsedDays) || parsedDays < 0) return;
          const normalizedDays = Math.min(365, Math.floor(parsedDays));
          setReferralTrialDays(normalizedDays);
          setTrialDaysInput(String(normalizedDays));
          setTrialSavedNotice(true);
          window.setTimeout(() => setTrialSavedNotice(false), 1800);
          playClickSound();
        };

        const openBankModal = () => {
          setBankAccountHolderInput(bankDetails.accountHolderName);
          setBankNameInput(bankDetails.bankName);
          setBankAccountNumberInput(bankDetails.accountNumber);
          setBankRoutingCodeInput(bankDetails.routingOrSortCode);
          setShowReferralMenu(false);
          setShowBankDetailsModal(true);
        };

        return (
          <div className="absolute top-4 left-4 z-[65] pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setMonthlyFeeInput(String(subscriptionMonthlyFee));
                setTrialDaysInput(String(referralTrialDays));
                setShowReferralMenu(prev => !prev);
              }}
              title="Referrals 3-Dot Menu"
              className={`w-11 h-11 rounded-2xl shadow-xl border flex items-center justify-center transition active:scale-95 ${
                showReferralMenu
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {showReferralMenu ? <X className="h-5 w-5" /> : <MoreVertical className="h-5 w-5" />}
            </button>

            {showReferralMenu && (
              <div className="mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-2xl border border-slate-200 space-y-3 animate-in fade-in zoom-in-95 duration-150 max-h-[78vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center space-x-2">
                    <MoreVertical className="h-4 w-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-900">Referrals Menu</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setShowReferralMenu(false);
                    }}
                    className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Total Subscription Profit Balance inside the 3-dot menu */}
                <div className="bg-emerald-50/80 border border-emerald-200/70 rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Wallet className="h-4 w-4" />
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-900">Total Subscription Profit Balance</span>
                  </div>
                  <p className="text-2xl font-extrabold text-emerald-700 tracking-tight">
                    {currencySymbol}{totalSubscriptionProfit.toFixed(2)}
                  </p>
                  <p className="text-[10px] font-medium text-emerald-800/80">
                    {approvedCount} Approved · {pendingCount} Pending · {currencySymbol}{subscriptionMonthlyFee}/mo · {referralTrialDays > 0 ? `${referralTrialDays}d trial` : 'No trial'}
                  </p>
                </div>

                {/* Subscription Monthly Fee Editor */}
                <form onSubmit={handleSaveMonthlyFee} className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-800 flex items-center space-x-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-blue-600" />
                      <span>Subscription Monthly Fee</span>
                    </span>
                    {feeSavedNotice && (
                      <span className="text-[10px] font-bold text-emerald-600">Updated!</span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 flex items-center bg-white border border-slate-200 rounded-xl px-2.5 focus-within:border-blue-500">
                      <span className="text-xs font-bold text-slate-500 shrink-0 mr-1">{currencySymbol.trim()}</span>
                      <input
                        type="number"
                        min={1}
                        step="0.5"
                        required
                        value={monthlyFeeInput}
                        onChange={(e) => setMonthlyFeeInput(e.target.value)}
                        className="w-full bg-transparent py-1.5 text-xs font-bold text-slate-900 focus:outline-none min-w-0"
                      />
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0 ml-1">/mo</span>
                    </div>
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl transition shrink-0"
                    >
                      Save
                    </button>
                  </div>
                </form>

                {/* Referral Trial Days Editor */}
                <form onSubmit={handleSaveTrialDays} className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-800 flex items-center space-x-1.5">
                      <Calendar className="h-3.5 w-3.5 text-blue-600" />
                      <span>Referral Trial Days</span>
                    </span>
                    {trialSavedNotice && (
                      <span className="text-[10px] font-bold text-emerald-600">Updated!</span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 flex items-center bg-white border border-slate-200 rounded-xl px-2.5 focus-within:border-blue-500">
                      <input
                        type="number"
                        min={0}
                        max={365}
                        step={1}
                        required
                        value={trialDaysInput}
                        onChange={(e) => setTrialDaysInput(e.target.value)}
                        className="w-full bg-transparent py-1.5 text-xs font-bold text-slate-900 focus:outline-none min-w-0"
                      />
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0 ml-1">days</span>
                    </div>
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl transition shrink-0"
                    >
                      Save
                    </button>
                  </div>
                </form>

                {/* Bank Transfer Details for Receiving Subscription Payments */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 min-w-0">
                      <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${hasBankDetails ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                        <Landmark className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-900 truncate">Bank Transfer Payouts</p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {hasBankDetails
                            ? `${bankDetails.bankName} · ${maskedAccount}`
                            : 'Not set yet'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        openBankModal();
                      }}
                      className="bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-[10px] font-semibold px-2.5 py-1.5 rounded-xl transition shrink-0"
                    >
                      {hasBankDetails ? 'Edit' : 'Set Bank'}
                    </button>
                  </div>
                </div>

                {/* 100 Referral Invite Limit Indicator */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-800 flex items-center space-x-1.5">
                      <Users className="h-3.5 w-3.5 text-blue-600" />
                      <span>Referral Invite Limit</span>
                    </span>
                    <span className={`font-bold ${isInviteLimitReached ? 'text-red-600' : 'text-slate-900'}`}>
                      {linkReferrals.length} / {MAX_REFERRAL_INVITES}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${isInviteLimitReached ? 'bg-red-500' : 'bg-blue-600'}`}
                      style={{ width: `${Math.min(100, (linkReferrals.length / MAX_REFERRAL_INVITES) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-500">
                    {isInviteLimitReached
                      ? 'Maximum of 100 referral invites reached.'
                      : `${remainingInvites} invites remaining (max 100).`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setShowReferralMenu(false);
                      setShowReferralBoard(true);
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold py-2 px-2.5 rounded-xl transition flex items-center justify-center space-x-1.5"
                  >
                    <Link2 className="h-3.5 w-3.5 text-blue-600" />
                    <span>Link Board</span>
                  </button>
                  <button
                    type="button"
                    disabled={isInviteLimitReached}
                    onClick={() => {
                      playClickSound();
                      setShowReferralMenu(false);
                      if (isInviteLimitReached) {
                        setPopupMessage({
                          title: 'Referral Limit Reached',
                          subtitle: 'You can only invite up to 100 referrals.',
                          badge: 'Limit 100/100'
                        });
                        return;
                      }
                      setShowCreateReferralModal(true);
                    }}
                    className={`text-[11px] font-semibold py-2 px-2.5 rounded-xl transition flex items-center justify-center space-x-1.5 ${
                      isInviteLimitReached
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-black hover:bg-slate-800 text-white'
                    }`}
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>{isInviteLimitReached ? 'Limit (100)' : 'Invite'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TOP SEARCH BAR (Hidden in Profile) */}
      {activeModal !== 'profile' && (
      <div
        className={`absolute top-4 z-50 pointer-events-auto ${
          activeModal === 'referrals'
            ? 'left-16 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-11/12 md:max-w-md'
            : 'left-1/2 -translate-x-1/2 w-11/12 max-w-md'
        }`}
      >
        <div className="relative shadow-xl flex items-center bg-white border border-slate-200 rounded-2xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
          <RealisticSearchIcon className="ml-3.5 h-5 w-5 shrink-0 drop-shadow-xs" />
          <input
            type="text"
            value={
              activeModal === 'seekers'
                ? seekerQuery
                : activeModal === 'referrals'
                ? referralQuery
                : activeModal === 'market'
                ? marketSearch
                : searchQuery
            }
            onChange={(e) => {
              if (activeModal === 'seekers') {
                setSeekerQuery(e.target.value);
              } else if (activeModal === 'referrals') {
                setReferralQuery(e.target.value);
              } else if (activeModal === 'market') {
                setMarketSearch(e.target.value);
              } else {
                handleSearchChange(e.target.value);
              }
            }}
            placeholder={
              activeModal === 'seekers'
                ? 'Search services...'
                : activeModal === 'referrals'
                ? 'Search referrals...'
                : activeModal === 'market'
                ? 'Search tools & gear...'
                : 'Set location manually or search (e.g. Paris, New York)...'
            }
            className="flex-1 min-w-0 bg-transparent py-3 px-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
          />

          {((activeModal === 'seekers' && seekerQuery) ||
            (activeModal === 'referrals' && referralQuery) ||
            (activeModal === 'market' && marketSearch) ||
            (activeModal !== 'seekers' && activeModal !== 'referrals' && activeModal !== 'market' && searchQuery)) && (
            <button 
              onClick={() => {
                if (activeModal === 'seekers') setSeekerQuery('');
                else if (activeModal === 'referrals') setReferralQuery('');
                else if (activeModal === 'market') setMarketSearch('');
                else { setSearchQuery(''); setSearchResults([]); }
              }}
              className="p-1.5 mr-1 text-slate-400 hover:text-slate-600 shrink-0"
              title="Clear"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          {activeModal === 'seekers' && (
            <div
              onClick={() => playClickSound()}
              className="relative flex items-center justify-center border-l border-slate-200 px-3 py-2.5 shrink-0 cursor-pointer hover:bg-slate-50 rounded-r-2xl transition"
              title="Filter by Work Trade"
            >
              <RealisticFilterIcon className="h-4 w-4 pointer-events-none drop-shadow-xs" />
              <select
                aria-label="Filter by Work Trade"
                value={seekerTradeFilter}
                onChange={(e) => { playClickSound(); setSeekerTradeFilter(e.target.value); }}
                title="Filter by Work Trade"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                <option value="all">All Trades</option>
                {Array.from(new Set([...CASUAL_WORK_TRADES, ...seekers.map(s => s.workTrade).filter(Boolean)])).map((trade) => (
                  <option key={trade} value={trade}>{trade}</option>
                ))}
              </select>
            </div>
          )}

          {activeModal === 'referrals' && (
            <div
              onClick={() => playClickSound()}
              className="relative flex items-center justify-center border-l border-slate-200 px-3 py-2.5 shrink-0 cursor-pointer hover:bg-slate-50 rounded-r-2xl transition"
              title="Filter Referrals"
            >
              <RealisticFilterIcon className="h-4 w-4 pointer-events-none drop-shadow-xs" />
              <select
                aria-label="Filter Referrals"
                value={referralFilter}
                onChange={(e) => { playClickSound(); setReferralFilter(e.target.value); }}
                title="Filter Referrals"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                <option value="all">All Referrals</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                {CASUAL_WORK_TRADES.map((trade) => (
                  <option key={trade} value={trade}>{trade}</option>
                ))}
              </select>
            </div>
          )}

          {activeModal === 'market' && (
            <div
              onClick={() => playClickSound()}
              className="relative flex items-center justify-center border-l border-slate-200 px-3 py-2.5 shrink-0 cursor-pointer hover:bg-slate-50 rounded-r-2xl transition"
              title="Filter Market Category"
            >
              <RealisticFilterIcon className="h-4 w-4 pointer-events-none drop-shadow-xs" />
              <select
                aria-label="Filter Market Category"
                value={marketCategoryFilter}
                onChange={(e) => { playClickSound(); setMarketCategoryFilter(e.target.value); }}
                title="Filter Market Category"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {MARKET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat === 'All' ? 'All Items' : cat}</option>
                ))}
              </select>
            </div>
          )}

          {activeModal !== 'seekers' && activeModal !== 'referrals' && activeModal !== 'market' && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                Location Suggestions (Click to select)
              </div>
              {searchResults.map((item) => (
                <div
                  key={item.place_id}
                  onClick={() => selectSearchResult(item)}
                  className="px-4 py-3 hover:bg-blue-50/80 cursor-pointer border-b border-slate-100 last:border-none text-xs text-slate-700 flex items-start space-x-2.5 transition"
                >
                  <MapPin className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{item.display_name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hidden Referral Link Board in a small icon right under the search bar */}
        {activeModal === 'referrals' && (() => {
          const codeBase = (userProfile.firstName || 'GEOPULSE').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'GEOPULSE';
          const referralCode = `${codeBase}-25`;
          const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://geopulse.app';
          const personalReferralLink = `${baseOrigin}/?ref=${referralCode}`;
          const linkReferrals = referrals.filter(r => r.invitedVia === 'link' && Boolean(r.inviteLink));
          const approvedCount = linkReferrals.filter(r => r.status === 'Approved').length;
          const earnedAmount = approvedCount * subscriptionMonthlyFee;
          const shareMessage = `Join my GeoPulse network using my referral link: ${personalReferralLink}`;

          const copyExactLink = (platformLabel?: string) => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(personalReferralLink).catch(() => {});
            }
            if (platformLabel) {
              setSocialShareNotice(`Exact link copied for ${platformLabel}!`);
              window.setTimeout(() => setSocialShareNotice(''), 2500);
            } else {
              setCopiedReferralCode(true);
              window.setTimeout(() => setCopiedReferralCode(false), 2000);
            }
          };

          return (
            <div className="mt-2 flex flex-col items-start">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowReferralBoard(prev => !prev);
                }}
                title={showReferralBoard ? 'Hide Referral Board' : 'Open Referral Link Board'}
                className={`w-9 h-9 rounded-xl shadow-md border flex items-center justify-center transition active:scale-95 ${
                  showReferralBoard
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-blue-600'
                }`}
              >
                <Link2 className="h-4 w-4" />
              </button>

              {showReferralBoard && (
                <div className="mt-2 bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-2xl border border-slate-200 space-y-3 w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between gap-2.5 min-w-0">
                    <div className="flex items-center space-x-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-black">
                        <Link2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] text-slate-500 font-semibold truncate">Referral Link Board</p>
                        <p className="text-[11px] font-bold text-slate-900 truncate">{personalReferralLink}</p>
                        <p className="text-[11px] font-semibold text-slate-700 mt-0.5 truncate">
                          {linkReferrals.length} / {MAX_REFERRAL_INVITES} Invited · {approvedCount} Approved · {referralTrialDays > 0 ? `${referralTrialDays}d trial · ` : ''}<span className="text-blue-600">{currencySymbol}{earnedAmount.toFixed(2)} Earned</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          copyExactLink();
                        }}
                        className="bg-black hover:bg-slate-800 text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl transition flex items-center space-x-1"
                      >
                        {copiedReferralCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedReferralCode ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setShowReferralBoard(false);
                        }}
                        title="Hide Referral Board"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Social Media Icons contained cleanly inside the board */}
                  <div className="border-t border-slate-100 pt-2.5 space-y-2">
                    <p className="text-[10px] font-semibold text-slate-500">Share exact link to build network:</p>
                    <div className="grid grid-cols-6 gap-2 w-full">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { playClickSound(); copyExactLink('WhatsApp'); }}
                        title="Share exact link on WhatsApp"
                        className="h-9 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.07c-.24.68-1.41 1.3-1.95 1.38-.52.08-1.18.11-1.9-.12-.44-.14-1-.32-1.72-.63-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.6-.38.8-.38.2 0 .4 0 .58.01.19.01.44-.07.69.52.24.6.83 2.04.9 2.19.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.31.31-.13.61.18.3.78 1.29 1.68 2.09 1.16 1.03 2.13 1.35 2.43 1.5.3.15.48.13.65-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.17 1.41z" />
                        </svg>
                      </a>
                      <a
                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(personalReferralLink)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { playClickSound(); copyExactLink('Facebook'); }}
                        title="Share exact link on Facebook"
                        className="h-9 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M13.5 22v-8.8h2.95l.44-3.42H13.5V7.6c0-.99.27-1.66 1.69-1.66H17V2.88c-.31-.04-1.39-.13-2.64-.13-2.61 0-4.4 1.59-4.4 4.52v2.51H7.01v3.42h2.95V22h3.54z" />
                        </svg>
                      </a>
                      <a
                        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent('Join my GeoPulse network!')}&url=${encodeURIComponent(personalReferralLink)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { playClickSound(); copyExactLink('X'); }}
                        title="Share exact link on X"
                        className="h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 flex items-center justify-center transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                        </svg>
                      </a>
                      <a
                        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(personalReferralLink)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { playClickSound(); copyExactLink('LinkedIn'); }}
                        title="Share exact link on LinkedIn"
                        className="h-9 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 flex items-center justify-center transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                        </svg>
                      </a>
                      <a
                        href={`https://t.me/share/url?url=${encodeURIComponent(personalReferralLink)}&text=${encodeURIComponent('Join my GeoPulse network!')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { playClickSound(); copyExactLink('Telegram'); }}
                        title="Share exact link on Telegram"
                        className="h-9 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-600 flex items-center justify-center transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                        </svg>
                      </a>
                      <button
                        type="button"
                        onClick={() => { playClickSound(); copyExactLink('Instagram'); }}
                        title="Copy exact link for Instagram"
                        className="h-9 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-600 flex items-center justify-center transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  {socialShareNotice && (
                    <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-1.5 text-center">
                      {socialShareNotice}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>
      )}

      {/* SIDE BUBBLES (Realistic Tactile Map Controls + Dancing Notification Bell) */}
      {!isNonMapTabActive && (() => {
        const unreadCount = notifications.filter(n => !n.read).length;
        const shouldDance = unreadCount > 0 || isBellRinging;
        return (
          <div className="absolute right-4 top-36 z-50 flex flex-col space-y-3 pointer-events-auto">
            <button
              onClick={() => {
                playClickSound();
                setIsBellRinging(false);
                setNotifications(prev => prev.map(n => ({ ...n, read: true })));
                setShowNotificationsModal(true);
              }}
              title="Notifications"
              className={`relative min-w-[46px] min-h-[46px] bg-gradient-to-b from-white via-white to-slate-100 hover:to-slate-50 text-slate-800 p-3 rounded-full shadow-[0_8px_20px_rgba(15,23,42,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] border transition flex items-center justify-center cursor-pointer active:scale-95 ${
                shouldDance ? 'border-amber-400 ring-4 ring-amber-400/25' : 'border-slate-200/90'
              }`}
            >
              <RealisticBellIcon className={`h-6 w-6 drop-shadow-xs ${shouldDance ? 'animate-bell-dance' : ''}`} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white shadow">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={() => { playClickSound(); handleZoomIn(); }}
              title="Zoom In"
              className="min-w-[46px] min-h-[46px] bg-gradient-to-b from-white via-white to-slate-100 hover:to-slate-50 text-slate-800 p-3 rounded-full shadow-[0_8px_20px_rgba(15,23,42,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] border border-slate-200/90 transition flex items-center justify-center cursor-pointer active:scale-95"
            >
              <Plus className="h-5 w-5 stroke-[2.5] drop-shadow-xs" />
            </button>
            <button
              onClick={() => { playClickSound(); handleZoomOut(); }}
              title="Zoom Out"
              className="min-w-[46px] min-h-[46px] bg-gradient-to-b from-white via-white to-slate-100 hover:to-slate-50 text-slate-800 p-3 rounded-full shadow-[0_8px_20px_rgba(15,23,42,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] border border-slate-200/90 transition flex items-center justify-center cursor-pointer active:scale-95"
            >
              <Minus className="h-5 w-5 stroke-[2.5] drop-shadow-xs" />
            </button>
            <button
              onClick={() => { playClickSound(); handleFindMe(); }}
              disabled={isLocating}
              title="My Location"
              className="min-w-[46px] min-h-[46px] bg-gradient-to-b from-white via-white to-slate-100 hover:to-slate-50 text-slate-800 p-3 rounded-full shadow-[0_8px_20px_rgba(15,23,42,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] border border-slate-200/90 transition flex items-center justify-center cursor-pointer active:scale-95"
            >
              {isLocating ? (
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              ) : (
                <RealisticCrosshairIcon className="h-6 w-6 drop-shadow-xs" />
              )}
            </button>
            <button
              onClick={() => { playClickSound(); toggleSatelliteView(); }}
              title={isSatellite ? "Switch to Standard Map" : "Switch to Satellite View"}
              className={`min-w-[46px] min-h-[46px] p-3 rounded-full shadow-[0_8px_20px_rgba(15,23,42,0.2),inset_0_1px_0_rgba(255,255,255,0.85)] border transition flex items-center justify-center cursor-pointer active:scale-95 ${
                isSatellite
                  ? 'bg-gradient-to-b from-sky-500 to-blue-700 border-blue-500 ring-2 ring-blue-300/60'
                  : 'bg-gradient-to-b from-white via-white to-slate-100 hover:to-slate-50 border-slate-200/90'
              }`}
            >
              <RealisticGlobeIcon className="h-6 w-6 drop-shadow-xs" />
            </button>
            <button
              onClick={() => { playClickSound(); setShowSubscriptionModal(true); }}
              title="Subscription Payment & Renewal"
              className="min-w-[46px] min-h-[46px] bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 text-white p-3 rounded-full shadow-[0_8px_20px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] border border-emerald-400 transition flex items-center justify-center cursor-pointer active:scale-95"
            >
              <RealisticSubscriptionIcon active className="h-6 w-6 drop-shadow-xs" />
            </button>
          </div>
        );
      })()}

      {/* SELECTED CAR ACTION CARD (ONLY WHEN USER TAPS A CAR ON THE MAP) */}
      {(() => {
        const selectedGig = activeGigs.find(g => g.id === selectedGigId);
        if (!selectedGig) return null;
        return (
          <div className="absolute inset-0 z-[105] bg-black/30 backdrop-blur-[2px] flex items-center justify-center p-4 pointer-events-auto" onClick={() => setSelectedGigId(null)}>
            <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-5 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-3">
                  <img src={selectedGig.avatar} alt={selectedGig.name} className="w-11 h-11 rounded-full object-cover border-2" style={{ borderColor: selectedGig.routeColor }} />
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{selectedGig.name}</h3>
                    <p className="text-[11px] text-slate-500">{selectedGig.role}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedGigId(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <p className="text-[10px] text-slate-500 font-medium">Distance Remaining</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedGig.arrived ? '0.0 km (Arrived)' : `${selectedGig.remainingDistanceKm.toFixed(1)} km`}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <p className="text-[10px] text-slate-500 font-medium">Arrival Time</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedGig.arrived ? 'Arrived' : `${selectedGig.etaMinutes} min (${selectedGig.arrivalTimeText})`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => {
                    setSelectedGigId(null);
                    handleCompleteGig(selectedGig);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-2.5 rounded-xl transition shadow-md"
                >
                  Gig Completed
                </button>
                <button
                  disabled={selectedGig.arrived}
                  onClick={() => {
                    if (selectedGig.arrived) return;
                    setSelectedGigId(null);
                    setCancelTargetGig(selectedGig);
                    setCancelModalOpen(true);
                  }}
                  className={`font-semibold text-xs py-2.5 rounded-xl transition ${selectedGig.arrived ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-red-50 hover:bg-red-100 text-red-600'}`}
                >
                  {selectedGig.arrived ? 'Arrived (No Cancel)' : 'Cancel Navigation'}
                </button>
              </div>
              {selectedGig.arrived && (
                <p className="text-[10px] text-center text-slate-500">
                  Service has arrived. Navigation can no longer be cancelled.
                </p>
              )}
            </div>
          </div>
        );
      })()}

      {/* BACKGROUND WALLPAPER WITH FLOATING RANDOM TOOLS (Seekers, Referrals, Market, Profile) */}
      {isNonMapTabActive && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-30 pointer-events-none overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 seekers-wallpaper-grid"
        >
          {floatingTools.map(({ id, Icon, pos, size, color, rotate, anim, hasCardBadge }) => (
            <div key={id} className={`absolute ${pos} ${rotate}`}>
              <div
                className={`${anim} ${
                  hasCardBadge
                    ? 'p-2.5 rounded-2xl bg-white/5 border border-white/10 shadow-lg backdrop-blur-[1px]'
                    : ''
                }`}
              >
                <Icon className={`${size} ${color}`} strokeWidth={1.65} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SEEKERS VIEW OVERLAY */}
      {activeModal === 'seekers' && (
        <div className="absolute inset-x-0 top-20 bottom-12 z-40 p-4 overflow-y-auto pointer-events-auto flex flex-col items-center">
          <div className="w-full max-w-md space-y-3 pb-8">
            <div className="flex items-center justify-between px-2">
              <h2 className="text-sm font-bold text-white drop-shadow-md">Available Service Providers</h2>
              <div className="flex space-x-2">
                <button 
                  onClick={() => { playClickSound(); setShowCreateServiceModal(true); }}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-md transition flex items-center space-x-1"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Create Service</span>
                </button>
                <button 
                  onClick={() => { playClickSound(); setActiveModal('gigs'); }}
                  className="bg-white/95 text-slate-700 hover:bg-white px-3 py-1 rounded-full text-xs font-medium shadow-md transition"
                >
                  Close
                </button>
              </div>
            </div>

            {(() => {
              const filteredSeekers = seekers.filter(s => {
                const matchesTrade =
                  seekerTradeFilter === 'all' ||
                  (s.workTrade || '').toLowerCase() === seekerTradeFilter.toLowerCase() ||
                  s.role.toLowerCase().includes(seekerTradeFilter.toLowerCase());
                const q = seekerQuery.toLowerCase();
                const matchesQuery =
                  !q ||
                  s.name.toLowerCase().includes(q) ||
                  s.role.toLowerCase().includes(q) ||
                  (s.workTrade || '').toLowerCase().includes(q) ||
                  s.servicesOffered.some(serv => serv.toLowerCase().includes(q));
                return matchesTrade && matchesQuery;
              });

              if (filteredSeekers.length === 0) {
                return (
                  <div className="bg-white/95 backdrop-blur-md rounded-2xl p-6 text-center shadow-xl border border-slate-100 space-y-2">
                    <p className="text-xs font-semibold text-slate-700">No services found for this work trade or search.</p>
                    <button
                      onClick={() => { setSeekerQuery(''); setSeekerTradeFilter('all'); }}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Reset Filter
                    </button>
                  </div>
                );
              }

              return filteredSeekers.map((seeker) => (
                <div 
                  key={seeker.id} 
                  onClick={() => setSelectedSeeker(seeker)}
                  className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-xl border border-slate-100 flex items-center space-x-3 transition hover:scale-[1.01] cursor-pointer"
                >
                  <div 
                    onClick={(e) => { e.stopPropagation(); setFullscreenImage(seeker.avatar); }}
                    title="View Fullscreen Logo"
                    className="relative group shrink-0"
                  >
                    <img src={seeker.avatar} alt={seeker.name} className="w-12 h-12 rounded-full object-cover border border-slate-200 shadow-sm" />
                    <div className="absolute inset-0 bg-black/30 rounded-full opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1">
                        <h4 className="font-bold text-slate-900 text-xs truncate">{seeker.name}</h4>
                        {seeker.verified && <CheckCircle2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />}
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${seeker.status === 'busy' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {seeker.status === 'busy' ? 'Busy' : 'Available'}
                        </span>
                        <span className="text-xs font-bold text-blue-600">{fmtMoney(seeker.hourlyRate)}</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{seeker.role}</p>
                    <p className="text-[10px] text-blue-600 font-medium mt-0.5 truncate">{seeker.workTrade}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <div className="flex items-center space-x-1 bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full text-[10px] font-semibold">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        <span>{seeker.rating}</span>
                        <span className="text-slate-400">({seeker.reviewsCount})</span>
                      </div>
                      <span className="text-[10px] text-slate-400">{seeker.distance}</span>
                    </div>
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      )}

      {/* FULLSCREEN PROFILE PICTURE MODAL */}
      {fullscreenImage && (
        <div className="absolute inset-0 z-[120] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <button 
            onClick={() => setFullscreenImage(null)}
            className="absolute top-6 right-6 text-white bg-white/10 hover:bg-white/20 p-3 rounded-full transition"
          >
            <X className="h-6 w-6" />
          </button>
          <img src={fullscreenImage} alt="Fullscreen Profile Logo" className="max-w-full max-h-[85vh] rounded-3xl object-contain shadow-2xl border border-white/10" />
        </div>
      )}

      {/* CREATE SERVICE MODAL */}
      {showCreateServiceModal && (
        <div className="absolute inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-800 text-base">Create Service</h3>
              </div>
              <button 
                onClick={resetCreateServiceForm}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateServiceSubmit} className="space-y-3">
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-2.5 flex items-center space-x-3">
                <img
                  src={activeProfileLogo}
                  alt="Service Profile Picture Logo"
                  className="w-11 h-11 rounded-full object-cover border-2 border-white shadow ring-1 ring-blue-500/30 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900">Service Profile Picture Logo</p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {activeSelfieLogo ? 'Using your captured face selfie' : 'Complete face selfie to personalize logo'}
                  </p>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Your Name / Business Name</label>
                <input
                  type="text"
                  required
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  placeholder="e.g. David Miller"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Service Title / Role</label>
                <input
                  type="text"
                  required
                  value={newServiceRole}
                  onChange={(e) => setNewServiceRole(e.target.value)}
                  placeholder="e.g. Professional Electrician & Wiring"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Work Trade</label>
                <select
                  value={newServiceWorkTrade}
                  onChange={(e) => setNewServiceWorkTrade(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  {CASUAL_WORK_TRADES.map((trade) => (
                    <option key={trade} value={trade}>{trade}</option>
                  ))}
                  <option value="__manual__">Other (Type manually)</option>
                </select>
                {newServiceWorkTrade === '__manual__' && (
                  <input
                    type="text"
                    required
                    value={newServiceCustomTrade}
                    onChange={(e) => setNewServiceCustomTrade(e.target.value)}
                    placeholder="Type custom work trade..."
                    className="mt-2 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                )}
              </div>

              {/* Service Location Picker (Manual with Suggestions or Automatic) */}
              <div className="relative">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600">Service Location</label>
                  <button
                    type="button"
                    onClick={handleAutoDetectServiceLocation}
                    disabled={isAutoLocatingService}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 rounded-full transition flex items-center space-x-1"
                  >
                    {isAutoLocatingService ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Crosshair className="h-3 w-3" />
                    )}
                    <span>{isAutoLocatingService ? 'Detecting...' : 'Set Automatically'}</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={newServiceLocationQuery}
                    onChange={(e) => handleNewServiceLocationInput(e.target.value)}
                    placeholder="Type address or city to choose a location..."
                    className={`w-full bg-slate-50 border rounded-xl pl-8 pr-8 py-2.5 text-xs text-slate-800 focus:outline-none ${newServiceCoords ? 'border-emerald-400 focus:border-emerald-500' : 'border-slate-200 focus:border-blue-500'}`}
                  />
                  <MapPin className={`absolute left-2.5 top-2.5 h-4 w-4 ${newServiceCoords ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {isSearchingServiceLoc ? (
                    <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-blue-500" />
                  ) : newServiceLocationQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewServiceLocationQuery('');
                        setNewServiceCoords(null);
                        setNewServiceLocationSuggestions([]);
                        setServiceLocationError('');
                      }}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {newServiceCoords && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Selected: {newServiceCoords.address}</span>
                  </p>
                )}

                {serviceLocationError && (
                  <p className="text-[11px] text-red-600 font-medium mt-1">{serviceLocationError}</p>
                )}

                {newServiceLocationSuggestions.length > 0 && (
                  <div className="mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-44 overflow-y-auto z-20">
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-semibold text-slate-500">
                      Location Suggestions (Choose 1)
                    </div>
                    {newServiceLocationSuggestions.map((item) => (
                      <button
                        type="button"
                        key={item.place_id}
                        onClick={() => selectNewServiceLocation(item)}
                        className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-none text-[11px] text-slate-700 flex items-start space-x-2 transition"
                      >
                        <MapPin className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{item.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Hourly Rate</label>
                <input
                  type="text"
                  value={newServiceRate}
                  onChange={(e) => setNewServiceRate(e.target.value)}
                  placeholder={`e.g. ${currencySymbol}45/hr`}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Offerings (comma separated)</label>
                <input
                  type="text"
                  value={newServiceOfferings}
                  onChange={(e) => setNewServiceOfferings(e.target.value)}
                  placeholder="e.g. Panel Upgrades, Outlet Repair, Lighting"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Bio / Description</label>
                <textarea
                  rows={3}
                  value={newServiceBio}
                  onChange={(e) => setNewServiceBio(e.target.value)}
                  placeholder="Describe your expertise and experience..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
              <button 
                type="submit"
                className="w-full bg-black hover:bg-slate-800 text-white font-medium text-xs py-3 rounded-xl transition shadow-md mt-2"
              >
                Publish Service for All Users
              </button>
            </form>
          </div>
        </div>
      )}

      {/* WAITING FOR SERVICE TO ACCEPT LOADING SPINNER */}
      {hiringState === 'waiting' && pendingSeeker && (
        <div className="absolute inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-8 text-center space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="relative w-16 h-16 mx-auto">
              <div className="absolute inset-0 border-4 border-blue-200 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-blue-600 rounded-full animate-spin border-t-transparent"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <Zap className="h-6 w-6 text-blue-600 animate-pulse" />
              </div>
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                {pendingSeeker.workTrade === 'Market Pickup'
                  ? `Request Accepted by ${pendingSeeker.name}!`
                  : `Connecting with ${pendingSeeker.name}...`}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {pendingSeeker.workTrade === 'Market Pickup'
                  ? 'Preparing live road navigation...'
                  : 'Waiting for service to accept...'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL NAVIGATION REASON MODAL */}
      {cancelModalOpen && cancelTargetGig && (
        <div className="absolute inset-0 z-[125] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              <h3 className="font-bold text-slate-900 text-base">Cancel Navigation</h3>
            </div>
            <p className="text-xs text-slate-600">Please provide a reason for cancelling this navigation with {cancelTargetGig.name}. This will be sent to both parties.</p>
            
            <form onSubmit={handleCancelNavigationSubmit} className="space-y-3">
              <textarea
                rows={3}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Schedule conflict / Destination changed..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:border-red-500 resize-none"
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => { setCancelModalOpen(false); setCancelTargetGig(null); setCancelReason(''); }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs py-2.5 rounded-xl transition"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="bg-red-600 hover:bg-red-500 text-white font-medium text-xs py-2.5 rounded-xl transition shadow-md"
                >
                  Confirm Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RATING MODAL */}
      {ratingModalOpen && ratingTargetSeeker && (
        <div className="absolute inset-0 z-[125] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="font-bold text-slate-900 text-base">Rate Your Experience</h3>
            <p className="text-xs text-slate-500">How was the service provided by {ratingTargetSeeker.name}?</p>
            
            <div className="flex justify-center space-x-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setSelectedRating(star)}
                  className="p-1 transition hover:scale-110"
                >
                  <Star className={`h-8 w-8 ${star <= selectedRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>

            <button
              onClick={handleRatingSubmit}
              className="w-full bg-black hover:bg-slate-800 text-white font-medium text-xs py-3 rounded-xl transition shadow-md"
            >
              Submit Rating & Complete
            </button>
          </div>
        </div>
      )}

      {/* POPUP MESSAGE MODAL */}
      {popupMessage && (
        <div className="absolute inset-0 z-[135] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Check className="h-6 w-6" />
            </div>
            {popupMessage.badge && (
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full">
                {popupMessage.badge}
              </span>
            )}
            <div>
              <h3 className="font-bold text-slate-900 text-base">{popupMessage.title}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{popupMessage.subtitle}</p>
            </div>
            <button
              onClick={() => {
                if (queuedPopup) {
                  setPopupMessage(queuedPopup);
                  setQueuedPopup(null);
                } else {
                  setPopupMessage(null);
                }
              }}
              className="w-full bg-black hover:bg-slate-800 text-white font-medium text-xs py-3 rounded-xl transition shadow-md"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* SERVICE PROFILE BOARD MODAL */}
      {selectedSeeker && (
        <div className="absolute inset-0 z-[110] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-5 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setSelectedSeeker(null)}
              className="absolute right-5 top-5 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Header info */}
            <div className="flex items-start space-x-4">
              <div 
                onClick={() => setFullscreenImage(selectedSeeker.avatar)}
                title="View Fullscreen Logo"
                className="relative group shrink-0 cursor-pointer"
              >
                <img src={selectedSeeker.avatar} alt={selectedSeeker.name} className="w-16 h-16 rounded-2xl object-cover border-2 border-slate-200 shadow-md" />
                <div className="absolute inset-0 bg-black/40 rounded-2xl opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                  <Maximize2 className="h-4 w-4" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-1.5">
                  <h2 className="font-bold text-slate-900 text-base">{selectedSeeker.name}</h2>
                  {selectedSeeker.verified && <CheckCircle2 className="h-4 w-4 text-blue-500" />}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{selectedSeeker.role}</p>
                <div className="flex items-center space-x-2 mt-2">
                  <div className="flex items-center space-x-1 bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full text-xs font-semibold">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>{selectedSeeker.rating}</span>
                    <span className="text-slate-400 font-normal">({selectedSeeker.reviewsCount} reviews)</span>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${selectedSeeker.status === 'busy' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {selectedSeeker.status === 'busy' ? 'Busy' : 'Available'}
                  </span>
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full">{fmtMoney(selectedSeeker.hourlyRate)}</span>
                </div>
              </div>
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">About Service Provider</h4>
              <p className="text-xs text-slate-700 leading-relaxed">{selectedSeeker.bio}</p>
            </div>

            {/* Services Offered */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Services Offered</h4>
              <div className="grid grid-cols-2 gap-2">
                {selectedSeeker.servicesOffered.map((service, idx) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200/60 p-2.5 rounded-xl text-xs text-slate-800 font-medium flex items-center space-x-2">
                    <Briefcase className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{service}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Location & Distance */}
            <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-3.5 space-y-1 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <MapPin className="h-4 w-4 text-blue-600 shrink-0" />
                  <span>{selectedSeeker.locationAddress ? 'Service Location' : 'Current Location Radius'}</span>
                </div>
                <span className="font-semibold text-blue-700 shrink-0">{selectedSeeker.distance}</span>
              </div>
              {selectedSeeker.locationAddress && (
                <p className="text-[11px] text-slate-600 pl-6 line-clamp-2">{selectedSeeker.locationAddress}</p>
              )}
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button 
                onClick={() => setChatOpen(true)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-xs py-3 rounded-xl transition flex items-center justify-center space-x-2"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Chat</span>
              </button>
              <button 
                onClick={() => handleHireService(selectedSeeker)}
                disabled={selectedSeeker.status === 'busy'}
                className={`font-medium text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2 ${selectedSeeker.status === 'busy' ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-black hover:bg-slate-800 text-white'}`}
              >
                <Zap className="h-4 w-4" />
                <span>{selectedSeeker.status === 'busy' ? 'Currently Busy' : 'Hire Now'}</span>
              </button>
            </div>

            {(() => {
              const activeMatch = activeGigs.find(g => g.id === selectedSeeker.id);
              if (!activeMatch) return null;
              return (
                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setSelectedSeeker(null);
                      setActiveModal('gigs');
                      handleCompleteGig(activeMatch);
                    }}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-2.5 rounded-xl transition shadow-sm"
                  >
                    Gig Completed
                  </button>
                  <button
                    disabled={activeMatch.arrived}
                    onClick={() => {
                      if (activeMatch.arrived) return;
                      setSelectedSeeker(null);
                      setActiveModal('gigs');
                      setCancelTargetGig(activeMatch);
                      setCancelModalOpen(true);
                    }}
                    className={`font-semibold text-xs py-2.5 rounded-xl transition ${activeMatch.arrived ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-red-50 hover:bg-red-100 text-red-600'}`}
                  >
                    {activeMatch.arrived ? 'Arrived (No Cancel)' : 'Cancel Navigation'}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* CHAT MODAL */}
      {chatOpen && selectedSeeker && (
        <div className="absolute inset-0 z-[115] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-5 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 flex flex-col h-[450px]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2.5">
                <img src={selectedSeeker.avatar} alt={selectedSeeker.name} className="w-9 h-9 rounded-full object-cover" />
                <div>
                  <h3 className="font-bold text-slate-800 text-xs">{selectedSeeker.name}</h3>
                  <p className="text-[10px] text-emerald-600 font-medium">Online</p>
                </div>
              </div>
              <button 
                onClick={() => setChatOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages box */}
            <div className="flex-1 overflow-y-auto space-y-2.5 p-2 bg-slate-50 rounded-2xl border border-slate-200/60">
              {chatMessages.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Send a message to discuss project details with {selectedSeeker.name}.
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] p-3 rounded-2xl text-xs ${msg.sender === 'user' ? 'bg-black text-white rounded-br-none' : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-sm'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Input form */}
            <form onSubmit={sendChatMessage} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
              />
              <button 
                type="submit"
                className="bg-black hover:bg-slate-800 text-white px-4 py-2 rounded-xl transition shadow-md flex items-center justify-center"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SMALLER WHITE BOTTOM MENU BAR (Realistic Layered Icons + Hero GiGs Medallion) */}
      <div className="absolute bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200 py-1 px-2 grid grid-cols-5 items-end shadow-lg pointer-events-auto select-none">
        <div
          className="flex flex-col items-center cursor-pointer group py-0"
          onClick={() => {
            playClickSound();
            setActiveModal(activeModal === 'seekers' ? 'gigs' : 'seekers');
          }}
        >
          <RealisticCompassIcon
            active={activeModal === 'seekers'}
            className="w-5 h-5 transition-transform group-hover:scale-105 drop-shadow-xs"
          />
          <span className={`text-[9px] font-semibold mt-0 ${activeModal === 'seekers' ? 'text-blue-600' : 'text-slate-800'}`}>Seekers</span>
        </div>
        <div
          className="flex flex-col items-center cursor-pointer group py-0"
          onClick={() => {
            playClickSound();
            setActiveModal(activeModal === 'referrals' ? 'gigs' : 'referrals');
          }}
        >
          <RealisticGiftIcon
            active={activeModal === 'referrals'}
            className="w-5 h-5 transition-transform group-hover:scale-105 drop-shadow-xs"
          />
          <span className={`text-[9px] font-semibold mt-0 ${activeModal === 'referrals' ? 'text-blue-600' : 'text-slate-800'}`}>Referrals</span>
        </div>
        <div
          className="flex flex-col items-center cursor-pointer group py-0"
          onClick={() => {
            playClickSound();
            setActiveModal('gigs');
            if (activeGigs.length > 0) {
              fitAllActiveGigs();
            }
          }}
        >
          <RealisticGigsIcon
            active={activeModal === 'gigs'}
            className="w-7 h-7 transition-transform group-hover:scale-105 drop-shadow-sm"
          />
          <span className={`text-[9px] font-bold mt-0 ${activeModal === 'gigs' ? 'text-blue-600' : 'text-slate-900'}`}>GiGs</span>
        </div>
        <div
          className="flex flex-col items-center cursor-pointer group py-0"
          onClick={() => {
            playClickSound();
            setActiveModal(activeModal === 'market' ? 'gigs' : 'market');
          }}
        >
          <RealisticStoreIcon
            active={activeModal === 'market'}
            className="w-5 h-5 transition-transform group-hover:scale-105 drop-shadow-xs"
          />
          <span className={`text-[9px] font-semibold mt-0 ${activeModal === 'market' ? 'text-blue-600' : 'text-slate-800'}`}>Market</span>
        </div>
        <div
          className="flex flex-col items-center cursor-pointer group py-0"
          onClick={() => {
            playClickSound();
            setActiveModal(activeModal === 'profile' ? 'gigs' : 'profile');
          }}
        >
          {activeSelfieLogo ? (
            <img
              src={activeSelfieLogo}
              alt="Profile Logo"
              className={`w-5 h-5 rounded-full object-cover transition-transform group-hover:scale-105 shadow-sm ring-1.5 ${activeModal === 'profile' ? 'ring-blue-600' : 'ring-slate-400 group-hover:ring-blue-600'}`}
            />
          ) : (
            <RealisticProfileIcon
              active={activeModal === 'profile'}
              className="w-5 h-5 transition-transform group-hover:scale-105 drop-shadow-xs"
            />
          )}
          <span className={`text-[9px] font-semibold mt-0 ${activeModal === 'profile' ? 'text-blue-600' : 'text-slate-800'}`}>Profile</span>
        </div>
      </div>

      {/* Profile Modal — New User Signup & Verification Gate -> Profile View */}
      {activeModal === 'profile' && (
        <div className="absolute inset-x-0 top-0 bottom-12 z-40 flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative max-h-[85vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setShowSettingsModal(true);
              }}
              className="absolute left-4 top-4 p-1.5 rounded-full hover:bg-slate-100 transition z-10"
              title="Settings"
            >
              <RealisticSettingsIcon className="h-5 w-5 drop-shadow-xs" />
            </button>
            <button 
              onClick={() => {
                playClickSound();
                setActiveModal('gigs');
              }}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition z-10"
              title="Close Profile"
            >
              <X className="h-5 w-5" />
            </button>

            {!signupState.hasSignedUp ? (
              /* NEW USER SIGNUP & IDENTITY VERIFICATION FLOW */
              <div className="pt-2 space-y-4">
                <div className="text-center space-y-1">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-white to-slate-100 border border-slate-200/80 flex items-center justify-center mx-auto shadow-sm">
                    {signupState.step === 'signup' ? (
                      <RealisticProfileIcon active className="h-7 w-7 drop-shadow-xs" />
                    ) : signupState.step === 'selfie' ? (
                      <RealisticCameraIcon className="h-7 w-7 drop-shadow-xs" />
                    ) : signupState.step === 'documents' ? (
                      <FileText className="h-6 w-6 text-blue-600" />
                    ) : (
                      <ShieldCheck className="h-6 w-6 text-emerald-600" />
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    {signupState.step === 'signup'
                      ? 'Create Your Account'
                      : signupState.step === 'selfie'
                      ? 'Capture a Face Selfie'
                      : signupState.step === 'documents'
                      ? 'Upload ID Documents'
                      : 'Terms & Conditions'}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {signupState.step === 'signup'
                      ? 'Sign up first to get verified and manage your profile'
                      : signupState.step === 'selfie'
                      ? 'Take a clear photo of your face for identity check'
                      : signupState.step === 'documents'
                      ? 'Upload a valid ID card, passport, or driver license'
                      : 'Accept the terms and click Sign Up to finish'}
                  </p>
                </div>

                {/* Stepper Indicator */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { key: 'signup', label: '1. Sign Up' },
                    { key: 'selfie', label: '2. Selfie' },
                    { key: 'documents', label: '3. ID Docs' },
                    { key: 'terms', label: '4. Terms' },
                  ].map((s, idx) => {
                    const stepOrder = ['signup', 'selfie', 'documents', 'terms'];
                    const currentIdx = stepOrder.indexOf(signupState.step);
                    const isDone = idx < currentIdx;
                    const isActive = idx === currentIdx;
                    return (
                      <div key={s.key} className="space-y-1 text-center">
                        <div
                          className={`h-1.5 rounded-full transition-all ${
                            isDone ? 'bg-emerald-500' : isActive ? 'bg-blue-600' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`text-[10px] font-semibold ${
                            isDone ? 'text-emerald-600' : isActive ? 'text-blue-600' : 'text-slate-400'
                          }`}
                        >
                          {s.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {signupError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-3 py-2 flex items-center space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{signupError}</span>
                  </div>
                )}

                {/* STEP 1: SIGN UP OR GOOGLE SIGN-IN */}
                {signupState.step === 'signup' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={isGoogleSigningIn}
                      onClick={handleGoogleSignIn}
                      className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs py-2.5 px-4 rounded-xl transition shadow-sm flex items-center justify-center space-x-2.5 disabled:opacity-60"
                    >
                      {isGoogleSigningIn ? (
                        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.03 14.01c-.25-.73-.39-1.52-.39-2.34s.14-1.61.39-2.34V6.19H1.02C.37 7.49 0 8.95 0 10.5s.37 3.01 1.02 4.31l4.01-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.86l4.01 3.14c.98-2.95 3.73-5.25 6.97-5.25Z"
                          />
                        </svg>
                      )}
                      <span>{isGoogleSigningIn ? 'Connecting with Google...' : 'Continue with Google'}</span>
                    </button>

                    <div className="flex items-center space-x-2">
                      <div className="h-px flex-1 bg-slate-200" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">or sign up manually</span>
                      <div className="h-px flex-1 bg-slate-200" />
                    </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSignupError('');
                      if (!signupState.fullName.trim()) {
                        setSignupError('Please enter your full name.');
                        return;
                      }
                      if (!signupState.email.trim() || !signupState.email.includes('@')) {
                        setSignupError('Please enter a valid email address.');
                        return;
                      }
                      if (!signupState.phone.trim()) {
                        setSignupError('Please enter your phone number.');
                        return;
                      }
                      if (signupPassword.trim().length < 6) {
                        setSignupError('Password must be at least 6 characters.');
                        return;
                      }
                      playClickSound();
                      setSignupState(prev => ({
                        ...prev,
                        fullName: prev.fullName.trim(),
                        email: prev.email.trim(),
                        phone: prev.phone.trim(),
                        authProvider: 'email',
                        step: 'selfie',
                      }));
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={signupState.fullName}
                        onChange={(e) => setSignupState(prev => ({ ...prev, fullName: e.target.value }))}
                        placeholder="e.g. Jordan Rivera"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={signupState.email}
                        onChange={(e) => setSignupState(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="you@example.com"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">Phone Number</label>
                      <input
                        type="tel"
                        required
                        value={signupState.phone}
                        onChange={(e) => setSignupState(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="e.g. +44 7700 900123"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">Create Password</label>
                      <div className="relative">
                        <input
                          type={showSignupPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-9 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword(prev => !prev)}
                          className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                        >
                          {showSignupPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2"
                    >
                      <span>Sign Up & Continue</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </form>
                  </div>
                )}

                {/* STEP 2: CAPTURE A FACE SELFIE */}
                {signupState.step === 'selfie' && (
                  <div className="space-y-3">
                    <canvas ref={selfieCanvasRef} className="hidden" />
                    <div className="bg-slate-900 rounded-2xl overflow-hidden relative aspect-square max-w-[240px] mx-auto border-4 border-white shadow-xl flex items-center justify-center">
                      {signupState.selfieDataUrl ? (
                        <img
                          src={signupState.selfieDataUrl}
                          alt="Captured Face Selfie"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <video
                            ref={selfieVideoRef}
                            autoPlay
                            playsInline
                            muted
                            onLoadedMetadata={() => {
                              selfieVideoRef.current?.play().catch(() => {});
                            }}
                            className="w-full h-full object-cover scale-x-[-1]"
                          />
                          {!isCameraActive && (
                            <div className="absolute inset-0 bg-slate-900/85 flex flex-col items-center justify-center p-4 text-center space-y-2">
                              <Camera className="h-8 w-8 text-blue-400" />
                              <p className="text-[11px] text-slate-200 font-medium">
                                {cameraError || 'Starting your device camera...'}
                              </p>
                              <button
                                type="button"
                                onClick={startSelfieCamera}
                                className="bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl transition"
                              >
                                Enable Camera
                              </button>
                            </div>
                          )}
                          {isCameraActive && (
                            <div className="absolute inset-4 rounded-full border-2 border-dashed border-white/70 pointer-events-none" />
                          )}
                        </>
                      )}
                    </div>

                    {signupState.selfieDataUrl ? (
                      <div className="space-y-2">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-center text-[11px] font-semibold text-emerald-700 flex items-center justify-center space-x-1.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>Face selfie captured!</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setSignupState(prev => ({ ...prev, selfieDataUrl: '' }));
                            }}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs py-2.5 rounded-xl transition flex items-center justify-center space-x-1.5"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Retake</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setSignupError('');
                              setSignupState(prev => ({ ...prev, step: 'documents' }));
                            }}
                            className="bg-black hover:bg-slate-800 text-white font-semibold text-xs py-2.5 rounded-xl transition shadow-md flex items-center justify-center space-x-1.5"
                          >
                            <span>Next: ID Docs</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {isCameraActive && (
                          <button
                            type="button"
                            onClick={handleCaptureSelfie}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2"
                          >
                            <Camera className="h-4 w-4" />
                            <span>Capture Face Selfie</span>
                          </button>
                        )}
                        <label className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs py-2.5 rounded-xl transition flex items-center justify-center space-x-2 cursor-pointer">
                          <Upload className="h-3.5 w-3.5 text-blue-600" />
                          <span>Take or Upload Selfie from Device</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="user"
                            onChange={handleUploadSelfieFallback}
                            className="hidden"
                          />
                        </label>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        stopSelfieCamera();
                        setSignupError('');
                        setSignupState(prev => ({ ...prev, step: 'signup' }));
                      }}
                      className="w-full text-slate-500 hover:text-slate-800 text-[11px] font-semibold py-1.5 flex items-center justify-center space-x-1"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Back to Sign Up Details</span>
                    </button>
                  </div>
                )}

                {/* STEP 3: UPLOAD ID DOCUMENTS FROM DEVICE */}
                {signupState.step === 'documents' && (
                  <div className="space-y-3">
                    <label className="border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50/40 rounded-2xl p-5 flex flex-col items-center justify-center text-center space-y-2 cursor-pointer transition">
                      <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
                        <Upload className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">
                          {signupState.idDocumentName ? 'Replace ID Document' : 'Select ID Document from Device'}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          National ID, Passport, or Driver License (Image or PDF)
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={handleUploadIdDocument}
                        className="hidden"
                      />
                    </label>

                    {signupState.idDocumentDataUrl && (
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3 flex items-center space-x-3">
                        {signupState.idDocumentDataUrl.startsWith('data:image/') ? (
                          <img
                            src={signupState.idDocumentDataUrl}
                            alt="Uploaded ID Document"
                            className="w-14 h-14 rounded-xl object-cover border border-emerald-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <FileText className="h-6 w-6" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold text-emerald-900 truncate">
                            {signupState.idDocumentName}
                          </p>
                          <p className="text-[10px] text-emerald-700 font-medium flex items-center space-x-1 mt-0.5">
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span>ID Document ready for verification</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSignupState(prev => ({ ...prev, idDocumentName: '', idDocumentDataUrl: '' }))
                          }
                          className="text-red-500 hover:bg-red-100 p-1.5 rounded-lg transition shrink-0"
                          title="Remove Document"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setSignupError('');
                          setSignupState(prev => ({ ...prev, step: 'selfie' }));
                        }}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-2.5 rounded-xl transition flex items-center justify-center space-x-1.5"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!signupState.idDocumentDataUrl) {
                            setSignupError('Please upload your ID document from your device to continue.');
                            return;
                          }
                          playClickSound();
                          setSignupError('');
                          setSignupState(prev => ({ ...prev, step: 'terms' }));
                        }}
                        className="bg-black hover:bg-slate-800 text-white font-semibold text-xs py-2.5 rounded-xl transition shadow-md flex items-center justify-center space-x-1.5"
                      >
                        <span>Next: Terms</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 4: ACCEPT TERMS & CONDITIONS & FINAL SIGN UP */}
                {signupState.step === 'terms' && (
                  <div className="space-y-3">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Account</span>
                        <span className="font-bold text-slate-900 truncate max-w-[60%]">{signupState.fullName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Face Selfie</span>
                        <span className="font-semibold text-emerald-600 flex items-center space-x-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Captured</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">ID Document</span>
                        <span className="font-semibold text-emerald-600 flex items-center space-x-1 truncate max-w-[60%]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{signupState.idDocumentName}</span>
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 h-32 overflow-y-auto text-[11px] text-slate-600 space-y-2 leading-relaxed">
                      <p className="font-bold text-slate-800">Terms & Conditions</p>
                      <p>
                        1. Identity Verification: By submitting your face selfie and government-issued ID document, you confirm all uploaded details belong to you and are accurate.
                      </p>
                      <p>
                        2. 24-Hour Review: Verification review takes up to 24 hours. While under review, you have full access to explore GiGs, Seekers, Market, and Referrals.
                      </p>
                      <p>
                        3. Community & Safety: You agree to act respectfully, honor scheduled bookings or pickups, and comply with applicable local laws.
                      </p>
                    </div>

                    <label className="flex items-start space-x-2.5 bg-blue-50/70 border border-blue-100 rounded-2xl p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signupState.acceptedTerms}
                        onChange={(e) => {
                          setSignupState(prev => ({ ...prev, acceptedTerms: e.target.checked }));
                          setSignupError('');
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-[11px] font-semibold text-slate-800 leading-snug">
                        I read and accept the Terms & Conditions and Privacy Policy
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setSignupError('');
                          setSignupState(prev => ({ ...prev, step: 'documents' }));
                        }}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl transition flex items-center justify-center space-x-1.5"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!signupState.acceptedTerms) {
                            setSignupError('Please accept the Terms & Conditions to sign up.');
                            return;
                          }
                          setSignupError('');
                          const nameParts = signupState.fullName.trim().split(/\s+/);
                          const firstName = nameParts[0] || signupState.fullName.trim();
                          const surname = nameParts.slice(1).join(' ') || '';
                          const completedSignup: UserSignupRecord = {
                            ...signupState,
                            hasSignedUp: true,
                            step: 'completed',
                            acceptedTerms: true,
                            reviewStatus: 'under_review',
                            submittedAt: new Date().toISOString(),
                          };
                          setSignupState(completedSignup);
                          if (signupState.selfieDataUrl) {
                            applySelfieAsAppLogo(signupState.selfieDataUrl);
                          }
                          setUserProfile(prev => {
                            const updatedProfile: UserProfileData = {
                              ...prev,
                              firstName: prev.firstName || firstName,
                              surname: prev.surname || surname,
                              email: prev.email || signupState.email,
                              contactInfo: prev.contactInfo || signupState.phone,
                              avatar: signupState.selfieDataUrl || prev.avatar,
                            };
                            try {
                              localStorage.setItem('geopulse_user_profile_v1', JSON.stringify(updatedProfile));
                            } catch {
                              // ignore storage quota
                            }
                            return updatedProfile;
                          });
                          if (authReady && firebaseUser) {
                            syncFirebaseUserAccount(firebaseUser, {
                              fullName: signupState.fullName,
                              email: signupState.email,
                              phone: signupState.phone,
                              authProvider: signupState.authProvider || 'google',
                              hasSelfie: Boolean(signupState.selfieDataUrl),
                              hasIdDocument: Boolean(signupState.idDocumentDataUrl),
                              acceptedTerms: true,
                              reviewStatus: 'under_review',
                            }).catch(err => console.error('Cloud signup sync failed:', err));
                          }
                          playCongratsSound();
                          setShowSignupCongratsModal(true);
                        }}
                        className="bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-1.5"
                      >
                        <ShieldCheck className="h-4 w-4 text-emerald-400" />
                        <span>Sign Up</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
            {/* Verification Status Banner for Signed-Up Users */}
            <div className="mt-7 mb-3 bg-amber-50 border border-amber-200/80 rounded-2xl p-3 flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Clock className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-amber-900">Account Under Review (24 Hours)</p>
                <p className="text-[10px] text-amber-800/90 leading-snug">
                  Selfie & ID submitted · You have full access to use the app.
                </p>
              </div>
            </div>

            {/* Centered User Profile Picture Logo */}
            <div className="flex flex-col items-center text-center pt-1 pb-4 border-b border-slate-100">
              <div className="relative group">
                <img
                  src={activeProfileLogo}
                  alt="User Profile Logo"
                  onClick={() => setFullscreenImage(activeProfileLogo)}
                  className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-xl cursor-pointer ring-2 ring-blue-500/30"
                  title="Tap to view fullscreen"
                />
                {!userProfile.isLocked && (
                  <label
                    title="Upload Profile Picture Logo"
                    className="absolute bottom-0 right-0 bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-full shadow-lg cursor-pointer transition"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfileLogoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {(userProfile.firstName || userProfile.surname) && (
                <h3 className="font-bold text-slate-900 text-base mt-3">
                  {userProfile.firstName} {userProfile.surname}
                </h3>
              )}
              <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1.5">
                {userProfile.isLocked && (
                  <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    <Lock className="h-3 w-3" />
                    <span>Profile Saved & Locked</span>
                  </span>
                )}
                {(firebaseUser || signupState.authProvider === 'google') && (
                  <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70">
                    <span>Google Signed In</span>
                  </span>
                )}
              </div>
              {firebaseUser && (
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="mt-2 text-[10px] font-semibold text-slate-500 hover:text-red-600 underline transition"
                >
                  Switch Google Account / Sign Out
                </button>
              )}
            </div>

            {userProfile.isLocked ? (
              /* LOCKED READ-ONLY VIEW */
              <div className="space-y-3.5 pt-4 text-xs">
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-medium">Name & Surname</span>
                    <span className="font-semibold text-slate-900 text-right">{userProfile.firstName} {userProfile.surname}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-medium">Email</span>
                    <span className="font-semibold text-slate-900 text-right break-all">{userProfile.email}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-medium">Contact Info</span>
                    <span className="font-semibold text-slate-900 text-right">{userProfile.contactInfo}</span>
                  </div>
                </div>

                <div className="bg-blue-50/60 rounded-2xl p-3.5 border border-blue-100 flex items-center space-x-3">
                  <img
                    src={activeProfileLogo}
                    alt="Location Profile Logo"
                    onClick={() => setFullscreenImage(activeProfileLogo)}
                    className="w-10 h-10 rounded-full object-cover border-2 border-white shadow ring-2 ring-blue-500/40 shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 flex items-center space-x-1">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Location Profile Logo & Address</span>
                    </p>
                    <p className="text-slate-700 text-[11px] leading-relaxed">{userProfile.locationAddress}</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Work Trade</p>
                  <p className="font-bold text-slate-900">
                    {userProfile.workTrade === '__manual__' ? userProfile.customWorkTrade : userProfile.workTrade}
                  </p>
                </div>

                {userProfile.socialLinks.length > 0 && (
                  <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Social Media Links</p>
                    {userProfile.socialLinks.map((link, idx) => (
                      <p key={idx} className="text-[11px] text-blue-600 break-all flex items-center space-x-1.5">
                        <Link2 className="h-3 w-3 shrink-0" />
                        <span>{link}</span>
                      </p>
                    ))}
                  </div>
                )}

                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Experience Supporting Trade</p>
                  <ul className="space-y-1 list-disc list-inside text-[11px] text-slate-700">
                    {userProfile.experiences.map((exp, idx) => (
                      <li key={idx}>{exp}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">References Supporting Trade</p>
                  <ul className="space-y-1 list-disc list-inside text-[11px] text-slate-700">
                    {userProfile.references.map((refItem, idx) => (
                      <li key={idx}>{refItem}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setUserProfile(prev => ({
                    ...prev,
                    isLocked: false,
                    socialLinks: prev.socialLinks.length > 0 ? prev.socialLinks : [''],
                    experiences: prev.experiences.length > 0 ? prev.experiences : [''],
                    references: prev.references.length > 0 ? prev.references : [''],
                  }))}
                  className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Edit Profile</span>
                </button>
              </div>
            ) : (
              /* EDITABLE FORM VIEW */
              <form onSubmit={handleSaveProfile} className="space-y-3.5 pt-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">Name</label>
                    <input
                      type="text"
                      required
                      value={userProfile.firstName}
                      onChange={(e) => setUserProfile(prev => ({ ...prev, firstName: e.target.value }))}
                      placeholder="First name"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">Surname</label>
                    <input
                      type="text"
                      required
                      value={userProfile.surname}
                      onChange={(e) => setUserProfile(prev => ({ ...prev, surname: e.target.value }))}
                      placeholder="Last name"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={userProfile.email}
                    onChange={(e) => setUserProfile(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Set Location (Manual suggestions or Auto) */}
                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center space-x-1.5">
                      <img
                        src={activeProfileLogo}
                        alt="Location Profile Logo"
                        className="w-5 h-5 rounded-full object-cover border border-white shadow ring-1 ring-blue-500/40"
                      />
                      <label className="text-[11px] font-semibold text-slate-600">Set Location (Location Profile Logo)</label>
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoDetectProfileLocation}
                      disabled={isAutoLocatingProfile}
                      className="text-[10px] font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 rounded-full transition flex items-center space-x-1"
                    >
                      {isAutoLocatingProfile ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Crosshair className="h-3 w-3" />
                      )}
                      <span>{isAutoLocatingProfile ? 'Detecting...' : 'Set Automatically'}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={userProfile.locationAddress}
                      onChange={(e) => handleProfileLocationInput(e.target.value)}
                      placeholder="Type address or city to choose 1..."
                      className={`w-full bg-slate-50 border rounded-xl pl-8 pr-8 py-2 text-xs text-slate-800 focus:outline-none ${userProfile.locationLat !== null ? 'border-emerald-400 focus:border-emerald-500' : 'border-slate-200 focus:border-blue-500'}`}
                    />
                    <MapPin className={`absolute left-2.5 top-2.5 h-3.5 w-3.5 ${userProfile.locationLat !== null ? 'text-emerald-600' : 'text-slate-400'}`} />
                    {isSearchingProfileLoc ? (
                      <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 animate-spin text-blue-500" />
                    ) : userProfile.locationAddress && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserProfile(prev => ({ ...prev, locationAddress: '', locationLat: null, locationLng: null }));
                          setProfileLocSuggestions([]);
                        }}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {userProfile.locationLat !== null && (
                    <p className="text-[10px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                      <Check className="h-3 w-3 shrink-0" />
                      <span className="truncate">Location confirmed</span>
                    </p>
                  )}
                  {profileLocSuggestions.length > 0 && (
                    <div className="mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-40 overflow-y-auto z-20">
                      <div className="px-3 py-1 bg-slate-50 border-b border-slate-100 text-[10px] font-semibold text-slate-500">
                        Location Suggestions (Choose 1)
                      </div>
                      {profileLocSuggestions.map((item) => (
                        <button
                          type="button"
                          key={item.place_id}
                          onClick={() => selectProfileLocation(item)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-none text-[11px] text-slate-700 flex items-start space-x-2 transition"
                        >
                          <MapPin className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{item.display_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Contact Information</label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={userProfile.contactInfo}
                      onChange={(e) => setUserProfile(prev => ({ ...prev, contactInfo: e.target.value }))}
                      placeholder="Phone number or preferred contact"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Social Media Links (Optional, add more) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-600">Social Media Links <span className="text-slate-400 font-normal">(Optional)</span></label>
                    <button
                      type="button"
                      onClick={() => setUserProfile(prev => ({ ...prev, socialLinks: [...prev.socialLinks, ''] }))}
                      className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center space-x-0.5"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Link</span>
                    </button>
                  </div>
                  {userProfile.socialLinks.map((link, idx) => (
                    <div key={idx} className="flex items-center space-x-1.5">
                      <input
                        type="text"
                        value={link}
                        onChange={(e) => {
                          const updated = [...userProfile.socialLinks];
                          updated[idx] = e.target.value;
                          setUserProfile(prev => ({ ...prev, socialLinks: updated }));
                        }}
                        placeholder="https://instagram.com/username or link"
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                      {userProfile.socialLinks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setUserProfile(prev => ({ ...prev, socialLinks: prev.socialLinks.filter((_, i) => i !== idx) }))}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Choose Work Trade (Casual gigs list or manual entry) */}
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Choose Work Trade</label>
                  <select
                    value={userProfile.workTrade}
                    onChange={(e) => setUserProfile(prev => ({ ...prev, workTrade: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {CASUAL_WORK_TRADES.map((trade) => (
                      <option key={trade} value={trade}>{trade}</option>
                    ))}
                    <option value="__manual__">Type Work Trade Manually...</option>
                  </select>
                  {userProfile.workTrade === '__manual__' && (
                    <input
                      type="text"
                      required
                      value={userProfile.customWorkTrade}
                      onChange={(e) => setUserProfile(prev => ({ ...prev, customWorkTrade: e.target.value }))}
                      placeholder="Type your work trade manually..."
                      className="mt-2 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  )}
                </div>

                {/* Experience supporting trade (At least 1 required) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-600">Experience Supporting Trade <span className="text-red-500">*</span></label>
                    <button
                      type="button"
                      onClick={() => setUserProfile(prev => ({ ...prev, experiences: [...prev.experiences, ''] }))}
                      className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center space-x-0.5"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Experience</span>
                    </button>
                  </div>
                  {userProfile.experiences.map((exp, idx) => (
                    <div key={idx} className="flex items-center space-x-1.5">
                      <input
                        type="text"
                        required={idx === 0}
                        value={exp}
                        onChange={(e) => {
                          const updated = [...userProfile.experiences];
                          updated[idx] = e.target.value;
                          setUserProfile(prev => ({ ...prev, experiences: updated }));
                        }}
                        placeholder="e.g. 2 years doing local deliveries & errands"
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                      {userProfile.experiences.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setUserProfile(prev => ({ ...prev, experiences: prev.experiences.filter((_, i) => i !== idx) }))}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Reference supporting trade (At least 1 required) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-600">Reference Supporting Trade <span className="text-red-500">*</span></label>
                    <button
                      type="button"
                      onClick={() => setUserProfile(prev => ({ ...prev, references: [...prev.references, ''] }))}
                      className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center space-x-0.5"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Reference</span>
                    </button>
                  </div>
                  {userProfile.references.map((refItem, idx) => (
                    <div key={idx} className="flex items-center space-x-1.5">
                      <input
                        type="text"
                        required={idx === 0}
                        value={refItem}
                        onChange={(e) => {
                          const updated = [...userProfile.references];
                          updated[idx] = e.target.value;
                          setUserProfile(prev => ({ ...prev, references: updated }));
                        }}
                        placeholder="e.g. John Doe (Manager) - +1 555 234 5678"
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                      {userProfile.references.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setUserProfile(prev => ({ ...prev, references: prev.references.filter((_, i) => i !== idx) }))}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {profileError && (
                  <p className="text-[11px] text-red-600 font-medium bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                    {profileError}
                  </p>
                )}

                <button 
                  type="submit"
                  className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Save & Lock Profile</span>
                </button>
              </form>
            )}
              </>
            )}
          </div>
        </div>
      )}

      {/* REFERRALS VIEW OVERLAY (Only referrals invited by user via link; Board hidden in icon under search bar) */}
      {activeModal === 'referrals' && (() => {
        const linkReferrals = referrals.filter(r => r.invitedVia === 'link' && Boolean(r.inviteLink));
        const isInviteLimitReached = linkReferrals.length >= MAX_REFERRAL_INVITES;

        const filteredReferrals = linkReferrals.filter(r => {
          const matchesFilter =
            referralFilter === 'all' ||
            r.status.toLowerCase() === referralFilter.toLowerCase() ||
            r.workTrade.toLowerCase() === referralFilter.toLowerCase();
          const q = referralQuery.toLowerCase();
          const matchesQuery =
            !q ||
            r.name.toLowerCase().includes(q) ||
            r.inviteLink.toLowerCase().includes(q) ||
            r.workTrade.toLowerCase().includes(q);
          return matchesFilter && matchesQuery;
        });

        return (
          <div className="absolute inset-x-0 top-28 bottom-12 z-40 p-4 overflow-y-auto pointer-events-auto flex flex-col items-center">
            <div className="w-full max-w-md space-y-3 pb-8">
              <div className="flex items-center justify-between px-2">
                <h2 className="text-sm font-bold text-white drop-shadow-md">Referrals ({linkReferrals.length}/{MAX_REFERRAL_INVITES})</h2>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    disabled={isInviteLimitReached}
                    onClick={() => {
                      playClickSound();
                      if (isInviteLimitReached) {
                        setPopupMessage({
                          title: 'Referral Limit Reached',
                          subtitle: 'You can only invite up to 100 referrals.',
                          badge: 'Limit 100/100'
                        });
                        return;
                      }
                      setShowCreateReferralModal(true);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-semibold shadow-md transition flex items-center space-x-1 ${
                      isInviteLimitReached
                        ? 'bg-slate-400 text-white cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>{isInviteLimitReached ? 'Limit (100/100)' : 'Invite via Link'}</span>
                  </button>
                  <button
                    onClick={() => { playClickSound(); setActiveModal('gigs'); }}
                    className="bg-white/95 text-slate-700 hover:bg-white px-3 py-1 rounded-full text-xs font-medium shadow-md transition"
                  >
                    Close
                  </button>
                </div>
              </div>

              {filteredReferrals.length === 0 ? (
                <div className="bg-white/95 backdrop-blur-md rounded-2xl p-6 text-center shadow-xl border border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    {linkReferrals.length === 0
                      ? 'No referrals invited via link yet.'
                      : 'No link referrals found for this filter or search.'}
                  </p>
                  {linkReferrals.length === 0 ? (
                    <button
                      onClick={() => setShowCreateReferralModal(true)}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Create & Share Your First Referral Link
                    </button>
                  ) : (
                    <button
                      onClick={() => { setReferralQuery(''); setReferralFilter('all'); }}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
              ) : (
                filteredReferrals.map((refItem) => {
                  const initials = refItem.name
                    .split(' ')
                    .map(p => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  const statusColorClass =
                    refItem.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-700'
                      : refItem.status === 'Rejected'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-700';
                  return (
                    <div
                      key={refItem.id}
                      onClick={() => setSelectedReferral(refItem)}
                      className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-xl border border-slate-100 flex items-center space-x-3 transition hover:scale-[1.01] cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 shadow-sm flex items-center justify-center font-bold text-sm text-slate-800 shrink-0">
                        {initials || 'RF'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-1 min-w-0">
                            <h4 className="font-bold text-slate-900 text-xs truncate">{refItem.name}</h4>
                            {refItem.status === 'Approved' && <CheckCircle2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />}
                          </div>
                          <div className="flex items-center space-x-2 shrink-0">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusColorClass}`}>
                              {refItem.status}
                            </span>
                            <span className="text-xs font-bold text-blue-600">{fmtMoney(refItem.reward)}</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 truncate">{refItem.inviteLink}</p>
                        <p className="text-[10px] text-blue-600 font-medium mt-0.5 truncate">
                          {refItem.workTrade} · {(refItem.trialDays ?? referralTrialDays) > 0 ? `${refItem.trialDays ?? referralTrialDays}d trial` : 'No trial'}
                        </p>
                        {refItem.status === 'Rejected' && refItem.rejectionReason && (
                          <p className="text-[10px] text-red-600 font-medium mt-0.5 truncate">Reason: {refItem.rejectionReason}</p>
                        )}
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[10px] font-semibold text-blue-600 flex items-center space-x-1">
                            <Maximize2 className="h-3 w-3" />
                            <span>Tap to view full screen profile</span>
                          </span>
                          <span className="text-[10px] text-slate-400">{refItem.createdAt}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* FULL SCREEN REFERRAL PROFILE VIEW (Approve or Reject with Reason) */}
      {selectedReferral && (
        <div className="fixed inset-0 z-[120] bg-white overflow-y-auto pointer-events-auto flex flex-col">
          {/* Top Fullscreen Header Bar */}
          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedReferral(null)}
              className="flex items-center space-x-1.5 text-slate-700 hover:text-black text-xs font-semibold px-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition"
            >
              <X className="h-4 w-4" />
              <span>Close</span>
            </button>
            <h2 className="font-bold text-slate-900 text-sm">Referral Profile</h2>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                selectedReferral.status === 'Approved'
                  ? 'bg-emerald-100 text-emerald-700'
                  : selectedReferral.status === 'Rejected'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {selectedReferral.status}
            </span>
          </div>

          {/* Full Screen Profile Body */}
          <div className="flex-1 w-full max-w-xl mx-auto p-6 space-y-5">
            {/* Centered Profile Avatar & Name */}
            <div className="flex flex-col items-center text-center pt-2 pb-4 border-b border-slate-100">
              <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-xl flex items-center justify-center font-bold text-2xl text-slate-800">
                {selectedReferral.name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase() || 'RF'}
              </div>
              <div className="flex items-center space-x-1.5 mt-3">
                <h1 className="text-lg font-bold text-slate-900">{selectedReferral.name}</h1>
                {selectedReferral.status === 'Approved' && <CheckCircle2 className="h-4 w-4 text-blue-500" />}
              </div>
              <p className="text-xs text-blue-600 font-semibold mt-0.5">{selectedReferral.workTrade}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Invited via Link · {selectedReferral.createdAt} · {fmtMoney(selectedReferral.reward)}
              </p>
            </div>

            {/* Rejection Reason Banner if Rejected */}
            {selectedReferral.status === 'Rejected' && selectedReferral.rejectionReason && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-1">
                <p className="text-xs font-bold text-red-700 flex items-center space-x-1.5">
                  <AlertCircle className="h-4 w-4" />
                  <span>Reason for Rejection</span>
                </p>
                <p className="text-xs text-red-800 leading-relaxed">{selectedReferral.rejectionReason}</p>
              </div>
            )}

            {/* Profile Details Cards */}
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Work Trade</span>
                  <span className="font-semibold text-slate-900">{selectedReferral.workTrade}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Email / Contact</span>
                  <span className="font-semibold text-slate-900">{selectedReferral.email || 'Provided via referral link'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Location</span>
                  <span className="font-semibold text-slate-900">{selectedReferral.location || 'Local Service Area'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Trial Period</span>
                  <span className="font-semibold text-slate-900">
                    {(selectedReferral.trialDays ?? referralTrialDays) > 0
                      ? `${selectedReferral.trialDays ?? referralTrialDays} day${(selectedReferral.trialDays ?? referralTrialDays) === 1 ? '' : 's'}`
                      : 'No trial'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Experience Supporting Trade</p>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {selectedReferral.experience || `Verified ${selectedReferral.workTrade} candidate invited directly through your GeoPulse referral link.`}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Reference</p>
                <p className="text-xs text-slate-800">
                  {selectedReferral.reference || `Referred by ${userProfile.firstName ? `${userProfile.firstName} ${userProfile.surname}`.trim() : 'Network Member'}`}
                </p>
              </div>

              <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Exact Invite Link</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(selectedReferral.inviteLink).catch(() => {});
                      }
                      setPopupMessage({
                        title: 'Exact Invite Link Copied',
                        subtitle: selectedReferral.inviteLink,
                        badge: 'Referral Link'
                      });
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center space-x-1"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Link</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-600 break-all">{selectedReferral.inviteLink}</p>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Approve / Reject Action Bar */}
          <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4">
            <div className="max-w-xl mx-auto grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={selectedReferral.status === 'Approved'}
                onClick={() => {
                  playCoinsSound();
                  const updated: ReferralRecord = {
                    ...selectedReferral,
                    status: 'Approved',
                    reward: `${currencySymbol}${subscriptionMonthlyFee} Credit`,
                    rejectionReason: undefined
                  };
                  setReferrals(prev => prev.map(r => (r.id === updated.id ? updated : r)));
                  setSelectedReferral(updated);
                  setPopupMessage({
                    title: 'Referral Approved!',
                    subtitle: `${updated.name} has been approved into your network. ${currencySymbol}${subscriptionMonthlyFee}/mo credit unlocked.`,
                    badge: 'Approved'
                  });
                }}
                className={`font-semibold text-xs py-3.5 rounded-xl transition shadow-md flex items-center justify-center space-x-2 ${
                  selectedReferral.status === 'Approved'
                    ? 'bg-emerald-100 text-emerald-700 cursor-default shadow-none'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <ThumbsUp className="h-4 w-4" />
                <span>{selectedReferral.status === 'Approved' ? 'Approved' : 'Approve Referral'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectTargetReferral(selectedReferral);
                  setRejectionReasonInput(selectedReferral.rejectionReason || '');
                  setRejectModalOpen(true);
                }}
                className="bg-red-600 hover:bg-red-500 text-white font-semibold text-xs py-3.5 rounded-xl transition shadow-md flex items-center justify-center space-x-2"
              >
                <ThumbsDown className="h-4 w-4" />
                <span>{selectedReferral.status === 'Rejected' ? 'Edit Rejection' : 'Reject Referral'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT REFERRAL REASON MODAL */}
      {rejectModalOpen && rejectTargetReferral && (
        <div className="absolute inset-0 z-[130] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              <h3 className="font-bold text-slate-900 text-base">Reject Referral</h3>
            </div>
            <p className="text-xs text-slate-600">
              Please provide a reason for rejecting {rejectTargetReferral.name}.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!rejectionReasonInput.trim()) return;
                const reason = rejectionReasonInput.trim();
                const updated: ReferralRecord = {
                  ...rejectTargetReferral,
                  status: 'Rejected',
                  reward: `${currencySymbol}0`,
                  rejectionReason: reason
                };
                setReferrals(prev => prev.map(r => (r.id === updated.id ? updated : r)));
                if (selectedReferral && selectedReferral.id === updated.id) {
                  setSelectedReferral(updated);
                }
                setRejectModalOpen(false);
                setRejectTargetReferral(null);
                setRejectionReasonInput('');
                setPopupMessage({
                  title: 'Referral Rejected',
                  subtitle: `${updated.name} was rejected. Reason: "${reason}"`,
                  badge: 'Rejected'
                });
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                required
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                placeholder="e.g. Outside service area / Missing required trade experience..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:border-red-500 resize-none"
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRejectModalOpen(false);
                    setRejectTargetReferral(null);
                    setRejectionReasonInput('');
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs py-2.5 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-red-600 hover:bg-red-500 text-white font-medium text-xs py-2.5 rounded-xl transition shadow-md"
                >
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE REFERRAL MODAL (Invite via Link, capped at 100 referrals) */}
      {showCreateReferralModal && (() => {
        const linkReferralsCount = referrals.filter(r => r.invitedVia === 'link' && Boolean(r.inviteLink)).length;
        const remainingInvites = Math.max(0, MAX_REFERRAL_INVITES - linkReferralsCount);
        const isInviteLimitReached = linkReferralsCount >= MAX_REFERRAL_INVITES;

        return (
        <div className="absolute inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <Link2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Invite via Referral Link</h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    {linkReferralsCount} / {MAX_REFERRAL_INVITES} invited ({remainingInvites} left)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateReferralModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isInviteLimitReached && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-xs text-red-700 font-semibold flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>You have reached the maximum limit of 100 invited referrals.</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isInviteLimitReached) {
                  setShowCreateReferralModal(false);
                  setPopupMessage({
                    title: 'Referral Limit Reached',
                    subtitle: 'You can only invite up to 100 referrals.',
                    badge: 'Limit 100/100'
                  });
                  return;
                }
                if (!referralName.trim()) return;
                const codeBase = (userProfile.firstName || 'GEOPULSE').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'GEOPULSE';
                const referralCode = `${codeBase}-25`;
                const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://geopulse.app';
                const inviteId = Date.now();
                const uniqueLink = `${baseOrigin}/?ref=${referralCode}&invite=${inviteId}`;

                if (navigator.clipboard && navigator.clipboard.writeText) {
                  navigator.clipboard.writeText(uniqueLink).catch(() => {});
                }

                const newRec: ReferralRecord = {
                  id: inviteId,
                  name: referralName.trim(),
                  contact: uniqueLink,
                  workTrade: referralTrade,
                  status: 'Pending',
                  reward: `${currencySymbol}${subscriptionMonthlyFee} Pending`,
                  createdAt: 'Just now',
                  inviteLink: uniqueLink,
                  invitedVia: 'link',
                  email: referralEmail.trim() || undefined,
                  location: referralLocation.trim() || undefined,
                  experience: referralExperience.trim() || undefined,
                  trialDays: referralTrialDays
                };
                setReferrals(prev => [newRec, ...prev]);
                pushNotification(
                  'referral',
                  'New Referral Invited',
                  `Referral link created for ${newRec.name} (${newRec.workTrade}).`,
                  newRec.id
                );
                setReferralName('');
                setReferralEmail('');
                setReferralLocation('');
                setReferralExperience('');
                setShowCreateReferralModal(false);
                setPopupMessage({
                  title: 'Referral Link Created & Copied!',
                  subtitle: `Send this exact invite link to ${newRec.name} (${newRec.workTrade}): ${uniqueLink}`,
                  badge: 'Referral Link'
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Person You Are Inviting</label>
                <input
                  type="text"
                  required
                  value={referralName}
                  onChange={(e) => setReferralName(e.target.value)}
                  placeholder="e.g. Marcus Vance"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Recommended Work Trade</label>
                <select
                  value={referralTrade}
                  onChange={(e) => setReferralTrade(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  {CASUAL_WORK_TRADES.map((trade) => (
                    <option key={trade} value={trade}>{trade}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Email / Phone <span className="text-slate-400 font-normal">(Optional)</span></label>
                  <input
                    type="text"
                    value={referralEmail}
                    onChange={(e) => setReferralEmail(e.target.value)}
                    placeholder="email or phone"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Location <span className="text-slate-400 font-normal">(Optional)</span></label>
                  <input
                    type="text"
                    value={referralLocation}
                    onChange={(e) => setReferralLocation(e.target.value)}
                    placeholder="City / Area"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Experience / Notes <span className="text-slate-400 font-normal">(Optional)</span></label>
                <input
                  type="text"
                  value={referralExperience}
                  onChange={(e) => setReferralExperience(e.target.value)}
                  placeholder="e.g. 3 years commercial driver"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3 text-[11px] text-slate-600">
                {referralTrialDays > 0
                  ? `A unique referral link will be created (${referralTrialDays}-day free trial, then ${currencySymbol}${subscriptionMonthlyFee}/mo per approved referral) and copied to your clipboard.`
                  : `A unique referral link will be created (${currencySymbol}${subscriptionMonthlyFee}/mo per approved referral, no trial) and copied to your clipboard.`}
              </div>
              <button
                type="submit"
                disabled={isInviteLimitReached}
                className={`w-full font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2 ${
                  isInviteLimitReached
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-black hover:bg-slate-800 text-white'
                }`}
              >
                <Copy className="h-4 w-4" />
                <span>{isInviteLimitReached ? '100 Referral Limit Reached' : 'Create & Copy Referral Link'}</span>
              </button>
            </form>
          </div>
        </div>
        );
      })()}

      {/* BANK TRANSFER DETAILS MODAL (Subscription Payout Destination) */}
      {showBankDetailsModal && (
        <div className="absolute inset-0 z-[130] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <Landmark className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Bank Transfer Details</h3>
                  <p className="text-[11px] text-slate-500">Receive monthly subscription profit payouts</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowBankDetailsModal(false);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bankAccountHolderInput.trim() || !bankNameInput.trim() || !bankAccountNumberInput.trim() || !bankRoutingCodeInput.trim()) {
                  return;
                }
                const savedDetails: BankTransferDetails = {
                  accountHolderName: bankAccountHolderInput.trim(),
                  bankName: bankNameInput.trim(),
                  accountNumber: bankAccountNumberInput.trim(),
                  routingOrSortCode: bankRoutingCodeInput.trim(),
                };
                setBankDetails(savedDetails);
                setShowBankDetailsModal(false);
                playClickSound();
                setPopupMessage({
                  title: 'Bank Transfer Details Saved',
                  subtitle: `Subscription payouts will be sent to ${savedDetails.bankName} (${savedDetails.accountHolderName}).`,
                  badge: 'Payout Ready'
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Account Holder Name</label>
                <input
                  type="text"
                  required
                  value={bankAccountHolderInput}
                  onChange={(e) => setBankAccountHolderInput(e.target.value)}
                  placeholder="e.g. Jordan Rivera"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Bank Name</label>
                <input
                  type="text"
                  required
                  value={bankNameInput}
                  onChange={(e) => setBankNameInput(e.target.value)}
                  placeholder="e.g. Chase Bank / Barclays / HSBC"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Account Number / IBAN</label>
                <input
                  type="text"
                  required
                  value={bankAccountNumberInput}
                  onChange={(e) => setBankAccountNumberInput(e.target.value)}
                  placeholder="e.g. 001234567890"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Routing Number / Sort Code / SWIFT</label>
                <input
                  type="text"
                  required
                  value={bankRoutingCodeInput}
                  onChange={(e) => setBankRoutingCodeInput(e.target.value)}
                  placeholder="e.g. 021000021 or 20-32-53"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setShowBankDetailsModal(false);
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-2.5 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-black hover:bg-slate-800 text-white font-semibold text-xs py-2.5 rounded-xl transition shadow-md"
                >
                  Save Bank Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MARKET VIEW OVERLAY (Matches Seekers layout, 2 cards side-by-side + Map Slideshow) */}
      {activeModal === 'market' && (() => {
        const filteredMarket = marketItems.filter(item => {
          const matchesCat = marketCategoryFilter === 'All' || item.category === marketCategoryFilter;
          const q = marketSearch.toLowerCase();
          const matchesQ =
            !q ||
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.sellerName.toLowerCase().includes(q) ||
            item.location.toLowerCase().includes(q);
          return matchesCat && matchesQ;
        });
        const pendingOwnerCount = marketRequests.filter(r => r.status === 'pending').length;

        return (
          <div className="absolute inset-x-0 top-20 bottom-12 z-40 p-4 overflow-y-auto pointer-events-auto flex flex-col items-center">
            <div className="w-full max-w-md space-y-3 pb-8">
              <div className="flex items-center justify-between px-2 gap-2">
                <h2 className="text-sm font-bold text-white drop-shadow-md truncate">Available Market Listings</h2>
                <div className="flex items-center space-x-1.5 shrink-0">
                  {marketRequests.length > 0 && (
                    <button
                      onClick={() => { playClickSound(); setShowOwnerRequestsModal(true); }}
                      className="relative bg-amber-500 hover:bg-amber-400 text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow-md transition flex items-center space-x-1"
                      title="Owner Viewing & Purchase Requests"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>{pendingOwnerCount > 0 ? pendingOwnerCount : marketRequests.length}</span>
                    </button>
                  )}
                  <button
                    onClick={() => { playClickSound(); setShowCreateMarketModal(true); }}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-md transition flex items-center space-x-1"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Create Listing</span>
                  </button>
                  <button
                    onClick={() => { playClickSound(); setActiveModal('gigs'); }}
                    className="bg-white/95 text-slate-700 hover:bg-white px-3 py-1 rounded-full text-xs font-medium shadow-md transition"
                  >
                    Close
                  </button>
                </div>
              </div>

              {filteredMarket.length === 0 ? (
                <div className="bg-white/95 backdrop-blur-md rounded-2xl p-6 text-center shadow-xl border border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">No market items found for this category or search.</p>
                  <button
                    onClick={() => { setMarketSearch(''); setMarketCategoryFilter('All'); }}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredMarket.map((item) => {
                    const imgs = item.images && item.images.length > 0 ? item.images : [item.image];
                    const slideIdx = marketSlideTick % imgs.length;
                    const activePhoto = imgs[slideIdx] || item.image;
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setMarketModalSlideIndex(0);
                          setSelectedMarketItem(item);
                        }}
                        className="bg-white/95 backdrop-blur-md rounded-2xl overflow-hidden shadow-xl border border-slate-100 flex flex-col transition hover:scale-[1.01] cursor-pointer"
                      >
                        <div
                          onClick={(e) => { e.stopPropagation(); setFullscreenImage(activePhoto); }}
                          title="View Fullscreen Photo"
                          className="relative group h-28 w-full bg-slate-100 shrink-0"
                        >
                          <img
                            src={activePhoto}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-opacity duration-300"
                          />
                          {imgs.length > 1 && (
                            <div className="absolute top-1.5 right-1.5 bg-black/65 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                              {slideIdx + 1}/{imgs.length}
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                            <Maximize2 className="h-4 w-4" />
                          </div>
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between space-y-1.5 min-w-0">
                          <div>
                            <div className="flex items-center space-x-1 min-w-0">
                              <h4 className="font-bold text-slate-900 text-xs truncate">{item.title}</h4>
                              <CheckCircle2 className="h-3 w-3 text-blue-500 shrink-0" />
                            </div>
                            <div className="flex items-center justify-between gap-1 mt-1">
                              <span className="text-xs font-bold text-blue-600">{fmtMoney(item.price)}</span>
                              <span className="text-[10px] font-semibold text-emerald-700 truncate">{item.condition}</span>
                            </div>
                            <p className="text-[10px] text-blue-600 font-medium mt-0.5 truncate">{item.category}</p>
                          </div>
                          <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100 text-[10px] text-slate-400">
                            <span className="text-slate-600 font-medium truncate">{item.sellerName}</span>
                            <span className="truncate shrink-0">{item.location}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* SELECTED MARKET ITEM SLIDESHOW & VIEWING / BUY MODAL */}
      {selectedMarketItem && (() => {
        const imgs = selectedMarketItem.images && selectedMarketItem.images.length > 0
          ? selectedMarketItem.images.slice(0, 4)
          : [selectedMarketItem.image];
        const safeIdx = marketModalSlideIndex % imgs.length;
        const activeSlideSrc = imgs[safeIdx] || selectedMarketItem.image;

        return (
          <div className="absolute inset-0 z-[110] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
            <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-5 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative max-h-[90vh] overflow-y-auto">
              <button
                onClick={() => setSelectedMarketItem(null)}
                className="absolute right-4 top-4 z-20 text-white bg-black/55 hover:bg-black/75 p-1.5 rounded-full transition"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Multi-image Slideshow Banner */}
              <div className="space-y-2">
                <div className="relative h-56 w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                  <img
                    src={activeSlideSrc}
                    alt={`${selectedMarketItem.title} photo ${safeIdx + 1}`}
                    onClick={() => setFullscreenImage(activeSlideSrc)}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                  {imgs.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setMarketModalSlideIndex((safeIdx - 1 + imgs.length) % imgs.length)}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition"
                        title="Previous Photo"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMarketModalSlideIndex((safeIdx + 1) % imgs.length)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition"
                        title="Next Photo"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center space-x-1.5 bg-black/55 px-2.5 py-1 rounded-full">
                        {imgs.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setMarketModalSlideIndex(idx)}
                            className={`h-1.5 rounded-full transition-all ${idx === safeIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/50'}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setFullscreenImage(activeSlideSrc)}
                    className="absolute bottom-2.5 right-2.5 bg-black/55 hover:bg-black/75 text-white p-1.5 rounded-lg transition"
                    title="View Fullscreen Photo"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {imgs.length > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {imgs.map((thumb, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setMarketModalSlideIndex(idx)}
                        className={`h-14 rounded-xl overflow-hidden border-2 transition ${
                          idx === safeIdx ? 'border-blue-600 ring-2 ring-blue-500/20' : 'border-slate-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={thumb} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <h2 className="font-bold text-slate-900 text-base truncate">{selectedMarketItem.title}</h2>
                      <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">Listed by {selectedMarketItem.sellerName}</p>
                  </div>
                  <span className="text-base font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-xl shrink-0">
                    {fmtMoney(selectedMarketItem.price)}
                  </span>
                </div>
                <div className="flex items-center space-x-2 mt-2 text-[11px] font-semibold text-slate-600">
                  <span className="text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg">{selectedMarketItem.condition}</span>
                  <span className="text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-lg">{selectedMarketItem.category}</span>
                </div>
              </div>

              <div className="space-y-1">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Description</h4>
                <p className="text-xs text-slate-700 leading-relaxed">{selectedMarketItem.description}</p>
              </div>

              <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3.5 text-xs text-slate-700 flex items-center justify-between gap-2">
                <div className="flex items-start space-x-2 min-w-0">
                  <MapPin className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Pickup Area</p>
                    <p className="text-xs text-slate-800 font-medium line-clamp-2">{selectedMarketItem.location}</p>
                  </div>
                </div>
                {selectedMarketItem.lat !== undefined && selectedMarketItem.lng !== undefined && (
                  <button
                    type="button"
                    onClick={() => {
                      const lat = selectedMarketItem.lat!;
                      const lng = selectedMarketItem.lng!;
                      setSelectedMarketItem(null);
                      setActiveModal('gigs');
                      mapRef.current?.setView([lat, lng], 16, { animate: true });
                    }}
                    className="bg-white hover:bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold shrink-0 transition"
                  >
                    Show on Map
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const dateStr = now.toISOString().split('T')[0];
                    const nextHour = (now.getHours() + 1) % 24;
                    const timeStr = `${String(nextHour).padStart(2, '0')}:00`;
                    setViewingDate(dateStr);
                    setViewingTime(timeStr);
                    setMarketActionPreferredTime(`${dateStr} at ${timeStr}`);
                    setMarketActionNote('');
                    setMarketActionModal({ type: 'viewing', item: selectedMarketItem });
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs py-3 rounded-xl transition flex items-center justify-center space-x-2"
                >
                  <Calendar className="h-4 w-4 text-blue-600" />
                  <span>Arrange Viewing</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMarketActionNote('');
                    setMarketActionModal({ type: 'buy', item: selectedMarketItem });
                  }}
                  className="bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-2"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Buy Item</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ARRANGE VIEWING / BUY ITEM REQUEST MODAL */}
      {marketActionModal && (
        <div className="absolute inset-0 z-[118] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  {marketActionModal.type === 'viewing' ? <Calendar className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
                </div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {marketActionModal.type === 'viewing' ? 'Arrange Item Viewing' : 'Buy Item Request'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMarketActionModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <img
                src={marketActionModal.item.images?.[0] || marketActionModal.item.image}
                alt={marketActionModal.item.title}
                className="w-12 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 text-xs truncate">{marketActionModal.item.title}</p>
                <p className="text-xs font-bold text-blue-600">{fmtMoney(marketActionModal.item.price)}</p>
                <p className="text-[10px] text-slate-500 truncate">{marketActionModal.item.location}</p>
              </div>
            </div>

            <form onSubmit={handleSubmitMarketAction} className="space-y-3">
              {marketActionModal.type === 'viewing' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">Viewing Date</label>
                      <input
                        type="date"
                        required
                        value={viewingDate}
                        onChange={(e) => setViewingDate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">Viewing Time</label>
                      <input
                        type="time"
                        required
                        value={viewingTime}
                        onChange={(e) => setViewingTime(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5 pt-0.5">
                    <span className="text-[10px] text-slate-400 font-medium">Quick:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        const dateStr = now.toISOString().split('T')[0];
                        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                        setViewingDate(dateStr);
                        setViewingTime(timeStr);
                      }}
                      className="text-[10px] bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-700 px-2 py-0.5 rounded-lg font-medium transition"
                    >
                      Now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = new Date(Date.now() + 2 * 60000);
                        const dateStr = target.toISOString().split('T')[0];
                        const timeStr = `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`;
                        setViewingDate(dateStr);
                        setViewingTime(timeStr);
                      }}
                      className="text-[10px] bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-700 px-2 py-0.5 rounded-lg font-medium transition"
                    >
                      +2 Mins (Auto-start)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = new Date(Date.now() + 60 * 60000);
                        const dateStr = target.toISOString().split('T')[0];
                        const timeStr = `${String(target.getHours()).padStart(2, '0')}:00`;
                        setViewingDate(dateStr);
                        setViewingTime(timeStr);
                      }}
                      className="text-[10px] bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-700 px-2 py-0.5 rounded-lg font-medium transition"
                    >
                      +1 Hour
                    </button>
                  </div>
                  <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl p-2.5 text-[11px] text-blue-900 flex items-start space-x-2">
                    <Clock className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>Navigation starts at your exact arranged date and time. When reached, GeoPulse will ask if you are still interested, launch navigation, and alert the item owner.</span>
                  </div>
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Message to Item Owner</label>
                <textarea
                  rows={2}
                  value={marketActionNote}
                  onChange={(e) => setMarketActionNote(e.target.value)}
                  placeholder={
                    marketActionModal.type === 'viewing'
                      ? 'Hi, I would like to inspect the item at the pickup area...'
                      : 'Hi, I am ready to buy this item and pick it up...'
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMarketActionModal(null)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-2.5 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-black hover:bg-slate-800 text-white font-semibold text-xs py-2.5 rounded-xl transition shadow-md"
                >
                  {marketActionModal.type === 'viewing' ? 'Schedule Exact Viewing' : 'Confirm Buy Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ARRANGE VIEWING: ARE YOU STILL INTERESTED? CONFIRMATION MODAL */}
      {viewingInterestPrompt && (
        <div className="absolute inset-0 z-[125] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Compass className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                  {viewingInterestPrompt.isExactTimeReached ? 'Exact Arranged Time Reached' : 'Viewing Confirmation'}
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-0.5">
                  {viewingInterestPrompt.isExactTimeReached ? 'Arranged Viewing Time Arrived!' : 'Still Interested in Viewing?'}
                </h3>
              </div>
            </div>

            <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <img
                src={viewingInterestPrompt.item.images?.[0] || viewingInterestPrompt.item.image}
                alt={viewingInterestPrompt.item.title}
                className="w-12 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 text-xs truncate">{viewingInterestPrompt.item.title}</p>
                <p className="text-xs font-bold text-blue-600">{fmtMoney(viewingInterestPrompt.item.price)}</p>
                <p className="text-[10px] text-slate-500 truncate">Owner: {viewingInterestPrompt.item.sellerName}</p>
              </div>
            </div>

            <div className="bg-blue-50/80 border border-blue-200/80 rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Scheduled Date:</span>
                <span className="font-bold text-slate-900">{viewingInterestPrompt.date}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Scheduled Time:</span>
                <span className="font-bold text-slate-900">{viewingInterestPrompt.time}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Viewing Location:</span>
                <span className="font-semibold text-slate-800 text-right truncate max-w-[170px]">{viewingInterestPrompt.item.location}</span>
              </div>
              <div className="pt-2 border-t border-blue-200/60 text-[11px] text-blue-900 leading-snug">
                {viewingInterestPrompt.isExactTimeReached ? (
                  <>The arranged date and time has arrived! Are you still interested? Starting navigation will guide you step-by-step to the location and immediately alert the item owner (<span className="font-bold">{viewingInterestPrompt.item.sellerName}</span>) that you are on your way.</>
                ) : (
                  <>Are you still interested? Starting navigation will guide you to the item location and immediately inform the item owner (<span className="font-bold">{viewingInterestPrompt.item.sellerName}</span>) that you are en route.</>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  const item = viewingInterestPrompt.item;
                  const reqId = viewingInterestPrompt.req?.id;
                  setViewingInterestPrompt(null);
                  if (reqId) {
                    setMarketRequests(prev => prev.map(r => r.id === reqId ? { ...r, status: 'rejected' as const } : r));
                  }
                  pushNotification(
                    'item',
                    'Viewing Cancelled',
                    `Viewing navigation for "${item.title}" was not started.`,
                    item.id
                  );
                  setPopupMessage({
                    title: 'Viewing Not Started',
                    subtitle: `You cancelled navigation to inspect "${item.title}". You can arrange a new viewing anytime.`,
                    badge: 'Cancelled'
                  });
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl transition"
              >
                No, Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const prompt = viewingInterestPrompt;
                  setViewingInterestPrompt(null);
                  startViewingNavigation(prompt.item, prompt.date, prompt.time, prompt.req);
                }}
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-1.5"
              >
                <Compass className="h-4 w-4" />
                <span>Yes, Start Navigation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ITEM OWNER ALERT: BUYER NAVIGATION STARTED */}
      {ownerViewingAlert && (
        <div className="absolute inset-0 z-[132] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-emerald-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Bell className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  Item Owner Alert
                </span>
                <h3 className="font-bold text-slate-900 text-sm mt-0.5">Buyer Navigation Started!</h3>
              </div>
            </div>

            <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-2xl p-3.5 space-y-2 text-xs">
              <p className="text-emerald-950 font-semibold leading-relaxed">
                <span className="font-bold">{ownerViewingAlert.buyerName}</span> has started navigation to view your item <span className="font-bold text-emerald-900">"{ownerViewingAlert.itemTitle}"</span>!
              </p>
              <div className="text-[11px] text-emerald-800 space-y-1 pt-1 border-t border-emerald-200/60">
                <div className="flex justify-between">
                  <span className="text-emerald-700">Scheduled Time:</span>
                  <span className="font-bold text-emerald-950">{ownerViewingAlert.scheduledTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-700">Estimated Arrival:</span>
                  <span className="font-bold text-emerald-950">~{ownerViewingAlert.etaMinutes} mins</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-700">Pickup Location:</span>
                  <span className="font-medium text-emerald-950 text-right truncate max-w-[160px]">{ownerViewingAlert.location}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setOwnerViewingAlert(null);
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md"
            >
              Acknowledge & Prepare Viewing
            </button>
          </div>
        </div>
      )}

      {/* ITEM OWNER POP-UP REQUEST (Accept or Reject + View User Profile Information) */}
      {activeOwnerPopupRequest && (
        <div className="absolute inset-0 z-[122] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className={`p-2 rounded-xl ${activeOwnerPopupRequest.type === 'viewing' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  {activeOwnerPopupRequest.type === 'viewing' ? <Calendar className="h-5 w-5" /> : <ShoppingBag className="h-5 w-5" />}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Item Owner Request</p>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {activeOwnerPopupRequest.type === 'viewing' ? 'Viewing Request Received' : 'Buy Item Request Received'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveOwnerPopupRequest(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Listing Summary */}
            <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <img
                src={activeOwnerPopupRequest.listingImage}
                alt={activeOwnerPopupRequest.listingTitle}
                className="w-12 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 text-xs truncate">{activeOwnerPopupRequest.listingTitle}</p>
                <p className="text-xs font-bold text-blue-600">{fmtMoney(activeOwnerPopupRequest.listingPrice)}</p>
                <p className="text-[10px] text-slate-500 truncate">Pickup: {activeOwnerPopupRequest.pickupLocation}</p>
              </div>
            </div>

            {/* Request Details */}
            {(activeOwnerPopupRequest.preferredTime || activeOwnerPopupRequest.note) && (
              <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3 space-y-1 text-xs">
                {activeOwnerPopupRequest.preferredTime && (
                  <p className="font-semibold text-blue-900">
                    Requested Time: <span className="font-bold">{activeOwnerPopupRequest.preferredTime}</span>
                  </p>
                )}
                {activeOwnerPopupRequest.note && (
                  <p className="text-slate-700 leading-relaxed">"{activeOwnerPopupRequest.note}"</p>
                )}
              </div>
            )}

            {/* Buyer User Card + View User Profile Button */}
            <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center space-x-3 min-w-0 flex-1">
                <img
                  src={activeOwnerPopupRequest.buyerProfile.avatar}
                  alt={activeOwnerPopupRequest.buyerProfile.firstName}
                  className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-xs truncate">
                    {activeOwnerPopupRequest.buyerProfile.firstName} {activeOwnerPopupRequest.buyerProfile.surname}
                  </p>
                  <p className="text-[11px] text-blue-600 font-medium truncate">{activeOwnerPopupRequest.buyerProfile.workTrade}</p>
                  <p className="text-[10px] text-slate-500 truncate">{activeOwnerPopupRequest.buyerProfile.locationAddress}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingBuyerProfileRequest(activeOwnerPopupRequest)}
                className="bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-semibold text-[11px] px-3 py-2 rounded-xl transition flex items-center space-x-1 shrink-0"
              >
                <Eye className="h-3.5 w-3.5 text-blue-600" />
                <span>View Profile</span>
              </button>
            </div>

            {/* Accept or Reject Actions */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  const req = activeOwnerPopupRequest;
                  setMarketRequests(prev => prev.map(r => (r.id === req.id ? { ...r, status: 'rejected' } : r)));
                  setActiveOwnerPopupRequest(null);
                  setPopupMessage({
                    title: 'Request Rejected',
                    subtitle: `You declined ${req.buyerProfile.firstName}'s ${req.type === 'viewing' ? 'viewing' : 'purchase'} request for "${req.listingTitle}".`,
                    badge: 'Owner Decision'
                  });
                }}
                className="bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs py-3 rounded-xl transition flex items-center justify-center space-x-1.5"
              >
                <ThumbsDown className="h-4 w-4" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={() => handleAcceptMarketRequest(activeOwnerPopupRequest)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-1.5"
              >
                <ThumbsUp className="h-4 w-4" />
                <span>Accept</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ITEM OWNER VIEW BUYER PROFILE INFORMATION MODAL */}
      {viewingBuyerProfileRequest && (
        <div className="absolute inset-0 z-[126] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative max-h-[88vh] overflow-y-auto space-y-4">
            <button
              type="button"
              onClick={() => setViewingBuyerProfileRequest(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              title="Close Buyer Profile"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-col items-center text-center pt-1 pb-3 border-b border-slate-100">
              <img
                src={viewingBuyerProfileRequest.buyerProfile.avatar}
                alt={viewingBuyerProfileRequest.buyerProfile.firstName}
                className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-lg ring-2 ring-blue-500/30"
              />
              <h3 className="font-bold text-slate-900 text-base mt-2.5">
                {viewingBuyerProfileRequest.buyerProfile.firstName} {viewingBuyerProfileRequest.buyerProfile.surname}
              </h3>
              <p className="text-xs font-semibold text-blue-600 mt-0.5">
                {viewingBuyerProfileRequest.buyerProfile.workTrade}
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-medium">Name & Surname</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {viewingBuyerProfileRequest.buyerProfile.firstName} {viewingBuyerProfileRequest.buyerProfile.surname}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-medium">Email</span>
                  <span className="font-semibold text-slate-900 text-right break-all">
                    {viewingBuyerProfileRequest.buyerProfile.email}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-medium">Contact Info</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {viewingBuyerProfileRequest.buyerProfile.contactInfo}
                  </span>
                </div>
              </div>

              <div className="bg-blue-50/60 rounded-2xl p-3.5 border border-blue-100 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 flex items-center space-x-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>User Location</span>
                </p>
                <p className="text-slate-700 text-[11px] leading-relaxed">
                  {viewingBuyerProfileRequest.buyerProfile.locationAddress}
                </p>
              </div>

              {viewingBuyerProfileRequest.buyerProfile.socialLinks.length > 0 && (
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Social Media Links</p>
                  {viewingBuyerProfileRequest.buyerProfile.socialLinks.map((link, idx) => (
                    <p key={idx} className="text-[11px] text-blue-600 break-all flex items-center space-x-1.5">
                      <Link2 className="h-3 w-3 shrink-0" />
                      <span>{link}</span>
                    </p>
                  ))}
                </div>
              )}

              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Experience</p>
                <ul className="space-y-1 list-disc list-inside text-[11px] text-slate-700">
                  {viewingBuyerProfileRequest.buyerProfile.experiences.map((exp, idx) => (
                    <li key={idx}>{exp}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">References</p>
                <ul className="space-y-1 list-disc list-inside text-[11px] text-slate-700">
                  {viewingBuyerProfileRequest.buyerProfile.references.map((refItem, idx) => (
                    <li key={idx}>{refItem}</li>
                  ))}
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setViewingBuyerProfileRequest(null)}
              className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md"
            >
              Back to Request
            </button>
          </div>
        </div>
      )}

      {/* OWNER REQUESTS LIST MODAL (Re-open any pending or past viewing/buy request) */}
      {showOwnerRequestsModal && (
        <div className="absolute inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-5 space-y-3 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                  <User className="h-4 w-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Owner Market Requests</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOwnerRequestsModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {marketRequests.map((req) => (
              <div
                key={req.id}
                onClick={() => {
                  setShowOwnerRequestsModal(false);
                  setActiveOwnerPopupRequest(req);
                }}
                className="bg-slate-50 hover:bg-blue-50/60 border border-slate-200/70 rounded-2xl p-3 flex items-center space-x-3 cursor-pointer transition"
              >
                <img src={req.listingImage} alt={req.listingTitle} className="w-11 h-11 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900 text-xs truncate">{req.listingTitle}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      req.status === 'accepted'
                        ? 'bg-emerald-100 text-emerald-700'
                        : req.status === 'rejected'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {req.status === 'accepted' ? 'Accepted' : req.status === 'rejected' ? 'Rejected' : 'Pending'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 truncate">
                    {req.type === 'viewing' ? 'Viewing Request' : 'Buy Request'} by {req.buyerProfile.firstName} {req.buyerProfile.surname}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CREATE MARKET LISTING MODAL (Up to 4 images + Pickup Area same function as Create Service) */}
      {showCreateMarketModal && (
        <div className="absolute inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-800 text-base">Create Market Listing</h3>
              </div>
              <button
                type="button"
                onClick={resetCreateMarketForm}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMarketSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Item Title</label>
                <input
                  type="text"
                  required
                  value={newMarketTitle}
                  onChange={(e) => setNewMarketTitle(e.target.value)}
                  placeholder="e.g. Heavy-Duty Safety Vest & Helmet"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Price</label>
                  <input
                    type="text"
                    required
                    value={newMarketPrice}
                    onChange={(e) => setNewMarketPrice(e.target.value)}
                    placeholder={`${currencySymbol}45`}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Condition</label>
                  <select
                    value={newMarketCondition}
                    onChange={(e) => setNewMarketCondition(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    <option value="New">New</option>
                    <option value="Like New">Like New</option>
                    <option value="Used - Good">Used - Good</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Category</label>
                <select
                  value={newMarketCategory}
                  onChange={(e) => setNewMarketCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  {MARKET_CATEGORIES.filter(c => c !== 'All').map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Pickup Area Location Picker (Manual with Suggestions or Set Automatically) */}
              <div className="relative">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600">Pickup Area</label>
                  <button
                    type="button"
                    onClick={handleAutoDetectMarketLocation}
                    disabled={isAutoLocatingMarket}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 rounded-full transition flex items-center space-x-1"
                  >
                    {isAutoLocatingMarket ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Crosshair className="h-3 w-3" />
                    )}
                    <span>{isAutoLocatingMarket ? 'Detecting...' : 'Set Automatically'}</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={newMarketLocationQuery}
                    onChange={(e) => handleNewMarketLocationInput(e.target.value)}
                    placeholder="Type pickup address or city to choose 1..."
                    className={`w-full bg-slate-50 border rounded-xl pl-8 pr-8 py-2.5 text-xs text-slate-800 focus:outline-none ${newMarketCoords ? 'border-emerald-400 focus:border-emerald-500' : 'border-slate-200 focus:border-blue-500'}`}
                  />
                  <MapPin className={`absolute left-2.5 top-2.5 h-4 w-4 ${newMarketCoords ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {isSearchingMarketLoc ? (
                    <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-blue-500" />
                  ) : newMarketLocationQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewMarketLocationQuery('');
                        setNewMarketCoords(null);
                        setNewMarketLocationSuggestions([]);
                        setMarketLocationError('');
                      }}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {newMarketCoords && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Selected: {newMarketCoords.address}</span>
                  </p>
                )}

                {marketLocationError && (
                  <p className="text-[11px] text-red-600 font-medium mt-1">{marketLocationError}</p>
                )}

                {newMarketLocationSuggestions.length > 0 && (
                  <div className="mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-44 overflow-y-auto z-20">
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-semibold text-slate-500">
                      Location Suggestions (Choose 1)
                    </div>
                    {newMarketLocationSuggestions.map((item) => (
                      <button
                        type="button"
                        key={item.place_id}
                        onClick={() => selectNewMarketLocation(item)}
                        className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-none text-[11px] text-slate-700 flex items-start space-x-2 transition"
                      >
                        <MapPin className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{item.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Up to 4 Images Upload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600">Item Photos (Up to 4 images)</label>
                  <span className="text-[11px] font-bold text-blue-600">{newMarketImages.length}/4</span>
                </div>

                {newMarketImages.length > 0 && (
                  <div className="grid grid-cols-4 gap-2">
                    {newMarketImages.map((imgUrl, idx) => (
                      <div key={idx} className="relative h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                        <img src={imgUrl} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setNewMarketImages(prev => prev.filter((_, i) => i !== idx));
                            setMarketImageError('');
                          }}
                          title="Remove photo"
                          className="absolute top-1 right-1 bg-black/65 hover:bg-red-600 text-white p-0.5 rounded-full transition"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <label
                  className={`w-full border rounded-xl px-3 py-2.5 text-xs flex items-center justify-between transition ${
                    newMarketImages.length >= 4
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-slate-50 border-slate-200 text-slate-600 cursor-pointer hover:bg-slate-100'
                  }`}
                >
                  <span>
                    {newMarketImages.length >= 4
                      ? 'Maximum 4 images uploaded'
                      : `Upload photos (${4 - newMarketImages.length} remaining)...`}
                  </span>
                  <Camera className="h-4 w-4 text-slate-500" />
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={newMarketImages.length >= 4}
                    className="hidden"
                    onChange={handleMarketImagesUpload}
                  />
                </label>

                {marketImageError && (
                  <p className="text-[11px] text-amber-700 font-medium">{marketImageError}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newMarketDescription}
                  onChange={(e) => setNewMarketDescription(e.target.value)}
                  placeholder="Details, pickup notes, or included accessories..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md"
              >
                Publish Market Listing
              </button>
            </form>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS PANEL MODAL (Latest Items, Services, and Referrals) */}
      {showNotificationsModal && (
        <div className="absolute inset-0 z-[125] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-5 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Notifications</h3>
                  <p className="text-[10px] text-slate-500">Latest items, services & referral messages</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setNotifications([]);
                    }}
                    className="text-[11px] font-semibold text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-xl transition"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setShowNotificationsModal(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
              {notifications.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Bell className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-600">No notifications right now</p>
                  <p className="text-[11px] text-slate-400">Latest items, services, and referrals will appear here.</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    type="button"
                    key={n.id}
                    onClick={() => handleOpenNotificationSource(n)}
                    className="w-full text-left bg-slate-50 hover:bg-blue-50/70 border border-slate-200/70 hover:border-blue-200 rounded-2xl p-3.5 flex items-start space-x-3 transition cursor-pointer group active:scale-[0.99]"
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      n.category === 'item'
                        ? 'bg-emerald-100 text-emerald-700'
                        : n.category === 'service'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-purple-100 text-purple-700'
                    }`}>
                      {n.category === 'item' ? (
                        <Store className="h-4 w-4" />
                      ) : n.category === 'service' ? (
                        <Briefcase className="h-4 w-4" />
                      ) : (
                        <Gift className="h-4 w-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-900 text-xs truncate group-hover:text-blue-700 transition">{n.title}</p>
                        <span className="text-[10px] text-slate-400 shrink-0">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{fmtMoney(n.message)}</p>
                      <span className="mt-1.5 inline-flex items-center space-x-1 text-[10px] font-semibold text-blue-600">
                        <span>
                          {n.category === 'item'
                            ? 'Open Market Item'
                            : n.category === 'service'
                            ? 'Open Service Provider'
                            : 'Open Referrals'}
                        </span>
                        <ChevronRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL (Opened from Profile top corner icon) */}
      {showSettingsModal && (
        <div className="absolute inset-0 z-[125] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-slate-100 text-slate-800">
                  <Settings className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base">App Settings</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowSettingsModal(false);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${soundEnabled ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-500'}`}>
                    {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-xs">Icon Click Sounds</p>
                    <p className="text-[11px] text-slate-500">Play sound when tapping app icons</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  onClick={() => {
                    const nextVal = !soundEnabled;
                    setSoundEnabled(nextVal);
                    soundEnabledRef.current = nextVal;
                    if (nextVal) playClickSound(true);
                  }}
                  className={`relative w-12 h-6 rounded-full transition-colors duration-200 shrink-0 ${soundEnabled ? 'bg-blue-600' : 'bg-slate-300'}`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transform transition-transform duration-200 ${
                      soundEnabled ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bellSoundEnabled ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-500'}`}>
                    <Bell className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-xs">Notification Bell Sound</p>
                    <p className="text-[11px] text-slate-500">Play loud bell alert for new messages</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={bellSoundEnabled}
                  onClick={() => {
                    const nextVal = !bellSoundEnabled;
                    setBellSoundEnabled(nextVal);
                    bellSoundEnabledRef.current = nextVal;
                    if (nextVal) playNotificationBellSound(true);
                  }}
                  className={`relative w-12 h-6 rounded-full transition-colors duration-200 shrink-0 ${bellSoundEnabled ? 'bg-blue-600' : 'bg-slate-300'}`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transform transition-transform duration-200 ${
                      bellSoundEnabled ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 text-xs">Automatic Country Currency</p>
                    <p className="text-[11px] text-slate-700 font-semibold truncate">
                      {currencyInfo.countryName} · {currencyInfo.currencyCode} ({currencySymbol.trim()})
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {isDetectingCurrency
                        ? 'Detecting currency from your location...'
                        : 'Set automatically from your detected country'}
                    </p>
                  </div>
                </div>
                <Lock className="h-4 w-4 text-slate-400 shrink-0" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setShowSettingsModal(false);
              }}
              className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* SUBSCRIPTION & BANK TRANSFER PAYMENT PROOF MODAL */}
      {showSubscriptionModal && (
        <div className="absolute inset-0 z-[155] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <RealisticSubscriptionIcon active className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Account Subscription</h3>
                  <p className="text-[11px] text-slate-500">Pay monthly fee via bank transfer & upload proof</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowSubscriptionModal(false);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-2xl p-3.5 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-emerald-800 font-medium">Monthly Subscription Fee</span>
                  <span className="font-extrabold text-emerald-950 text-sm">{currencySymbol}{subscriptionMonthlyFee} / month</span>
                </div>
                <p className="text-[11px] text-emerald-700 leading-snug">
                  Keep your account active for another month by completing the bank transfer below and uploading your payment receipt.
                </p>
              </div>

              {/* Bank Transfer Details Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                  <span className="font-bold text-slate-800 flex items-center space-x-1.5">
                    <Landmark className="h-4 w-4 text-blue-600" />
                    <span>Bank Transfer Details</span>
                  </span>
                  <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                    Official Account
                  </span>
                </div>
                <div className="space-y-1 text-[11px] text-slate-700 pt-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Account Holder:</span>
                    <span className="font-semibold text-slate-900 text-right">{bankDetails.accountHolderName.trim() || 'GeoPulse Platform Official'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Bank Name:</span>
                    <span className="font-semibold text-slate-900 text-right">{bankDetails.bankName.trim() || 'Global Trust Bank'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Account Number:</span>
                    <span className="font-mono font-bold text-slate-900 text-right">{bankDetails.accountNumber.trim() || '482910384920'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Routing / Sort Code:</span>
                    <span className="font-mono font-semibold text-slate-900 text-right">{bankDetails.routingOrSortCode.trim() || '20-04-15'}</span>
                  </div>
                </div>
              </div>

              {/* Upload Proof of Payment */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-800 block">Upload Proof of Payment Document</label>
                <label className="border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/30 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-1.5 cursor-pointer transition">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {subscriptionProofName ? 'Replace Receipt Document' : 'Select Receipt / PDF from Device'}
                    </p>
                    <p className="text-[10px] text-slate-500">Bank transfer slip screenshot, photo, or PDF</p>
                  </div>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        let dataUrl = '';
                        if (file.type.startsWith('image/')) {
                          dataUrl = await resizeImageFileToDataUrl(file, 800);
                        } else {
                          dataUrl = await new Promise<string>((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') resolve(reader.result);
                              else reject(new Error('Failed to read file'));
                            };
                            reader.onerror = () => reject(new Error('Failed to read file'));
                            reader.readAsDataURL(file);
                          });
                        }
                        setSubscriptionProofName(file.name);
                        setSubscriptionProofDataUrl(dataUrl);
                        setSubscriptionStatusNotice('');
                        playClickSound();
                      } catch {
                        setSubscriptionStatusNotice('Could not read the selected document. Please try again.');
                      }
                    }}
                    className="hidden"
                  />
                </label>

                {subscriptionProofName && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-center space-x-3">
                    {subscriptionProofDataUrl.startsWith('data:image/') ? (
                      <img
                        src={subscriptionProofDataUrl}
                        alt="Payment Proof"
                        className="w-12 h-12 rounded-xl object-cover border border-emerald-300 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold text-emerald-900 truncate">{subscriptionProofName}</p>
                      <p className="text-[10px] text-emerald-700 flex items-center space-x-1 mt-0.5">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span>Proof of payment attached successfully</span>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {subscriptionStatusNotice && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-[11px] rounded-xl px-3 py-2 flex items-center space-x-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>{subscriptionStatusNotice}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowSubscriptionModal(false);
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl transition"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!subscriptionProofDataUrl) {
                    setSubscriptionStatusNotice('Please upload your bank transfer proof of payment document first.');
                    return;
                  }
                  playClickSound();
                  setSubscriptionStatusNotice('');
                  setShowSubscriptionModal(false);
                  pushNotification(
                    'referral',
                    'Subscription Payment Submitted',
                    `Your bank transfer proof (${subscriptionProofName}) has been submitted. Account active for another month!`,
                    Date.now()
                  );
                  setPopupMessage({
                    title: 'Subscription Renewed!',
                    subtitle: `Your bank transfer payment of ${currencySymbol}${subscriptionMonthlyFee} has been submitted with receipt "${subscriptionProofName}". Your account is active for another month.`
                  });
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md flex items-center justify-center space-x-1.5"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-200" />
                <span>Submit & Keep Active</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONGRATULATIONS SIGNUP POP-UP ANIMATION MODAL (24-Hour Review Notice) */}
      {showSignupCongratsModal && (
        <div className="absolute inset-0 z-[145] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="relative bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 pt-8 text-center space-y-4 border border-slate-100 overflow-hidden animate-congrats-pop">
            {/* Animated Confetti Particles */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
              <span className="absolute top-2 left-[10%] w-2.5 h-2.5 rounded-sm bg-blue-500 animate-confetti-fall" />
              <span className="absolute top-0 left-[24%] w-2 h-3 rounded-full bg-emerald-500 animate-confetti-fall [animation-delay:0.25s]" />
              <span className="absolute top-3 left-[40%] w-2.5 h-2.5 rounded-sm bg-amber-400 animate-confetti-fall [animation-delay:0.45s]" />
              <span className="absolute top-1 left-[58%] w-2.5 h-2 rounded-sm bg-pink-500 animate-confetti-fall [animation-delay:0.15s]" />
              <span className="absolute top-2 left-[74%] w-2 h-2.5 rounded-full bg-indigo-500 animate-confetti-fall [animation-delay:0.55s]" />
              <span className="absolute top-0 left-[88%] w-2.5 h-2.5 rounded-sm bg-cyan-400 animate-confetti-fall [animation-delay:0.35s]" />
            </div>

            <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping" />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-blue-600 text-white flex items-center justify-center shadow-xl animate-sparkle-pulse">
                <PartyPopper className="h-8 w-8" />
              </div>
              <Sparkles className="h-5 w-5 text-amber-400 absolute -top-1 -right-1 animate-bounce" />
            </div>

            <div className="relative space-y-1.5">
              <span className="inline-flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Sign Up Complete</span>
              </span>
              <h3 className="font-extrabold text-slate-900 text-xl tracking-tight">
                Congratulations{signupState.fullName ? `, ${signupState.fullName.split(' ')[0]}` : ''}!
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed px-1">
                Your account, face selfie, and ID documents have been submitted successfully.
              </p>
            </div>

            <div className="relative bg-blue-50/80 border border-blue-200/70 rounded-2xl p-3.5 text-left flex items-start space-x-2.5">
              <Clock className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-blue-950">Review takes 24 hours</p>
                <p className="text-[11px] text-blue-800 leading-snug">
                  You can already start using all features of the app while our team reviews your verification.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setShowSignupCongratsModal(false);
              }}
              className="relative w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3.5 rounded-xl transition shadow-lg"
            >
              Start Using App
            </button>
          </div>
        </div>
      )}

      {/* REFERRAL WARNING & ACCOUNTABILITY MODAL */}
      {referralWarningModalOpen && (
        <div className="absolute inset-0 z-[160] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">{referralWarningTitle}</h3>
                <p className="text-[11px] text-slate-500">Referral Accountability & Main Account (Lucihanomatthews@gmail.com)</p>
              </div>
            </div>
            <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-3.5 space-y-2">
              <p className="text-xs text-amber-900 leading-relaxed">
                {referralWarningText}
              </p>
              <div className="flex justify-between items-center text-[11px] font-semibold text-amber-950 pt-1 border-t border-amber-200/60">
                <span>Account Warnings:</span>
                <span className={`px-2 py-0.5 rounded-full ${userWarnings >= 3 ? 'bg-red-200 text-red-900' : 'bg-amber-200 text-amber-900'}`}>
                  {userWarnings} / 3 {userWarnings >= 3 ? '(FROZEN)' : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setReferralWarningModalOpen(false);
              }}
              className="w-full bg-black hover:bg-slate-800 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md"
            >
              Acknowledge & Continue
            </button>
          </div>
        </div>
      )}

      {/* FROZEN ACCOUNT MODAL (3 Warnings Received) */}
      {isAccountFrozen && (
        <div className="absolute inset-0 z-[170] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 text-center space-y-4 border border-red-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-inner">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <span className="inline-flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-800 px-3 py-1 rounded-full">
                <span>Account Frozen</span>
              </span>
              <h3 className="font-extrabold text-slate-900 text-lg">3 Warnings Received</h3>
              <p className="text-xs text-slate-600 leading-relaxed px-2">
                Your account has been frozen because you received 3 warnings for failing to respond to referrals within the required 24+5 hour timeframe.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-left space-y-1 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Main Account Contact:</p>
              <p className="text-slate-600">To reactivate your account, please contact the main account administrator at <span className="font-mono font-bold text-blue-600">Lucihanomatthews@gmail.com</span>.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setReferralWarningModalOpen(true);
                setReferralWarningTitle('Account Frozen Notice');
                setReferralWarningText('Your account remains frozen until reviewed and reinstated by the main account (Lucihanomatthews@gmail.com).');
              }}
              className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold text-xs py-3 rounded-xl transition shadow-md"
            >
              Request Review from Main Account
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
