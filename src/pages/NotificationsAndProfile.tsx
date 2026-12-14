import { useEffect, useState } from 'react';
import { Bell, Check, MapPin, Phone, User } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import {
  LocationCropSelector,
  SearchableDistrictSelect,
  TalukSelect,
} from '../components/KarnatakaSelectors.tsx';
import type {
  CropCatalogItem,
  KarnatakaDistrictItem,
  NotificationItem,
  UserRecord,
} from '../types/harvest.ts';

export function NotificationsPage({
  notifications,
  isFirebaseAuthed,
  onRefresh,
}: {
  notifications: NotificationItem[];
  isFirebaseAuthed: boolean;
  onRefresh: () => Promise<void>;
}) {
  const { lang, t } = useLanguage();
  const [statusMsg, setStatusMsg] = useState('');

  const markRead = async (id: number) => {
    if (!isFirebaseAuthed) {
      setStatusMsg(
        t(
          'Sign in on the Login page to persist notification read states.',
          'ಅಧಿಸೂಚನೆ ಓದಿದ ಸ್ಥಿತಿಯನ್ನು ಉಳಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    try {
      await authFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await onRefresh();
    } catch {
      setStatusMsg(t('Could not update notification.', 'ಅಧಿಸೂಚನೆಯನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-emerald-950">
          {t('Notifications', 'ಅಧಿಸೂಚನೆಗಳು')}
        </h1>
        <p className="text-sm text-emerald-900/70 mt-0.5">
          {t(
            'Buyer matches, simulated price movement alerts, collective pool milestones, and offers.',
            'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ, ಬೆಲೆ ಬದಲಾವಣೆ ಸೂಚನೆಗಳು, ಸಾಮೂಹಿಕ ಮಾರಾಟ ಮೈಲಿಗಲ್ಲುಗಳು ಮತ್ತು ಪ್ರಸ್ತಾವನೆಗಳು.',
          )}
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {statusMsg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-emerald-950/10 divide-y divide-emerald-950/10">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-sm text-emerald-900/65">
            {t('No notifications yet.', 'ಇನ್ನೂ ಯಾವುದೇ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ.')}
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex items-start justify-between gap-4 ${
                n.isRead ? 'opacity-70' : 'bg-emerald-50/35'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell className="w-4 h-4 text-amber-600 shrink-0 mt-1" />
                <div>
                  <p className="text-sm font-bold text-emerald-950">{n.title}</p>
                  <p className="text-xs text-emerald-900/75 mt-1">{n.message}</p>
                  <p className="text-[11px] text-emerald-800/65 mt-1.5 capitalize">
                    {n.type.replace('_', ' ')} ·{' '}
                    {new Date(n.createdAt).toLocaleDateString(lang === 'kn' ? 'kn-IN' : 'en-IN')}
                  </p>
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-950/15 rounded-md hover:bg-emerald-50 shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{t('Mark Read', 'ಓದಿದಂತೆ ಗುರುತಿಸಿ')}</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ProfilePage({
  activeUser,
  districts,
  crops,
  isFirebaseAuthed,
  onRefresh,
}: {
  activeUser: UserRecord;
  districts?: KarnatakaDistrictItem[];
  crops?: CropCatalogItem[];
  isFirebaseAuthed: boolean;
  onRefresh: () => Promise<void>;
}) {
  const { t, localizeDistrict } = useLanguage();
  const [name, setName] = useState(activeUser.name);
  const [phone, setPhone] = useState(activeUser.phone || '');
  const [location, setLocation] = useState(activeUser.location || '');
  const [district, setDistrict] = useState(activeUser.district || 'Mysuru');
  const [taluk, setTaluk] = useState(activeUser.taluk || '');
  const [stateName, setStateName] = useState(activeUser.state || 'Karnataka');
  const [farmSizeAcres, setFarmSizeAcres] = useState(
    activeUser.farmSizeAcres ? String(activeUser.farmSizeAcres) : '6.5',
  );
  const [preferredCrops, setPreferredCrops] = useState<string[]>(
    activeUser.preferredCrops && activeUser.preferredCrops.length > 0
      ? activeUser.preferredCrops
      : ['Tomato', 'Paddy'],
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setName(activeUser.name);
    setPhone(activeUser.phone || '');
    setLocation(activeUser.location || '');
    setDistrict(activeUser.district || 'Mysuru');
    setTaluk(activeUser.taluk || '');
    setStateName(activeUser.state || 'Karnataka');
    if (activeUser.farmSizeAcres) setFarmSizeAcres(String(activeUser.farmSizeAcres));
    if (activeUser.preferredCrops && activeUser.preferredCrops.length > 0) {
      setPreferredCrops(activeUser.preferredCrops);
    }
  }, [activeUser]);

  const handleDistrictChange = (nextDistrict: string, districtObj?: KarnatakaDistrictItem) => {
    setDistrict(nextDistrict);
    const defaultTaluk =
      districtObj?.taluks.find((tlk) => tlk.isDistrictHq)?.name ??
      districtObj?.taluks[0]?.name ??
      '';
    setTaluk(defaultTaluk);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    if (!isFirebaseAuthed) {
      setMessage(
        t(
          'Sign in on the Login page to update your saved PostgreSQL profile.',
          'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಉಳಿಸಲು ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    setSaving(true);
    try {
      const resp = await authFetch('/api/auth/sync', {
        method: 'POST',
        body: JSON.stringify({
          name,
          phone,
          location,
          district,
          taluk,
          state: stateName,
          farmSizeAcres: Number(farmSizeAcres),
          preferredCrops,
        }),
      });
      if (!resp.ok) throw new Error(t('Profile update failed.', 'ಪ್ರೊಫೈಲ್ ನವೀಕರಣ ವಿಫಲವಾಗಿದೆ.'));
      setMessage(
        t(
          'Profile, district/taluk, and preferred crops saved to PostgreSQL.',
          'ಪ್ರೊಫೈಲ್, ಜಿಲ್ಲೆ/ತಾಲೂಕು ಮತ್ತು ಆದ್ಯತೆಯ ಬೆಳೆಗಳನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ.',
        ),
      );
      await onRefresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('Unable to save profile.', 'ಪ್ರೊಫೈಲ್ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    } finally {
      setSaving(false);
    }
  };

  const roleLabel =
    activeUser.role === 'farmer'
      ? t('Farmer', 'ರೈತ')
      : activeUser.role === 'buyer'
      ? t('Buyer', 'ಖರೀದಿದಾರ')
      : t('Admin', 'ನಿರ್ವಾಹಕ');

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-emerald-950">
          {t('User Profile', 'ಬಳಕೆದಾರ ಪ್ರೊಫೈಲ್')}
        </h1>
        <p className="text-sm text-emerald-900/70 mt-0.5">
          {t(
            'Manage your Karnataka district, taluk, farm size, and preferred crops across all 54+ tracked commodities.',
            'ನಿಮ್ಮ ಕರ್ನಾಟಕ ಜಿಲ್ಲೆ, ತಾಲೂಕು, ಜಮೀನು ವಿಸ್ತೀರ್ಣ ಮತ್ತು ಆದ್ಯತೆಯ ಬೆಳೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ.',
          )}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-emerald-950/10 p-6 space-y-5">
        <div className="flex items-center gap-4 pb-5 border-b border-emerald-950/10">
          <div className="w-14 h-14 rounded-full bg-[#14532D] text-white flex items-center justify-center font-display font-bold text-xl shrink-0">
            {activeUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold text-emerald-950 truncate">{activeUser.name}</p>
            <p className="text-xs text-emerald-900/70 truncate">
              {activeUser.email} · {t('Role:', 'ಪಾತ್ರ:')} <span className="font-semibold">{roleLabel}</span>
              {activeUser.taluk
                ? ` · ${activeUser.taluk}, ${localizeDistrict(activeUser.district)}`
                : ` · ${localizeDistrict(activeUser.district)}`}
            </p>
          </div>
        </div>

        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
            {message}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Full Name', 'ಪೂರ್ಣ ಹೆಸರು')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-emerald-800/45 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Phone', 'ದೂರವಾಣಿ')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-emerald-800/45 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                />
              </div>
            </div>

            <SearchableDistrictSelect
              label={t('District (Karnataka)', 'ಜಿಲ್ಲೆ (ಕರ್ನಾಟಕ)')}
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

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Village / Location', 'ಗ್ರಾಮ / ಸ್ಥಳ')}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-emerald-800/45 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('State', 'ರಾಜ್ಯ')}
              </label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
              />
            </div>

            {activeUser.role === 'farmer' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Farm Size (Acres)', 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ (ಎಕರೆಗಳು)')}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={farmSizeAcres}
                  onChange={(e) => setFarmSizeAcres(e.target.value)}
                  className="w-full sm:w-48 px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                />
              </div>
            )}
          </div>

          {activeUser.role === 'farmer' && (
            <LocationCropSelector
              label={t(
                'Preferred Crops (Select multiple from regional or full crop database)',
                'ಆದ್ಯತೆಯ ಬೆಳೆಗಳು (ಪ್ರಾದೇಶಿಕ ಅಥವಾ ಸಂಪೂರ್ಣ ಬೆಳೆ ಪಟ್ಟಿಯಿಂದ ಹಲವು ಆಯ್ಕೆಮಾಡಿ)',
              )}
              district={district}
              taluk={taluk}
              crops={crops}
              mode="multi"
              variant="panel"
              values={preferredCrops}
              onChangeMulti={setPreferredCrops}
            />
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            {saving ? t('Saving...', 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...') : t('Save Profile Changes', 'ಪ್ರೊಫೈಲ್ ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ')}
          </button>
        </form>
      </div>
    </div>
  );
}
