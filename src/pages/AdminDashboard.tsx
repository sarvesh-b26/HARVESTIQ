import { useState } from 'react';
import { Link2, Plus, Search, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import {
  CROP_CATEGORIES,
  LocationCropSelector,
  SearchableDistrictSelect,
} from '../components/KarnatakaSelectors.tsx';
import type { BootstrapPayload } from '../types/harvest.ts';

interface AdminDashboardProps {
  data: BootstrapPayload;
  isFirebaseAuthed: boolean;
  onRefresh: () => Promise<void>;
}

const ADMIN_CATEGORIES = CROP_CATEGORIES.filter((c) => c !== 'All');

export function AdminDashboard({ data, isFirebaseAuthed, onRefresh }: AdminDashboardProps) {
  const { t, localizeCrop, localizeCategory, localizeDistrict, localizeGrade } = useLanguage();
  const [userSearch, setUserSearch] = useState('');
  const [cropSearch, setCropSearch] = useState('');
  const [cropCategoryFilter, setCropCategoryFilter] = useState('All');
  const [ledgerTab, setLedgerTab] = useState<'users' | 'listings' | 'requirements' | 'offers'>('users');

  const [newCropName, setNewCropName] = useState('');
  const [newCategory, setNewCategory] = useState('Vegetables');
  const [newMsp, setNewMsp] = useState('35');
  const [newCropDistrict, setNewCropDistrict] = useState('Mysuru');

  const [mapDistrictName, setMapDistrictName] = useState('Mysuru');
  const [mapCropName, setMapCropName] = useState('Turmeric');
  const [mapSeason, setMapSeason] = useState('Kharif / Rabi');
  const [statusMessage, setStatusMessage] = useState('');

  const farmersCount = data.users.filter((u) => u.role === 'farmer').length;
  const buyersCount = data.buyerProfiles.length;

  const filteredUsers = data.users.filter((u) => {
    const q = userSearch.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.district.toLowerCase().includes(q) ||
      localizeDistrict(u.district).toLowerCase().includes(q) ||
      (u.taluk ?? '').toLowerCase().includes(q)
    );
  });

  const filteredCrops = data.crops.filter((c) => {
    const matchCat = cropCategoryFilter === 'All' || c.category === cropCategoryFilter;
    const q = cropSearch.toLowerCase();
    const matchQ =
      !cropSearch.trim() ||
      c.name.toLowerCase().includes(q) ||
      localizeCrop(c.name).toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      localizeCategory(c.category).toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  // Market activity summary by crop category (shows full 9-category demand distribution cleanly)
  const categoryCounts = new Map<string, { listings: number; requirements: number }>();
  for (const cat of ADMIN_CATEGORIES) {
    categoryCounts.set(cat, { listings: 0, requirements: 0 });
  }
  const cropCatMap = new Map(data.crops.map((c) => [c.name.toLowerCase(), c.category]));
  for (const l of data.listings) {
    const cat = l.category === 'Cash Crops' ? 'Commercial Crops' : l.category;
    const prev = categoryCounts.get(cat) ?? { listings: 0, requirements: 0 };
    categoryCounts.set(cat, { ...prev, listings: prev.listings + 1 });
  }
  for (const r of data.buyerRequirements) {
    const resolvedCat =
      cropCatMap.get(r.cropName.toLowerCase()) ??
      (r.category === 'Cash Crops' ? 'Commercial Crops' : r.category);
    const prev = categoryCounts.get(resolvedCat) ?? { listings: 0, requirements: 0 };
    categoryCounts.set(resolvedCat, { ...prev, requirements: prev.requirements + 1 });
  }
  const activityData = Array.from(categoryCounts.entries()).map(([category, vals]) => ({
    category: localizeCategory(category).replace(' Crops', ''),
    listings: vals.listings,
    buyerRequirements: vals.requirements,
  }));

  const handleAddCropCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');
    if (!isFirebaseAuthed) {
      setStatusMessage(
        t(
          'Sign in with your Admin handle on the Login page to add crops to the database.',
          'ಡೇಟಾಬೇಸ್‌ಗೆ ಬೆಳೆಗಳನ್ನು ಸೇರಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ನಿರ್ವಾಹಕ ಹ್ಯಾಂಡಲ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    try {
      const resp = await authFetch('/api/admin/crops', {
        method: 'POST',
        body: JSON.stringify({
          name: newCropName.trim(),
          category: newCategory,
          baseMspInr: Number(newMsp),
          districtNames: newCropDistrict ? [newCropDistrict] : [],
        }),
      });
      const json = await resp.json();
      if (!resp.ok)
        throw new Error(json.error || t('Failed to add crop.', 'ಬೆಳೆ ಸೇರಿಸಲು ವಿಫಲವಾಗಿದೆ.'));
      setNewCropName('');
      setStatusMessage(
        t(
          `Added ${json.crop.name} (${json.crop.category}) to PostgreSQL crop catalog and seeded market baselines.`,
          `${json.crop.name} (${localizeCategory(json.crop.category)}) ಅನ್ನು PostgreSQL ಬೆಳೆ ಪಟ್ಟಿಗೆ ಸೇರಿಸಲಾಗಿದೆ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ದರಗಳನ್ನು ಅಳವಡಿಸಲಾಗಿದೆ.`,
        ),
      );
      await onRefresh();
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : t('Unable to add crop category.', 'ಬೆಳೆ ವರ್ಗವನ್ನು ಸೇರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
      );
    }
  };

  const handleMapDistrictCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');
    if (!isFirebaseAuthed) {
      setStatusMessage(
        t(
          'Sign in with your Admin handle on the Login page to update district–crop mappings.',
          'ಜಿಲ್ಲೆ-ಬೆಳೆ ಜೋಡಣೆಗಳನ್ನು ನವೀಕರಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ನಿರ್ವಾಹಕ ಹ್ಯಾಂಡಲ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    const dObj = data.districts.find(
      (d) => d.name.toLowerCase() === mapDistrictName.toLowerCase(),
    );
    const cObj = data.crops.find((c) => c.name.toLowerCase() === mapCropName.toLowerCase());
    if (!dObj || !cObj) {
      setStatusMessage(
        t(
          'Please select both a valid Karnataka district and crop.',
          'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಕರ್ನಾಟಕ ಜಿಲ್ಲೆ ಮತ್ತು ಬೆಳೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        ),
      );
      return;
    }
    try {
      const resp = await authFetch('/api/admin/district-crops', {
        method: 'POST',
        body: JSON.stringify({
          districtId: dObj.id,
          cropId: cObj.id,
          season: mapSeason,
          isPrimary: true,
        }),
      });
      const json = await resp.json();
      if (!resp.ok)
        throw new Error(
          json.error || t('Failed to link crop to district.', 'ಬೆಳೆಯನ್ನು ಜಿಲ್ಲೆಗೆ ಲಿಂಕ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.'),
        );
      setStatusMessage(
        t(
          `Mapped ${cObj.name} to ${dObj.name} District (${mapSeason}).`,
          `${localizeCrop(cObj.name)} ಅನ್ನು ${localizeDistrict(dObj.name)} ಜಿಲ್ಲೆಗೆ ಜೋಡಿಸಲಾಗಿದೆ (${mapSeason}).`,
        ),
      );
      await onRefresh();
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : t('Unable to map district crop.', 'ಜಿಲ್ಲಾ ಬೆಳೆ ಜೋಡಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
      );
    }
  };

  const formatRole = (role: string) => {
    if (role === 'farmer') return t('Farmer', 'ರೈತ');
    if (role === 'buyer') return t('Buyer', 'ಖರೀದಿದಾರ');
    if (role === 'admin') return t('Admin', 'ನಿರ್ವಾಹಕ');
    return role;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('Admin Operations Console', 'ನಿರ್ವಾಹಕ ಕಾರ್ಯಾಚರಣೆ ಕೇಂದ್ರ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              'Monitor Karnataka district coverage, taluks, crop catalog, buyer offers, and PostgreSQL records.',
              'ಕರ್ನಾಟಕ ಜಿಲ್ಲಾ ವ್ಯಾಪ್ತಿ, ತಾಲೂಕುಗಳು, ಬೆಳೆ ಪಟ್ಟಿ, ಖರೀದಿದಾರರ ದರಗಳು ಮತ್ತು PostgreSQL ದಾಖಲೆಗಳನ್ನು ಮೇಲ್ವಿಚಾರಣೆ ಮಾಡಿ.',
            )}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>{t('Role: Administrator', 'ಪಾತ್ರ: ನಿರ್ವಾಹಕ')}</span>
        </span>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
          {statusMessage}
        </div>
      )}

      {/* 6 Platform KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: t('Karnataka Districts', 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆಗಳು'), value: data.districts.length || 31 },
          { label: t('Taluks Mapped', 'ತಾಲೂಕುಗಳು'), value: data.taluks.length },
          { label: t('Supported Crops', 'ಬೆಂಬಲಿತ ಬೆಳೆಗಳು'), value: data.crops.length },
          { label: t('Total Farmers', 'ಒಟ್ಟು ರೈತರು'), value: farmersCount },
          { label: t('Verified / Sample Buyers', 'ಪರಿಶೀಲಿತ / ಮಾದರಿ ಖರೀದಿದಾರರು'), value: buyersCount },
          { label: t('Active Crop Listings', 'ಸಕ್ರಿಯ ಬೆಳೆ ಪಟ್ಟಿಗಳು'), value: data.listings.length },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-emerald-950/10 p-4">
            <p className="text-xs text-emerald-900/65">{k.label}</p>
            <p className="font-mono-num text-2xl font-bold text-emerald-950 mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Category Activity Analytics + Add Crop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-emerald-950 mb-1">
            {t(
              'Supply vs Buyer Demand Across Crop Categories',
              'ಬೆಳೆ ವರ್ಗಗಳಲ್ಲಿ ಪೂರೈಕೆ ಮತ್ತು ಖರೀದಿದಾರರ ಬೇಡಿಕೆ',
            )}
          </h2>
          <p className="text-xs text-emerald-900/65 mb-4">
            {t(
              'Active farmer listings vs buyer requirements across all 9 agricultural categories',
              'ಎಲ್ಲಾ 9 ಕೃಷಿ ವರ್ಗಗಳಲ್ಲಿ ಸಕ್ರಿಯ ರೈತರ ಪಟ್ಟಿಗಳು ಮತ್ತು ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳು',
            )}
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#335241' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#335241' }} />
                <Tooltip />
                <Bar
                  dataKey="listings"
                  name={t('Farmer Listings', 'ರೈತರ ಪಟ್ಟಿಗಳು')}
                  fill="#14532D"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="buyerRequirements"
                  name={t('Buyer Requirements', 'ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳು')}
                  fill="#EAB308"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleAddCropCategory}
            className="bg-white rounded-xl border border-emerald-950/10 p-5 space-y-3.5"
          >
            <h2 className="font-display text-base font-bold text-emerald-950 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>{t('Expand Crop Catalog', 'ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ವಿಸ್ತರಿಸಿ')}</span>
            </h2>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Crop Name', 'ಬೆಳೆಯ ಹೆಸರು')}
              </label>
              <input
                type="text"
                required
                value={newCropName}
                onChange={(e) => setNewCropName(e.target.value)}
                placeholder={t(
                  'e.g., Betel Leaf, Kokum, Finger Millet',
                  'ಉದಾ., ವೀಳ್ಯದೆಲೆ, ಪುನರ್ಪುಳಿ, ರಾಗಿ',
                )}
                className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Category', 'ವರ್ಗ')}
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
                >
                  {ADMIN_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {localizeCategory(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Base Ref Price (₹/kg)', 'ಮೂಲ ಉಲ್ಲೇಖ ದರ (₹/ಕೆಜಿ)')}
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={newMsp}
                  onChange={(e) => setNewMsp(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                />
              </div>
            </div>
            <SearchableDistrictSelect
              label={t('Primary Karnataka District (Optional)', 'ಪ್ರಮುಖ ಕರ್ನಾಟಕ ಜಿಲ್ಲೆ (ಐಚ್ಛಿಕ)')}
              districts={data.districts}
              value={newCropDistrict}
              onChange={(val) => setNewCropDistrict(val)}
            />
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              {t('Add Crop & Seed Baseline', 'ಬೆಳೆ ಸೇರಿಸಿ ಮತ್ತು ಮೂಲ ದರ ಅಳವಡಿಸಿ')}
            </button>
          </form>

          <form
            onSubmit={handleMapDistrictCrop}
            className="bg-white rounded-xl border border-emerald-950/10 p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold text-emerald-950 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-emerald-700" />
              <span>{t('Link Crop to Karnataka District', 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆಗೆ ಬೆಳೆಯನ್ನು ಜೋಡಿಸಿ')}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SearchableDistrictSelect
                label={t('District', 'ಜಿಲ್ಲೆ')}
                districts={data.districts}
                value={mapDistrictName}
                onChange={(val) => setMapDistrictName(val)}
              />
              <LocationCropSelector
                label={t('Crop', 'ಬೆಳೆ')}
                district={mapDistrictName}
                crops={data.crops}
                mode="single"
                variant="dropdown"
                value={mapCropName}
                onChangeSingle={(val) => setMapCropName(val)}
              />
            </div>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Season', 'ಋತು')}
                </label>
                <select
                  value={mapSeason}
                  onChange={(e) => setMapSeason(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-xs rounded-lg border border-emerald-950/15 bg-white"
                >
                  <option value="Kharif / Rabi">{t('Kharif / Rabi', 'ಮುಂಗಾರು / ಹಿಂಗಾರು')}</option>
                  <option value="Kharif">{t('Kharif', 'ಮುಂಗಾರು')}</option>
                  <option value="Rabi">{t('Rabi', 'ಹಿಂಗಾರು')}</option>
                  <option value="Summer">{t('Summer', 'ಬೇಸಿಗೆ')}</option>
                  <option value="Perennial">{t('Perennial', 'ಬಹುವಾರ್ಷಿಕ')}</option>
                </select>
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-4 bg-emerald-800 hover:bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
              >
                {t('Save Mapping', 'ಜೋಡಣೆ ಉಳಿಸಿ')}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Expandable Crop Catalog Browser */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-emerald-950">
              {t(
                `Comprehensive Karnataka Crop Catalog (${filteredCrops.length} / ${data.crops.length})`,
                `ಸಮಗ್ರ ಕರ್ನಾಟಕ ಬೆಳೆ ಪಟ್ಟಿ (${filteredCrops.length} / ${data.crops.length})`,
              )}
            </h2>
            <p className="text-xs text-emerald-900/65">
              {t(
                `All ${data.districtCrops.length} district-crop linkages stored in PostgreSQL`,
                `PostgreSQL ನಲ್ಲಿ ಸಂಗ್ರಹಿಸಲಾದ ಎಲ್ಲಾ ${data.districtCrops.length} ಜಿಲ್ಲೆ-ಬೆಳೆ ಸಂಪರ್ಕಗಳು`,
              )}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-emerald-800/50 absolute left-3 top-2.5" />
            <input
              type="text"
              value={cropSearch}
              onChange={(e) => setCropSearch(e.target.value)}
              placeholder={t('Search crops...', 'ಬೆಳೆಗಳನ್ನು ಹುಡುಕಿ...')}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-emerald-950/15"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CROP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCropCategoryFilter(cat)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
                cropCategoryFilter === cat
                  ? 'bg-[#14532D] text-white border-[#14532D]'
                  : 'bg-[#fafbf8] text-emerald-900 border-emerald-950/10'
              }`}
            >
              {localizeCategory(cat)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-60 overflow-y-auto">
          {filteredCrops.map((c) => (
            <div
              key={c.id}
              className="p-2.5 rounded-lg bg-[#fafbf8] border border-emerald-950/10 text-xs"
            >
              <p className="font-semibold text-emerald-950 truncate">{localizeCrop(c.name)}</p>
              <p className="text-[11px] text-emerald-900/65 truncate">
                {localizeCategory(c.category)}
              </p>
              <p className="font-mono-num text-[11px] font-bold text-[#14532D] mt-0.5">
                ₹{c.baseMspInr}/kg {t('ref', 'ಮೂಲ')}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Full Platform Operations Ledger (Users, Farmer Listings, Buyer Requirements, Offers) */}
      <div className="bg-white rounded-xl border border-emerald-950/10 overflow-hidden">
        <div className="p-5 border-b border-emerald-950/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: 'users' as const,
                label: t(`Accounts (${filteredUsers.length})`, `ಖಾತೆಗಳು (${filteredUsers.length})`),
              },
              {
                id: 'listings' as const,
                label: t(`All Farmer Listings (${data.listings.length})`, `ಎಲ್ಲಾ ರೈತರ ಪಟ್ಟಿಗಳು (${data.listings.length})`),
              },
              {
                id: 'requirements' as const,
                label: t(`All Buyer Requirements (${data.buyerRequirements.length})`, `ಎಲ್ಲಾ ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳು (${data.buyerRequirements.length})`),
              },
              {
                id: 'offers' as const,
                label: t(`All Purchase Offers (${data.offers.length})`, `ಎಲ್ಲಾ ಖರೀದಿ ಪ್ರಸ್ತಾಪಗಳು (${data.offers.length})`),
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLedgerTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                  ledgerTab === tab.id
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-[#fafbf8] text-emerald-900 border-emerald-950/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {ledgerTab === 'users' && (
            <div className="relative w-full lg:w-64">
              <Search className="w-4 h-4 text-emerald-800/50 absolute left-3 top-2.5" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t(
                  'Search users, district, taluk...',
                  'ಬಳಕೆದಾರರು, ಜಿಲ್ಲೆ, ತಾಲೂಕು ಹುಡುಕಿ...',
                )}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-emerald-950/15"
              />
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          {ledgerTab === 'users' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafbf8] text-emerald-900/75 border-b border-emerald-950/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">{t('Name', 'ಹೆಸರು')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Email', 'ಇಮೇಲ್')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Role', 'ಪಾತ್ರ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Location', 'ಸ್ಥಳ')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/10">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-emerald-50/40">
                    <td className="py-3 px-4 font-semibold text-emerald-950">{u.name}</td>
                    <td className="py-3 px-4 text-emerald-900/75">{u.email}</td>
                    <td className="py-3 px-4 capitalize font-medium text-emerald-900">
                      {formatRole(u.role)}
                    </td>
                    <td className="py-3 px-4 text-emerald-900/75">
                      {u.taluk ? `${u.taluk}, ` : ''}
                      {localizeDistrict(u.district)},{' '}
                      {u.state === 'Karnataka' ? t('Karnataka', 'ಕರ್ನಾಟಕ') : u.state}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {ledgerTab === 'listings' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafbf8] text-emerald-900/75 border-b border-emerald-950/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">{t('Crop', 'ಬೆಳೆ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Farmer', 'ರೈತ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Quantity', 'ಪ್ರಮಾಣ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Grade & Price', 'ದರ್ಜೆ ಮತ್ತು ಬೆಲೆ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('District / Taluk', 'ಜಿಲ್ಲೆ / ತಾಲೂಕು')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/10">
                {data.listings.map((l) => (
                  <tr key={l.id} className="hover:bg-emerald-50/40">
                    <td className="py-3 px-4 font-semibold text-emerald-950">{localizeCrop(l.cropName)}</td>
                    <td className="py-3 px-4 text-emerald-900/80">{l.farmerName}</td>
                    <td className="py-3 px-4 font-mono-num text-emerald-900">
                      {l.quantityKg.toLocaleString('en-IN')} {t('kg', 'ಕೆಜಿ')}
                    </td>
                    <td className="py-3 px-4 text-emerald-900">
                      {localizeGrade(l.qualityGrade)} · <span className="font-mono-num font-bold">₹{l.expectedPricePerKg}/kg</span>
                    </td>
                    <td className="py-3 px-4 text-emerald-900/75">
                      {l.taluk ? `${l.taluk}, ` : ''}
                      {localizeDistrict(l.district)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {ledgerTab === 'requirements' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafbf8] text-emerald-900/75 border-b border-emerald-950/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">{t('Buyer Company', 'ಖರೀದಿದಾರ ಕಂಪನಿ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Crop', 'ಬೆಳೆ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Required Qty', 'ಅಗತ್ಯ ಪ್ರಮಾಣ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Offered Price', 'ನೀಡುವ ದರ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('District', 'ಜಿಲ್ಲೆ')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/10">
                {data.buyerRequirements.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/40">
                    <td className="py-3 px-4 font-semibold text-emerald-950">{r.companyName}</td>
                    <td className="py-3 px-4 text-emerald-900">{localizeCrop(r.cropName)}</td>
                    <td className="py-3 px-4 font-mono-num">
                      {r.requiredQuantityKg.toLocaleString('en-IN')} {t('kg', 'ಕೆಜಿ')}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-bold text-[#14532D]">
                      ₹{r.offeredPricePerKg}/kg
                    </td>
                    <td className="py-3 px-4 text-emerald-900/75">{localizeDistrict(r.district)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {ledgerTab === 'offers' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafbf8] text-emerald-900/75 border-b border-emerald-950/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">{t('Buyer', 'ಖರೀದಿದಾರ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Crop', 'ಬೆಳೆ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Quantity', 'ಪ್ರಮಾಣ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Offer Rate', 'ಪ್ರಸ್ತಾಪಿತ ದರ')}</th>
                  <th className="py-3 px-4 font-semibold">{t('Status', 'ಸ್ಥಿತಿ')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/10">
                {data.offers.map((o) => (
                  <tr key={o.id} className="hover:bg-emerald-50/40">
                    <td className="py-3 px-4 font-semibold text-emerald-950">{o.buyerName}</td>
                    <td className="py-3 px-4 text-emerald-900">{localizeCrop(o.cropName)}</td>
                    <td className="py-3 px-4 font-mono-num">
                      {o.quantityKg.toLocaleString('en-IN')} {t('kg', 'ಕೆಜಿ')}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-bold text-[#14532D]">
                      ₹{o.offeredPricePerKg}/kg
                    </td>
                    <td className="py-3 px-4 uppercase font-semibold text-emerald-900">{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

