import { useState } from 'react';
import { Calendar, MapPin, Plus, Search, Trash2, TrendingUp } from 'lucide-react';
import { CropImage } from '../components/AgriculturalVisuals.tsx';
import { CROP_CATEGORIES, SearchableDistrictSelect } from '../components/KarnatakaSelectors.tsx';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import type {
  AppPage,
  CropListingItem,
  KarnatakaDistrictItem,
  UserRecord,
} from '../types/harvest.ts';

interface CropManagementProps {
  listings: CropListingItem[];
  districts: KarnatakaDistrictItem[];
  activeUser: UserRecord;
  isFirebaseAuthed: boolean;
  onNavigate: (page: AppPage) => void;
  onSelectListingForMatch: (listingId: number) => void;
  onRefresh: () => Promise<void>;
}

export function CropManagement({
  listings,
  districts,
  activeUser,
  isFirebaseAuthed,
  onNavigate,
  onSelectListingForMatch,
  onRefresh,
}: CropManagementProps) {
  const { t, localizeCrop, localizeCategory, localizeDistrict, localizeGrade } = useLanguage();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const ownListings =
    activeUser.role === 'admin'
      ? listings
      : listings.filter((item) => item.farmerUserId === activeUser.id);

  const filtered = ownListings.filter((item) => {
    const matchesCat =
      categoryFilter === 'All' ||
      item.category === categoryFilter ||
      (categoryFilter === 'Commercial Crops' && item.category === 'Cash Crops');
    const matchesDist =
      districtFilter === 'All' || item.district.toLowerCase() === districtFilter.toLowerCase();
    const q = search.toLowerCase();
    const matchesSearch =
      item.cropName.toLowerCase().includes(q) ||
      localizeCrop(item.cropName).toLowerCase().includes(q) ||
      item.district.toLowerCase().includes(q) ||
      localizeDistrict(item.district).toLowerCase().includes(q) ||
      (item.taluk ?? '').toLowerCase().includes(q) ||
      item.farmerName.toLowerCase().includes(q);
    return matchesCat && matchesDist && matchesSearch;
  });

  const handleDelete = async (id: number) => {
    setStatusMessage('');
    if (!isFirebaseAuthed) {
      setStatusMessage(
        t(
          'Sign in on the Login page to modify or delete saved listings.',
          'ಉಳಿಸಿದ ಬೆಳೆ ಪಟ್ಟಿಗಳನ್ನು ಬದಲಾಯಿಸಲು ಅಥವಾ ಅಳಿಸಲು ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    setDeletingId(id);
    try {
      const resp = await authFetch(`/api/listings/${id}`, { method: 'DELETE' });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || t('Failed to delete listing.', 'ಪಟ್ಟಿಯನ್ನು ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.'));
      await onRefresh();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : t('Unable to delete listing.', 'ಪಟ್ಟಿಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('Crop Management', 'ಬೆಳೆ ನಿರ್ವಹಣೆ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              'Manage harvest lots across all 9 agricultural categories and 31 Karnataka districts, and run net-return buyer matching.',
              'ಎಲ್ಲಾ 9 ಕೃಷಿ ವಿಭಾಗಗಳು ಮತ್ತು ಕರ್ನಾಟಕದ 31 ಜಿಲ್ಲೆಗಳಲ್ಲಿ ಬೆಳೆ ಪಟ್ಟಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ ಮತ್ತು ನಿವ್ವಳ ಆದಾಯ ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ ನಡೆಸಿ.',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('add-crop')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t('Add Crop Listing', 'ಹೊಸ ಬೆಳೆ ಸೇರಿಸಿ')}</span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          {statusMessage}
        </div>
      )}

      {/* Search, District & Category Filter */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-4 space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
          <div className="md:col-span-7 relative">
            <Search className="w-4 h-4 text-emerald-800/50 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'Search by crop, taluk, district, or farmer...',
                'ಬೆಳೆ, ತಾಲೂಕು, ಜಿಲ್ಲೆ ಅಥವಾ ರೈತರ ಹೆಸರಿನಿಂದ ಹುಡುಕಿ...',
              )}
              className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
            />
          </div>
          <div className="md:col-span-5">
            <SearchableDistrictSelect
              districts={districts}
              value={districtFilter}
              onChange={(val) => setDistrictFilter(val)}
              allowAll
              allLabel={t('All Districts (Karnataka & National)', 'ಎಲ್ಲಾ ಜಿಲ್ಲೆಗಳು (ಕರ್ನಾಟಕ ಮತ್ತು ರಾಷ್ಟ್ರೀಯ)')}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-emerald-950/5 p-1 rounded-lg">
          {CROP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              {localizeCategory(cat)}
            </button>
          ))}
        </div>
      </div>

      {/* Crop Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-emerald-950/10 p-10 text-center">
          <p className="font-display text-lg font-bold text-emerald-950">
            {t('No matching crop listings', 'ಹೊಂದಾಣಿಕೆಯಾಗುವ ಬೆಳೆ ಪಟ್ಟಿಗಳು ಕಂಡುಬಂದಿಲ್ಲ')}
          </p>
          <p className="text-sm text-emerald-900/70 mt-1 mb-4">
            {t(
              'Adjust your filter or add a new crop harvest using the Smart Camera.',
              'ಫಿಲ್ಟರ್ ಬದಲಾಯಿಸಿ ಅಥವಾ ಸ್ಮಾರ್ಟ್ ಕ್ಯಾಮೆರಾ ಬಳಸಿ ಹೊಸ ಬೆಳೆಯನ್ನು ಸೇರಿಸಿ.',
            )}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('add-crop')}
            className="px-4 py-2 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            {t('Add First Crop', 'ಮೊದಲ ಬೆಳೆ ಸೇರಿಸಿ')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const totalValue = Math.round(item.quantityKg * item.expectedPricePerKg);
            const isOwner = item.farmerUserId === activeUser.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-emerald-950/10 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <CropImage
                    src={item.imageUrls?.[0]}
                    alt={`${localizeCrop(item.cropName)} from ${localizeDistrict(item.district)}`}
                    cropName={item.cropName}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-emerald-800/80 font-medium">
                          {localizeCategory(item.category)} · {localizeGrade(item.qualityGrade)}
                        </p>
                        <h2 className="font-display text-lg font-bold text-emerald-950 mt-0.5">
                          {localizeCrop(item.cropName)}
                        </h2>
                      </div>
                      <div className="text-right">
                        <p className="font-mono-num text-lg font-bold text-[#14532D]">
                          ₹{item.expectedPricePerKg}/{t('kg', 'ಕೆಜಿ')}
                        </p>
                        <p className="font-mono-num text-xs text-emerald-900/65">
                          {t('Est.', 'ಅಂದಾಜು')} ₹{totalValue.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-emerald-900/75">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>
                          {item.taluk ? `${item.taluk}, ` : ''}
                          {localizeDistrict(item.district)}, {item.state}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>
                          {t('Harvest:', 'ಕೊಯ್ಲು:')} {item.harvestDate} · {t('Lot:', 'ಪ್ರಮಾಣ:')}{' '}
                          <span className="font-mono-num font-semibold">
                            {item.quantityKg.toLocaleString('en-IN')} {t('kg', 'ಕೆಜಿ')}
                          </span>
                        </span>
                      </p>
                    </div>

                    {item.aiObservations && (
                      <p className="mt-3 pt-3 border-t border-emerald-950/10 text-xs text-emerald-900/75 leading-relaxed">
                        <span className="font-semibold text-emerald-950">
                          {t('Visual Note:', 'ದೃಶ್ಯ ಟಿಪ್ಪಣಿ:')}{' '}
                        </span>
                        {item.aiObservations}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectListingForMatch(item.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{t('Find Best Buyers', 'ಉತ್ತಮ ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ')}</span>
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item.id)}
                      aria-label={t(`Delete ${item.cropName} listing`, `${localizeCrop(item.cropName)} ಪಟ್ಟಿ ಅಳಿಸಿ`)}
                      className="p-2 text-red-700 hover:bg-red-50 rounded-lg border border-emerald-950/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
