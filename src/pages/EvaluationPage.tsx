import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, LineChart } from 'lucide-react';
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
  CropCatalogItem,
  ForecastOutput,
  KarnatakaDistrictItem,
  KarnatakaTalukItem,
} from '../types/harvest.ts';

interface BenchmarkRow {
  crop: string;
  mae: number;
  rmse: number;
  mape: number;
  rSquared: number;
}

interface EvaluationPageProps {
  crops?: CropCatalogItem[];
  districts?: KarnatakaDistrictItem[];
  taluks?: KarnatakaTalukItem[];
}

export function EvaluationPage({ crops, districts, taluks }: EvaluationPageProps) {
  const { t, localizeCrop } = useLanguage();
  const [benchmarks, setBenchmarks] = useState<BenchmarkRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const benchmarkCrops = [
      'Tomato',
      'Paddy',
      'Ragi',
      'Toor',
      'Arecanut',
      'Coffee',
      'Onion',
      'Chilli',
    ];
    Promise.all(
      benchmarkCrops.map(async (c) => {
        const resp = await fetch(`/api/predictions?crop=${encodeURIComponent(c)}`);
        const json = await resp.json();
        const f: ForecastOutput | undefined = json.forecast;
        if (!f) return null;
        return {
          crop: c,
          mae: f.mae,
          rmse: f.rmse,
          mape: f.mape,
          rSquared: f.rSquared,
        };
      }),
    )
      .then((rows) => setBenchmarks(rows.filter((r): r is BenchmarkRow => r !== null)))
      .finally(() => setLoading(false));
  }, []);

  const districtCount = districts?.length || 31;
  const talukCount = taluks?.length || 236;
  const cropCount = crops?.length || 54;

  const localizedBenchmarks = benchmarks.map((b) => ({
    ...b,
    cropLabel: localizeCrop(b.crop),
  }));

  const scenarios = [
    {
      scenario: t('1,200 kg Tomato (Mysuru)', '1,200 ಕೆಜಿ ಟೊಮೆಟೊ (ಮೈಸೂರು)'),
      localSpotNet: 33200,
      recommendedBuyerNet: 39180,
      collectiveNet: 40950,
    },
    {
      scenario: t('2,800 kg Paddy (Mandya)', '2,800 ಕೆಜಿ ಭತ್ತ (ಮಂಡ್ಯ)'),
      localSpotNet: 103400,
      recommendedBuyerNet: 112640,
      collectiveNet: 116800,
    },
    {
      scenario: t('1,500 kg Arecanut (Shivamogga)', '1,500 ಕೆಜಿ ಅಡಿಕೆ (ಶಿವಮೊಗ್ಗ)'),
      localSpotNet: 642000,
      recommendedBuyerNet: 678500,
      collectiveNet: 691200,
    },
  ];

  const architectureNotes = [
    t(
      'Buyer Matching Latency: Deterministic O(N) weighted ranking over distance, grade, and net margin.',
      'ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ ವೇಗ: ದೂರ, ದರ್ಜೆ ಮತ್ತು ನಿವ್ವಳ ಲಾಭದ ಆಧಾರದ ಮೇಲೆ ವೇಗವಾದ O(N) ಶ್ರೇಣೀಕರಣ.',
    ),
    t(
      'Image Classification: Gemini Vision multimodal identification with mandatory farmer review gate.',
      'ಚಿತ್ರ ವರ್ಗೀಕರಣ: ರೈತರ ಕಡ್ಡಾಯ ದೃಢೀಕರಣದೊಂದಿಗೆ Gemini Vision ಬಹು-ಮಾಧ್ಯಮ ಬೆಳೆ ಗುರುತಿಸುವಿಕೆ.',
    ),
    t(
      `Database Integrity: 17 normalized PostgreSQL tables covering all ${districtCount} Karnataka districts, ${talukCount} taluks, and ${cropCount}+ crops via Drizzle ORM.`,
      `ಡೇಟಾಬೇಸ್ ಸಮಗ್ರತೆ: Drizzle ORM ಮೂಲಕ ಎಲ್ಲಾ ${districtCount} ಕರ್ನಾಟಕ ಜಿಲ್ಲೆಗಳು, ${talukCount} ತಾಲೂಕುಗಳು ಮತ್ತು ${cropCount}+ ಬೆಳೆಗಳನ್ನು ಒಳಗೊಂಡ 17 PostgreSQL ಕೋಷ್ಟಕಗಳು.`,
    ),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-emerald-950">
          {t('Model Evaluation & Project Analytics', 'ಮಾದರಿ ಮೌಲ್ಯಮಾಪನ ಮತ್ತು ಯೋಜನೆ ವಿಶ್ಲೇಷಣೆ')}
        </h1>
        <p className="text-sm text-emerald-900/70 mt-0.5">
          {t(
            `Quantitative evaluation of price forecasting error metrics (MAE, RMSE) across ${districtCount} Karnataka districts, ${talukCount} taluks, and ${cropCount}+ crops.`,
            `${districtCount} ಕರ್ನಾಟಕ ಜಿಲ್ಲೆಗಳು, ${talukCount} ತಾಲೂಕುಗಳು ಮತ್ತು ${cropCount}+ ಬೆಳೆಗಳ ಬೆಲೆ ಮುನ್ಸೂಚನೆ ದೋಷ ಮಾಪನಗಳ (MAE, RMSE) ಪರಿಮಾಣಾತ್ಮಕ ಮೌಲ್ಯಮಾಪನ.`,
          )}
        </p>
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>{t('Academic Transparency Notice:', 'ಶೈಕ್ಷಣಿಕ ಪಾರದರ್ಶಕತೆ ಸೂಚನೆ:')}</strong>{' '}
          {t(
            'Metrics below are computed live on the sample historical mandi dataset and simulated buyer offer scenarios. They demonstrate the ML pipeline and net-return math and do not represent guaranteed commercial prices.',
            'ಕೆಳಗಿನ ಮಾಪನಗಳನ್ನು ಮಾದರಿ ಐತಿಹಾಸಿಕ ಮಂಡಿ ದತ್ತಾಂಶ ಮತ್ತು ಖರೀದಿದಾರರ ಸನ್ನಿವೇಶಗಳ ಮೇಲೆ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ. ಇವು ML ಪೈಪ್‌ಲೈನ್ ಮತ್ತು ನಿವ್ವಳ ಲಾಭದ ಗಣಿತವನ್ನು ಪ್ರದರ್ಶಿಸುತ್ತವೆ ಮತ್ತು ಖಚಿತ ವಾಣಿಜ್ಯ ಬೆಲೆಗಳನ್ನು ಪ್ರತಿನಿಧಿಸುವುದಿಲ್ಲ.',
          )}
        </span>
      </div>

      {/* Live ML Prediction Benchmarks */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <LineChart className="w-5 h-5 text-emerald-700" />
          <h2 className="font-display text-lg font-bold text-emerald-950">
            {t(
              'Ridge + Fourier Price Forecasting Accuracy Across Karnataka Crop Categories',
              'ಕರ್ನಾಟಕದ ಬೆಳೆ ವರ್ಗಗಳಲ್ಲಿ Ridge + Fourier ಬೆಲೆ ಮುನ್ಸೂಚನೆ ನಿಖರತೆ',
            )}
          </h2>
        </div>

        {loading ? (
          <p className="text-sm text-emerald-900/70">
            {t('Computing live backtest metrics...', 'ಲೈವ್ ಬ್ಯಾಕ್‌ಟೆಸ್ಟ್ ಮಾಪನಗಳನ್ನು ಲೆಕ್ಕಹಾಕಲಾಗುತ್ತಿದೆ...')}
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={localizedBenchmarks}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
                  <XAxis dataKey="cropLabel" tick={{ fontSize: 11, fill: '#335241' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#335241' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="mae"
                    name={t('MAE (₹/kg)', 'MAE (₹/ಕೆಜಿ)')}
                    fill="#16A34A"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="rmse"
                    name={t('RMSE (₹/kg)', 'RMSE (₹/ಕೆಜಿ)')}
                    fill="#D97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-6 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#fafbf8] text-emerald-900/75 border-b border-emerald-950/10">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">{t('Crop', 'ಬೆಳೆ')}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">MAE</th>
                    <th className="py-2.5 px-3 font-semibold text-right">RMSE</th>
                    <th className="py-2.5 px-3 font-semibold text-right">MAPE</th>
                    <th className="py-2.5 px-3 font-semibold text-right">R²</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/10">
                  {benchmarks.map((b) => (
                    <tr key={b.crop}>
                      <td className="py-2.5 px-3 font-semibold text-emerald-950">
                        {localizeCrop(b.crop)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">₹{b.mae.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">₹{b.rmse.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{b.mape.toFixed(1)}%</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {b.rSquared.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Simulated Selling Return Comparison */}
      <div className="bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-emerald-950 mb-1">
          {t(
            'Sample Farmer Net-Return Scenarios (Individual vs Matched vs Collective)',
            'ಮಾದರಿ ರೈತರ ನಿವ್ವಳ ಆದಾಯ ಸನ್ನಿವೇಶಗಳು (ವೈಯಕ್ತಿಕ vs ಹೊಂದಾಣಿಕೆ vs ಸಾಮೂಹಿಕ)',
          )}
        </h2>
        <p className="text-xs text-emerald-900/65 mb-5">
          {t(
            'Demonstrating net earnings after road freight and handling deductions (Simulated Scenarios)',
            'ರಸ್ತೆ ಸಾಗಣೆ ಮತ್ತು ನಿರ್ವಹಣಾ ವೆಚ್ಚ ಕಳೆದ ನಂತರದ ನಿವ್ವಳ ಆದಾಯ (ಮಾದರಿ ಸನ್ನಿವೇಶಗಳು)',
          )}
        </p>

        <div className="h-64 w-full mb-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={scenarios}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ece5" />
              <XAxis dataKey="scenario" tick={{ fontSize: 11, fill: '#335241' }} />
              <YAxis tick={{ fontSize: 11, fill: '#335241' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                dataKey="localSpotNet"
                name={t('Local Spot Sale (₹)', 'ಸ್ಥಳೀಯ ಮಾರಾಟ (₹)')}
                fill="#94A3B8"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="recommendedBuyerNet"
                name={t('AI Matched Buyer (₹)', 'AI ಹೊಂದಾಣಿಕೆ ಖರೀದಿದಾರ (₹)')}
                fill="#16A34A"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="collectiveNet"
                name={t('Collective Pool Est. (₹)', 'ಸಾಮೂಹಿಕ ಗುಂಪು ಅಂದಾಜು (₹)')}
                fill="#14532D"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {architectureNotes.map((note) => (
            <div
              key={note}
              className="p-3.5 rounded-lg bg-[#fafbf8] border border-emerald-950/10 text-xs text-emerald-900/80 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{note}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

