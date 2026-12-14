import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Shield,
  Sprout,
  Store,
  UserCheck,
} from 'lucide-react';
import { logOut, setHandleSessionToken } from '../lib/firebase.ts';
import { LanguageToggle, useLanguage } from '../lib/i18n.tsx';
import { HarvestLogo } from '../components/AgriculturalVisuals.tsx';
import {
  LocationCropSelector,
  SearchableDistrictSelect,
  TalukSelect,
} from '../components/KarnatakaSelectors.tsx';
import type {
  AppPage,
  CropCatalogItem,
  KarnatakaDistrictItem,
  UserRecord,
  UserRole,
} from '../types/harvest.ts';

interface AuthPagesProps {
  mode: 'login' | 'register';
  districts?: KarnatakaDistrictItem[];
  crops?: CropCatalogItem[];
  onNavigate: (page: AppPage) => void;
  onAuthenticated: (user: UserRecord) => void;
  onDemoEnter: (role: UserRole) => void;
}

interface RoleHandleStatusItem {
  configured: boolean;
  usesEnvSecret?: boolean;
  sampleHandle: string;
  displayName: string;
  subtitle: string;
}

type AllRoleHandlesStatus = Record<UserRole, RoleHandleStatusItem>;

const DEFAULT_ROLE_HANDLES: AllRoleHandlesStatus = {
  farmer: {
    configured: false,
    sampleHandle: 'ramesh.gowda@harvestiq.demo',
    displayName: 'Ramesh Gowda',
    subtitle: 'Mysuru · Nanjangud Taluk',
  },
  buyer: {
    configured: false,
    sampleHandle: 'procurement@kaveriagro.demo',
    displayName: 'Anand Deshmukh · Kaveri Agro Exports',
    subtitle: 'Bengaluru Urban · Yeshwanthpur APMC',
  },
  admin: {
    configured: false,
    usesEnvSecret: false,
    sampleHandle: 'admin@harvestiq.demo',
    displayName: 'Priya Nair',
    subtitle: 'Platform Administrator',
  },
};

