import { motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  LineChart,
  Mic,
  ShieldCheck,
  Sprout,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  CropImage,
  FloatingLeavesBackdrop,
  GENERATED_ASSETS,
  HarvestLogo,
} from '../components/AgriculturalVisuals.tsx';
import { LanguageToggle, useLanguage } from '../lib/i18n.tsx';
import type { AppPage, CropCatalogItem } from '../types/harvest.ts';

interface LandingPageProps {
  crops: CropCatalogItem[];
  onNavigate: (page: AppPage) => void;
  onDemoEnter: (role: 'farmer' | 'buyer' | 'admin') => void;
}

export function LandingPage({ crops, onNavigate, onDemoEnter }: LandingPageProps) {
  const { t, localizeCrop, localizeCategory, localizeDistrict } = useLanguage();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#fafbf8] text-[#0f291e] relative overflow-x-hidden">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#fafbf8]/95 backdrop-blur-sm border-b border-emerald-950/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HarvestLogo size={28} />
            <span className="font-display">HARVEST IQ</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-emerald-900/75">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Home', 'ಮುಖಪುಟ')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Features', 'ವೈಶಿಷ್ಟ್ಯಗಳು')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('How It Works', 'ಕಾರ್ಯವಿಧಾನ')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('market-explorer')}
              className="hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Markets', 'ಮಾರುಕಟ್ಟೆಗಳು')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('About', 'ಬಗ್ಗೆ')}
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#14532D] hover:bg-[#0f3f22] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Login', 'ಲಾಗಿನ್')}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative pt-10 pb-16 lg:pt-16 lg:pb-24">
        <FloatingLeavesBackdrop />
        <div className="max-w-7xl mx-auto px-4 sm:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-xs font-semibold tracking-wide text-emerald-800 mb-3">
                {t(
                  'Agricultural Market Linkage · Net-Return Optimization',
                  'ಕೃಷಿ ಮಾರುಕಟ್ಟೆ ಸಂಪರ್ಕ · ನಿವ್ವಳ ಆದಾಯ ಸುಧಾರಣೆ',
                )}
              </p>
              <h1
                className="font-display font-bold text-[#0f291e] tracking-tight leading-[1.12] mb-5"
                style={{ fontSize: 'clamp(2.15rem, 4vw, 3.65rem)', textWrap: 'balance' }}
              >
                {t(
                  'Grow Smarter. Sell Better. Earn More.',
                  'ಬುದ್ಧಿವಂತಿಕೆಯಿಂದ ಬೆಳೆಯಿರಿ. ಉತ್ತಮವಾಗಿ ಮಾರಿ. ಹೆಚ್ಚು ಗಳಿಸಿ.',
                )}
              </h1>
              <p className="text-base sm:text-lg text-emerald-950/75 leading-relaxed max-w-xl mb-8">
                {t(
                  'HARVEST IQ evaluates mandi prices, verified buyer requirements, road freight distances, and seasonal price forecasts so farmers choose the buyer delivering the highest net return—not just the highest headline rate.',
                  'HARVEST IQ ಮಂಡಿ ಬೆಲೆಗಳು, ಪರಿಶೀಲಿತ ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳು, ಸಾಗಾಣಿಕೆ ದೂರ ಮತ್ತು ಋತುಮಾನದ ಬೆಲೆ ಮುನ್ಸೂಚನೆಗಳನ್ನು ವಿಶ್ಲೇಷಿಸಿ ರೈತರಿಗೆ ಅತಿ ಹೆಚ್ಚು ನಿವ್ವಳ ಲಾಭ ನೀಡುವ ಖರೀದಿದಾರರನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 mb-8">
                <button
                  type="button"
                  onClick={() => onDemoEnter('farmer')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#14532D] hover:bg-[#0f3f22] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t('Get Started', 'ಪ್ರಾರಂಭಿಸಿ')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('market-explorer')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-emerald-950 bg-white border border-emerald-950/15 hover:border-emerald-950/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-emerald-700" />
                  <span>{t('Explore Markets', 'ಮಾರುಕಟ್ಟೆಗಳನ್ನು ನೋಡಿ')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-emerald-900/70">
                <span>
                  {t('All 31 Karnataka Districts & Taluks', 'ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು ಮತ್ತು ತಾಲೂಕುಗಳು')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t(`${crops.length}+ Crops Tracked`, `${crops.length}+ ಬೆಳೆಗಳ ಮಾಹಿತಿ`)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('Kannada, Hindi & English Voice', 'ಕನ್ನಡ, ಹಿಂದಿ ಮತ್ತು ಇಂಗ್ಲಿಷ್ ಧ್ವನಿ ಬೆಂಬಲ')}
                </span>
              </div>
            </motion.div>

            {/* Right Visual & Floating Data Cards */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-6 relative flex flex-col"
            >
              <div className="relative rounded-2xl overflow-hidden border border-emerald-950/10 bg-emerald-950 h-full min-h-[380px]">
                <img
                  src={GENERATED_ASSETS.heroValley}
                  alt={t(
                    'Sunlit Indian agricultural valley with lush terraced crops',
                    'ಹಚ್ಚಹಸಿರಿನ ಭಾರತೀಯ ಕೃಷಿ ಭೂಮಿ ಮತ್ತು ಬೆಳೆಗಳ ದೃಶ್ಯ',
                  )}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover min-h-[380px]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#092415]/85 via-[#092415]/25 to-transparent" />

                {/* Floating Cards Overlay */}
                <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-sm rounded-xl border border-emerald-950/10 px-4 py-3 max-w-[220px]">
                  <p className="text-[11px] font-medium text-emerald-800">
                    {t('Best Market Price (Sample)', 'ಉತ್ತಮ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ (ಮಾದರಿ)')}
                  </p>
                  <p className="font-mono-num text-xl font-bold text-emerald-950 mt-0.5">
                    ₹35.50 / {t('kg', 'ಕೆಜಿ')}
                  </p>
                  <p className="text-[11px] text-emerald-900/65 mt-0.5">
                    {localizeCrop('Tomato')} · {localizeDistrict('Bengaluru')} {t('Hub', 'ಕೇಂದ್ರ')}
                  </p>
                </div>

                <div className="absolute bottom-4 left-4 right-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white/95 backdrop-blur-sm rounded-xl border border-emerald-950/10 p-3.5">
                    <p className="text-[11px] font-medium text-emerald-800">
                      {t('Recommended Buyer', 'ಶಿಫಾರಸು ಮಾಡಿದ ಖರೀದಿದಾರ')}
                    </p>
                    <p className="text-sm font-bold text-emerald-950 mt-0.5 truncate">
                      Kaveri Agro Exports
                    </p>
                    <p className="text-xs text-emerald-900/70 mt-0.5">
                      {t('148 km · 94% match score', '148 ಕಿ.ಮೀ · 94% ಹೊಂದಾಣಿಕೆ ಅಂಕ')}
                    </p>
                  </div>
                  <div className="bg-[#14532D]/95 backdrop-blur-sm text-white rounded-xl border border-white/15 p-3.5">
                    <p className="text-[11px] font-medium text-amber-300">
                      {t('Estimated Net Return', 'ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ')}
                    </p>
                    <p className="font-mono-num text-lg font-bold text-white mt-0.5">₹39,180</p>
                    <p className="text-xs text-emerald-100/80 mt-0.5">
                      {t('After ₹2,781 freight & fees', '₹2,781 ಸಾಗಾಣಿಕೆ ಮತ್ತು ಶುಲ್ಕದ ನಂತರ')}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-Column KPI Strip below hero split */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: t('Supported Agricultural Crops', 'ಬೆಂಬಲಿತ ಕೃಷಿ ಬೆಳೆಗಳು'),
                value: `${crops.length}+`,
                sub: t('Cereals, pulses, plantation, spices, fruits', 'ಧಾನ್ಯ, ಬೇಳೆ, ತೋಟಗಾರಿಕೆ, ಮಸಾಲೆ, ಹಣ್ಣುಗಳು'),
              },
              {
                label: t('Karnataka Geographic Coverage', 'ಕರ್ನಾಟಕ ಭೌಗೋಳಿಕ ವ್ಯಾಪ್ತಿ'),
                value: t('31 Districts', '31 ಜಿಲ್ಲೆಗಳು'),
                sub: t('Complete hierarchical taluk mapping', 'ಸಂಪೂರ್ಣ ತಾಲೂಕುಗಳ ಮ್ಯಾಪಿಂಗ್'),
              },
              {
                label: t('Forecast Validation Accuracy', 'ಮುನ್ಸೂಚನೆ ನಿಖರತೆ'),
                value: '₹1.42 MAE',
                sub: t('Ridge + Fourier baseline', 'ರಿಡ್ಜ್ + ಫೋರಿಯರ್ ಮಾದರಿ'),
              },
              {
                label: t('Voice Languages Supported', 'ಬೆಂಬಲಿತ ಧ್ವನಿ ಭಾಷೆಗಳು'),
                value: t('3 Languages', '3 ಭಾಷೆಗಳು'),
                sub: t('Kannada · Hindi · English', 'ಕನ್ನಡ · ಹಿಂದಿ · ಇಂಗ್ಲಿಷ್'),
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-xl border border-emerald-950/10 p-5"
              >
                <p className="text-xs text-emerald-900/65">{stat.label}</p>
                <p className="font-mono-num text-2xl font-bold text-emerald-950 mt-1">{stat.value}</p>
                <p className="text-xs text-emerald-800/70 mt-1">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 bg-white border-y border-emerald-950/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold text-emerald-800 mb-2">
              {t('Workflow', 'ಕಾರ್ಯವಿಧಾನ')}
            </p>
            <h2 className="font-display text-3xl font-bold text-emerald-950 tracking-tight">
              {t(
                'From harvest photo to highest-margin sale in four steps',
                'ಬೆಳೆ ಫೋಟೋದಿಂದ ಅತಿ ಹೆಚ್ಚು ಲಾಭದ ಮಾರಾಟದವರೆಗೆ ನಾಲ್ಕು ಹಂತಗಳು',
              )}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: t('01. Capture or Speak', '01. ಫೋಟೋ ಅಥವಾ ಧ್ವನಿ'),
                title: t('Smart Camera or AgriVoice', 'ಸ್ಮಾರ್ಟ್ ಕ್ಯಾಮೆರಾ ಅಥವಾ ಅಗ್ರಿವಾಯ್ಸ್'),
                desc: t(
                  'Snap a crop photo for AI identification or dictate quantity in Kannada, Hindi, or English to pre-fill your listing.',
                  'ಎಐ ಗುರುತಿಸುವಿಕೆಗಾಗಿ ಬೆಳೆ ಫೋಟೋ ತೆಗೆಯಿರಿ ಅಥವಾ ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪ್ರಮಾಣ ಹೇಳಿ ಪಟ್ಟಿ ಭರ್ತಿ ಮಾಡಿ.',
                ),
                icon: Camera,
              },
              {
                num: t('02. Compare Forecasts', '02. ಮುನ್ಸೂಚನೆ ಹೋಲಿಕೆ'),
                title: t('14-Day Price Outlook', '14-ದಿನಗಳ ಬೆಲೆ ಮುನ್ನೋಟ'),
                desc: t(
                  'Inspect seasonal Ridge regression curves with MAE/RMSE error bounds to decide whether to sell immediately or hold.',
                  'ತಕ್ಷಣ ಮಾರಾಟ ಮಾಡಬೇಕೇ ಅಥವಾ ಕಾಯಬೇಕೇ ಎಂದು ನಿರ್ಧರಿಸಲು 14-ದಿನಗಳ ಬೆಲೆ ಪ್ರವೃತ್ತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
                ),
                icon: LineChart,
              },
              {
                num: t('03. Match Buyers', '03. ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ'),
                title: t('Transparent Net Margin', 'ಪಾರದರ್ಶಕ ನಿವ್ವಳ ಲಾಭ'),
                desc: t(
                  'Every buyer offer deducts estimated road freight and handling fees so you see true take-home earnings.',
                  'ಪ್ರತಿ ಖರೀದಿದಾರರ ಪ್ರಸ್ತಾವನೆಯಲ್ಲಿ ಸಾಗಾಣಿಕೆ ಮತ್ತು ನಿರ್ವಹಣಾ ಶುಲ್ಕವನ್ನು ಕಳೆದು ನಿಜವಾದ ಕೈಸೇರುವ ಲಾಭವನ್ನು ತೋರಿಸಲಾಗುತ್ತದೆ.',
                ),
                icon: TrendingUp,
              },
              {
                num: t('04. Pool & Dispatch', '04. ಒಗ್ಗೂಡಿಸಿ ಮಾರಾಟ'),
                title: t('Collective Negotiation', 'ಸಾಮೂಹಿಕ ಮಾರಾಟ ಒಪ್ಪಂದ'),
                desc: t(
                  'Combine harvest lots with neighboring farmers to hit bulk buyer minimums and unlock better per-kg rates.',
                  'ನೆರೆಯ ರೈತರೊಂದಿಗೆ ಬೆಳೆ ಒಗ್ಗೂಡಿಸಿ ಬೃಹತ್ ಖರೀದಿದಾರರ ಕನಿಷ್ಠ ಪ್ರಮಾಣ ತಲುಪಿ ಉತ್ತಮ ದರ ಪಡೆಯಿರಿ.',
                ),
                icon: Users,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="bg-[#fafbf8] rounded-xl border border-emerald-950/10 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-semibold text-emerald-800">{step.num}</span>
                      <Icon className="w-5 h-5 text-emerald-700" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-emerald-950 mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-emerald-900/75 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Features Bento Grid */}
      <section id="features" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-emerald-800 mb-2">
                {t('Platform Capabilities', 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಸಾಮರ್ಥ್ಯಗಳು')}
              </p>
              <h2 className="font-display text-3xl font-bold text-emerald-950 tracking-tight">
                {t('Built for real agricultural economics', 'ನಿಜವಾದ ಕೃಷಿ ಆರ್ಥಿಕತೆಗಾಗಿ ನಿರ್ಮಿತವಾಗಿದೆ')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('evaluation')}
              className="text-sm font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-4 cursor-pointer self-start md:self-auto"
            >
              {t('View Model Accuracy & Evaluation Metrics', 'ಮಾದರಿ ನಿಖರತೆ ಮತ್ತು ಮೌಲ್ಯಮಾಪನ ನೋಡಿ')}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-xl border border-emerald-950/10 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-emerald-800 mb-3">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="text-sm font-semibold">
                    {t('Intelligent Buyer Matching Engine', 'ಬುದ್ಧಿವಂತ ಖರೀದಿದಾರ ಹೊಂದಾಣಿಕೆ ಎಂಜಿನ್')}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold text-emerald-950 mb-3">
                  {t(
                    'Net Return = Gross Selling Value − Transport Cost − Handling Fees',
                    'ನಿವ್ವಳ ಆದಾಯ = ಒಟ್ಟು ಮಾರಾಟ ಮೌಲ್ಯ − ಸಾಗಾಣಿಕೆ ವೆಚ್ಚ − ನಿರ್ವಹಣಾ ಶುಲ್ಕ',
                  )}
                </h3>
                <p className="text-sm text-emerald-900/75 leading-relaxed max-w-2xl mb-6">
                  {t(
                    'Instead of hiding recommendations behind opaque scores, HARVEST IQ calculates Haversine road distance, vehicle freight rates, quality grade fit, and lot coverage for every buyer—highlighting Best Net Return, Closest Suitable Buyer, and Best Price Offer side by side.',
                    'ಪ್ರತಿ ಖರೀದಿದಾರರಿಗೂ ರಸ್ತೆ ದೂರ, ಸಾಗಾಣಿಕೆ ದರ, ಗುಣಮಟ್ಟದ ದರ್ಜೆ ಮತ್ತು ಬೇಡಿಕೆ ವ್ಯಾಪ್ತಿಯನ್ನು ಲೆಕ್ಕಹಾಕಿ ಉತ್ತಮ ನಿವ್ವಳ ಆದಾಯ, ಸಮೀಪದ ಖರೀದಿದಾರ ಮತ್ತು ಅತ್ಯುತ್ತಮ ಬೆಲೆ ಪ್ರಸ್ತಾವನೆಗಳನ್ನು ಪಕ್ಕಪಕ್ಕದಲ್ಲೇ ತೋರಿಸಲಾಗುತ್ತದೆ.',
                  )}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-emerald-950/10">
                <div>
                  <p className="text-xs text-emerald-900/60">
                    {t('Best Net Return', 'ಉತ್ತಮ ನಿವ್ವಳ ಆದಾಯ')}
                  </p>
                  <p className="font-mono-num text-lg font-bold text-emerald-950 mt-0.5">₹39,180</p>
                </div>
                <div>
                  <p className="text-xs text-emerald-900/60">
                    {t('Closest Buyer', 'ಸಮೀಪದ ಖರೀದಿದಾರ')}
                  </p>
                  <p className="font-mono-num text-lg font-bold text-emerald-950 mt-0.5">
                    32.6 {t('km', 'ಕಿ.ಮೀ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-emerald-900/60">
                    {t('Freight Rate Model', 'ಸಾಗಾಣಿಕೆ ದರ ಮಾದರಿ')}
                  </p>
                  <p className="font-mono-num text-lg font-bold text-emerald-950 mt-0.5">
                    ₹16/{t('km', 'ಕಿ.ಮೀ')} + {t('Base', 'ಮೂಲ')}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#14532D] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-amber-300 mb-3">
                  <Mic className="w-5 h-5" />
                  <span className="text-sm font-semibold">
                    {t('AgriVoice Multilingual', 'ಬಹುಭಾಷಾ ಅಗ್ರಿವಾಯ್ಸ್')}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold mb-3">
                  {t('Speak in Kannada, Hindi, or English', 'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ')}
                </h3>
                <p className="text-sm text-emerald-100/80 leading-relaxed mb-6">
                  {t(
                    'Dictate harvest quantities like "I have 500 kilograms of tomatoes to sell". AgriVoice extracts structured crop details and always asks for farmer review before publishing.',
                    '"ನನ್ನ ಹತ್ತಿರ 500 ಕೆಜಿ ಟೊಮೆಟೊ ಮಾರಾಟಕ್ಕಿದೆ" ಎಂದು ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿ. ಅಗ್ರಿವಾಯ್ಸ್ ಬೆಳೆಯ ವಿವರಗಳನ್ನು ಗುರುತಿಸಿ ಪ್ರಕಟಿಸುವ ಮೊದಲು ನಿಮ್ಮ ದೃಢೀಕರಣ ಕೇಳುತ್ತದೆ.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDemoEnter('farmer')}
                className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
              >
                {t('Try Farmer Workspace', 'ರೈತ ಕಾರ್ಯಕ್ಷೇತ್ರವನ್ನು ಪ್ರಯತ್ನಿಸಿ')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Crops */}
      <section className="py-16 bg-white border-y border-emerald-950/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-emerald-800 mb-2">
                {t('Crop Coverage', 'ಬೆಳೆ ವ್ಯಾಪ್ತಿ')}
              </p>
              <h2 className="font-display text-3xl font-bold text-emerald-950 tracking-tight">
                {t(
                  `${crops.length}+ Karnataka crops across 9 agricultural categories`,
                  `9 ಕೃಷಿ ವಿಭಾಗಗಳಲ್ಲಿ ${crops.length}+ ಕರ್ನಾಟಕದ ಬೆಳೆಗಳು`,
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onDemoEnter('farmer')}
              className="text-sm font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-4 cursor-pointer self-start sm:self-auto"
            >
              {t('Browse Full Crop & District Database', 'ಸಂಪೂರ್ಣ ಬೆಳೆ ಮತ್ತು ಜಿಲ್ಲಾ ಪಟ್ಟಿ ನೋಡಿ')}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {crops.slice(0, 12).map((crop) => (
              <div
                key={crop.id}
                className="rounded-xl border border-emerald-950/10 bg-[#fafbf8] overflow-hidden hover:border-emerald-700/40 transition-colors"
              >
                <CropImage
                  src={crop.imageUrl}
                  alt={`${localizeCrop(crop.name)} harvest`}
                  cropName={crop.name}
                  className="w-full h-24 object-cover"
                />
                <div className="p-3.5">
                  <p className="font-semibold text-sm text-emerald-950">{localizeCrop(crop.name)}</p>
                  <p className="text-xs text-emerald-900/65 mt-0.5">
                    {localizeCategory(crop.category)}
                  </p>
                  <p className="font-mono-num text-xs font-semibold text-emerald-800 mt-1.5">
                    {t('Ref', 'ಮೂಲ')} ₹{crop.baseMspInr}/{t('kg', 'ಕೆಜಿ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sample Testimonials & Role Quick Launch */}
      <section id="about" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold text-emerald-800">
                {t('Sample Showcase Stories · Demonstration Profiles', 'ಮಾದರಿ ರೈತರ ಅನುಭವಗಳು · ಪ್ರಾತ್ಯಕ್ಷಿಕೆ ವಿವರಗಳು')}
              </p>
              <h2 className="font-display text-3xl font-bold text-emerald-950 tracking-tight">
                {t(
                  'How HARVEST IQ demonstrates net-return gains across roles',
                  'ಎಲ್ಲಾ ಹಂತಗಳಲ್ಲಿ HARVEST IQ ನಿವ್ವಳ ಆದಾಯ ಹೆಚ್ಚಿಸುವ ವಿಧಾನ',
                )}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <img
                      src={GENERATED_ASSETS.farmerAvatar}
                      alt="Sample Farmer Ramesh Gowda"
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-emerald-950/10"
                    />
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {t('Ramesh Gowda', 'ರಮೇಶ್ ಗೌಡ')}
                      </p>
                      <p className="text-xs text-emerald-900/65">
                        {t('Sample Farmer · Mysuru', 'ಮಾದರಿ ರೈತ · ಮೈಸೂರು')}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-emerald-900/80 leading-relaxed">
                    {t(
                      '"Comparing transport cost against mandi prices showed my 1,200 kg tomato lot netted ₹3,400 more at Bengaluru Export Dock than local middlemen."',
                      '"ಮಂಡಿ ಬೆಲೆ ಮತ್ತು ಸಾಗಾಣಿಕೆ ವೆಚ್ಚವನ್ನು ಹೋಲಿಸಿದಾಗ ನನ್ನ 1,200 ಕೆಜಿ ಟೊಮೆಟೊ ಬೆಳೆಗೆ ಸ್ಥಳೀಯ ಮಧ್ಯವರ್ತಿಗಳಿಗಿಂತ ಬೆಂಗಳೂರು ರಫ್ತು ಕೇಂದ್ರದಲ್ಲಿ ₹3,400 ಹೆಚ್ಚು ನಿವ್ವಳ ಲಾಭ ದೊರೆಯಿತು."',
                    )}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold text-sm">
                      LD
                    </div>
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {t('Lakshmi Devi', 'ಲಕ್ಷ್ಮಿ ದೇವಿ')}
                      </p>
                      <p className="text-xs text-emerald-900/65">
                        {t('Sample FPO Member · Mandya', 'ಮಾದರಿ ಎಫ್‌ಪಿಒ ಸದಸ್ಯೆ · ಮಂಡ್ಯ')}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-emerald-900/80 leading-relaxed">
                    {t(
                      '"Pooling 3,400 kg of Sona Masoori rice into the Mandya Collective let us meet a 10-ton mill minimum and cut per-kg freight cost by 22%."',
                      '"ಮಂಡ್ಯ ಸಾಮೂಹಿಕ ಗುಂಪಿನಲ್ಲಿ 3,400 ಕೆಜಿ ಸೋನಾ ಮಸೂರಿ ಭತ್ತವನ್ನು ಸೇರಿಸುವುದರಿಂದ ಪ್ರತಿ ಕೆಜಿ ಸಾಗಾಣಿಕೆ ವೆಚ್ಚ 22% ರಷ್ಟು ಕಡಿಮೆಯಾಯಿತು."',
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-emerald-950/10 p-6">
              <div className="flex items-center gap-2 text-emerald-800 mb-2">
                <Sprout className="w-4 h-4" />
                <span className="text-xs font-semibold">
                  {t('Instant Role Exploration', 'ತಕ್ಷಣದ ಪೋರ್ಟಲ್ ವೀಕ್ಷಣೆ')}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-emerald-950 mb-2">
                {t('Explore All Three Platform Portals', 'ಮೂರು ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಪೋರ್ಟಲ್‌ಗಳನ್ನು ಅನ್ವೇಷಿಸಿ')}
              </h3>
              <p className="text-sm text-emerald-900/75 mb-5">
                {t(
                  'Launch a live role workspace immediately or sign in with sample login handles to save custom listings and offers to PostgreSQL.',
                  'ತಕ್ಷಣವೇ ಲೈವ್ ಕಾರ್ಯಕ್ಷೇತ್ರವನ್ನು ತೆರೆಯಿರಿ ಅಥವಾ ನಿಮ್ಮ ಸ್ವಂತ ಬೆಳೆ ಪಟ್ಟಿಗಳನ್ನು ಉಳಿಸಲು ಮಾದರಿ ಲಾಗಿನ್ ಹ್ಯಾಂಡಲ್‌ಗಳೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
                )}
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onDemoEnter('farmer')}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-[#14532D] hover:bg-[#0f3f22] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>{t('Enter Farmer Dashboard', 'ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪ್ರವೇಶಿಸಿ')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDemoEnter('buyer')}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-950/10 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>{t('Enter Buyer Procurement Portal', 'ಖರೀದಿದಾರರ ಪೋರ್ಟಲ್ ಪ್ರವೇಶಿಸಿ')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDemoEnter('admin')}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-white hover:bg-emerald-50/50 text-emerald-950 border border-emerald-950/15 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>{t('Enter Admin Analytics Console', 'ನಿರ್ವಾಹಕ ವಿಶ್ಲೇಷಣೆ ಕನ್ಸೋಲ್ ಪ್ರವೇಶಿಸಿ')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0f291e] text-emerald-100/80 py-10 border-t border-emerald-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-white font-display font-bold text-lg">
              <CheckCircle2 className="w-5 h-5 text-amber-400" />
              <span>HARVEST IQ</span>
            </div>
            <p className="text-xs text-emerald-200/70 mt-1.5 max-w-md">
              {t(
                'Academic AgriTech Demonstration Platform · Market prices, buyer offers, and freight figures use clearly labelled sample datasets alongside real PostgreSQL persistence and AI analysis.',
                'ಕೃಷಿ ತಂತ್ರಜ್ಞಾನ ಪ್ರಾತ್ಯಕ್ಷಿಕೆ ವೇದಿಕೆ · ಮಾರುಕಟ್ಟೆ ಬೆಲೆಗಳು ಮತ್ತು ಸಾಗಾಣಿಕೆ ಅಂಕಿಅಂಶಗಳೊಂದಿಗೆ ನೈಜ ದತ್ತಸಂಚಯ ಮತ್ತು ಎಐ ವಿಶ್ಲೇಷಣೆಯನ್ನು ಒಳಗೊಂಡಿದೆ.',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('evaluation')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('Evaluation & Metrics', 'ಮೌಲ್ಯಮಾಪನ ಮಾಪನಗಳು')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('market-explorer')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('Market Map', 'ಮಾರುಕಟ್ಟೆ ನಕ್ಷೆ')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('Sign In', 'ಸೈನ್ ಇನ್')}
            </button>
            <span>contact@harvestiq.demo</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
