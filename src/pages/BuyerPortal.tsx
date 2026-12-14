import { useState } from 'react';
import { CheckCircle2, MapPin, Plus, Send, Store } from 'lucide-react';
import { CropImage } from '../components/AgriculturalVisuals.tsx';
import {
  CROP_CATEGORIES,
  LocationCropSelector,
  SearchableDistrictSelect,
} from '../components/KarnatakaSelectors.tsx';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import type {
  AppPage,
  BootstrapPayload,
  CropListingItem,
  UserRecord,
} from '../types/harvest.ts';

const BUYER_CATEGORIES = CROP_CATEGORIES.filter((c) => c !== 'All');

interface BuyerPortalProps {
  view: 'buyer-dashboard' | 'buyer-requirements';
  data: BootstrapPayload;
  activeUser: UserRecord;
  isFirebaseAuthed: boolean;
  onRefresh: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
}

export function BuyerPortal({
  view,
  data,
  activeUser,
  isFirebaseAuthed,
  onRefresh,
  onNavigate,
}: BuyerPortalProps) {
  const { lang, t, localizeCrop, localizeCategory, localizeDistrict, localizeGrade } =
    useLanguage();

  const [cropName, setCropName] = useState('Tomato');
  const [category, setCategory] = useState('Vegetables');
  const [requiredQuantityKg, setRequiredQuantityKg] = useState('2000');
  const [offeredPricePerKg, setOfferedPricePerKg] = useState('36');
  const [requiredGrade, setRequiredGrade] = useState('Grade A');
  const [deliveryLocation, setDeliveryLocation] = useState('Yeshwanthpur Export Dock');
  const [district, setDistrict] = useState('Bengaluru Urban');

  const [offerListing, setOfferListing] = useState<CropListingItem | null>(null);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerQty, setOfferQty] = useState('');
  const [transportSupport, setTransportSupport] = useState(true);
  const [offerMessage, setOfferMessage] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const numLocale = lang === 'kn' ? 'kn-IN' : 'en-IN';
  const myBuyerProfile = data.buyerProfiles.find((bp) => bp.userId === activeUser.id);
  const myRequirements =
    activeUser.role === 'admin'
      ? data.buyerRequirements
      : myBuyerProfile
      ? data.buyerRequirements.filter((r) => r.buyerProfileId === myBuyerProfile.id)
      : data.buyerRequirements;
  const myOffers =
    activeUser.role === 'admin'
      ? data.offers
      : myBuyerProfile
      ? data.offers.filter((o) => o.buyerProfileId === myBuyerProfile.id)
      : data.offers;

  const handlePublishRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    if (!isFirebaseAuthed) {
      setStatusMsg(
        t(
          'Please sign in on the Login page to publish buyer requirements.',
          'ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳನ್ನು ಪ್ರಕಟಿಸಲು ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      const resp = await authFetch('/api/buyer/requirements', {
        method: 'POST',
        body: JSON.stringify({
          cropName,
          category,
          requiredQuantityKg: Number(requiredQuantityKg),
          offeredPricePerKg: Number(offeredPricePerKg),
          requiredGrade,
          deliveryLocation,
          district,
          state: activeUser.state || 'Karnataka',
        }),
      });
      const json = await resp.json();
      if (!resp.ok)
        throw new Error(
          json.error || t('Failed to publish requirement.', 'ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಲು ವಿಫಲವಾಗಿದೆ.'),
        );
      setStatusMsg(
        t(
          'Buyer crop requirement published to PostgreSQL!',
          'ಖರೀದಿದಾರರ ಬೆಳೆ ಬೇಡಿಕೆಯನ್ನು PostgreSQL ಗೆ ಪ್ರಕಟಿಸಲಾಗಿದೆ!',
        ),
      );
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : t('Unable to publish requirement.', 'ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerListing) return;
    setStatusMsg('');
    if (!isFirebaseAuthed) {
      setStatusMsg(
        t(
          'Please sign in on the Login page to send purchase offers.',
          'ಖರೀದಿ ಪ್ರಸ್ತಾಪಗಳನ್ನು ಕಳುಹಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      const resp = await authFetch('/api/buyer/offers', {
        method: 'POST',
        body: JSON.stringify({
          listingId: offerListing.id,
          offeredPricePerKg: Number(offerPrice || offerListing.expectedPricePerKg),
          quantityKg: Number(offerQty || offerListing.quantityKg),
          transportSupport,
          message: offerMessage,
        }),
      });
      const json = await resp.json();
      if (!resp.ok)
        throw new Error(
          json.error || t('Failed to send purchase offer.', 'ಖರೀದಿ ಪ್ರಸ್ತಾಪ ಕಳುಹಿಸಲು ವಿಫಲವಾಗಿದೆ.'),
        );
      setOfferListing(null);
      setStatusMsg(
        t('Purchase interest sent to farmer!', 'ರೈತರಿಗೆ ಖರೀದಿ ಆಸಕ್ತಿ ಕಳುಹಿಸಲಾಗಿದೆ!'),
      );
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : t('Unable to send offer.', 'ಪ್ರಸ್ತಾಪ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferDecision = async (offerId: number, status: 'accepted' | 'declined') => {
    if (!isFirebaseAuthed) {
      setStatusMsg(
        t(
          'Please sign in on the Login page to manage offer statuses.',
          'ಪ್ರಸ್ತಾಪ ಸ್ಥಿತಿಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    try {
      await authFetch(`/api/offers/${offerId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : t('Failed to update offer.', 'ಪ್ರಸ್ತಾಪ ನವೀಕರಿಸಲು ವಿಫಲವಾಗಿದೆ.'),
      );
    }
  };

  const formatOfferStatus = (status: string) => {
    if (status === 'accepted') return t('ACCEPTED', 'ಸ್ವೀಕರಿಸಲಾಗಿದೆ');
    if (status === 'declined') return t('DECLINED', 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ');
    if (status === 'pending') return t('PENDING', 'ಬಾಕಿ ಇದೆ');
    return status.toUpperCase();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {view === 'buyer-requirements'
              ? t('Publish & Manage Buyer Requirements', 'ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳನ್ನು ಪ್ರಕಟಿಸಿ ಮತ್ತು ನಿರ್ವಹಿಸಿ')
              : t('Buyer Procurement Dashboard', 'ಖರೀದಿದಾರರ ಸಂಗ್ರಹಣೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              'Browse verified farmer produce across all 31 Karnataka districts, publish procurement specs, and submit purchase offers.',
              'ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳ ರೈತರ ಉತ್ಪನ್ನಗಳನ್ನು ನೋಡಿ, ಖರೀದಿ ಬೇಡಿಕೆಗಳನ್ನು ಪ್ರಕಟಿಸಿ ಮತ್ತು ಖರೀದಿ ಪ್ರಸ್ತಾಪಗಳನ್ನು ಸಲ್ಲಿಸಿ.',
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('buyer-dashboard')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
              view === 'buyer-dashboard'
                ? 'bg-[#14532D] text-white border-[#14532D]'
                : 'bg-white text-emerald-950 border-emerald-950/15'
            }`}
          >
            {t('Farmer Listings', 'ರೈತರ ಪಟ್ಟಿಗಳು')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('buyer-requirements')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
              view === 'buyer-requirements'
                ? 'bg-[#14532D] text-white border-[#14532D]'
                : 'bg-white text-emerald-950 border-emerald-950/15'
            }`}
          >
            {t('Post Requirement', 'ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಿ')}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-center justify-between gap-3">
          <span>{statusMsg}</span>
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

      {view === 'buyer-requirements' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePublishRequirement}
            className="lg:col-span-5 bg-white rounded-xl border border-emerald-950/10 p-6 space-y-4 self-start"
          >
            <h2 className="font-display text-lg font-bold text-emerald-950 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>{t('Publish Crop Requirement', 'ಬೆಳೆ ಬೇಡಿಕೆಯನ್ನು ಪ್ರಕಟಿಸಿ')}</span>
            </h2>

            <div className="space-y-3">
              <SearchableDistrictSelect
                label={t('Procurement District (31)', 'ಖರೀದಿ ಜಿಲ್ಲೆ (31)')}
                districts={data.districts}
                value={district}
                onChange={(val) => setDistrict(val)}
              />

              <LocationCropSelector
                label={t('Crop (54+ Karnataka Crops)', 'ಬೆಳೆ (54+ ಕರ್ನಾಟಕ ಬೆಳೆಗಳು)')}
                district={district}
                crops={data.crops}
                mode="single"
                variant="dropdown"
                value={cropName}
                onChangeSingle={(val, cropObj) => {
                  setCropName(val);
                  if (cropObj?.category) setCategory(cropObj.category);
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Category', 'ವರ್ಗ')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
                >
                  {BUYER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {localizeCategory(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Required Grade', 'ಅಗತ್ಯವಿರುವ ದರ್ಜೆ')}
                </label>
                <select
                  value={requiredGrade}
                  onChange={(e) => setRequiredGrade(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
                >
                  <option value="Grade A+">{localizeGrade('Grade A+')}</option>
                  <option value="Grade A">{localizeGrade('Grade A')}</option>
                  <option value="Grade B">{localizeGrade('Grade B')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Required Qty (kg)', 'ಅಗತ್ಯ ಪ್ರಮಾಣ (ಕೆಜಿ)')}
                </label>
                <input
                  type="number"
                  min="100"
                  required
                  value={requiredQuantityKg}
                  onChange={(e) => setRequiredQuantityKg(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Offered Price (₹/kg)', 'ನೀಡುವ ದರ (₹/ಕೆಜಿ)')}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  required
                  value={offeredPricePerKg}
                  onChange={(e) => setOfferedPricePerKg(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Delivery Location / Yard', 'ವಿತರಣಾ ಸ್ಥಳ / ಯಾರ್ಡ್')}
              </label>
              <input
                type="text"
                required
                value={deliveryLocation}
                onChange={(e) => setDeliveryLocation(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              {submitting
                ? t('Publishing...', 'ಪ್ರಕಟಿಸಲಾಗುತ್ತಿದೆ...')
                : t('Publish Requirement', 'ಬೇಡಿಕೆ ಪ್ರಕಟಿಸಿ')}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 p-6">
            <h2 className="font-display text-lg font-bold text-emerald-950 mb-4">
              {t(
                `Your Posted Crop Requirements (${myRequirements.length})`,
                `ನಿಮ್ಮ ಪ್ರಕಟಿಸಿದ ಬೆಳೆ ಬೇಡಿಕೆಗಳು (${myRequirements.length})`,
              )}
            </h2>
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {myRequirements.length === 0 ? (
                <p className="text-xs text-emerald-900/70">
                  {t(
                    'No procurement requirements posted under your buyer profile yet. Use the form on the left to publish one.',
                    'ನಿಮ್ಮ ಖರೀದಿದಾರ ಪ್ರೊಫೈಲ್ ಅಡಿಯಲ್ಲಿ ಇನ್ನೂ ಯಾವುದೇ ಬೇಡಿಕೆಗಳನ್ನು ಪ್ರಕಟಿಸಲಾಗಿಲ್ಲ. ಎಡಭಾಗದ ಫಾರ್ಮ್ ಬಳಸಿ ಪ್ರಕಟಿಸಿ.',
                  )}
                </p>
              ) : (
                myRequirements.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-xl bg-[#fafbf8] border border-emerald-950/10 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {localizeCrop(r.cropName)} · {r.requiredQuantityKg.toLocaleString(numLocale)}{' '}
                        kg ({localizeGrade(r.requiredGrade)})
                      </p>
                      <p className="text-xs text-emerald-900/70 mt-0.5">
                        {r.companyName} · {r.deliveryLocation}, {localizeDistrict(r.district)}
                        {r.isSimulated ? ` · ${t('Simulated', 'ಮಾದರಿ')}` : ''}
                      </p>
                    </div>
                    <p className="font-mono-num text-base font-bold text-[#14532D] shrink-0">
                      ₹{r.offeredPricePerKg}/kg
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Farmer Produce Feed for Buyers */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {data.listings.map((l) => (
              <div
                key={l.id}
                className="bg-white rounded-xl border border-emerald-950/10 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <CropImage
                    src={l.imageUrls?.[0]}
                    alt={l.cropName}
                    cropName={l.cropName}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-emerald-800/80">
                          {localizeGrade(l.qualityGrade)} · {l.farmerName}
                        </p>
                        <h3 className="font-display text-lg font-bold text-emerald-950">
                          {localizeCrop(l.cropName)}
                        </h3>
                      </div>
                      <p className="font-mono-num text-base font-bold text-[#14532D]">
                        ₹{l.expectedPricePerKg}/kg
                      </p>
                    </div>
                    <p className="text-xs text-emerald-900/75 mt-2 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                      <span>
                        {l.taluk ? `${l.taluk}, ` : ''}
                        {localizeDistrict(l.district)},{' '}
                        {l.state === 'Karnataka' ? t('Karnataka', 'ಕರ್ನಾಟಕ') : l.state} ·{' '}
                        {l.quantityKg.toLocaleString(numLocale)} kg
                      </span>
                    </p>
                    {l.aiObservations && (
                      <p className="text-xs text-emerald-900/70 mt-2.5 pt-2.5 border-t border-emerald-950/10">
                        {l.aiObservations}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setOfferListing(l);
                      setOfferPrice(String(l.expectedPricePerKg + 2));
                      setOfferQty(String(l.quantityKg));
                    }}
                    className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>{t('Express Purchase Interest', 'ಖರೀದಿ ಆಸಕ್ತಿ ತಿಳಿಸಿ')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Inline Offer Composer */}
          {offerListing && (
            <form
              onSubmit={handleSendOffer}
              className="bg-white rounded-xl border border-emerald-950/15 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-emerald-950">
                  {t(
                    `Send Purchase Offer for ${offerListing.cropName} (${offerListing.farmerName})`,
                    `${localizeCrop(offerListing.cropName)} (${offerListing.farmerName}) ಗಾಗಿ ಖರೀದಿ ಪ್ರಸ್ತಾಪ ಕಳುಹಿಸಿ`,
                  )}
                </h2>
                <button
                  type="button"
                  onClick={() => setOfferListing(null)}
                  className="text-xs text-emerald-900/70 hover:text-emerald-950 cursor-pointer"
                >
                  {t('Cancel', 'ರದ್ದುಮಾಡಿ')}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    {t('Offered Price (₹/kg)', 'ನೀಡುವ ದರ (₹/ಕೆಜಿ)')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    {t('Quantity (kg)', 'ಪ್ರಮಾಣ (ಕೆಜಿ)')}
                  </label>
                  <input
                    type="number"
                    min="50"
                    required
                    value={offerQty}
                    onChange={(e) => setOfferQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                  />
                </div>
                <label className="flex items-center gap-2 pt-5 text-xs font-medium text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transportSupport}
                    onChange={(e) => setTransportSupport(e.target.checked)}
                    className="accent-[#14532D]"
                  />
                  <span>
                    {t('Buyer arranges farm-gate pickup', 'ಖರೀದಿದಾರರು ತೋಟದಿಂದ ಪಿಕಪ್ ವ್ಯವಸ್ಥೆ ಮಾಡುತ್ತಾರೆ')}
                  </span>
                </label>
              </div>
              <input
                type="text"
                value={offerMessage}
                onChange={(e) => setOfferMessage(e.target.value)}
                placeholder={t(
                  'Optional pickup schedule or payment settlement note...',
                  'ಐಚ್ಛಿಕ ಪಿಕಪ್ ವೇಳಾಪಟ್ಟಿ ಅಥವಾ ಪಾವತಿ ಟಿಪ್ಪಣಿ...',
                )}
                className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? t('Sending...', 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...')
                    : t('Submit Purchase Offer', 'ಖರೀದಿ ಪ್ರಸ್ತಾಪ ಸಲ್ಲಿಸಿ')}
                </span>
              </button>
            </form>
          )}

          {/* Purchase Requests Ledger */}
          <div className="bg-white rounded-xl border border-emerald-950/10 p-6">
            <h2 className="font-display text-base font-bold text-emerald-950 mb-4">
              {t(
                `Your Sent Purchase Offers (${myOffers.length})`,
                `ನೀವು ಕಳುಹಿಸಿದ ಖರೀದಿ ಪ್ರಸ್ತಾಪಗಳು (${myOffers.length})`,
              )}
            </h2>
            <div className="space-y-3">
              {myOffers.length === 0 ? (
                <p className="text-xs text-emerald-900/70">
                  {t(
                    'No purchase offers submitted yet. Click "Express Purchase Interest" on any farmer crop above.',
                    'ಇನ್ನೂ ಯಾವುದೇ ಖರೀದಿ ಪ್ರಸ್ತಾಪಗಳನ್ನು ಸಲ್ಲಿಸಲಾಗಿಲ್ಲ. ಮೇಲಿನ ಯಾವುದೇ ರೈತರ ಬೆಳೆಯ ಮೇಲೆ "ಖರೀದಿ ಆಸಕ್ತಿ ತಿಳಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.',
                  )}
                </p>
              ) : (
                myOffers.map((o) => {
                  const canDecide = o.farmerUserId === activeUser.id || activeUser.role === 'admin';
                  return (
                    <div
                      key={o.id}
                      className="p-4 rounded-lg bg-[#fafbf8] border border-emerald-950/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-emerald-950">
                          {o.buyerName} · {localizeCrop(o.cropName)} (
                          {o.quantityKg.toLocaleString(numLocale)} kg)
                        </p>
                        <p className="text-xs text-emerald-900/75 mt-0.5">{o.message}</p>
                        <p className="text-[11px] text-emerald-800/75 mt-1">
                          {t('Status:', 'ಸ್ಥಿತಿ:')} <strong>{formatOfferStatus(o.status)}</strong> ·{' '}
                          {o.isSimulated
                            ? t('Simulated Offer', 'ಮಾದರಿ ಪ್ರಸ್ತಾಪ')
                            : t('Submitted Offer', 'ಸಲ್ಲಿಸಿದ ಪ್ರಸ್ತಾಪ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono-num text-sm font-bold text-[#14532D]">
                          ₹{o.offeredPricePerKg}/kg
                        </span>
                        {o.status === 'pending' && canDecide ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOfferDecision(o.id, 'accepted')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-md cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('Accept', 'ಒಪ್ಪಿಕೊಳ್ಳಿ')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOfferDecision(o.id, 'declined')}
                              className="px-2.5 py-1.5 bg-white border border-emerald-950/15 text-xs font-semibold text-emerald-950 rounded-md cursor-pointer"
                            >
                              {t('Decline', 'ತಿರಸ್ಕರಿಸಿ')}
                            </button>
                          </>
                        ) : (
                          <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900">
                            {formatOfferStatus(o.status)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