export function AuthPages({
  mode,
  districts,
  crops,
  onNavigate,
  onAuthenticated,
  onDemoEnter,
}: AuthPagesProps) {
  const { t, localizeDistrict, localizeCrop } = useLanguage();
  const [selectedRole, setSelectedRole] = useState<UserRole>('farmer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Sample role login handles status
  const [handlesStatus, setHandlesStatus] = useState<AllRoleHandlesStatus>(DEFAULT_ROLE_HANDLES);
  const [statusLoading, setStatusLoading] = useState(true);
  const [loginHandle, setLoginHandle] = useState(DEFAULT_ROLE_HANDLES.farmer.sampleHandle);
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [handleCopied, setHandleCopied] = useState(false);
  const [useExistingCustomLogin, setUseExistingCustomLogin] = useState(false);

  // Farmer / Buyer registration profile fields (Handle + Password, no Google required)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [regHandle, setRegHandle] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [location, setLocation] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [district, setDistrict] = useState('Mysuru');
  const [taluk, setTaluk] = useState('Nanjangud');
  const [farmSizeAcres, setFarmSizeAcres] = useState('5.0');
  const [preferredCrops, setPreferredCrops] = useState<string[]>(['Tomato', 'Paddy']);
  const [companyName, setCompanyName] = useState('');
  const [buyerType, setBuyerType] = useState('Wholesaler');

  useEffect(() => {
    let cancelled = false;
    const loadHandleStatuses = async () => {
      setStatusLoading(true);
      try {
        const resp = await fetch('/api/auth/handles/status');
        const data = await resp.json();
        if (!cancelled && resp.ok && data?.farmer && data?.buyer && data?.admin) {
          setHandlesStatus(data as AllRoleHandlesStatus);
        }
      } catch {
        // Keep defaults so user can still submit or retry
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    };
    loadHandleStatuses();
    return () => {
      cancelled = true;
    };
  }, []);

  const switchRole = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    setLoginPassword('');
    setConfirmPassword('');
    setUseExistingCustomLogin(false);
    setHandleCopied(false);
    setLoginHandle(handlesStatus[role].sampleHandle);
  };

  const handleDistrictChange = (nextDistrict: string, districtObj?: KarnatakaDistrictItem) => {
    setDistrict(nextDistrict);
    const defaultTaluk =
      districtObj?.taluks.find((tlk) => tlk.isDistrictHq)?.name ??
      districtObj?.taluks[0]?.name ??
      '';
    setTaluk(defaultTaluk);
  };

  const currentStatus = handlesStatus[selectedRole];

  const handleCopyAndFillHandle = async (role: UserRole = selectedRole) => {
    const sample = handlesStatus[role].sampleHandle;
    if (role !== selectedRole) {
      setSelectedRole(role);
      setUseExistingCustomLogin(false);
      setLoginPassword('');
      setConfirmPassword('');
      setError('');
    }
    setLoginHandle(sample);
    try {
      await navigator.clipboard.writeText(sample);
    } catch {
      // Clipboard optional inside embedded preview
    }
    setHandleCopied(true);
    setTimeout(() => setHandleCopied(false), 1800);
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (loginPassword.length < 8) {
      setError(
        t(
          'Password must be at least 8 characters long.',
          'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಷ್ಟು ಉದ್ದವಿರಬೇಕು.',
        ),
      );
      return;
    }
    if (loginPassword !== confirmPassword) {
      setError(t('Passwords do not match.', 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ.'));
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/auth/handle/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: selectedRole,
          handle: loginHandle.trim() || currentStatus.sampleHandle,
          password: loginPassword,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(
          data.error ||
            t('Unable to claim sample login handle.', 'ಮಾದರಿ ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
        );
      }
      await logOut();
      setHandleSessionToken(data.token);
      setLoginPassword('');
      setConfirmPassword('');
      onAuthenticated(data.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Handle setup failed.', 'ಹ್ಯಾಂಡಲ್ ಸೆಟಪ್ ವಿಫಲವಾಗಿದೆ.'),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!loginHandle.trim() || !loginPassword) {
      setError(
        t(
          'Enter both your login handle and password.',
          'ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಎರಡನ್ನೂ ನಮೂದಿಸಿ.',
        ),
      );
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/auth/handle/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: selectedRole,
          handle: loginHandle.trim(),
          password: loginPassword,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(
          data.error ||
            t('Invalid login handle or password.', 'ಅಮಾನ್ಯ ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್.'),
        );
      }
      await logOut();
      setHandleSessionToken(data.token);
      setLoginPassword('');
      onAuthenticated(data.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Sign-in failed.', 'ಸೈನ್ ಇನ್ ವಿಫಲವಾಗಿದೆ.'),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedRole === 'admin') return;

    if (!regHandle.trim() || regHandle.trim().length < 3) {
      setError(
        t(
          'Enter a login handle or email (at least 3 characters).',
          'ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ ಅಥವಾ ಇಮೇಲ್ (ಕನಿಷ್ಠ 3 ಅಕ್ಷರಗಳು) ನಮೂದಿಸಿ.',
        ),
      );
      return;
    }
    if (regPassword.length < 8) {
      setError(
        t(
          'Password must be at least 8 characters long.',
          'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಷ್ಟು ಉದ್ದವಿರಬೇಕು.',
        ),
      );
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError(t('Passwords do not match.', 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ.'));
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: selectedRole,
          handle: regHandle.trim(),
          password: regPassword,
          name: name.trim(),
          phone: phone.trim(),
          location: location.trim() || taluk || district,
          state: stateName,
          district,
          taluk,
          farmSizeAcres: Number(farmSizeAcres) || 5.0,
          preferredCrops,
          companyName: companyName.trim() || undefined,
          buyerType,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(
          data.error || t('Account registration failed.', 'ಖಾತೆ ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ.'),
        );
      }
      await logOut();
      setHandleSessionToken(data.token);
      setRegPassword('');
      setRegConfirmPassword('');
      onAuthenticated(data.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Account registration failed.', 'ಖಾತೆ ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ.'),
      );
    } finally {
      setLoading(false);
    }
  };

  const roleText =
    selectedRole === 'farmer'
      ? t('Farmer', 'ರೈತ')
      : selectedRole === 'buyer'
      ? t('Buyer', 'ಖರೀದಿದಾರ')
      : t('Admin', 'ನಿರ್ವಾಹಕ');

  const showHandleLoginForm = mode === 'login' || selectedRole === 'admin';
  const showClaimForm =
    showHandleLoginForm && !currentStatus.configured && !useExistingCustomLogin;

  return (
    <div className="min-h-screen bg-[#fafbf8] flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-5xl w-full mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-sm font-medium text-emerald-900/75 hover:text-emerald-950 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Back to Home', 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ')}</span>
          </button>

          <div className="flex items-center gap-3">
            <LanguageToggle compact />
            <div className="flex items-center gap-2">
              <HarvestLogo size={26} />
              <span className="font-display font-bold text-emerald-950">HARVEST IQ</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Panel: Role Handle Sign In / Registration */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-emerald-950/10 p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="font-display text-2xl font-bold text-emerald-950">
                {selectedRole === 'admin'
                  ? t('Admin Handle Sign In', 'ನಿರ್ವಾಹಕ ಹ್ಯಾಂಡಲ್ ಸೈನ್ ಇನ್')
                  : mode === 'register'
                  ? t(`Register ${roleText} Account`, `${roleText} ಖಾತೆ ನೋಂದಾಯಿಸಿ`)
                  : t(`${roleText} Handle Sign In`, `${roleText} ಹ್ಯಾಂಡಲ್ ಸೈನ್ ಇನ್`)}
              </h1>
              <p className="text-sm text-emerald-900/70 mt-1">
                {mode === 'register' && selectedRole !== 'admin'
                  ? t(
                      'Create a new Farmer or Buyer account with your login handle and password.',
                      'ನಿಮ್ಮ ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಬಳಸಿ ಹೊಸ ರೈತ ಅಥವಾ ಖರೀದಿದಾರರ ಖಾತೆಯನ್ನು ರಚಿಸಿ.',
                    )
                  : t(
                      'Select your role and sign in using the sample login handle below (no Google account needed).',
                      'ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಕೆಳಗಿನ ಮಾದರಿ ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ ಬಳಸಿ ಸೈನ್ ಇನ್ ಮಾಡಿ (ಗೂಗಲ್ ಖಾತೆ ಅಗತ್ಯವಿಲ್ಲ).',
                    )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 p-1 bg-emerald-950/5 rounded-xl mb-6">
              {[
                { id: 'farmer' as UserRole, label: t('Farmer', 'ರೈತ'), icon: Sprout },
                { id: 'buyer' as UserRole, label: t('Buyer', 'ಖರೀದಿದಾರ'), icon: Store },
                { id: 'admin' as UserRole, label: t('Admin', 'ನಿರ್ವಾಹಕ'), icon: Shield },
              ].map((r) => {
                const Icon = r.icon;
                const active = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => switchRole(r.id)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-emerald-950 border border-emerald-950/10'
                        : 'text-emerald-900/65 hover:text-emerald-950'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            {showHandleLoginForm ? (
              <div className="space-y-4">
                {/* Active Sample Role Handle Reference Card */}
                <div className="p-4 rounded-xl bg-emerald-50/75 border border-emerald-900/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                      {t(`Sample ${roleText} Login Handle`, `ಮಾದರಿ ${roleText} ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್`)}
                    </p>
                    <p className="text-sm font-bold text-emerald-950 font-mono mt-0.5 break-all">
                      {currentStatus.sampleHandle}
                    </p>
                    <p className="text-xs text-emerald-900/70 mt-0.5">
                      {currentStatus.displayName} · {currentStatus.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyAndFillHandle(selectedRole)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-950/15 text-xs font-semibold text-emerald-950 hover:bg-emerald-100/60 cursor-pointer shrink-0"
                  >
                    {handleCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{t('Filled', 'ಭರ್ತಿ ಮಾಡಲಾಗಿದೆ')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t('Use Handle', 'ಹ್ಯಾಂಡಲ್ ಬಳಸಿ')}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Quick reference bar of all 3 sample handles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['farmer', 'buyer', 'admin'] as UserRole[]).map((roleKey) => {
                    const info = handlesStatus[roleKey];
                    const isCurrent = selectedRole === roleKey;
                    const shortLabel =
                      roleKey === 'farmer'
                        ? t('Farmer Handle', 'ರೈತ ಹ್ಯಾಂಡಲ್')
                        : roleKey === 'buyer'
                        ? t('Buyer Handle', 'ಖರೀದಿದಾರ ಹ್ಯಾಂಡಲ್')
                        : t('Admin Handle', 'ನಿರ್ವಾಹಕ ಹ್ಯಾಂಡಲ್');
                    return (
                      <button
                        key={roleKey}
                        type="button"
                        onClick={() => handleCopyAndFillHandle(roleKey)}
                        className={`text-left px-3 py-2 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-950/5 border-emerald-700/40 text-emerald-950'
                            : 'bg-[#fafbf8] border-emerald-950/10 text-emerald-900/75 hover:border-emerald-700/30'
                        }`}
                      >
                        <p className="font-semibold">{shortLabel}</p>
                        <p className="font-mono truncate text-[10px] text-emerald-900/80 mt-0.5">
                          {info.sampleHandle}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {statusLoading ? (
                  <p className="text-xs text-emerald-900/70 py-2">
                    {t('Checking handle status...', 'ಹ್ಯಾಂಡಲ್ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...')}
                  </p>
                ) : showClaimForm ? (
                  <form onSubmit={handleClaimSubmit} className="space-y-4">
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      {t(
                        `First-time setup: choose a password (min 8 characters) to claim this sample ${roleText.toLowerCase()} handle.`,
                        `ಮೊದಲ ಬಾರಿಗೆ ಸೆಟಪ್: ಈ ಮಾದರಿ ${roleText} ಹ್ಯಾಂಡಲ್ ಪಡೆಯಲು ಪಾಸ್‌ವರ್ಡ್ (ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳು) ಹೊಂದಿಸಿ.`,
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-emerald-900 mb-1">
                        {t(`${roleText} Login Handle`, `${roleText} ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್`)}
                      </label>
                      <input
                        type="text"
                        required
                        value={loginHandle}
                        onChange={(e) => setLoginHandle(e.target.value)}
                        placeholder={currentStatus.sampleHandle}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border border-emerald-950/15 font-mono focus:outline-none focus:border-emerald-700"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-emerald-900 mb-1">
                          {t('Set Password', 'ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಿಸಿ')}
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder={t('At least 8 characters', 'ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳು')}
                            className="w-full pl-3 pr-9 py-2.5 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            className="absolute right-2.5 top-2.5 text-emerald-900/60 hover:text-emerald-950 cursor-pointer"
                            aria-label={t('Toggle password visibility', 'ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ/ಮರೆಮಾಡಿ')}
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-emerald-900 mb-1">
                          {t('Confirm Password', 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ')}
                        </label>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder={t('Re-enter password', 'ಪಾಸ್‌ವರ್ಡ್ ಮರು-ನಮೂದಿಸಿ')}
                          className="w-full px-3 py-2.5 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-60 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      <span>
                        {loading
                          ? t('Securing Handle...', 'ಹ್ಯಾಂಡಲ್ ಸುರಕ್ಷಿತಗೊಳಿಸಲಾಗುತ್ತಿದೆ...')
                          : t(`Claim ${roleText} Handle & Sign In`, `${roleText} ಹ್ಯಾಂಡಲ್ ಪಡೆದು ಸೈನ್ ಇನ್ ಮಾಡಿ`)}
                      </span>
                    </button>

                    {selectedRole !== 'admin' && (
                      <div className="flex items-center justify-between text-xs pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUseExistingCustomLogin(true);
                            setLoginHandle('');
                            setLoginPassword('');
                            setError('');
                          }}
                          className="text-emerald-800 hover:text-emerald-950 font-medium cursor-pointer"
                        >
                          {t('Sign in with a custom registered handle', 'ನೋಂದಾಯಿತ ಹ್ಯಾಂಡಲ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('register')}
                          className="text-emerald-800 hover:text-emerald-950 font-semibold cursor-pointer"
                        >
                          {t('Register new account', 'ಹೊಸ ಖಾತೆ ನೋಂದಾಯಿಸಿ')}
                        </button>
                      </div>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-emerald-900 mb-1">
                        {t(`${roleText} Login Handle`, `${roleText} ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್`)}
                      </label>
                      <input
                        type="text"
                        required
                        value={loginHandle}
                        onChange={(e) => setLoginHandle(e.target.value)}
                        placeholder={currentStatus.sampleHandle}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border border-emerald-950/15 font-mono focus:outline-none focus:border-emerald-700"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-emerald-900 mb-1">
                        {t('Password', 'ಪಾಸ್‌ವರ್ಡ್')}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={t('Enter your password', 'ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ')}
                          className="w-full pl-3 pr-9 py-2.5 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-2.5 text-emerald-900/60 hover:text-emerald-950 cursor-pointer"
                          aria-label={t('Toggle password visibility', 'ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ/ಮರೆಮಾಡಿ')}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <p className="text-[11px] text-emerald-900/65 mt-1.5">
                        {selectedRole === 'admin' && currentStatus.usesEnvSecret
                          ? t(
                              'Verified against the server ADMIN_PASSCODE secret.',
                              'ಸರ್ವರ್ ADMIN_PASSCODE ರಹಸ್ಯದೊಂದಿಗೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.',
                            )
                          : t(
                              'Verified against the password stored on the server for this handle.',
                              'ಈ ಹ್ಯಾಂಡಲ್‌ಗಾಗಿ ಸರ್ವರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾದ ಪಾಸ್‌ವರ್ಡ್‌ನೊಂದಿಗೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.',
                            )}
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-60 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>
                        {loading
                          ? t('Signing In...', 'ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ...')
                          : t(`Sign In as ${roleText}`, `${roleText} ಆಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ`)}
                      </span>
                    </button>

                    {selectedRole !== 'admin' && (
                      <div className="flex items-center justify-between text-xs pt-1">
                        {!currentStatus.configured ? (
                          <button
                            type="button"
                            onClick={() => {
                              setUseExistingCustomLogin(false);
                              setLoginHandle(currentStatus.sampleHandle);
                              setLoginPassword('');
                              setError('');
                            }}
                            className="text-emerald-800 hover:text-emerald-950 font-medium cursor-pointer"
                          >
                            {t(`Claim sample ${roleText} handle`, `ಮಾದರಿ ${roleText} ಹ್ಯಾಂಡಲ್ ಪಡೆಯಿರಿ`)}
                          </button>
                        ) : (
                          <span className="text-emerald-900/60">
                            {t('Sample handle or custom account supported', 'ಮಾದರಿ ಹ್ಯಾಂಡಲ್ ಅಥವಾ ಸ್ವಂತ ಖಾತೆ ಬೆಂಬಲಿತವಾಗಿದೆ')}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate('register')}
                          className="text-emerald-800 hover:text-emerald-950 font-semibold cursor-pointer"
                        >
                          {t('New Farmer / Buyer? Register here', 'ಹೊಸ ರೈತ / ಖರೀದಿದಾರ? ಇಲ್ಲಿ ನೋಂದಾಯಿಸಿ')}
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('Full Name', 'ಪೂರ್ಣ ಹೆಸರು')}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('e.g., Ramesh Gowda', 'ಉದಾ., ರಮೇಶ್ ಗೌಡ')}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('Phone Number', 'ದೂರವಾಣಿ ಸಂಖ್ಯೆ')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98452 11840"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('Login Handle / Email', 'ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್ / ಇಮೇಲ್')}
                    </label>
                    <input
                      type="text"
                      required
                      value={regHandle}
                      onChange={(e) => setRegHandle(e.target.value)}
                      placeholder={
                        selectedRole === 'buyer'
                          ? 'buyer@company.in'
                          : 'farmer@village.in'
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('State', 'ರಾಜ್ಯ')}
                    </label>
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('Password (min 8 chars)', 'ಪಾಸ್‌ವರ್ಡ್ (ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳು)')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder={t('Choose a strong password', 'ಬಲವಾದ ಪಾಸ್‌ವರ್ಡ್ ಆಯ್ಕೆಮಾಡಿ')}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('Confirm Password', 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder={t('Re-enter password', 'ಪಾಸ್‌ವರ್ಡ್ ಮರು-ನಮೂದಿಸಿ')}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <SearchableDistrictSelect
                    label={t('Karnataka District (All 31)', 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆ (ಎಲ್ಲಾ 31)')}
                    districts={districts}
                    value={district}
                    onChange={handleDistrictChange}
                  />

                  <TalukSelect
                    label={t('Taluk', 'ತಾಲೂಕು')}
                    district={district}
                    districts={districts}
                    value={taluk}
                    onChange={setTaluk}
                  />

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      {t('Village / Hobli / Farm Address', 'ಗ್ರಾಮ / ಹೋಬಳಿ / ಜಮೀನು ವಿಳಾಸ')}
                    </label>
                    <input
                      type="text"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={
                        taluk
                          ? t(`e.g., Near ${taluk} APMC`, `ಉದಾ., ${taluk} ಎಪಿಎಂಸಿ ಹತ್ತಿರ`)
                          : t('Village or Town name', 'ಗ್ರಾಮ ಅಥವಾ ಪಟ್ಟಣದ ಹೆಸರು')
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>

                {selectedRole === 'farmer' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-emerald-900 mb-1">
                        {t('Farm Size (Acres)', 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ (ಎಕರೆಗಳು)')}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={farmSizeAcres}
                        onChange={(e) => setFarmSizeAcres(e.target.value)}
                        className="w-full sm:w-44 px-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
                      />
                    </div>

                    <LocationCropSelector
                      label={t(
                        'Preferred Crops (Regional suggestions + full database search)',
                        'ಆದ್ಯತೆಯ ಬೆಳೆಗಳು (ಪ್ರಾದೇಶಿಕ ಸಲಹೆ + ಸಂಪೂರ್ಣ ಬೆಳೆ ಪಟ್ಟಿ)',
                      )}
                      district={district}
                      taluk={taluk}
                      crops={crops}
                      mode="multi"
                      variant="panel"
                      values={preferredCrops}
                      onChangeMulti={setPreferredCrops}
                    />
                  </>
                )}

                {selectedRole === 'buyer' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-emerald-900 mb-1">
                        {t('Company / Enterprise Name', 'ಕಂಪನಿ / ಸಂಸ್ಥೆಯ ಹೆಸರು')}
                      </label>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g., Kaveri Agro Exports"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-emerald-900 mb-1">
                        {t('Buyer Type', 'ಖರೀದಿದಾರರ ವಿಧ')}
                      </label>
                      <select
                        value={buyerType}
                        onChange={(e) => setBuyerType(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
                      >
                        <option value="Wholesaler">{t('Wholesaler', 'ಸಗಟು ವ್ಯಾಪಾರಿ')}</option>
                        <option value="Processor">{t('Processor', 'ಸಂಸ್ಕರಣಾ ಘಟಕ')}</option>
                        <option value="Retail Chain">{t('Retail Chain', 'ಚಿಲ್ಲರೆ ಮಳಿಗೆ ಸರಪಳಿ')}</option>
                        <option value="Exporter">{t('Exporter', 'ರಫ್ತುದಾರ')}</option>
                        <option value="FPO Partner">{t('FPO Partner', 'ಎಫ್‌ಪಿಒ ಪಾಲುದಾರ')}</option>
                      </select>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {loading
                    ? t('Creating Account...', 'ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...')
                    : t(`Create ${roleText} Account`, `${roleText} ಖಾತೆ ರಚಿಸಿ`)}
                </button>
              </form>
            )}

            {mode === 'register' && selectedRole !== 'admin' && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
                >
                  {t('Already registered? Switch to Sign In', 'ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಿದ್ದೀರಾ? ಸೈನ್ ಇನ್‌ಗೆ ಬದಲಿಸಿ')}
                </button>
              </div>
            )}
          </div>

          {/* Right Panel: Instant Demo Role Switcher */}
          <div className="lg:col-span-5 bg-[#14532D] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-amber-300 mb-2">
                {t('Project Demonstration Mode', 'ಪ್ರಾತ್ಯಕ್ಷಿಕೆ ಮೋಡ್')}
              </p>
              <h2 className="font-display text-xl font-bold mb-3">
                {t('Preview Role Portals Immediately', 'ತಕ್ಷಣ ಪೋರ್ಟಲ್‌ಗಳನ್ನು ವೀಕ್ಷಿಸಿ')}
              </h2>
              <p className="text-sm text-emerald-100/80 leading-relaxed mb-6">
                {t(
                  'Explore pre-seeded PostgreSQL records across all 31 Karnataka districts, run the buyer net-return optimizer, test AgriBot & AgriVoice, or sign in with the sample handles on the left to save new records.',
                  'ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳ ಮಾದರಿ ದಾಖಲೆಗಳನ್ನು ವೀಕ್ಷಿಸಿ, ಖರೀದಿದಾರರ ನಿವ್ವಳ ಆದಾಯ ವಿಶ್ಲೇಷಕ, ಅಗ್ರಿಬಾಟ್ ಮತ್ತು ಅಗ್ರಿವಾಯ್ಸ್ ಪರೀಕ್ಷಿಸಿ ಅಥವಾ ಹೊಸ ದಾಖಲೆಗಳನ್ನು ಉಳಿಸಲು ಎಡಭಾಗದ ಮಾದರಿ ಹ್ಯಾಂಡಲ್‌ಗಳೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
                )}
              </p>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => onDemoEnter('farmer')}
                  className="w-full text-left p-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
                >
                  <p className="text-sm font-bold text-white">
                    {t('Demo Farmer · Ramesh Gowda', 'ಡೆಮೊ ರೈತ · ರಮೇಶ್ ಗೌಡ')}
                  </p>
                  <p className="text-[11px] font-mono text-amber-200 mt-0.5">
                    ramesh.gowda@harvestiq.demo
                  </p>
                  <p className="text-xs text-emerald-100/75 mt-0.5">
                    {localizeDistrict('Mysuru')} · Nanjangud {t('Taluk', 'ತಾಲೂಕು')} · {localizeCrop('Tomato')}, {localizeCrop('Paddy')}, {localizeCrop('Ragi')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onDemoEnter('buyer')}
                  className="w-full text-left p-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
                >
                  <p className="text-sm font-bold text-white">
                    {t('Demo Buyer · Kaveri Agro Exports', 'ಡೆಮೊ ಖರೀದಿದಾರ · ಕಾವೇರಿ ಅಗ್ರೋ ಎಕ್ಸ್‌ಪೋರ್ಟ್ಸ್')}
                  </p>
                  <p className="text-[11px] font-mono text-amber-200 mt-0.5">
                    procurement@kaveriagro.demo
                  </p>
                  <p className="text-xs text-emerald-100/75 mt-0.5">
                    {localizeDistrict('Bengaluru Urban')} APMC · {t('Post requirements & bids', 'ಬೇಡಿಕೆ ಪ್ರಕಟಣೆ ಮತ್ತು ಬಿಡ್‌ಗಳು')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onDemoEnter('admin')}
                  className="w-full text-left p-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
                >
                  <p className="text-sm font-bold text-white">
                    {t('Demo Admin · Priya Nair', 'ಡೆಮೊ ನಿರ್ವಾಹಕ · ಪ್ರಿಯಾ ನಾಯರ್')}
                  </p>
                  <p className="text-[11px] font-mono text-amber-200 mt-0.5">
                    admin@harvestiq.demo
                  </p>
                  <p className="text-xs text-emerald-100/75 mt-0.5">
                    {t('31 districts, crop catalog & user audit', '31 ಜಿಲ್ಲೆಗಳು, ಬೆಳೆ ಪಟ್ಟಿ ಮತ್ತು ಬಳಕೆದಾರರ ಪರಿಶೀಲನೆ')}
                  </p>
                </button>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-white/15 flex items-center gap-2 text-xs text-emerald-100/75">
              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                {t(
                  'All three roles use server-verified handle sessions backed by Cloud SQL PostgreSQL.',
                  'ಎಲ್ಲಾ ಮೂರು ಪಾತ್ರಗಳು Cloud SQL PostgreSQL ಬೆಂಬಲಿತ ಸರ್ವರ್-ಪರಿಶೀಲಿಸಿದ ಹ್ಯಾಂಡಲ್ ಸೆಷನ್‌ಗಳನ್ನು ಬಳಸುತ್ತವೆ.',
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
