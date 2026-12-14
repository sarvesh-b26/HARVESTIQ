import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Award,
  Bell,
  Bot,
  Camera,
  Compass,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Mic,
  ShieldCheck,
  Sprout,
  Store,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import { HarvestLogo } from './components/AgriculturalVisuals.tsx';
import { auth, getAdminSessionToken, logOut, optionalAuthFetch } from './lib/firebase.ts';
import { LanguageToggle, useLanguage } from './lib/i18n.tsx';
import { AddCropPage, type VoiceDraftPayload } from './pages/AddCropPage.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AgriBotPage } from './pages/AgriBotPage.tsx';
import { AgriVoicePage } from './pages/AgriVoicePage.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { BuyerMatchingPage } from './pages/BuyerMatchingPage.tsx';
import { BuyerPortal } from './pages/BuyerPortal.tsx';
import { CollectiveSellingPage } from './pages/CollectiveSellingPage.tsx';
import { CropManagement } from './pages/CropManagement.tsx';
import { EvaluationPage } from './pages/EvaluationPage.tsx';
import { FarmerDashboard } from './pages/FarmerDashboard.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { MarketExplorerPage } from './pages/MarketExplorerPage.tsx';
import { NotificationsPage, ProfilePage } from './pages/NotificationsAndProfile.tsx';
import { PricePredictionPage } from './pages/PricePredictionPage.tsx';
import type {
  AppPage,
  BootstrapPayload,
  UserRecord,
  UserRole,
} from './types/harvest.ts';

