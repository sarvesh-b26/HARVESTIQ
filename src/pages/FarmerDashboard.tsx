import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Bell,
  Camera,
  MapPin,
  Mic,
  Plus,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GENERATED_ASSETS } from '../components/AgriculturalVisuals.tsx';
import { SearchableDistrictSelect, TalukSelect } from '../components/KarnatakaSelectors.tsx';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import type {
  AppPage,
  BootstrapPayload,
  KarnatakaDistrictItem,
  UserRecord,
} from '../types/harvest.ts';

interface FarmerDashboardProps {
  data: BootstrapPayload;
  activeUser: UserRecord;
  isFirebaseAuthed?: boolean;
  onRefresh?: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
  onSelectListingForMatch: (listingId: number) => void;
}

export function FarmerDashboard({
  data,
  activeUser,
  isFirebaseAuthed,
  onRefresh,
  onNavigate,
  onSelectListingForMatch,
}: FarmerDashboardProps) {
  const { lang, t, localizeCrop, localizeDistrict, localizeDivision } = useLanguage();
  const [selectedDistrict, setSelectedDistrict] = useState(activeUser.district || 'Mysuru');
  const [selectedTaluk, setSelectedTaluk] = useState(activeUser.taluk || '');
  const [offerMsg, setOfferMsg] = useState('');

  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t('Good Morning, Farmer!', 'ಶುಭೋದಯ, ರೈತರೇ!')
      : hour < 17
      ? t('Good Afternoon, Farmer!', 'ಶುಭ ಮಧ್ಯಾಹ್ನ, ರೈತರೇ!')
      : t('Good Evening, Farmer!', 'ಶುಭ ಸಂಜೆ, ರೈತರೇ!');
  const formattedDate = new Date().toLocaleDateString(lang === 'kn' ? 'kn-IN' : 'en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const displayListings = data.listings.filter((l) => l.farmerUserId === activeUser.id);
  const myListingIds = new Set(displayListings.map((l) => l.id));
  const farmerOffers = data.offers.filter(
    (o) => o.farmerUserId === activeUser.id || myListingIds.has(o.listingId),
  );
  const primaryListing = displayListings[0];

  const handleOfferDecision = async (offerId: number, status: 'accepted' | 'declined') => {
    setOfferMsg('');
    if (!isFirebaseAuthed) {
      setOfferMsg(
        t(
          'Sign in on the Login page to accept or decline incoming buyer offers.',
          'ಬರುವ ಖರೀದಿದಾರರ ಪ್ರಸ್ತಾಪಗಳನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಲು ಅಥವಾ ತಿರಸ್ಕರಿಸಲು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }
    try {
      const resp = await authFetch(`/api/offers/${offerId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || t('Failed to update offer.', 'ಪ್ರಸ್ತಾಪ ನವೀಕರಿಸಲು ವಿಫಲವಾಗಿದೆ.'));
      if (onRefresh) await onRefresh();
    } catch (err) {
      setOfferMsg(err instanceof Error ? err.message : t('Unable to update offer.', 'ಪ್ರಸ್ತಾಪ ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    }
  };

  const districtObj = data.districts.find(
    (d) => d.name.toLowerCase() === selectedDistrict.toLowerCase(),
  );
  const districtCropsList = districtObj?.primaryCrops ?? [];

  // Aggregate latest price per crop
  const latestByCrop = new Map<string, { price: number; demand: number }>();
  for (const p of data.marketPrices) {
    if (!latestByCrop.has(p.cropName)) {
      latestByCrop.set(p.cropName, { price: p.pricePerKg, demand: p.demandIndex });
    }
  }

  // Compare regional crops for the selected Karnataka district first, falling back to top catalog crops
  const comparisonSource =
    districtCropsList.length > 0
      ? districtCropsList
          .slice(0, 7)
          .map((dc) => data.crops.find((c) => c.name === dc.name))
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
      : data.crops.slice(0, 7);

  const cropComparisonData = comparisonSource.map((c) => {
    const latest = latestByCrop.get(c.name);
    return {
      crop: localizeCrop(c.name),
      mandiPrice: latest?.price ?? c.baseMspInr,
      msp: c.baseMspInr,
      demand: latest?.demand ?? 78,
    };
  });

  // Historical 14-day trend for primary crop or top district crop
  const focusCrop = primaryListing?.cropName ?? districtCropsList[0]?.name ?? 'Tomato';
  const focusCropDisplay = localizeCrop(focusCrop);
  const trendMap = new Map<string, { sum: number; count: number }>();
  for (const p of data.marketPrices) {
    if (p.cropName === focusCrop) {
      const prev = trendMap.get(p.recordedDate) ?? { sum: 0, count: 0 };
      trendMap.set(p.recordedDate, { sum: prev.sum + p.pricePerKg, count: prev.count + 1 });
    }
  }
  const historicalTrendData = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, agg]) => ({
      date: date.slice(5),
      price: Math.round((agg.sum / agg.count) * 100) / 100,
    }));

  // Profit comparison across top buyer matches for primary crop
  const matchingReqs = data.buyerRequirements.filter(
    (r) => r.cropName.toLowerCase() === focusCrop.toLowerCase(),
  );
  const qty = primaryListing?.quantityKg ?? 1000;
  const profitComparisonData = (matchingReqs.length > 0 ? matchingReqs : data.buyerRequirements)
    .slice(0, 4)
    .map((r) => {
      const gross = Math.round(Math.min(qty, r.requiredQuantityKg) * r.offeredPricePerKg);
      const freight = Math.round(650 + 85 * 14);
      const net = gross - freight;
      return {
        buyer: r.companyName.split(' ').slice(0, 2).join(' '),
        gross,
        freight,
        net,
      };
    });

  const bestReq = [...(matchingReqs.length > 0 ? matchingReqs : data.buyerRequirements)].sort(
    (a, b) => b.offeredPricePerKg - a.offeredPricePerKg,
  )[0];
  const currentMandiPrice = latestByCrop.get(focusCrop)?.price ?? primaryListing?.expectedPricePerKg ?? 29.5;
  const bestSellingPrice = bestReq?.offeredPricePerKg ?? currentMandiPrice + 4.5;
  const estTransportCost = 2480;
  const expectedNetIncome = Math.round(qty * bestSellingPrice - estTransportCost - qty * bestSellingPrice * 0.015);
  const kgUnit = t('kg', 'ಕೆಜಿ');

  const stats = [
    {
      label: t(`Current Market Price (${focusCropDisplay})`, `ಪ್ರಸ್ತುತ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ (${focusCropDisplay})`),
      value: `₹${currentMandiPrice.toFixed(2)}/${kgUnit}`,
      sub: t('Sample mandi avg', 'ಮಾದರಿ ಮಂಡಿ ಸರಾಸರಿ'),
    },
    {
      label: t('Best Available Buyer Offer', 'ಉತ್ತಮ ಲಭ್ಯ ಖರೀದಿದಾರರ ದರ'),
      value: `₹${bestSellingPrice.toFixed(2)}/${kgUnit}`,
      sub: bestReq?.companyName ?? t('Simulated offer', 'ಮಾದರಿ ಪ್ರಸ್ತಾವನೆ'),
    },
    {
      label: t('Karnataka Crops Tracked', 'ಕರ್ನಾಟಕದ ಬೆಳೆಗಳು'),
      value: `${data.crops.length}`,
      sub: t(
        `${districtCropsList.length || 8} grown in ${selectedDistrict}`,
        `${localizeDistrict(selectedDistrict)} ಜಿಲ್ಲೆಯಲ್ಲಿ ${districtCropsList.length || 8} ಬೆಳೆಗಳು`,
      ),
    },
    {
      label: t('Est. Transportation Cost', 'ಅಂದಾಜು ಸಾಗಾಣಿಕೆ ವೆಚ್ಚ'),
      value: `₹${estTransportCost.toLocaleString('en-IN')}`,
      sub: t('Based on road distance', 'ರಸ್ತೆ ದೂರದ ಆಧಾರದ ಮೇಲೆ'),
    },
    {
      label: t('Expected Net Income', 'ನಿರೀಕ್ಷಿತ ನಿವ್ವಳ ಆದಾಯ'),
      value: `₹${expectedNetIncome.toLocaleString('en-IN')}`,
      sub: t(`For ${qty} kg ${focusCropDisplay}`, `${qty} ಕೆಜಿ ${focusCropDisplay} ಬೆಳೆಗೆ`),
    },
    {
      label: t('Active Crop Listings', 'ಸಕ್ರಿಯ ಬೆಳೆ ಪಟ್ಟಿಗಳು'),
      value: `${displayListings.length}`,
      sub: t('Ready for buyer bids', 'ಖರೀದಿದಾರರ ಬಿಡ್‌ಗಳಿಗೆ ಸಿದ್ಧ'),
    },
  ];

  const handleDistrictSwitch = (nextDist: string, distObj?: KarnatakaDistrictItem) => {
    setSelectedDistrict(nextDist);
    const defaultTaluk =
      distObj?.taluks.find((tlk) => tlk.isDistrictHq)?.name ??
      distObj?.taluks[0]?.name ??
      '';
    setSelectedTaluk(defaultTaluk);
  };

  return (
    <div className="space-y-6">
      {/* Welcome Agricultural Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative rounded-2xl overflow-hidden border border-emerald-950/10 bg-[#14532D] text-white"
      >
        <img
          src={GENERATED_ASSETS.heroValley}
          alt={t('Farm valley panorama', 'ಕೃಷಿ ಕಣಿವೆ ದೃಶ್ಯ')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-gradient-to-r from-[#0e3c20]/90 via-[#14532D]/75 to-transparent">
          <div>
            <p className="text-xs font-semibold text-amber-300 mb-1.5">{formattedDate}</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {greeting}
            </h1>
            <p className="text-sm text-emerald-100/90 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-white">{activeUser.name}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-300" />
                {activeUser.taluk ? `${activeUser.taluk}, ` : ''}
                {localizeDistrict(activeUser.district)}, {activeUser.state}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('add-crop')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Add Crop', 'ಬೆಳೆ ಸೇರಿಸಿ')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('add-crop')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{t('Crop Camera AI', 'ಬೆಳೆ ಕ್ಯಾಮೆರಾ AI')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('agrivoice')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>{t('AgriVoice', 'ಅಗ್ರಿವಾಯ್ಸ್')}</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Regional Karnataka Explorer Bar */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-emerald-950">
              {t(
                `Regional Crop & Market Snapshot (${selectedDistrict}${selectedTaluk ? ` · ${selectedTaluk}` : ''})`,
                `ಪ್ರಾದೇಶಿಕ ಬೆಳೆ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಚಿತ್ರಣ (${localizeDistrict(selectedDistrict)}${selectedTaluk ? ` · ${selectedTaluk}` : ''})`,
              )}
            </h2>
            <p className="text-xs text-emerald-900/65 mt-0.5">
              {districtObj
                ? t(
                    `${districtObj.division} Division · ${districtObj.agroClimaticZone} · ${districtObj.taluks.length} taluks`,
                    `${localizeDivision(districtObj.division)} ವಿಭಾಗ · ${districtObj.agroClimaticZone} · ${districtObj.taluks.length} ತಾಲೂಕುಗಳು`,
                  )
                : t(
                    'Select any of Karnataka’s 31 districts and taluks to preview regional crops & sample mandi benchmarks.',
                    'ಪ್ರಾದೇಶಿಕ ಬೆಳೆಗಳು ಮತ್ತು ಮಂಡಿ ಬೆಲೆಗಳನ್ನು ನೋಡಲು ಕರ್ನಾಟಕದ 31 ಜಿಲ್ಲೆಗಳಲ್ಲಿ ಒಂದನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
                  )}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-[440px]">
            <SearchableDistrictSelect
              districts={data.districts}
              value={selectedDistrict}
              onChange={handleDistrictSwitch}
            />
            <TalukSelect
              district={selectedDistrict}
              districts={data.districts}
              value={selectedTaluk}
              onChange={setSelectedTaluk}
            />
          </div>
        </div>

        {districtCropsList.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-950/10">
            {districtCropsList.map((dc) => {
              const live = latestByCrop.get(dc.name);
              return (
                <button
                  key={dc.cropId}
                  type="button"
                  onClick={() => onNavigate('price-prediction')}
                  className="px-3 py-1.5 rounded-lg bg-[#fafbf8] hover:bg-emerald-50 border border-emerald-950/10 text-xs text-emerald-950 flex items-center gap-2 cursor-pointer"
                >
                  <span className="font-semibold">{localizeCrop(dc.name)}</span>
                  {live && (
                    <span className="font-mono-num text-emerald-800">
                      ₹{live.price.toFixed(1)}/{kgUnit}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-emerald-950/10 p-4 flex flex-col justify-between"
          >
            <p className="text-xs font-medium text-emerald-900/65 leading-snug">{s.label}</p>
            <p className="font-mono-num text-xl font-bold text-emerald-950 mt-2">{s.value}</p>
            <p className="text-[11px] text-emerald-800/70 mt-1 truncate">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row 1: Historical Price Trends + Crop Price Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-emerald-950">
                {t(`14-Day Mandi Price Trend (${focusCropDisplay})`, `14-ದಿನಗಳ ಮಂಡಿ ಬೆಲೆ ಪ್ರವೃತ್ತಿ (${focusCropDisplay})`)}
              </h2>
              <p className="text-xs text-emerald-900/65">
                {t(
                  'Sample historical dataset · ₹ per kg across regional APMC yards',
                  'ಮಾದರಿ ಐತಿಹಾಸಿಕ ದತ್ತಾಂಶ · ಪ್ರಾದೇಶಿಕ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಪ್ರತಿ ಕೆಜಿಗೆ ₹',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('price-prediction')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{t('ML Forecast', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆ')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={historicalTrendData}>
                <defs>
                  <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#335241' }} />
                <YAxis tick={{ fontSize: 11, fill: '#335241' }} domain={['auto', 'auto']} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="price"
                  name={t('Avg Mandi Price (₹/kg)', 'ಸರಾಸರಿ ಮಂಡಿ ಬೆಲೆ (₹/ಕೆಜಿ)')}
                  stroke="#14532D"
                  strokeWidth={2.5}
                  fill="url(#priceFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-display text-lg font-bold text-emerald-950">
              {t(`${selectedDistrict} Crop Prices vs MSP`, `${localizeDistrict(selectedDistrict)} ಬೆಳೆ ಬೆಲೆ ಮತ್ತು ಕನಿಷ್ಠ ಬೆಂಬಲ ಬೆಲೆ`)}
            </h2>
            <p className="text-xs text-emerald-900/65">
              {t(
                'Latest sample mandi rate compared against baseline MSP (₹/kg)',
                'ಕನಿಷ್ಠ ಬೆಂಬಲ ಬೆಲೆಯೊಂದಿಗೆ ಇತ್ತೀಚಿನ ಮಂಡಿ ದರದ ಹೋಲಿಕೆ (₹/ಕೆಜಿ)',
              )}
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cropComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                <XAxis dataKey="crop" tick={{ fontSize: 10, fill: '#335241' }} />
                <YAxis tick={{ fontSize: 11, fill: '#335241' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="mandiPrice" name={t('Mandi (₹/kg)', 'ಮಂಡಿ (₹/ಕೆಜಿ)')} fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="msp" name={t('Ref MSP (₹/kg)', 'ಮೂಲ ಎಂಎಸ್‌ಪಿ (₹/ಕೆಜಿ)')} fill="#EAB308" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Profit Comparison + Buyer Demand */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-emerald-950">
                {t('Estimated Profit Comparison by Buyer', 'ಖರೀದಿದಾರರ ಪ್ರಕಾರ ಅಂದಾಜು ಲಾಭ ಹೋಲಿಕೆ')}
              </h2>
              <p className="text-xs text-emerald-900/65">
                {t(
                  'Gross selling value vs freight deduction vs estimated net return (₹)',
                  'ಒಟ್ಟು ಮಾರಾಟ ಮೌಲ್ಯ, ಸಾಗಾಣಿಕೆ ಕಡಿತ ಮತ್ತು ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ (₹)',
                )}
              </p>
            </div>
            {primaryListing && (
              <button
                type="button"
                onClick={() => onSelectListingForMatch(primaryListing.id)}
                className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer whitespace-nowrap shrink-0"
              >
                {t('Full Breakdown', 'ಪೂರ್ಣ ವಿವರ')}
              </button>
            )}
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={profitComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                <XAxis dataKey="buyer" tick={{ fontSize: 11, fill: '#335241' }} />
                <YAxis tick={{ fontSize: 11, fill: '#335241' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="gross" name={t('Gross Revenue (₹)', 'ಒಟ್ಟು ಆದಾಯ (₹)')} fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="net" name={t('Est. Net Return (₹)', 'ನಿವ್ವಳ ಆದಾಯ (₹)')} fill="#14532D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-display text-lg font-bold text-emerald-950">
              {t(`Buyer Demand Index (${selectedDistrict})`, `ಖರೀದಿದಾರರ ಬೇಡಿಕೆ ಸೂಚ್ಯಂಕ (${localizeDistrict(selectedDistrict)})`)}
            </h2>
            <p className="text-xs text-emerald-900/65">
              {t(
                'Relative procurement intensity across district crops (0–100 scale)',
                'ಜಿಲ್ಲೆಯ ಬೆಳೆಗಳಲ್ಲಿ ಖರೀದಿ ಬೇಡಿಕೆಯ ಮಟ್ಟ (0–100 ಅಳತೆ)',
              )}
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cropComparisonData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#335241' }} />
                <YAxis type="category" dataKey="crop" width={88} tick={{ fontSize: 11, fill: '#335241' }} />
                <Tooltip />
                <Bar dataKey="demand" name={t('Demand Index', 'ಬೇಡಿಕೆ ಸೂಚ್ಯಂಕ')} fill="#0284C7" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Widgets Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recommended Destination & Best Buyer */}
        <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-emerald-950">
                {t('Recommended Selling Destination', 'ಶಿಫಾರಸು ಮಾಡಿದ ಮಾರಾಟ ಕೇಂದ್ರ')}
              </h3>
              <Truck className="w-4 h-4 text-emerald-700" />
            </div>
            {bestReq ? (
              <div className="space-y-2.5">
                <p className="text-base font-bold text-emerald-900">{bestReq.companyName}</p>
                <p className="text-xs text-emerald-900/70">
                  {bestReq.deliveryLocation} · {bestReq.buyerType} · {t('Simulated Buyer', 'ಮಾದರಿ ಖರೀದಿದಾರ')}
                </p>
                <div className="pt-2 border-t border-emerald-950/10 flex items-center justify-between text-sm">
                  <span className="text-emerald-900/70">{t('Offered Price', 'ನೀಡುವ ದರ')}</span>
                  <span className="font-mono-num font-bold text-emerald-950">
                    ₹{bestReq.offeredPricePerKg}/{kgUnit}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-emerald-900/70">{t('Required Lot', 'ಅಗತ್ಯವಿರುವ ಪ್ರಮಾಣ')}</span>
                  <span className="font-mono-num font-semibold text-emerald-950">
                    {bestReq.requiredQuantityKg.toLocaleString('en-IN')} {kgUnit}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-emerald-900/65">
                {t('Add a crop listing to compute buyer matches.', 'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ ನೋಡಲು ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ಸೇರಿಸಿ.')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('buyer-matching')}
            className="mt-5 w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {t('Compare All Buyer Offers', 'ಎಲ್ಲಾ ಖರೀದಿದಾರರ ದರ ಹೋಲಿಸಿ')}
          </button>
        </div>

        {/* Notifications & Market Updates */}
        <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-bold text-emerald-950">
              {t('Recent Alerts & Market Updates', 'ಇತ್ತೀಚಿನ ಸೂಚನೆಗಳು ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
            >
              {t('View All', 'ಎಲ್ಲಾ ನೋಡಿ')}
            </button>
          </div>
          <div className="divide-y divide-emerald-950/10">
            {data.notifications.slice(0, 3).map((n) => (
              <div key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start gap-2.5">
                  <Bell className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-950">{n.title}</p>
                    <p className="text-xs text-emerald-900/70 mt-0.5 line-clamp-2">{n.message}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions & Collective Pool Activity */}
        <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-emerald-950 mb-3">
              {t('Recent Platform Activity & Quick Actions', 'ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ ಮತ್ತು ತ್ವರಿತ ಕ್ರಿಯೆಗಳು')}
            </h3>
            <div className="space-y-2.5 text-xs text-emerald-900/80 mb-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  {t(
                    `${data.sellingGroups[0]?.name ?? 'Cauvery Pool'} reached ${Math.round(((data.sellingGroups[0]?.currentQuantityKg ?? 3450) / Math.max(1, data.sellingGroups[0]?.targetQuantityKg ?? 5000)) * 100)}% of target volume.`,
                    `${data.sellingGroups[0]?.name ?? 'ಕಾವೇರಿ ಗುಂಪು'} ಗುರಿ ಪ್ರಮಾಣದ ${Math.round(((data.sellingGroups[0]?.currentQuantityKg ?? 3450) / Math.max(1, data.sellingGroups[0]?.targetQuantityKg ?? 5000)) * 100)}% ತಲುಪಿದೆ.`,
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {t(
                    'AgriBot & AgriVoice connected to live PostgreSQL market dataset.',
                    'ಅಗ್ರಿಬಾಟ್ ಮತ್ತು ಅಗ್ರಿವಾಯ್ಸ್ ನೇರ ಮಾರುಕಟ್ಟೆ ದತ್ತಸಂಚಯಕ್ಕೆ ಸಂಪರ್ಕಗೊಂಡಿವೆ.',
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-700 shrink-0" />
                <span>
                  {t(
                    `${farmerOffers.length} buyer purchase offers received on your crops.`,
                    `ನಿಮ್ಮ ಬೆಳೆಗಳಿಗೆ ${farmerOffers.length} ಖರೀದಿದಾರರ ಪ್ರಸ್ತಾವನೆಗಳು ಬಂದಿವೆ.`,
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('agribot')}
              className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-950/10 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {t('Ask AgriBot', 'ಅಗ್ರಿಬಾಟ್ ಕೇಳಿ')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('collective-selling')}
              className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-950/10 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {t('Join Selling Pool', 'ಮಾರಾಟ ಗುಂಪು ಸೇರಿ')}
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Buyer Offers on Farmer's Listings */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-emerald-950">
              {t(
                `Incoming Buyer Offers for Your Harvest (${farmerOffers.length})`,
                `ನಿಮ್ಮ ಬೆಳೆಗಳಿಗೆ ಬಂದ ಖರೀದಿದಾರರ ಪ್ರಸ್ತಾಪಗಳು (${farmerOffers.length})`,
              )}
            </h2>
            <p className="text-xs text-emerald-900/65">
              {t(
                'Only offers sent to your farm listings are shown here.',
                'ನಿಮ್ಮ ಜಮೀನಿನ ಬೆಳೆ ಪಟ್ಟಿಗಳಿಗೆ ಬಂದ ಪ್ರಸ್ತಾಪಗಳನ್ನು ಮಾತ್ರ ಇಲ್ಲಿ ತೋರಿಸಲಾಗಿದೆ.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('crops')}
            className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer shrink-0"
          >
            {t('Manage My Crops', 'ನನ್ನ ಬೆಳೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ')}
          </button>
        </div>

        {offerMsg && (
          <div className="mb-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {offerMsg}
          </div>
        )}

        {farmerOffers.length === 0 ? (
          <p className="text-xs text-emerald-900/70">
            {t(
              'No direct buyer purchase offers yet. List a harvest lot or run Buyer Matching to connect with buyers.',
              'ಇನ್ನೂ ನೇರ ಖರೀದಿ ಪ್ರಸ್ತಾಪಗಳಿಲ್ಲ. ಖರೀದಿದಾರರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಲು ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ಸೇರಿಸಿ.',
            )}
          </p>
        ) : (
          <div className="space-y-3">
            {farmerOffers.map((o) => (
              <div
                key={o.id}
                className="p-4 rounded-lg bg-[#fafbf8] border border-emerald-950/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-emerald-950">
                    {o.buyerName} · {localizeCrop(o.cropName)} ({o.quantityKg.toLocaleString('en-IN')} {kgUnit})
                  </p>
                  <p className="text-xs text-emerald-900/75 mt-0.5">{o.message}</p>
                  <p className="text-[11px] text-emerald-800/75 mt-1">
                    {t('Status:', 'ಸ್ಥಿತಿ:')} <strong className="uppercase">{o.status}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-sm font-bold text-[#14532D]">
                    ₹{o.offeredPricePerKg}/{kgUnit}
                  </span>
                  {o.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOfferDecision(o.id, 'accepted')}
                        className="px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-md cursor-pointer"
                      >
                        {t('Accept', 'ಒಪ್ಪಿಕೊಳ್ಳಿ')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOfferDecision(o.id, 'declined')}
                        className="px-3 py-1.5 bg-white border border-emerald-950/15 text-xs font-semibold text-emerald-950 rounded-md cursor-pointer"
                      >
                        {t('Decline', 'ತಿರಸ್ಕರಿಸಿ')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
