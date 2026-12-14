import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, MapPin, Search, Sparkles, Sprout, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n.tsx';
import type {
  CropCatalogItem,
  KarnatakaDistrictItem,
  KarnatakaTalukItem,
} from '../types/harvest.ts';

export const CROP_CATEGORIES = [
  'All',
  'Cereals',
  'Pulses',
  'Commercial Crops',
  'Plantation Crops',
  'Fruits',
  'Vegetables',
  'Spices',
  'Oilseeds',
  'Fodder',
] as const;

interface SearchableDistrictSelectProps {
  districts?: KarnatakaDistrictItem[];
  value: string;
  onChange: (districtName: string, districtObj?: KarnatakaDistrictItem) => void;
  allowAll?: boolean;
  allLabel?: string;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function SearchableDistrictSelect({
  districts: cachedDistricts,
  value,
  onChange,
  allowAll = false,
  allLabel,
  label,
  placeholder,
  disabled = false,
  className = '',
}: SearchableDistrictSelectProps) {
  const { t, localizeDistrict, localizeDivision } = useLanguage();
  const resolvedAllLabel = allLabel ?? t('All 31 Karnataka Districts', 'ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು');
  const resolvedPlaceholder = placeholder ?? t('Select Karnataka District', 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [fetchedDistricts, setFetchedDistricts] = useState<KarnatakaDistrictItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const districts = useMemo(() => {
    if (cachedDistricts && cachedDistricts.length > 0) return cachedDistricts;
    return fetchedDistricts;
  }, [cachedDistricts, fetchedDistricts]);

  const loadDistricts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/locations/districts');
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Failed to load districts');
      setFetchedDistricts(json.districts ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Karnataka districts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if ((!cachedDistricts || cachedDistricts.length === 0) && fetchedDistricts.length === 0) {
      loadDistricts();
    }
  }, [cachedDistricts, fetchedDistricts.length, loadDistricts]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return districts;
    return districts.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        localizeDistrict(d.name).toLowerCase().includes(q) ||
        d.division.toLowerCase().includes(q) ||
        localizeDivision(d.division).toLowerCase().includes(q) ||
        d.taluks.some((tlk) => tlk.name.toLowerCase().includes(q)),
    );
  }, [districts, query, localizeDistrict, localizeDivision]);

  const selectedObj = districts.find((d) => d.name.toLowerCase() === value.toLowerCase());

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-emerald-900 mb-1">{label}</label>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[42px] px-3 py-2 text-left text-sm bg-white border border-emerald-950/15 rounded-lg flex items-center justify-between gap-2 hover:border-emerald-700/50 focus:outline-none focus:border-emerald-700 disabled:opacity-60 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="truncate font-medium text-emerald-950">
            {value === 'All' && allowAll
              ? resolvedAllLabel
              : selectedObj
              ? localizeDistrict(selectedObj.name)
              : value
              ? localizeDistrict(value)
              : resolvedPlaceholder}
          </span>
          {selectedObj && (
            <span className="hidden sm:inline text-[11px] text-emerald-900/55 truncate">
              · {localizeDivision(selectedObj.division)} {t('Div', 'ವಿಭಾಗ')}
            </span>
          )}
        </span>
        {loading ? (
          <Loader2 className="w-4 h-4 text-emerald-700 animate-spin shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-emerald-900/50 shrink-0" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-emerald-950/15 rounded-xl z-50 overflow-hidden shadow-lg">
          <div className="p-2 border-b border-emerald-950/10 bg-[#fafbf8]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-emerald-900/45 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Search 31 districts or taluk...', '31 ಜಿಲ್ಲೆಗಳು ಅಥವಾ ತಾಲೂಕು ಹುಡುಕಿ...')}
                autoFocus
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-emerald-950/15 rounded-lg focus:outline-none focus:border-emerald-700"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-2 text-emerald-900/45 hover:text-emerald-950 cursor-pointer"
                  aria-label={t('Clear search', 'ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {error ? (
            <div className="p-3 text-xs text-red-700 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={loadDistricts}
                className="font-semibold underline cursor-pointer shrink-0"
              >
                {t('Retry', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}
              </button>
            </div>
          ) : loading && districts.length === 0 ? (
            <div className="p-4 text-xs text-emerald-900/65 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t('Loading all 31 Karnataka districts...', 'ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ...')}</span>
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-emerald-950/5">
              {allowAll && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('All');
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full px-3 py-2.5 text-left text-xs flex items-center justify-between hover:bg-emerald-50 cursor-pointer ${
                    value === 'All' ? 'bg-emerald-50 font-bold text-emerald-950' : 'text-emerald-900'
                  }`}
                >
                  <span>{resolvedAllLabel}</span>
                  {value === 'All' && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                </button>
              )}
              {filtered.length === 0 ? (
                <p className="p-3 text-xs text-emerald-900/60 text-center">
                  {t(`No Karnataka district matches "${query}".`, `"${query}" ಗೆ ಹೊಂದಾಣಿಕೆಯಾಗುವ ಜಿಲ್ಲೆ ಇಲ್ಲ.`)}
                </p>
              ) : (
                filtered.map((d) => {
                  const active = d.name.toLowerCase() === value.toLowerCase();
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        onChange(d.name, d);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-emerald-50 cursor-pointer ${
                        active ? 'bg-emerald-50' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-950 truncate">
                          {localizeDistrict(d.name)}
                        </p>
                        <p className="text-[11px] text-emerald-900/60 truncate">
                          {localizeDivision(d.division)} {t('Division', 'ವಿಭಾಗ')} · {d.taluks.length} {t('taluks', 'ತಾಲೂಕುಗಳು')} · {d.agroClimaticZone}
                        </p>
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface TalukSelectProps {
  district: string;
  districts?: KarnatakaDistrictItem[];
  value: string;
  onChange: (talukName: string) => void;
  allowAll?: boolean;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function TalukSelect({
  district,
  districts: cachedDistricts,
  value,
  onChange,
  allowAll = false,
  label,
  disabled = false,
  className = '',
}: TalukSelectProps) {
  const { t, localizeDistrict } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [dynamicTaluks, setDynamicTaluks] = useState<KarnatakaTalukItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const cachedTaluks = useMemo(() => {
    if (!district || district === 'All' || !cachedDistricts) return [];
    const match = cachedDistricts.find((d) => d.name.toLowerCase() === district.toLowerCase());
    return match?.taluks ?? [];
  }, [district, cachedDistricts]);

  const fetchTaluks = useCallback(async (distName: string) => {
    if (!distName || distName === 'All') {
      setDynamicTaluks([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/locations/taluks?district=${encodeURIComponent(distName)}`);
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Failed to load taluks');
      setDynamicTaluks(json.taluks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load taluks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTaluks(district);
  }, [district, fetchTaluks]);

  const taluks = dynamicTaluks.length > 0 ? dynamicTaluks : cachedTaluks;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return taluks;
    return taluks.filter((t) => t.name.toLowerCase().includes(q));
  }, [taluks, query]);

  const isDistrictSelected = Boolean(district && district !== 'All');

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-emerald-900 mb-1">{label}</label>
      )}
      <button
        type="button"
        disabled={disabled || !isDistrictSelected}
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[42px] px-3 py-2 text-left text-sm bg-white border border-emerald-950/15 rounded-lg flex items-center justify-between gap-2 hover:border-emerald-700/50 focus:outline-none focus:border-emerald-700 disabled:opacity-55 cursor-pointer"
      >
        <span className="truncate font-medium text-emerald-950">
          {!isDistrictSelected
            ? t('Select a district first', 'ಮೊದಲು ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ')
            : loading && taluks.length === 0
            ? t('Loading taluks...', 'ತಾಲೂಕುಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ...')
            : value === 'All' && allowAll
            ? t(`All Taluks in ${district}`, `${localizeDistrict(district)} ಜಿಲ್ಲೆಯ ಎಲ್ಲಾ ತಾಲೂಕುಗಳು`)
            : value || t(`Select Taluk (${taluks.length})`, `ತಾಲೂಕು ಆಯ್ಕೆಮಾಡಿ (${taluks.length})`)}
        </span>
        {loading ? (
          <Loader2 className="w-4 h-4 text-emerald-700 animate-spin shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-emerald-900/50 shrink-0" />
        )}
      </button>

      {open && isDistrictSelected && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-emerald-950/15 rounded-xl z-50 overflow-hidden shadow-lg">
          <div className="p-2 border-b border-emerald-950/10 bg-[#fafbf8]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-emerald-900/45 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(`Search taluks in ${district}...`, `${localizeDistrict(district)} ತಾಲೂಕುಗಳನ್ನು ಹುಡುಕಿ...`)}
                autoFocus
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-emerald-950/15 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          {error && taluks.length === 0 ? (
            <div className="p-3 text-xs text-red-700 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchTaluks(district)}
                className="font-semibold underline cursor-pointer"
              >
                {t('Retry', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}
              </button>
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-emerald-950/5">
              {allowAll && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('All');
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full px-3 py-2.5 text-left text-xs flex items-center justify-between hover:bg-emerald-50 cursor-pointer ${
                    value === 'All' ? 'bg-emerald-50 font-bold text-emerald-950' : 'text-emerald-900'
                  }`}
                >
                  <span>{t(`All Taluks in ${district}`, `${localizeDistrict(district)} ಎಲ್ಲಾ ತಾಲೂಕುಗಳು`)}</span>
                  {value === 'All' && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                </button>
              )}
              {filtered.length === 0 ? (
                <p className="p-3 text-xs text-emerald-900/60 text-center">
                  {t(`No taluk matches "${query}".`, `"${query}" ಗೆ ಹೊಂದಾಣಿಕೆಯಾಗುವ ತಾಲೂಕು ಇಲ್ಲ.`)}
                </p>
              ) : (
                filtered.map((tlk) => {
                  const active = tlk.name.toLowerCase() === value.toLowerCase();
                  return (
                    <button
                      key={tlk.id}
                      type="button"
                      onClick={() => {
                        onChange(tlk.name);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full px-3 py-2.5 text-left text-xs flex items-center justify-between hover:bg-emerald-50 cursor-pointer ${
                        active ? 'bg-emerald-50 font-bold text-emerald-950' : 'text-emerald-950'
                      }`}
                    >
                      <span>
                        {tlk.name}
                        {tlk.isDistrictHq && (
                          <span className="ml-1.5 text-[10px] font-normal text-emerald-800/60">
                            · {t('HQ', 'ಕೇಂದ್ರ')}
                          </span>
                        )}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface LocationCropItem extends CropCatalogItem {
  season?: string;
  isPrimary?: boolean;
}

interface LocationCropSelectorProps {
  district?: string;
  taluk?: string;
  crops?: CropCatalogItem[];
  mode: 'single' | 'multi';
  variant?: 'dropdown' | 'panel';
  value?: string;
  values?: string[];
  onChangeSingle?: (cropName: string, cropObj?: CropCatalogItem) => void;
  onChangeMulti?: (cropNames: string[]) => void;
  allowAll?: boolean;
  allLabel?: string;
  label?: string;
  className?: string;
}

export function LocationCropSelector({
  district,
  taluk,
  crops: cachedCrops,
  mode,
  variant = mode === 'multi' ? 'panel' : 'dropdown',
  value = '',
  values = [],
  onChangeSingle,
  onChangeMulti,
  allowAll = false,
  allLabel,
  label,
  className = '',
}: LocationCropSelectorProps) {
  const { t, localizeCrop, localizeCategory, localizeDistrict } = useLanguage();
  const resolvedAllLabel = allLabel ?? t('All Crops', 'ಎಲ್ಲಾ ಬೆಳೆಗಳು');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [recommendedCrops, setRecommendedCrops] = useState<LocationCropItem[]>([]);
  const [fetchedCrops, setFetchedCrops] = useState<CropCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const loadLocationCrops = useCallback(async (dist?: string) => {
    setLoading(true);
    setError('');
    try {
      const qs = dist && dist !== 'All' ? `?district=${encodeURIComponent(dist)}` : '';
      const resp = await fetch(`/api/locations/crops${qs}`);
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Failed to load crop database');
      setRecommendedCrops(json.recommendedCrops ?? []);
      setFetchedCrops(json.allCrops ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch crops.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocationCrops(district);
  }, [district, loadLocationCrops]);

  const allCrops = useMemo(() => {
    if (fetchedCrops.length > 0) return fetchedCrops;
    return cachedCrops ?? [];
  }, [fetchedCrops, cachedCrops]);

  useEffect(() => {
    if (variant !== 'dropdown') return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [variant]);

  const recommendedNames = useMemo(
    () => new Set(recommendedCrops.map((c) => c.name.toLowerCase())),
    [recommendedCrops],
  );

  const filterList = useCallback(
    <T extends CropCatalogItem>(list: T[]) => {
      const q = query.trim().toLowerCase();
      return list.filter((c) => {
        const matchesCat = selectedCategory === 'All' || c.category === selectedCategory;
        const matchesQuery =
          !q ||
          c.name.toLowerCase().includes(q) ||
          localizeCrop(c.name).toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          localizeCategory(c.category).toLowerCase().includes(q);
        return matchesCat && matchesQuery;
      });
    },
    [query, selectedCategory, localizeCrop, localizeCategory],
  );

  const filteredRecommended = useMemo(
    () => filterList(recommendedCrops),
    [filterList, recommendedCrops],
  );

  const filteredAll = useMemo(() => filterList(allCrops), [filterList, allCrops]);

  const handleToggleMulti = (cropName: string) => {
    if (!onChangeMulti) return;
    if (values.includes(cropName)) {
      onChangeMulti(values.filter((c) => c !== cropName));
    } else {
      onChangeMulti([...values, cropName]);
    }
  };

  const handlePickSingle = (cropName: string, cropObj?: CropCatalogItem) => {
    onChangeSingle?.(cropName, cropObj);
    setOpen(false);
    setQuery('');
  };

  const renderBrowserBody = () => (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-emerald-900/45 absolute left-2.5 top-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            `Search ${allCrops.length} Karnataka crops (e.g. Arecanut, Paddy, Toor, Coffee)...`,
            `${allCrops.length} ಕರ್ನಾಟಕ ಬೆಳೆಗಳನ್ನು ಹುಡುಕಿ (ಉದಾ: ಅಡಿಕೆ, ಭತ್ತ, ತೊಗರಿ, ಕಾಫಿ)...`,
          )}
          className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-emerald-950/15 rounded-lg focus:outline-none focus:border-emerald-700"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2 top-2 text-emerald-900/45 hover:text-emerald-950 cursor-pointer"
            aria-label={t('Clear crop search', 'ಬೆಳೆ ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {CROP_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
              selectedCategory === cat
                ? 'bg-[#14532D] text-white border-[#14532D]'
                : 'bg-white text-emerald-900/80 border-emerald-950/10 hover:border-emerald-700/40'
            }`}
          >
            {localizeCategory(cat)}
          </button>
        ))}
      </div>

      {error && allCrops.length === 0 ? (
        <div className="p-3 text-xs text-red-700 flex items-center justify-between bg-red-50 rounded-lg">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadLocationCrops(district)}
            className="font-semibold underline cursor-pointer"
          >
            {t('Retry', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ')}
          </button>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto space-y-3 pr-0.5">
          {allowAll && mode === 'single' && (
            <button
              type="button"
              onClick={() => handlePickSingle('All')}
              className={`w-full px-3 py-2 text-left text-xs rounded-lg border flex items-center justify-between cursor-pointer ${
                value === 'All'
                  ? 'bg-emerald-50 border-emerald-700/40 font-bold text-emerald-950'
                  : 'bg-white border-emerald-950/10 text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              <span>{resolvedAllLabel}</span>
              {value === 'All' && <Check className="w-3.5 h-3.5 text-emerald-700" />}
            </button>
          )}

          {district && district !== 'All' && filteredRecommended.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1.5 mb-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {t(
                    `Major crops in ${district}${taluk ? ` (${taluk})` : ''}`,
                    `${localizeDistrict(district)}${taluk ? ` (${taluk})` : ''} ಪ್ರಮುಖ ಬೆಳೆಗಳು`,
                  )}
                </span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {filteredRecommended.map((c) => {
                  const selected =
                    mode === 'multi'
                      ? values.includes(c.name)
                      : value.toLowerCase() === c.name.toLowerCase();
                  return (
                    <button
                      key={`rec-${c.id}`}
                      type="button"
                      onClick={() =>
                        mode === 'multi' ? handleToggleMulti(c.name) : handlePickSingle(c.name, c)
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer flex items-center gap-1.5 ${
                        selected
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-emerald-50/70 text-emerald-950 border-emerald-700/20 hover:border-emerald-700'
                      }`}
                    >
                      <span>{localizeCrop(c.name)}</span>
                      {c.season && (
                        <span
                          className={`text-[10px] ${
                            selected ? 'text-emerald-100/80' : 'text-emerald-800/60'
                          }`}
                        >
                          · {c.season.split('/')[0].trim()}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <p className="text-[11px] font-semibold text-emerald-900/60 mb-1.5">
              {t(`All Karnataka Crops (${filteredAll.length})`, `ಕರ್ನಾಟಕದ ಎಲ್ಲಾ ಬೆಳೆಗಳು (${filteredAll.length})`)}
              {loading && <Loader2 className="w-3 h-3 inline ml-1.5 animate-spin" />}
            </p>
            {filteredAll.length === 0 ? (
              <p className="text-xs text-emerald-900/60 py-2">
                {t(
                  `No crops match "${query}" in ${selectedCategory}.`,
                  `${localizeCategory(selectedCategory)} ವಿಭಾಗದಲ್ಲಿ "${query}" ಬೆಳೆ ಕಂಡುಬಂದಿಲ್ಲ.`,
                )}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {filteredAll.map((c) => {
                  const selected =
                    mode === 'multi'
                      ? values.includes(c.name)
                      : value.toLowerCase() === c.name.toLowerCase();
                  const isRegional = recommendedNames.has(c.name.toLowerCase());
                  return (
                    <button
                      key={`all-${c.id}`}
                      type="button"
                      onClick={() =>
                        mode === 'multi' ? handleToggleMulti(c.name) : handlePickSingle(c.name, c)
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
                        selected
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-white text-emerald-950 border-emerald-950/15 hover:border-emerald-700'
                      }`}
                    >
                      <span>{localizeCrop(c.name)}</span>
                      {isRegional && !selected && (
                        <span className="text-[10px] text-emerald-700 font-semibold">*</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (variant === 'panel') {
    return (
      <div className={className}>
        {label && (
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-semibold text-emerald-900">{label}</label>
            {mode === 'multi' && (
              <span className="text-[11px] font-semibold text-emerald-800">
                {t(`${values.length} selected`, `${values.length} ಆಯ್ಕೆಯಾಗಿದೆ`)}
              </span>
            )}
          </div>
        )}
        {mode === 'multi' && values.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {values.map((cropName) => (
              <button
                key={`picked-${cropName}`}
                type="button"
                onClick={() => handleToggleMulti(cropName)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#14532D] text-white rounded-md cursor-pointer hover:bg-[#0f3f22]"
              >
                <span>{localizeCrop(cropName)}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
        <div className="p-3 bg-[#fafbf8] border border-emerald-950/10 rounded-xl">
          {renderBrowserBody()}
        </div>
      </div>
    );
  }

  const selectedCropObj = allCrops.find((c) => c.name.toLowerCase() === value.toLowerCase());

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-emerald-900 mb-1">{label}</label>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[42px] px-3 py-2 text-left text-sm bg-white border border-emerald-950/15 rounded-lg flex items-center justify-between gap-2 hover:border-emerald-700/50 focus:outline-none focus:border-emerald-700 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Sprout className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="truncate font-medium text-emerald-950">
            {value === 'All' && allowAll
              ? resolvedAllLabel
              : selectedCropObj
              ? localizeCrop(selectedCropObj.name)
              : value
              ? localizeCrop(value)
              : t('Select Crop', 'ಬೆಳೆ ಆಯ್ಕೆಮಾಡಿ')}
          </span>
          {selectedCropObj && (
            <span className="text-[11px] text-emerald-900/55 truncate">
              · {localizeCategory(selectedCropObj.category)}
            </span>
          )}
        </span>
        {loading ? (
          <Loader2 className="w-4 h-4 text-emerald-700 animate-spin shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-emerald-900/50 shrink-0" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 right-0 min-w-[290px] sm:min-w-[360px] mt-1.5 p-3 bg-white border border-emerald-950/15 rounded-xl z-50 shadow-lg">
          {renderBrowserBody()}
        </div>
      )}
    </div>
  );
}
