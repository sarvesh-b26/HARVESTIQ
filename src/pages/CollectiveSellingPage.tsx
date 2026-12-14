import { useState } from 'react';
import { CheckCircle2, Plus, Users } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import { LocationCropSelector, SearchableDistrictSelect } from '../components/KarnatakaSelectors.tsx';
import type {
  AppPage,
  CropCatalogItem,
  KarnatakaDistrictItem,
  SellingGroupItem,
  UserRecord,
} from '../types/harvest.ts';

interface CollectiveSellingPageProps {
  groups: SellingGroupItem[];
  crops: CropCatalogItem[];
  districts: KarnatakaDistrictItem[];
  activeUser: UserRecord;
  isFirebaseAuthed: boolean;
  onRefresh: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
}

export function CollectiveSellingPage({
  groups,
  crops,
  districts,
  activeUser,
  isFirebaseAuthed,
  onRefresh,
  onNavigate,
}: CollectiveSellingPageProps) {
  const { lang, t, localizeCrop, localizeDistrict } = useLanguage();
  const [joinQtyByGroup, setJoinQtyByGroup] = useState<Record<number, string>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [cropName, setCropName] = useState('Tomato');
  const [district, setDistrict] = useState(activeUser.district || 'Mysuru');
  const [targetQuantityKg, setTargetQuantityKg] = useState('5000');
  const [targetPricePerKg, setTargetPricePerKg] = useState('35');
  const [initialContributionKg, setInitialContributionKg] = useState('800');
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [filterDistrict, setFilterDistrict] = useState('All');
  const [filterCrop, setFilterCrop] = useState('All');

  const filteredGroups = groups.filter((g) => {
    const matchDistrict =
      filterDistrict === 'All' || g.district.toLowerCase() === filterDistrict.toLowerCase();
    const matchCrop =
      filterCrop === 'All' || g.cropName.toLowerCase() === filterCrop.toLowerCase();
    return matchDistrict && matchCrop;
  });

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');
    if (!isFirebaseAuthed) {
      setStatusMessage(
        t(
          'Sign in on the Login page to create or join selling pools.',
          'ಮಾರಾಟ ಗುಂಪುಗಳನ್ನು ರಚಿಸಲು ಅಥವಾ ಸೇರಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      const resp = await authFetch('/api/groups', {
        method: 'POST',
        body: JSON.stringify({
          name,
          cropName,
          district,
          state: activeUser.state || 'Karnataka',
          targetQuantityKg: Number(targetQuantityKg),
          targetPricePerKg: Number(targetPricePerKg),
          initialContributionKg: Number(initialContributionKg),
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || t('Failed to create selling group.', 'ಮಾರಾಟ ಗುಂಪು ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ.'));
      setShowCreate(false);
      setName('');
      await onRefresh();
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : t('Unable to create group.', 'ಗುಂಪು ರಚಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (groupId: number) => {
    setStatusMessage('');
    if (!isFirebaseAuthed) {
      setStatusMessage(
        t(
          'Sign in on the Login page to contribute produce to a group.',
          'ಗುಂಪಿಗೆ ಉತ್ಪನ್ನವನ್ನು ಸೇರಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    const kg = Number(joinQtyByGroup[groupId] || 500);
    setSubmitting(true);
    try {
      const resp = await authFetch(`/api/groups/${groupId}/join`, {
        method: 'POST',
        body: JSON.stringify({ contributedKg: kg }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || t('Failed to join selling group.', 'ಮಾರಾಟ ಗುಂಪಿಗೆ ಸೇರಲು ವಿಫಲವಾಗಿದೆ.'));
      await onRefresh();
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : t('Unable to join group.', 'ಗುಂಪಿಗೆ ಸೇರಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const numLocale = lang === 'kn' ? 'kn-IN' : 'en-IN';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('Collective Farmer Selling Pools', 'ರೈತರ ಸಾಮೂಹಿಕ ಮಾರಾಟ ಗುಂಪುಗಳು')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              `Pool produce across ${districts.length || 31} Karnataka districts & ${crops.length}+ crops to unlock institutional minimums and reduce per-kg freight.`,
              `ಸಂಸ್ಥೆಗಳ ಕನಿಷ್ಠ ಪ್ರಮಾಣ ತಲುಪಲು ಮತ್ತು ಪ್ರತಿ ಕೆಜಿ ಸಾಗಣೆ ವೆಚ್ಚ ಕಡಿಮೆ ಮಾಡಲು ಕರ್ನಾಟಕದ ${districts.length || 31} ಜಿಲ್ಲೆಗಳು ಮತ್ತು ${crops.length}+ ಬೆಳೆಗಳ ಉತ್ಪನ್ನವನ್ನು ಒಟ್ಟುಗೂಡಿಸಿ.`,
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>
            {showCreate
              ? t('Close Form', 'ಫಾರ್ಮ್ ಮುಚ್ಚಿ')
              : t('Create Selling Group', 'ಮಾರಾಟ ಗುಂಪು ರಚಿಸಿ')}
          </span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-center justify-between gap-3">
          <span>{statusMessage}</span>
          {!isFirebaseAuthed && (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              {t('Sign In', 'ಸೈನ್ ಇನ್')}
            </button>
          )}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateGroup}
          className="bg-white rounded-xl border border-emerald-950/10 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-emerald-950">
            {t('Start a New Selling Pool', 'ಹೊಸ ಮಾರಾಟ ಗುಂಪು ಪ್ರಾರಂಭಿಸಿ')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Group Name', 'ಗುಂಪಿನ ಹೆಸರು')}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t(
                  'e.g., Nanjangud Tomato FPO Lot',
                  'ಉದಾ., ನಂಜನಗೂಡು ಟೊಮೆಟೊ FPO ಗುಂಪು',
                )}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
              />
            </div>
            <SearchableDistrictSelect
              label={t('Karnataka District', 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆ')}
              districts={districts}
              value={district}
              onChange={(val) => setDistrict(val)}
            />
            <LocationCropSelector
              label={t('Crop (54+ Crops)', 'ಬೆಳೆ (54+ ಬೆಳೆಗಳು)')}
              district={district}
              crops={crops}
              mode="single"
              variant="dropdown"
              value={cropName}
              onChangeSingle={(val) => setCropName(val)}
            />
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Target Volume (kg)', 'ಗುರಿ ಪ್ರಮಾಣ (ಕೆಜಿ)')}
              </label>
              <input
                type="number"
                min="500"
                required
                value={targetQuantityKg}
                onChange={(e) => setTargetQuantityKg(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Group Target Price (₹/kg)', 'ಗುಂಪು ಗುರಿ ಬೆಲೆ (₹/ಕೆಜಿ)')}
              </label>
              <input
                type="number"
                step="0.5"
                required
                value={targetPricePerKg}
                onChange={(e) => setTargetPricePerKg(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Your Contribution (kg)', 'ನಿಮ್ಮ ಕೊಡುಗೆ (ಕೆಜಿ)')}
              </label>
              <input
                type="number"
                min="100"
                required
                value={initialContributionKg}
                onChange={(e) => setInitialContributionKg(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              {submitting
                ? t('Creating Pool...', 'ಗುಂಪು ರಚಿಸಲಾಗುತ್ತಿದೆ...')
                : t('Publish Selling Group', 'ಮಾರಾಟ ಗುಂಪು ಪ್ರಕಟಿಸಿ')}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-end">
        <SearchableDistrictSelect
          label={t('Filter by District', 'ಜಿಲ್ಲೆಯ ಪ್ರಕಾರ ಫಿಲ್ಟರ್ ಮಾಡಿ')}
          districts={districts}
          allowAll
          allLabel={t('All 31 Districts', 'ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು')}
          value={filterDistrict}
          onChange={(val) => setFilterDistrict(val)}
        />
        <LocationCropSelector
          label={t('Filter by Crop', 'ಬೆಳೆಯ ಪ್ರಕಾರ ಫಿಲ್ಟರ್ ಮಾಡಿ')}
          district={filterDistrict === 'All' ? undefined : filterDistrict}
          crops={crops}
          mode="single"
          variant="dropdown"
          allowAll
          allLabel={t('All Crops', 'ಎಲ್ಲಾ ಬೆಳೆಗಳು')}
          value={filterCrop}
          onChangeSingle={(val) => setFilterCrop(val)}
        />
        <div className="flex items-center justify-between text-xs text-emerald-900/75 min-h-[42px] px-1">
          <span>
            {t(
              `Showing ${filteredGroups.length} of ${groups.length} active pools`,
              `${groups.length} ಸಕ್ರಿಯ ಗುಂಪುಗಳಲ್ಲಿ ${filteredGroups.length} ತೋರಿಸಲಾಗುತ್ತಿದೆ`,
            )}
          </span>
          {(filterDistrict !== 'All' || filterCrop !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setFilterDistrict('All');
                setFilterCrop('All');
              }}
              className="font-semibold text-[#14532D] underline cursor-pointer"
            >
              {t('Reset', 'ಮರುಹೊಂದಿಸಿ')}
            </button>
          )}
        </div>
      </div>

      {/* Groups Grid */}
      {filteredGroups.length === 0 ? (
        <div className="bg-white rounded-xl border border-emerald-950/10 p-8 text-center">
          <p className="text-sm font-semibold text-emerald-950">
            {t(
              `No collective pools match ${filterCrop !== 'All' ? filterCrop : 'your filters'} in ${filterDistrict === 'All' ? 'Karnataka' : filterDistrict}.`,
              `${filterDistrict === 'All' ? 'ಕರ್ನಾಟಕದಲ್ಲಿ' : `${localizeDistrict(filterDistrict)} ಜಿಲ್ಲೆಯಲ್ಲಿ`} ${filterCrop !== 'All' ? localizeCrop(filterCrop) : 'ನಿಮ್ಮ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ'} ಯಾವುದೇ ಸಾಮೂಹಿಕ ಗುಂಪು ಕಂಡುಬಂದಿಲ್ಲ.`,
            )}
          </p>
          <p className="text-xs text-emerald-900/65 mt-1">
            {t(
              'Start a new selling group above to organize growers in this district.',
              'ಈ ಜಿಲ್ಲೆಯ ರೈತರನ್ನು ಸಂಘಟಿಸಲು ಮೇಲೆ ಹೊಸ ಮಾರಾಟ ಗುಂಪನ್ನು ಪ್ರಾರಂಭಿಸಿ.',
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredGroups.map((g) => {
            const pct = Math.min(
              100,
              Math.round((g.currentQuantityKg / Math.max(1, g.targetQuantityKg)) * 100),
            );
            const individualRate = Math.round(g.targetPricePerKg * 0.89 * 10) / 10;
            const netUpliftPer1000Kg = Math.round((g.targetPricePerKg - individualRate) * 1000 + 620);

            return (
              <div
                key={g.id}
                className="bg-white rounded-xl border border-emerald-950/10 p-6 flex flex-col justify-between space-y-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-emerald-800/80">
                        {localizeCrop(g.cropName)} · {localizeDistrict(g.district)},{' '}
                        {g.state === 'Karnataka' ? t('Karnataka', 'ಕರ್ನಾಟಕ') : g.state} · {g.status}
                      </p>
                      <h2 className="font-display text-lg font-bold text-emerald-950 mt-0.5">
                        {g.name}
                      </h2>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-lg font-bold text-[#14532D]">
                        ₹{g.targetPricePerKg}/kg
                      </p>
                      <p className="text-[11px] text-emerald-900/65">
                        {t('Group target', 'ಗುಂಪು ಗುರಿ')}
                      </p>
                    </div>
                  </div>

                  {/* Quantity Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-emerald-900">
                        {t('Pooled:', 'ಸಂಗ್ರಹಿತ:')}{' '}
                        <span className="font-mono-num font-bold">
                          {g.currentQuantityKg.toLocaleString(numLocale)} kg
                        </span>{' '}
                        / {g.targetQuantityKg.toLocaleString(numLocale)} kg
                      </span>
                      <span className="font-mono-num font-bold text-[#14532D]">{pct}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-emerald-950/10 overflow-hidden">
                      <div
                        className="h-full bg-[#16A34A] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Individual vs Collective Comparison */}
                  <div className="mt-4 grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#fafbf8] border border-emerald-950/10 text-xs">
                    <div>
                      <p className="text-emerald-900/65">
                        {t('Individual Spot Est.', 'ವೈಯಕ್ತಿಕ ಸ್ಥಳೀಯ ದರ ಅಂದಾಜು')}
                      </p>
                      <p className="font-mono-num font-bold text-emerald-950 mt-0.5">
                        ₹{individualRate}/kg
                      </p>
                    </div>
                    <div>
                      <p className="text-emerald-900/65">
                        {t('Collective Uplift (per ton)', 'ಸಾಮೂಹಿಕ ಹೆಚ್ಚುವರಿ ಲಾಭ (ಪ್ರತಿ ಟನ್)')}
                      </p>
                      <p className="font-mono-num font-bold text-[#14532D] mt-0.5">
                        +₹{netUpliftPer1000Kg.toLocaleString(numLocale)} {t('est.', 'ಅಂದಾಜು')}
                      </p>
                    </div>
                  </div>

                  {/* Members */}
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-emerald-900 mb-2 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-700" />
                      <span>
                        {t('Participating Farmers', 'ಭಾಗವಹಿಸುವ ರೈತರು')} ({g.members.length})
                      </span>
                    </p>
                    <div className="space-y-1.5">
                      {g.members.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between text-xs text-emerald-900/80 py-1 border-b border-emerald-950/5 last:border-0"
                        >
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            {m.farmerName}
                          </span>
                          <span className="font-mono-num font-semibold">
                            {m.contributedKg.toLocaleString(numLocale)} kg
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Join Group Action */}
                <div className="pt-3 border-t border-emerald-950/10 flex items-center gap-2.5">
                  <input
                    type="number"
                    min="50"
                    placeholder={t('Qty kg (e.g. 500)', 'ಪ್ರಮಾಣ ಕೆಜಿ (ಉದಾ. 500)')}
                    value={joinQtyByGroup[g.id] ?? '500'}
                    onChange={(e) =>
                      setJoinQtyByGroup((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    className="w-32 px-3 py-2 text-xs rounded-lg border border-emerald-950/15 font-mono-num"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleJoin(g.id)}
                    className="flex-1 py-2 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {t('Join Pool & Commit Produce', 'ಗುಂಪಿಗೆ ಸೇರಿ ಉತ್ಪನ್ನ ಬದ್ಧಗೊಳಿಸಿ')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

