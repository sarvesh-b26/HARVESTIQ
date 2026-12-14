import { useEffect, useState } from 'react';
import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, LineChart as LineIcon } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../lib/i18n.tsx';
import type {
  CropCatalogItem,
  ForecastOutput,
  KarnatakaDistrictItem,
} from '../types/harvest.ts';
import { LocationCropSelector, SearchableDistrictSelect } from '../components/KarnatakaSelectors.tsx';

interface PricePredictionPageProps {
  crops: CropCatalogItem[];
  districts: KarnatakaDistrictItem[];
}

export function PricePredictionPage({ crops, districts }: PricePredictionPageProps) {
  const { t, localizeCrop } = useLanguage();
  const [selectedCrop, setSelectedCrop] = useState('Tomato');
  const [district, setDistrict] = useState('Mysuru');
  const [forecast, setForecast] = useState<ForecastOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchForecast = async (crop: string, dist: string) => {
    setError('');
    setLoading(true);
    try {
      const resp = await fetch(
        `/api/predictions?crop=${encodeURIComponent(crop)}&district=${encodeURIComponent(dist)}`,
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || t('Forecast calculation failed.', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆ ಲೆಕ್ಕಾಚಾರ ವಿಫಲವಾಗಿದೆ.'));
      setForecast(data.forecast);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Unable to load price forecast.', 'ಬೆಲೆ ಮುನ್ಸೂಚನೆಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForecast(selectedCrop, district);
  }, [selectedCrop, district]);

  const chartData =
    forecast?.series.map((s) => ({
      date: s.date.slice(5),
      actual: s.actualPrice,
      predicted: s.predictedPrice,
      band: [s.lowerBound, s.upperBound],
      upperBound: s.upperBound,
      lowerBound: s.lowerBound,
    })) ?? [];

  const kgUnit = t('kg', 'ಕೆಜಿ');
  const cropDisplay = localizeCrop(selectedCrop);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('AI Market Price Prediction', 'ಎಐ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮುನ್ಸೂಚನೆ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              `Ridge Linear Regression + 7/14-Day Seasonal Fourier model trained on 30-day sample mandi time series for ${crops.length}+ Karnataka crops across ${districts.length || 31} districts.`,
              `ಕರ್ನಾಟಕದ ${districts.length || 31} ಜಿಲ್ಲೆಗಳಲ್ಲಿ ${crops.length}+ ಬೆಳೆಗಳಿಗೆ 30-ದಿನಗಳ ಮಾದರಿ ಮಂಡಿ ಸರಣಿಯ ಮೇಲೆ ತರಬೇತಿ ಪಡೆದ 7/14-ದಿನಗಳ ರಿಡ್ಜ್ ಮತ್ತು ಫೋರಿಯರ್ ಬೆಲೆ ಮುನ್ಸೂಚನೆ ಮಾದರಿ.`,
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-[460px] shrink-0">
          <LocationCropSelector
            label={t('Crop', 'ಬೆಳೆ')}
            district={district}
            crops={crops}
            mode="single"
            variant="dropdown"
            value={selectedCrop}
            onChangeSingle={(name) => setSelectedCrop(name)}
          />
          <SearchableDistrictSelect
            label={t('District', 'ಜಿಲ್ಲೆ')}
            districts={districts}
            value={district}
            onChange={(name) => setDistrict(name)}
          />
        </div>
      </div>

      {/* Explicit Estimate Disclaimer */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>{t('Forecast Disclaimer:', 'ಮುನ್ಸೂಚನೆ ಸೂಚನೆ:')}</strong>{' '}
          {t(
            'Predicted prices below are statistical estimates derived from a sample historical mandi dataset—never a guaranteed sale price.',
            'ಕೆಳಗಿನ ಊಹಿಸಿದ ಬೆಲೆಗಳು ಮಾದರಿ ಐತಿಹಾಸಿಕ ಮಂಡಿ ದತ್ತಾಂಶದಿಂದ ಪಡೆದ ಸಂಖ್ಯಾಶಾಸ್ತ್ರೀಯ ಅಂದಾಜುಗಳಾಗಿವೆ — ಇವು ಖಚಿತ ಮಾರಾಟ ಬೆಲೆಯಲ್ಲ.',
          )}
        </span>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading && !forecast && (
        <div className="bg-white rounded-xl border border-emerald-950/10 p-10 text-center text-sm text-emerald-900/70">
          {t(
            `Training Ridge seasonal regression on ${selectedCrop} price series...`,
            `${cropDisplay} ಬೆಲೆ ಸರಣಿಯ ಮೇಲೆ ರಿಡ್ಜ್ ಮಾದರಿಯನ್ನು ಲೆಕ್ಕಿಸಲಾಗುತ್ತಿದೆ...`,
          )}
        </div>
      )}

      {forecast && (
        <>
          {/* Forecast Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-emerald-950/10 p-4">
              <p className="text-xs text-emerald-900/65">
                {t('Latest Observed Sample Price', 'ಇತ್ತೀಚಿನ ಮಾದರಿ ಮಂಡಿ ಬೆಲೆ')}
              </p>
              <p className="font-mono-num text-2xl font-bold text-emerald-950 mt-1">
                ₹{forecast.currentPrice.toFixed(2)}/{kgUnit}
              </p>
              <p className="text-xs text-emerald-800/70 mt-1">
                {localizeCrop(forecast.cropName)} {t('baseline', 'ಮೂಲ ಬೆಲೆ')}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-emerald-950/10 p-4">
              <p className="text-xs text-emerald-900/65">
                {t('7-Day Estimated Price', '7-ದಿನಗಳ ಅಂದಾಜು ಬೆಲೆ')}
              </p>
              <p className="font-mono-num text-2xl font-bold text-[#14532D] mt-1">
                ₹{forecast.forecast7DayPrice.toFixed(2)}/{kgUnit}
              </p>
              <p className="text-xs mt-1 inline-flex items-center gap-1 font-semibold">
                {forecast.trendDirection === 'up' ? (
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <ArrowUpRight className="w-3.5 h-3.5" />+{forecast.projectedChangePct}%{' '}
                    {t('est.', 'ಅಂದಾಜು')}
                  </span>
                ) : forecast.trendDirection === 'down' ? (
                  <span className="text-orange-700 inline-flex items-center gap-1">
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    {forecast.projectedChangePct}% {t('est.', 'ಅಂದಾಜು')}
                  </span>
                ) : (
                  <span className="text-emerald-900/70 inline-flex items-center gap-1">
                    <ArrowRight className="w-3.5 h-3.5" />
                    {forecast.projectedChangePct}% {t('stable', 'ಸ್ಥಿರ')}
                  </span>
                )}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-emerald-950/10 p-4">
              <p className="text-xs text-emerald-900/65">
                {t('14-Day Estimated Price', '14-ದಿನಗಳ ಅಂದಾಜು ಬೆಲೆ')}
              </p>
              <p className="font-mono-num text-2xl font-bold text-emerald-950 mt-1">
                ₹{forecast.forecast14DayPrice.toFixed(2)}/{kgUnit}
              </p>
              <p className="text-xs text-emerald-800/70 mt-1">
                {t('90% confidence interval shown', '90% ವಿಶ್ವಾಸಾರ್ಹ ಶ್ರೇಣಿ ತೋರಿಸಲಾಗಿದೆ')}
              </p>
            </div>

            <div className="bg-[#14532D] text-white rounded-xl p-4">
              <p className="text-xs text-amber-300 font-semibold">
                {t('Suggested Selling Window', 'ಶಿಫಾರಸು ಮಾಡಿದ ಮಾರಾಟ ಸಮಯ')}
              </p>
              <p className="text-xs leading-relaxed text-emerald-50 mt-1.5">
                {forecast.suggestedSellingWindow}
              </p>
            </div>
          </div>

          {/* Interactive Prediction Chart */}
          <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-emerald-950">
                  {t(
                    `30-Day Historical + 14-Day Predicted Price Trajectory (${forecast.cropName})`,
                    `30-ದಿನಗಳ ಐತಿಹಾಸಿಕ + 14-ದಿನಗಳ ಅಂದಾಜು ಬೆಲೆ ಪ್ರವೃತ್ತಿ (${localizeCrop(forecast.cropName)})`,
                  )}
                </h2>
                <p className="text-xs text-emerald-900/65">
                  {t('Model:', 'ಮಾದರಿ:')} {forecast.modelName}
                </p>
              </div>
              <LineIcon className="w-5 h-5 text-emerald-700 hidden sm:block" />
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#335241' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#335241' }} domain={['auto', 'auto']} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="upperBound"
                    name={t('Upper 90% Est.', 'ಗರಿಷ್ಠ 90% ಅಂದಾಜು')}
                    stroke="none"
                    fill="#86EFAC"
                    fillOpacity={0.25}
                  />
                  <Area
                    type="monotone"
                    dataKey="lowerBound"
                    name={t('Lower 90% Est.', 'ಕನಿಷ್ಠ 90% ಅಂದಾಜು')}
                    stroke="none"
                    fill="#ffffff"
                    fillOpacity={0.85}
                  />
                  <Line
                    type="monotone"
                    dataKey="actual"
                    name={t('Historical Sample Price (₹/kg)', 'ಐತಿಹಾಸಿಕ ಮಾದರಿ ಬೆಲೆ (₹/ಕೆಜಿ)')}
                    stroke="#0F291E"
                    strokeWidth={2.5}
                    dot={{ r: 2 }}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    name={t('ML Predicted Curve (₹/kg)', 'ML ಅಂದಾಜು ಬೆಲೆ (₹/ಕೆಜಿ)')}
                    stroke="#D97706"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Model Evaluation Metrics */}
          <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-emerald-950 mb-1">
              {t('Model Backtest Evaluation Metrics (Trailing 10-Day Holdout)', 'ಮಾದರಿ ಹಿಂಪರೀಕ್ಷಣೆ ಮೌಲ್ಯಮಾಪನ ಮಾಪನಗಳು (ಕಳೆದ 10 ದಿನಗಳು)')}
            </h2>
            <p className="text-xs text-emerald-900/65 mb-4">
              {t(
                `Computed dynamically in real time from the historical sample dataset for ${forecast.cropName}.`,
                `${localizeCrop(forecast.cropName)} ಬೆಳೆಯ ಮಾದರಿ ದತ್ತಾಂಶದಿಂದ ನೈಜ ಸಮಯದಲ್ಲಿ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ.`,
              )}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-[#fafbf8] border border-emerald-950/10">
                <p className="text-xs text-emerald-900/65">{t('MAE (Mean Absolute Error)', 'MAE (ಸರಾಸರಿ ದೋಷ)')}</p>
                <p className="font-mono-num text-xl font-bold text-emerald-950 mt-1">
                  ₹{forecast.mae.toFixed(2)} / {kgUnit}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#fafbf8] border border-emerald-950/10">
                <p className="text-xs text-emerald-900/65">{t('RMSE (Root Mean Squared Error)', 'RMSE (ವರ್ಗಮೂಲ ದೋಷ)')}</p>
                <p className="font-mono-num text-xl font-bold text-emerald-950 mt-1">
                  ₹{forecast.rmse.toFixed(2)} / {kgUnit}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#fafbf8] border border-emerald-950/10">
                <p className="text-xs text-emerald-900/65">{t('MAPE (Mean Abs. % Error)', 'MAPE (ಶೇಕಡಾ ದೋಷ)')}</p>
                <p className="font-mono-num text-xl font-bold text-emerald-950 mt-1">
                  {forecast.mape.toFixed(1)}%
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#fafbf8] border border-emerald-950/10">
                <p className="text-xs text-emerald-900/65">{t('R² Goodness of Fit', 'R² ಮಾದರಿ ಹೊಂದಾಣಿಕೆ')}</p>
                <p className="font-mono-num text-xl font-bold text-emerald-950 mt-1">
                  {forecast.rSquared.toFixed(3)}
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
