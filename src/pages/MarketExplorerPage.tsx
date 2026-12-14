import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Filter, MapPin, Store } from 'lucide-react';
import type {
  BuyerRequirementItem,
  CropCatalogItem,
  KarnatakaDistrictItem,
  MarketItem,
  MarketPriceRecord,
} from '../types/harvest.ts';
import {
  LocationCropSelector,
  SearchableDistrictSelect,
  TalukSelect,
} from '../components/KarnatakaSelectors.tsx';
import { useLanguage } from '../lib/i18n.tsx';

interface MarketExplorerPageProps {
  markets: MarketItem[];
  marketPrices: MarketPriceRecord[];
  buyerRequirements: BuyerRequirementItem[];
  crops: CropCatalogItem[];
  districts: KarnatakaDistrictItem[];
}

export function MarketExplorerPage({
  markets,
  marketPrices,
  buyerRequirements,
  crops,
  districts,
}: MarketExplorerPageProps) {
  const { lang, t, localizeCrop, localizeDistrict, localizeDivision, localizeGrade } =
    useLanguage();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [cropFilter, setCropFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [talukFilter, setTalukFilter] = useState('All');
  const [marketFilter, setMarketFilter] = useState('All');
  const [buyerTypeFilter, setBuyerTypeFilter] = useState('All');
  const [maxPriceFilter, setMaxPriceFilter] = useState(1800);

  const buyerTypes = ['All', ...Array.from(new Set(buyerRequirements.map((b) => b.buyerType)))];
  const selectedDistrictObj =
    districtFilter !== 'All'
      ? districts.find((d) => d.name.toLowerCase() === districtFilter.toLowerCase())
      : undefined;

  const filteredMarkets = markets.filter((m) => {
    const matchDist = districtFilter === 'All' || m.district === districtFilter;
    const matchName = marketFilter === 'All' || m.name === marketFilter;
    return matchDist && matchName;
  });

  const filteredBuyers = buyerRequirements.filter((b) => {
    const matchCrop = cropFilter === 'All' || b.cropName === cropFilter;
    const matchDist = districtFilter === 'All' || b.district === districtFilter;
    const matchType = buyerTypeFilter === 'All' || b.buyerType === buyerTypeFilter;
    const matchPrice = b.offeredPricePerKg <= maxPriceFilter;
    return matchCrop && matchDist && matchType && matchPrice;
  });

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current).setView([14.5, 76.2], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (selectedDistrictObj) {
      map.setView([selectedDistrictObj.latitude, selectedDistrictObj.longitude], 9);
    } else {
      map.setView([14.5, 76.2], 7);
    }
  }, [selectedDistrictObj]);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const stateLabel = lang === 'kn' ? 'ಕರ್ನಾಟಕ' : 'Karnataka';
    const dailyVolLabel = lang === 'kn' ? 'ದೈನಂದಿನ ಪ್ರಮಾಣ' : 'Daily Volume';
    const tonsLabel = lang === 'kn' ? 'ಟನ್' : 'tons';
    const simulatedTag = lang === 'kn' ? 'ಮಾದರಿ' : 'Simulated';
    const needLabel = lang === 'kn' ? 'ಅಗತ್ಯ' : 'Need';

    filteredMarkets.forEach((m) => {
      const marker = L.circleMarker([m.latitude, m.longitude], {
        radius: 9,
        fillColor: '#14532D',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });
      const distDisplay = localizeDistrict(m.district);
      const stDisplay = m.state === 'Karnataka' ? stateLabel : m.state;
      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:170px">
          <strong style="color:#14532D">${m.name}</strong><br/>
          <span style="font-size:12px;color:#334155">${m.marketType} · ${distDisplay}, ${stDisplay}</span><br/>
          <span style="font-size:12px">${dailyVolLabel}: <b>${m.dailyVolumeTons} ${tonsLabel}</b></span>
        </div>`,
      );
      marker.addTo(layer);
    });

    filteredBuyers.forEach((b) => {
      const marker = L.circleMarker([b.latitude, b.longitude], {
        radius: 7,
        fillColor: '#D97706',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });
      const cropDisplay = localizeCrop(b.cropName);
      const distDisplay = localizeDistrict(b.district);
      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:170px">
          <strong style="color:#92400E">${b.companyName} (${simulatedTag})</strong><br/>
          <span style="font-size:12px">${cropDisplay}: <b>₹${b.offeredPricePerKg}/kg</b></span><br/>
          <span style="font-size:12px">${needLabel}: ${b.requiredQuantityKg} kg · ${distDisplay}</span>
        </div>`,
      );
      marker.addTo(layer);
    });
  }, [filteredMarkets, filteredBuyers, lang, localizeCrop, localizeDistrict]);

  // Latest sample price per market for selected crop
  const getMarketPriceDisplay = (marketId: number) => {
    const targetCrop = cropFilter === 'All' ? 'Tomato' : cropFilter;
    const match = marketPrices.find(
      (p) => p.marketId === marketId && p.cropName === targetCrop,
    );
    return match
      ? `₹${match.pricePerKg}/kg (${localizeCrop(targetCrop)})`
      : t('Multi-crop mandi', 'ಬಹು-ಬೆಳೆ ಮಂಡಿ');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('Agricultural Market Explorer', 'ಕೃಷಿ ಮಾರುಕಟ್ಟೆ ಅನ್ವೇಷಕ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              `Interactive OpenStreetMap across ${districts.length || 31} Karnataka districts, APMC mandis, e-NAM hubs, and simulated buyer procurement yards.`,
              `ಕರ್ನಾಟಕದ ${districts.length || 31} ಜಿಲ್ಲೆಗಳ APMC ಮಂಡಿಗಳು, e-NAM ಕೇಂದ್ರಗಳು ಮತ್ತು ಖರೀದಿದಾರರ ಯಾರ್ಡ್‌ಗಳ ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆ.`,
            )}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-emerald-900/80">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#14532D] inline-block" />
            {t('APMC / e-NAM Mandi', 'APMC / e-NAM ಮಂಡಿ')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#D97706] inline-block" />
            {t('Simulated Buyer Hub', 'ಮಾದರಿ ಖರೀದಿದಾರ ಕೇಂದ್ರ')}
          </span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 items-end">
          <LocationCropSelector
            label={t('Crop (54+ Crops)', 'ಬೆಳೆ (54+ ಬೆಳೆಗಳು)')}
            district={districtFilter === 'All' ? undefined : districtFilter}
            taluk={talukFilter === 'All' ? undefined : talukFilter}
            crops={crops}
            mode="single"
            variant="dropdown"
            allowAll
            allLabel={t('All Crops', 'ಎಲ್ಲಾ ಬೆಳೆಗಳು')}
            value={cropFilter}
            onChangeSingle={(name) => setCropFilter(name)}
          />

          <SearchableDistrictSelect
            label={t('District (31)', 'ಜಿಲ್ಲೆ (31)')}
            districts={districts}
            allowAll
            allLabel={t('All 31 Districts', 'ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು')}
            value={districtFilter}
            onChange={(name) => {
              setDistrictFilter(name);
              setTalukFilter('All');
              setMarketFilter('All');
            }}
          />

          <TalukSelect
            label={t('Taluk', 'ತಾಲೂಕು')}
            district={districtFilter}
            districts={districts}
            allowAll
            value={talukFilter}
            onChange={(name) => setTalukFilter(name)}
          />

          <div>
            <label className="block text-xs font-semibold text-emerald-900 mb-1">
              {t('Market', 'ಮಾರುಕಟ್ಟೆ')}
            </label>
            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
            >
              <option value="All">
                {t(`All Markets (${markets.length})`, `ಎಲ್ಲಾ ಮಾರುಕಟ್ಟೆಗಳು (${markets.length})`)}
              </option>
              {markets
                .filter((m) => districtFilter === 'All' || m.district === districtFilter)
                .map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-900 mb-1">
              {t('Buyer Type', 'ಖರೀದಿದಾರರ ಪ್ರಕಾರ')}
            </label>
            <select
              value={buyerTypeFilter}
              onChange={(e) => setBuyerTypeFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
            >
              {buyerTypes.map((bt) => (
                <option key={bt} value={bt}>
                  {bt === 'All' ? t('All', 'ಎಲ್ಲಾ') : bt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-900 mb-1">
              {t(`Max Offer Filter: ₹${maxPriceFilter}/kg`, `ಗರಿಷ್ಠ ದರ ಫಿಲ್ಟರ್: ₹${maxPriceFilter}/ಕೆಜಿ`)}
            </label>
            <input
              type="range"
              min="20"
              max="1800"
              step="10"
              value={maxPriceFilter}
              onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
              className="w-full accent-[#14532D] min-h-[42px]"
            />
          </div>
        </div>

        {selectedDistrictObj && (
          <div className="pt-2.5 border-t border-emerald-950/10 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900/80">
            <span>
              <strong className="text-emerald-950">
                {localizeDistrict(selectedDistrictObj.name)}
              </strong>{' '}
              · {localizeDivision(selectedDistrictObj.division)} {t('Division', 'ವಿಭಾಗ')} ·{' '}
              {selectedDistrictObj.agroClimaticZone} · {selectedDistrictObj.taluks.length}{' '}
              {t('taluks', 'ತಾಲೂಕುಗಳು')}
              {talukFilter !== 'All' ? ` (${t('Viewing', 'ವೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ')}: ${talukFilter})` : ''}
            </span>
            {selectedDistrictObj.primaryCrops.length > 0 && (
              <span className="text-emerald-800">
                {t('Key regional crops:', 'ಪ್ರಮುಖ ಪ್ರಾದೇಶಿಕ ಬೆಳೆಗಳು:')}{' '}
                <strong>
                  {selectedDistrictObj.primaryCrops
                    .slice(0, 6)
                    .map((c) => localizeCrop(c.name))
                    .join(', ')}
                </strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Interactive Leaflet Map */}
      <div className="bg-white rounded-xl border border-emerald-950/10 overflow-hidden">
        <div ref={mapContainerRef} className="w-full h-[380px]" />
      </div>

      {/* Markets & Simulated Buyers Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Compass className="w-4 h-4 text-emerald-700" />
            <h2 className="font-display text-base font-bold text-emerald-950">
              {t(`Agricultural Mandis (${filteredMarkets.length})`, `ಕೃಷಿ ಮಂಡಿಗಳು (${filteredMarkets.length})`)}
            </h2>
          </div>
          <div className="space-y-3">
            {filteredMarkets.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-lg bg-[#fafbf8] border border-emerald-950/10 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-emerald-950">{m.name}</p>
                  <p className="text-xs text-emerald-900/65 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>
                      {localizeDistrict(m.district)},{' '}
                      {m.state === 'Karnataka' ? t('Karnataka', 'ಕರ್ನಾಟಕ') : m.state} · {m.marketType}
                    </span>
                  </p>
                  <p className="text-[11px] text-emerald-800/80 mt-1.5">
                    {m.facilities.join(' · ')}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono-num text-xs font-bold text-[#14532D]">
                    {getMarketPriceDisplay(m.id)}
                  </p>
                  <p className="font-mono-num text-[11px] text-emerald-900/65 mt-1">
                    {m.dailyVolumeTons} {t('t/day', 'ಟನ್/ದಿನ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-amber-600" />
              <h2 className="font-display text-base font-bold text-emerald-950">
                {t(`Active Buyer Offers (${filteredBuyers.length})`, `ಸಕ್ರಿಯ ಖರೀದಿದಾರರ ದರಗಳು (${filteredBuyers.length})`)}
              </h2>
            </div>
            <span className="text-[11px] text-amber-800 font-medium flex items-center gap-1">
              <Filter className="w-3 h-3" />
              {t('Simulated Dataset', 'ಮಾದರಿ ದತ್ತಾಂಶ')}
            </span>
          </div>
          <div className="space-y-3">
            {filteredBuyers.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-lg bg-[#fafbf8] border border-emerald-950/10 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-emerald-950">{b.companyName}</p>
                  <p className="text-xs text-emerald-900/70 mt-0.5">
                    {b.buyerType} · {localizeDistrict(b.district)},{' '}
                    {b.state === 'Karnataka' ? t('Karnataka', 'ಕರ್ನಾಟಕ') : b.state}
                  </p>
                  <p className="text-[11px] text-emerald-800/80 mt-1">
                    {t('Requires', 'ಅಗತ್ಯ')}{' '}
                    {b.requiredQuantityKg.toLocaleString(lang === 'kn' ? 'kn-IN' : 'en-IN')} kg{' '}
                    {localizeCrop(b.cropName)} ({localizeGrade(b.requiredGrade)})
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono-num text-sm font-bold text-[#14532D]">
                    ₹{b.offeredPricePerKg}/kg
                  </p>
                  <p className="text-[11px] text-emerald-900/65 mt-0.5">
                    {b.isSimulated
                      ? t('Simulated offer', 'ಮಾದರಿ ಕೊಡುಗೆ')
                      : t('Verified offer', 'ಪರಿಶೀಲಿತ ಕೊಡುಗೆ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

