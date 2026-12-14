import { useEffect, useState } from 'react';
import { Award, Calculator, MapPin, Navigation, Tag, Truck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../lib/i18n.tsx';
import type {
  BuyerMatchResult,
  CropCatalogItem,
  CropListingItem,
  KarnatakaDistrictItem,
} from '../types/harvest.ts';
import { LocationCropSelector, SearchableDistrictSelect } from '../components/KarnatakaSelectors.tsx';

interface BuyerMatchingPageProps {
  listings: CropListingItem[];
  crops: CropCatalogItem[];
  districts: KarnatakaDistrictItem[];
  initialListingId: number | null;
}

export function BuyerMatchingPage({
  listings,
  crops,
  districts,
  initialListingId,
}: BuyerMatchingPageProps) {
  const { t, localizeCrop, localizeDistrict } = useLanguage();
  const defaultListing =
    listings.find((l) => l.id === initialListingId) ?? listings[0] ?? null;

  const [selectedListingId, setSelectedListingId] = useState<string>(
    defaultListing ? String(defaultListing.id) : 'custom',
  );
  const [cropName, setCropName] = useState(defaultListing?.cropName ?? 'Tomato');
  const [quantityKg, setQuantityKg] = useState(String(defaultListing?.quantityKg ?? 1200));
  const [qualityGrade, setQualityGrade] = useState(defaultListing?.qualityGrade ?? 'Grade A+');
  const [expectedPricePerKg, setExpectedPricePerKg] = useState(
    String(defaultListing?.expectedPricePerKg ?? 30),
  );
  const [district, setDistrict] = useState(defaultListing?.district ?? 'Mysuru');

  const [matches, setMatches] = useState<BuyerMatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runMatching = async (params?: {
    cropName: string;
    quantityKg: number;
    qualityGrade: string;
    expectedPricePerKg: number;
    district: string;
  }) => {
    setError('');
    setLoading(true);
    const p = params ?? {
      cropName,
      quantityKg: Number(quantityKg) || 1000,
      qualityGrade,
      expectedPricePerKg: Number(expectedPricePerKg) || 30,
      district,
    };
    const matchedDistrict = districts.find(
      (d) => d.name.toLowerCase() === p.district.toLowerCase(),
    );
    const coords = matchedDistrict
      ? { lat: matchedDistrict.latitude, lon: matchedDistrict.longitude }
      : { lat: 12.2958, lon: 76.6394 };

    try {
      const resp = await fetch('/api/matches/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cropName: p.cropName,
          quantityKg: p.quantityKg,
          qualityGrade: p.qualityGrade,
          expectedPricePerKg: p.expectedPricePerKg,
          district: p.district,
          latitude: coords.lat,
          longitude: coords.lon,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || t('Failed to compute buyer matches.', 'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ ಲೆಕ್ಕಹಾಕಲು ವಿಫಲವಾಗಿದೆ.'));
      setMatches(data.matches ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Unable to evaluate buyer matches.', 'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆಯನ್ನು ಮೌಲ್ಯಮಾಪನ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (defaultListing) {
      setSelectedListingId(String(defaultListing.id));
      setCropName(defaultListing.cropName);
      setQuantityKg(String(defaultListing.quantityKg));
      setQualityGrade(defaultListing.qualityGrade);
      setExpectedPricePerKg(String(defaultListing.expectedPricePerKg));
      setDistrict(defaultListing.district);
      runMatching({
        cropName: defaultListing.cropName,
        quantityKg: defaultListing.quantityKg,
        qualityGrade: defaultListing.qualityGrade,
        expectedPricePerKg: defaultListing.expectedPricePerKg,
        district: defaultListing.district,
      });
    } else {
      runMatching();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialListingId]);

  const handleListingSelect = (val: string) => {
    setSelectedListingId(val);
    if (val === 'custom') return;
    const found = listings.find((l) => String(l.id) === val);
    if (found) {
      setCropName(found.cropName);
      setQuantityKg(String(found.quantityKg));
      setQualityGrade(found.qualityGrade);
      setExpectedPricePerKg(String(found.expectedPricePerKg));
      setDistrict(found.district);
      runMatching({
        cropName: found.cropName,
        quantityKg: found.quantityKg,
        qualityGrade: found.qualityGrade,
        expectedPricePerKg: found.expectedPricePerKg,
        district: found.district,
      });
    }
  };

  const bestNetBuyer = matches.find((m) => m.categories.includes('best_net_return')) ?? matches[0];
  const closestBuyer = matches.find((m) => m.categories.includes('closest_buyer')) ?? matches[0];
  const bestPriceBuyer = matches.find((m) => m.categories.includes('best_price_offer')) ?? matches[0];

  const chartData = matches.slice(0, 5).map((m) => ({
    buyer: m.companyName.split(' ').slice(0, 2).join(' '),
    gross: m.grossRevenueInr,
    transport: m.transportCostInr + m.handlingCostInr,
    netReturn: m.netReturnInr,
  }));

  const kgUnit = t('kg', 'ಕೆಜಿ');
  const kmUnit = t('km', 'ಕಿ.ಮೀ');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('Intelligent Buyer Matching Engine', 'ಬುದ್ಧಿವಂತ ಖರೀದಿದಾರ ಹೊಂದಾಣಿಕೆ ಎಂಜಿನ್')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              `Transparent calculation across all 31 Karnataka districts & ${crops.length}+ crops: Net Return = Gross Value − Road Freight − Handling (1.5%).`,
              `ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು ಮತ್ತು ${crops.length}+ ಬೆಳೆಗಳಿಗೆ ಪಾರದರ್ಶಕ ಲೆಕ್ಕಾಚಾರ: ನಿವ್ವಳ ಆದಾಯ = ಒಟ್ಟು ಮೌಲ್ಯ − ಸಾಗಾಣಿಕೆ ವೆಚ್ಚ − ನಿರ್ವಹಣೆ (1.5%).`,
            )}
          </p>
        </div>
        <span className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg self-start">
          {t('Simulated Buyer Offers & Freight Estimates', 'ಮಾದರಿ ಖರೀದಿದಾರರ ದರಗಳು ಮತ್ತು ಸಾಗಾಣಿಕೆ ಅಂದಾಜು')}
        </span>
      </div>

      {/* Interactive Parameter Toolbar */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-emerald-900 mb-1">
              {t('Load Farmer Listing or Custom', 'ರೈತರ ಬೆಳೆ ಪಟ್ಟಿ ಅಥವಾ ಸ್ವಯಂ ಆಯ್ಕೆ')}
            </label>
            <select
              value={selectedListingId}
              onChange={(e) => handleListingSelect(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
            >
              {listings.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {localizeCrop(l.cropName)} · {l.quantityKg} {kgUnit} ({l.taluk ? `${l.taluk}, ` : ''}
                  {localizeDistrict(l.district)})
                </option>
              ))}
              <option value="custom">{t('Custom Lot Parameters', 'ಸ್ವಂತ ಬೆಳೆ ವಿವರಗಳು')}</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <LocationCropSelector
              label={t('Crop (Search 54+ Crops)', 'ಬೆಳೆ (54+ ಬೆಳೆಗಳಲ್ಲಿ ಹುಡುಕಿ)')}
              district={district}
              crops={crops}
              mode="single"
              variant="dropdown"
              value={cropName}
              onChangeSingle={(name) => {
                setCropName(name);
                setSelectedListingId('custom');
              }}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-emerald-900 mb-1">
              {t('Quantity (kg)', 'ಪ್ರಮಾಣ (ಕೆಜಿ)')}
            </label>
            <input
              type="number"
              min="50"
              value={quantityKg}
              onChange={(e) => {
                setQuantityKg(e.target.value);
                setSelectedListingId('custom');
              }}
              className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
            />
          </div>

          <div className="lg:col-span-2">
            <SearchableDistrictSelect
              label={t('Farm District', 'ಜಮೀನು ಜಿಲ್ಲೆ')}
              districts={districts}
              value={district}
              onChange={(name) => {
                setDistrict(name);
                setSelectedListingId('custom');
              }}
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => runMatching()}
              disabled={loading}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>{loading ? t('Ranking...', 'ಲೆಕ್ಕಿಸಲಾಗುತ್ತಿದೆ...') : t('Recalculate', 'ಮರುಲೆಕ್ಕಿಸಿ')}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* 3 Spotlight Categories */}
      {matches.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[
            {
              title: t('Best Net Return', 'ಉತ್ತಮ ನಿವ್ವಳ ಆದಾಯ'),
              icon: Award,
              buyer: bestNetBuyer,
              highlight: bestNetBuyer
                ? `₹${bestNetBuyer.netReturnInr.toLocaleString('en-IN')} ${t('net', 'ನಿವ್ವಳ')}`
                : '',
              accent: 'bg-[#14532D] text-white',
              subText: 'text-emerald-100/80',
            },
            {
              title: t('Closest Suitable Buyer', 'ಸಮೀಪದ ಸೂಕ್ತ ಖರೀದಿದಾರ'),
              icon: Navigation,
              buyer: closestBuyer,
              highlight: closestBuyer ? `${closestBuyer.distanceKm} ${t('km away', 'ಕಿ.ಮೀ ದೂರ')}` : '',
              accent: 'bg-white text-emerald-950 border border-emerald-950/10',
              subText: 'text-emerald-900/70',
            },
            {
              title: t('Best Price Offer', 'ಅತ್ಯುತ್ತಮ ಬೆಲೆ ಪ್ರಸ್ತಾವನೆ'),
              icon: Tag,
              buyer: bestPriceBuyer,
              highlight: bestPriceBuyer
                ? `₹${bestPriceBuyer.offeredPricePerKg}/${kgUnit} ${t('offered', 'ದರ')}`
                : '',
              accent: 'bg-white text-emerald-950 border border-emerald-950/10',
              subText: 'text-emerald-900/70',
            },
          ].map((card) => {
            const Icon = card.icon;
            const b = card.buyer;
            if (!b) return null;
            return (
              <div key={card.title} className={`rounded-xl p-5 ${card.accent}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold opacity-85">{card.title}</span>
                  <Icon className="w-4 h-4 opacity-85" />
                </div>
                <p className="font-display text-lg font-bold">{b.companyName}</p>
                <p className={`text-xs mt-0.5 ${card.subText}`}>
                  {localizeDistrict(b.district)}, {b.state} · {b.buyerType}
                </p>
                <div className="mt-4 pt-3 border-t border-current/15 flex items-baseline justify-between">
                  <span className="font-mono-num text-xl font-bold">{card.highlight}</span>
                  <span className="font-mono-num text-xs opacity-85">
                    {b.matchScore}% {t('match', 'ಹೊಂದಾಣಿಕೆ')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Visual Chart + Detailed Comparison Table */}
      {matches.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-emerald-950/10 p-5">
            <h2 className="font-display text-base font-bold text-emerald-950 mb-1">
              {t('Net Return vs Logistics Cost', 'ನಿವ್ವಳ ಆದಾಯ ಮತ್ತು ಸಾಗಾಣಿಕೆ ವೆಚ್ಚ')}
            </h2>
            <p className="text-xs text-emerald-900/65 mb-4">
              {t('Side-by-side breakdown per candidate buyer (₹)', 'ಪ್ರತಿ ಖರೀದಿದಾರರ ವಿವರವಾದ ಹೋಲಿಕೆ (₹)')}
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                  <XAxis dataKey="buyer" tick={{ fontSize: 11, fill: '#335241' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#335241' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="netReturn" name={t('Net Return (₹)', 'ನಿವ್ವಳ ಆದಾಯ (₹)')} fill="#14532D" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="transport" name={t('Freight + Handling (₹)', 'ಸಾಗಾಣಿಕೆ + ಶುಲ್ಕ (₹)')} fill="#EA580C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 overflow-hidden">
            <div className="p-5 border-b border-emerald-950/10">
              <h2 className="font-display text-base font-bold text-emerald-950">
                {t('Ranked Buyer Comparison', 'ಶ್ರೇಯಾಂಕಿತ ಖರೀದಿದಾರರ ಹೋಲಿಕೆ')}
              </h2>
              <p className="text-xs text-emerald-900/65">
                {t(
                  `Sorted by highest estimated take-home return for ${quantityKg} kg ${cropName}`,
                  `${quantityKg} ಕೆಜಿ ${localizeCrop(cropName)} ಬೆಳೆಗೆ ಅತಿ ಹೆಚ್ಚು ನಿವ್ವಳ ಆದಾಯದ ಆಧಾರದ ಮೇಲೆ ಶ್ರೇಣೀಕರಿಸಲಾಗಿದೆ`,
                )}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#fafbf8] text-emerald-900/75 border-b border-emerald-950/10">
                  <tr>
                    <th className="py-3 px-4 font-semibold">{t('Buyer & Location', 'ಖರೀದಿದಾರರು ಮತ್ತು ಸ್ಥಳ')}</th>
                    <th className="py-3 px-3 font-semibold text-right">{t('Offer', 'ದರ')}</th>
                    <th className="py-3 px-3 font-semibold text-right">{t('Dist.', 'ದೂರ')}</th>
                    <th className="py-3 px-3 font-semibold text-right">{t('Freight', 'ಸಾಗಾಣಿಕೆ')}</th>
                    <th className="py-3 px-3 font-semibold text-right">{t('Gross', 'ಒಟ್ಟು')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('Est. Net Return', 'ಅಂದಾಜು ನಿವ್ವಳ')}</th>
                    <th className="py-3 px-3 font-semibold text-right">{t('Match', 'ಹೊಂದಾಣಿಕೆ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/10">
                  {matches.map((m) => (
                    <tr key={m.buyerRequirementId} className="hover:bg-emerald-50/40">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-emerald-950">{m.companyName}</p>
                        <p className="text-[11px] text-emerald-900/65 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          <span>
                            {localizeDistrict(m.district)} · {localizeCrop(m.cropName)} ({m.requiredQuantityKg} {kgUnit})
                          </span>
                        </p>
                        <p className="text-[11px] text-emerald-800/80 mt-1">{m.explanation}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num font-semibold text-emerald-950">
                        ₹{m.offeredPricePerKg}/{kgUnit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-emerald-900/80">
                        {m.distanceKm} {kmUnit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-orange-700">
                        -₹{(m.transportCostInr + m.handlingCostInr).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-emerald-900/80">
                        ₹{m.grossRevenueInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-[#14532D]">
                        ₹{m.netReturnInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num font-semibold text-emerald-950">
                        {m.matchScore}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 bg-[#fafbf8] border-t border-emerald-950/10 text-[11px] text-emerald-900/65 flex items-center gap-2">
              <Truck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>
                {t(
                  'Freight includes base loading (₹350–₹950) + road distance multiplier, plus 1.5% mandi weighing/handling deduction.',
                  'ಸಾಗಾಣಿಕೆಯಲ್ಲಿ ಲೋಡಿಂಗ್ ಶುಲ್ಕ (₹350–₹950) + ರಸ್ತೆ ದೂರದ ವೆಚ್ಚ ಮತ್ತು 1.5% ಮಂಡಿ ನಿರ್ವಹಣಾ ಶುಲ್ಕ ಒಳಗೊಂಡಿದೆ.',
                )}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