export default function App() {
  const { t } = useLanguage();
  const [page, setPage] = useState<AppPage>('landing');
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [demoRole, setDemoRole] = useState<UserRole>('farmer');
  const [isFirebaseAuthed, setIsFirebaseAuthed] = useState(false);
  const [isAdminAuthed, setIsAdminAuthed] = useState(() => Boolean(getAdminSessionToken()));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isAuthed = isFirebaseAuthed || isAdminAuthed;

  const [selectedListingId, setSelectedListingId] = useState<number | null>(null);
  const [voiceDraft, setVoiceDraft] = useState<VoiceDraftPayload | null>(null);

  const fetchBootstrap = useCallback(
    async (roleOverride?: UserRole) => {
      const targetRole = roleOverride ?? demoRole;
      try {
        setLoadError('');
        const resp = await optionalAuthFetch(`/api/bootstrap?demoRole=${encodeURIComponent(targetRole)}`);
        const json = await resp.json();
        if (!resp.ok) throw new Error(json.error || 'Failed to load platform data.');
        setData(json);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to HARVEST IQ backend.');
      } finally {
        setLoading(false);
      }
    },
    [demoRole],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setIsFirebaseAuthed(Boolean(fbUser));
      setIsAdminAuthed(Boolean(getAdminSessionToken()));
      fetchBootstrap();
    });
    return () => unsub();
  }, [fetchBootstrap]);

  const activeUser: UserRecord = (() => {
    if (data?.currentUser) return data.currentUser;
    const demoMatch = data?.users.find((u) => u.role === demoRole) ?? data?.users[0];
    if (demoMatch) return demoMatch;
    return {
      id: 1,
      uid: 'demo-farmer-ramesh',
      email: 'ramesh.gowda@harvestiq.demo',
      name: 'Ramesh Gowda',
      role: demoRole,
      phone: '+91 98452 11840',
      location: 'Nanjangud Taluk',
      state: 'Karnataka',
      district: 'Mysuru',
      taluk: 'Nanjangud',
      farmSizeAcres: 6.5,
      preferredCrops: ['Tomato', 'Paddy'],
    };
  })();

  const getRoleHomePage = (role: UserRole): AppPage => {
    if (role === 'buyer') return 'buyer-dashboard';
    if (role === 'admin') return 'admin-dashboard';
    return 'farmer-dashboard';
  };

  const getAllowedPagesForRole = (role: UserRole): AppPage[] => {
    if (role === 'buyer') {
      return [
        'buyer-dashboard',
        'buyer-requirements',
        'market-explorer',
        'price-prediction',
        'agribot',
        'notifications',
        'profile',
      ];
    }
    if (role === 'admin') {
      return [
        'admin-dashboard',
        'evaluation',
        'market-explorer',
        'price-prediction',
        'collective-selling',
        'agribot',
        'notifications',
        'profile',
      ];
    }
    return [
      'farmer-dashboard',
      'crops',
      'add-crop',
      'buyer-matching',
      'price-prediction',
      'collective-selling',
      'agribot',
      'agrivoice',
      'market-explorer',
      'notifications',
      'profile',
    ];
  };

  useEffect(() => {
    if (page === 'landing' || page === 'login' || page === 'register') return;
    const allowed = getAllowedPagesForRole(activeUser.role);
    if (!allowed.includes(page)) {
      setPage(getRoleHomePage(activeUser.role));
    }
  }, [page, activeUser.role]);

  const handleDemoEnter = async (role: UserRole) => {
    if (isAuthed) {
      await logOut();
      setIsFirebaseAuthed(false);
      setIsAdminAuthed(false);
    }
    setDemoRole(role);
    await fetchBootstrap(role);
    setPage(getRoleHomePage(role));
  };

  const handleAuthenticated = async (user: UserRecord) => {
    setIsAdminAuthed(Boolean(getAdminSessionToken()));
    await fetchBootstrap(user.role);
    setPage(getRoleHomePage(user.role));
  };

  const handleLogout = async () => {
    await logOut();
    setIsFirebaseAuthed(false);
    setIsAdminAuthed(false);
    await fetchBootstrap(demoRole);
    setPage('landing');
  };

  const handleSelectListingForMatch = (listingId: number) => {
    setSelectedListingId(listingId);
    setPage('buyer-matching');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafbf8] flex flex-col items-center justify-center p-6">
        <HarvestLogo size={40} />
        <p className="font-display text-lg font-bold text-emerald-950 mt-3">HARVEST IQ</p>
        <p className="text-xs text-emerald-900/70 mt-1">
          {t('Loading agricultural market database...', 'ಕೃಷಿ ಮಾರುಕಟ್ಟೆ ದತ್ತಸಂಚಯ ಲೋಡ್ ಆಗುತ್ತಿದೆ...')}
        </p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-[#fafbf8] flex flex-col items-center justify-center p-6 text-center">
        <HarvestLogo size={40} />
        <h1 className="font-display text-xl font-bold text-emerald-950 mt-3">
          {t('Connection Interrupted', 'ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದೆ')}
        </h1>
        <p className="text-sm text-red-700 mt-1 max-w-md">
          {loadError || t('Unable to load data.', 'ಮಾಹಿತಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.')}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            fetchBootstrap();
          }}
          className="mt-4 px-5 py-2.5 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          {t('Retry Connection', 'ಮತ್ತೆ ಸಂಪರ್ಕಿಸಿ')}
        </button>
      </div>
    );
  }

  if (page === 'landing') {
    return (
      <LandingPage
        crops={data.crops}
        onNavigate={(p) => setPage(p)}
        onDemoEnter={handleDemoEnter}
      />
    );
  }

  if (page === 'login' || page === 'register') {
    return (
      <AuthPages
        mode={page}
        districts={data.districts}
        crops={data.crops}
        onNavigate={(p) => setPage(p)}
        onAuthenticated={handleAuthenticated}
        onDemoEnter={handleDemoEnter}
      />
    );
  }

  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  const farmerNavSections: Array<{
    group: string;
    items: Array<{ id: AppPage; label: string; icon: typeof LayoutDashboard }>;
  }> = [
    {
      group: t('Farmer Workspace', 'ರೈತ ಕಾರ್ಯಕ್ಷೇತ್ರ'),
      items: [
        { id: 'farmer-dashboard', label: t('Farmer Dashboard', 'ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'), icon: LayoutDashboard },
        { id: 'crops', label: t('My Crops', 'ನನ್ನ ಬೆಳೆಗಳು'), icon: Sprout },
        { id: 'add-crop', label: t('Add Crop & Camera', 'ಬೆಳೆ ಸೇರಿಸಿ & ಕ್ಯಾಮೆರಾ'), icon: Camera },
        { id: 'buyer-matching', label: t('Buyer Matching', 'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ'), icon: TrendingUp },
        { id: 'price-prediction', label: t('Price Forecast', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆ'), icon: LineChart },
        { id: 'collective-selling', label: t('Collective Selling', 'ಸಾಮೂಹಿಕ ಮಾರಾಟ'), icon: Users },
      ],
    },
    {
      group: t('AI Assistants & Maps', 'ಎಐ ಸಹಾಯಕರು ಮತ್ತು ನಕ್ಷೆ'),
      items: [
        { id: 'agribot', label: t('AgriBot Chat', 'ಅಗ್ರಿಬಾಟ್ ಚಾಟ್'), icon: Bot },
        { id: 'agrivoice', label: t('AgriVoice', 'ಅಗ್ರಿವಾಯ್ಸ್'), icon: Mic },
        { id: 'market-explorer', label: t('Market Explorer', 'ಮಾರುಕಟ್ಟೆ ಅನ್ವೇಷಕ'), icon: Compass },
      ],
    },
    {
      group: t('Account', 'ಖಾತೆ'),
      items: [
        { id: 'notifications', label: t(`Notifications (${unreadCount})`, `ಅಧಿಸೂಚನೆಗಳು (${unreadCount})`), icon: Bell },
        { id: 'profile', label: t('Profile', 'ಪ್ರೊಫೈಲ್'), icon: User },
      ],
    },
  ];

  const buyerNavSections: Array<{
    group: string;
    items: Array<{ id: AppPage; label: string; icon: typeof LayoutDashboard }>;
  }> = [
    {
      group: t('Buyer Workspace', 'ಖರೀದಿದಾರರ ಕಾರ್ಯಕ್ಷೇತ್ರ'),
      items: [
        { id: 'buyer-dashboard', label: t('Buyer Dashboard', 'ಖರೀದಿದಾರರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'), icon: Store },
        { id: 'buyer-requirements', label: t('Post Requirement', 'ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಿ'), icon: Award },
        { id: 'market-explorer', label: t('Market Explorer', 'ಮಾರುಕಟ್ಟೆ ಅನ್ವೇಷಕ'), icon: Compass },
        { id: 'price-prediction', label: t('Price Forecast', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆ'), icon: LineChart },
      ],
    },
    {
      group: t('AI Assistant', 'ಎಐ ಸಹಾಯಕ'),
      items: [
        { id: 'agribot', label: t('AgriBot Chat', 'ಅಗ್ರಿಬಾಟ್ ಚಾಟ್'), icon: Bot },
      ],
    },
    {
      group: t('Account', 'ಖಾತೆ'),
      items: [
        { id: 'notifications', label: t(`Notifications (${unreadCount})`, `ಅಧಿಸೂಚನೆಗಳು (${unreadCount})`), icon: Bell },
        { id: 'profile', label: t('Profile', 'ಪ್ರೊಫೈಲ್'), icon: User },
      ],
    },
  ];

  const adminNavSections: Array<{
    group: string;
    items: Array<{ id: AppPage; label: string; icon: typeof LayoutDashboard }>;
  }> = [
    {
      group: t('Admin Operations', 'ನಿರ್ವಾಹಕ ಕಾರ್ಯಾಚರಣೆ'),
      items: [
        { id: 'admin-dashboard', label: t('Admin Console', 'ನಿರ್ವಾಹಕ ಕನ್ಸೋಲ್'), icon: ShieldCheck },
        { id: 'evaluation', label: t('Evaluation Metrics', 'ಮೌಲ್ಯಮಾಪನ ಮಾಪನಗಳು'), icon: LineChart },
        { id: 'market-explorer', label: t('Market Explorer', 'ಮಾರುಕಟ್ಟೆ ಅನ್ವೇಷಕ'), icon: Compass },
        { id: 'price-prediction', label: t('Price Forecast', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆ'), icon: TrendingUp },
        { id: 'collective-selling', label: t('Collective Pools', 'ಸಾಮೂಹಿಕ ಮಾರಾಟ ಗುಂಪುಗಳು'), icon: Users },
      ],
    },
    {
      group: t('AI Intelligence', 'ಎಐ ಬುದ್ಧಿಮತ್ತೆ'),
      items: [
        { id: 'agribot', label: t('AgriBot Chat', 'ಅಗ್ರಿಬಾಟ್ ಚಾಟ್'), icon: Bot },
      ],
    },
    {
      group: t('Account', 'ಖಾತೆ'),
      items: [
        { id: 'notifications', label: t(`Notifications (${unreadCount})`, `ಅಧಿಸೂಚನೆಗಳು (${unreadCount})`), icon: Bell },
        { id: 'profile', label: t('Profile', 'ಪ್ರೊಫೈಲ್'), icon: User },
      ],
    },
  ];

  const navSections =
    activeUser.role === 'buyer'
      ? buyerNavSections
      : activeUser.role === 'admin'
      ? adminNavSections
      : farmerNavSections;

  const pageTitleMap: Record<AppPage, string> = {
    landing: t('Home', 'ಮುಖಪುಟ'),
    login: t('Sign In', 'ಸೈನ್ ಇನ್'),
    register: t('Register', 'ನೋಂದಣಿ'),
    'farmer-dashboard': t('Farmer Dashboard', 'ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'),
    crops: t('My Crops', 'ನನ್ನ ಬೆಳೆಗಳು'),
    'add-crop': t('Add Crop & Camera', 'ಬೆಳೆ ಸೇರಿಸಿ & ಕ್ಯಾಮೆರಾ'),
    'buyer-matching': t('Buyer Matching', 'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ'),
    'price-prediction': t('Price Forecast', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆ'),
    'collective-selling': t('Collective Selling', 'ಸಾಮೂಹಿಕ ಮಾರಾಟ'),
    agribot: t('AgriBot Chat', 'ಅಗ್ರಿಬಾಟ್ ಚಾಟ್'),
    agrivoice: t('AgriVoice', 'ಅಗ್ರಿವಾಯ್ಸ್'),
    'market-explorer': t('Market Explorer', 'ಮಾರುಕಟ್ಟೆ ಅನ್ವೇಷಕ'),
    'buyer-dashboard': t('Buyer Portal', 'ಖರೀದಿದಾರರ ಪೋರ್ಟಲ್'),
    'buyer-requirements': t('Post Requirement', 'ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಿ'),
    'admin-dashboard': t('Admin Console', 'ನಿರ್ವಾಹಕ ಕನ್ಸೋಲ್'),
    evaluation: t('Evaluation Metrics', 'ಮೌಲ್ಯಮಾಪನ ಮಾಪನಗಳು'),
    notifications: t('Notifications', 'ಅಧಿಸೂಚನೆಗಳು'),
    profile: t('Profile', 'ಪ್ರೊಫೈಲ್'),
  };

  const roleLabel =
    activeUser.role === 'farmer'
      ? t('Farmer', 'ರೈತ')
      : activeUser.role === 'buyer'
      ? t('Buyer', 'ಖರೀದಿದಾರ')
      : t('Admin', 'ನಿರ್ವಾಹಕ');

  const navigateAndClose = (target: AppPage) => {
    setPage(target);
    setSidebarOpen(false);
  };

  const allowedPages = getAllowedPagesForRole(activeUser.role);
  const effectivePage = allowedPages.includes(page) ? page : getRoleHomePage(activeUser.role);

  return (
    <div className="min-h-screen bg-[#fafbf8] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-emerald-950/10 flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 border-b border-emerald-950/10 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => navigateAndClose('landing')}
              className="flex items-center gap-2.5 font-display font-bold text-emerald-950 cursor-pointer"
            >
              <HarvestLogo size={26} />
              <span>HARVEST IQ</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-emerald-900"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {navSections.map((sec) => (
              <div key={sec.group}>
                <p className="px-3 text-[11px] font-semibold text-emerald-900/50 mb-1.5">
                  {sec.group}
                </p>
                <div className="space-y-0.5">
                  {sec.items.map((item) => {
                    const Icon = item.icon;
                    const active = effectivePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateAndClose(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#14532D] text-white'
                            : 'text-emerald-950/80 hover:bg-emerald-50 hover:text-emerald-950'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="p-3 border-t border-emerald-950/10 bg-[#fafbf8] shrink-0">
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-950 truncate">{activeUser.name}</p>
              <p className="text-[11px] text-emerald-900/65 truncate">
                {roleLabel} ·{' '}
                {isAdminAuthed
                  ? t('Handle Session', 'ಹ್ಯಾಂಡಲ್ ಸೆಷನ್')
                  : isFirebaseAuthed
                  ? t('Verified Account', 'ಪರಿಶೀಲಿತ ಖಾತೆ')
                  : t('Demo Preview', 'ಡೆಮೊ ಪೂರ್ವವೀಕ್ಷಣೆ')}
              </p>
            </div>
            {isAuthed ? (
              <button
                type="button"
                onClick={handleLogout}
                title={t('Logout', 'ಲಾಗ್ ಔಟ್')}
                className="p-1.5 text-emerald-900 hover:bg-emerald-100 rounded-md cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateAndClose('login')}
                className="px-2.5 py-1 bg-[#14532D] text-white text-[11px] font-semibold rounded-md cursor-pointer shrink-0"
              >
                {t('Sign In', 'ಸೈನ್ ಇನ್')}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-emerald-950/10 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-emerald-950/10 text-emerald-950"
              aria-label={t('Open menu', 'ಮೆನು ತೆರೆಯಿರಿ')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs sm:text-sm text-emerald-900/75 truncate">
              HARVEST IQ <span aria-hidden="true">/</span>{' '}
              <span className="font-semibold text-emerald-950">
                {pageTitleMap[effectivePage]}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={() => navigateAndClose('notifications')}
              className="p-2 rounded-lg border border-emerald-950/10 hover:bg-emerald-50 text-emerald-950 relative cursor-pointer"
              aria-label={t('Notifications', 'ಅಧಿಸೂಚನೆಗಳು')}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-[10px] font-bold text-emerald-950 flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {activeUser.role === 'farmer' && (
              <button
                type="button"
                onClick={() => navigateAndClose('add-crop')}
                className="px-3.5 py-2 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('+ List Crop', '+ ಬೆಳೆ ಸೇರಿಸಿ')}
              </button>
            )}
            {activeUser.role === 'buyer' && (
              <button
                type="button"
                onClick={() => navigateAndClose('buyer-requirements')}
                className="px-3.5 py-2 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('+ Post Requirement', '+ ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಿ')}
              </button>
            )}
            {activeUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigateAndClose('evaluation')}
                className="px-3.5 py-2 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('Evaluation Metrics', 'ಮೌಲ್ಯಮಾಪನ ಮಾಪನಗಳು')}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {effectivePage === 'farmer-dashboard' && (
            <FarmerDashboard
              data={data}
              activeUser={activeUser}
              isFirebaseAuthed={isAuthed}
              onRefresh={() => fetchBootstrap(activeUser.role)}
              onNavigate={navigateAndClose}
              onSelectListingForMatch={handleSelectListingForMatch}
            />
          )}
          {effectivePage === 'crops' && (
            <CropManagement
              listings={data.listings}
              districts={data.districts}
              activeUser={activeUser}
              isFirebaseAuthed={isAuthed}
              onNavigate={navigateAndClose}
              onSelectListingForMatch={handleSelectListingForMatch}
              onRefresh={() => fetchBootstrap(activeUser.role)}
            />
          )}
          {effectivePage === 'add-crop' && (
            <AddCropPage
              crops={data.crops}
              districts={data.districts}
              activeUser={activeUser}
              isFirebaseAuthed={isAuthed}
              voiceDraft={voiceDraft}
              onClearVoiceDraft={() => setVoiceDraft(null)}
              onCreated={() => fetchBootstrap(activeUser.role)}
              onNavigate={navigateAndClose}
            />
          )}
          {effectivePage === 'buyer-matching' && (
            <BuyerMatchingPage
              listings={data.listings}
              crops={data.crops}
              districts={data.districts}
              initialListingId={selectedListingId}
            />
          )}
          {effectivePage === 'price-prediction' && (
            <PricePredictionPage crops={data.crops} districts={data.districts} />
          )}
          {effectivePage === 'agribot' && <AgriBotPage data={data} />}
          {effectivePage === 'agrivoice' && (
            <AgriVoicePage
              onApplyVoiceDraft={(draft) => setVoiceDraft(draft)}
              onNavigate={navigateAndClose}
            />
          )}
          {effectivePage === 'collective-selling' && (
            <CollectiveSellingPage
              groups={data.sellingGroups}
              crops={data.crops}
              districts={data.districts}
              activeUser={activeUser}
              isFirebaseAuthed={isAuthed}
              onRefresh={() => fetchBootstrap(activeUser.role)}
              onNavigate={navigateAndClose}
            />
          )}
          {effectivePage === 'market-explorer' && (
            <MarketExplorerPage
              markets={data.markets}
              marketPrices={data.marketPrices}
              buyerRequirements={data.buyerRequirements}
              crops={data.crops}
              districts={data.districts}
            />
          )}
          {(effectivePage === 'buyer-dashboard' || effectivePage === 'buyer-requirements') && (
            <BuyerPortal
              view={effectivePage}
              data={data}
              activeUser={activeUser}
              isFirebaseAuthed={isAuthed}
              onRefresh={() => fetchBootstrap(activeUser.role)}
              onNavigate={navigateAndClose}
            />
          )}
          {effectivePage === 'admin-dashboard' && (
            <AdminDashboard
              data={data}
              isFirebaseAuthed={isAuthed}
              onRefresh={() => fetchBootstrap(activeUser.role)}
            />
          )}
          {effectivePage === 'evaluation' && (
            <EvaluationPage
              crops={data.crops}
              districts={data.districts}
              taluks={data.taluks}
            />
          )}
          {effectivePage === 'notifications' && (
            <NotificationsPage
              notifications={data.notifications}
              isFirebaseAuthed={isAuthed}
              onRefresh={() => fetchBootstrap(activeUser.role)}
            />
          )}
          {effectivePage === 'profile' && (
            <ProfilePage
              activeUser={activeUser}
              districts={data.districts}
              crops={data.crops}
              isFirebaseAuthed={isAuthed}
              onRefresh={() => fetchBootstrap(activeUser.role)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
