import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import { useLanguage } from '../lib/i18n.tsx';
import type { BootstrapPayload } from '../types/harvest.ts';

interface AgriBotPageProps {
  data: BootstrapPayload;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mode?: 'ai' | 'rule-based';
}

const SUGGESTED_QUESTIONS_EN = [
  'Which buyer gives the best net return for 1,200 kg of Grade A+ tomatoes?',
  'What are today’s sample mandi prices for Paddy, Ragi, and Onion?',
  'Should I sell my Tomatoes now or join a collective selling pool?',
  'How does HARVEST IQ calculate transportation costs?',
];

const SUGGESTED_QUESTIONS_KN = [
  '1,200 ಕೆಜಿ ಗ್ರೇಡ್ A+ ಟೊಮೆಟೊಗೆ ಯಾವ ಖರೀದಿದಾರರು ಅತ್ಯುತ್ತಮ ನಿವ್ವಳ ಆದಾಯ ನೀಡುತ್ತಾರೆ?',
  'ಭತ್ತ, ರಾಗಿ ಮತ್ತು ಈರುಳ್ಳಿಯ ಇಂದಿನ ಮಾದರಿ ಮಂಡಿ ಬೆಲೆಗಳು ಎಷ್ಟು?',
  'ನನ್ನ ಟೊಮೆಟೊವನ್ನು ಈಗಲೇ ಮಾರಬೇಕೇ ಅಥವಾ ಸಾಮೂಹಿಕ ಮಾರಾಟ ಗುಂಪಿಗೆ ಸೇರಬೇಕೇ?',
  'HARVEST IQ ಸಾರಿಗೆ ವೆಚ್ಚವನ್ನು ಹೇಗೆ ಲೆಕ್ಕಹಾಕುತ್ತದೆ?',
];

export function AgriBotPage({ data }: AgriBotPageProps) {
  const { lang, t, localizeCrop, localizeDistrict } = useLanguage();
  const welcomeText =
    lang === 'kn'
      ? 'ನಮಸ್ಕಾರ! ನಾನು ಅಗ್ರಿಬಾಟ್ (AgriBot), ನಿಮ್ಮ ಸ್ಮಾರ್ಟ್ ಕೃಷಿ ಸಹಾಯಕ. ಮಾದರಿ ಮಂಡಿ ಬೆಲೆಗಳು, ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ, ಸಾರಿಗೆ ವೆಚ್ಚದ ಕಡಿತ, ಕೊಯ್ಲು ಸಮಯ ಅಥವಾ ಸಾಮೂಹಿಕ ಮಾರಾಟದ ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ.'
      : 'Namaste! I am AgriBot, your smart farming companion. Ask me about sample mandi prices, buyer matching, transport freight deductions, harvest timing, or collective selling.';

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: welcomeText,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      mode: 'ai',
    },
  ]);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome' ? [{ ...prev[0], text: welcomeText }] : prev,
    );
  }, [welcomeText]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, apiError]);

  const runRuleBasedFallback = (question: string): string => {
    const q = question.toLowerCase();
    const matchedCrop = data.crops.find(
      (c) => q.includes(c.name.toLowerCase()) || q.includes(localizeCrop(c.name).toLowerCase()),
    );
    if (matchedCrop) {
      const priceRec = data.marketPrices.find((p) => p.cropName === matchedCrop.name);
      const buyerReq = data.buyerRequirements.find((r) => r.cropName === matchedCrop.name);
      if (lang === 'kn') {
        return `[ನಿಯಮ ಆಧಾರಿತ ಪ್ರತಿಕ್ರಿಯೆ] ${localizeCrop(matchedCrop.name)} ಮಾದರಿ ದತ್ತಾಂಶ: ಇತ್ತೀಚಿನ ಮಂಡಿ ಸರಾಸರಿ ₹${priceRec?.pricePerKg ?? matchedCrop.baseMspInr}/ಕೆಜಿ (ಮೂಲ MSP ₹${matchedCrop.baseMspInr}/ಕೆಜಿ). ${
          buyerReq
            ? `ಸಿಮ್ಯುಲೇಟೆಡ್ ಖರೀದಿದಾರ ${buyerReq.companyName} (${localizeDistrict(buyerReq.district)}) ${buyerReq.requiredQuantityKg} ಕೆಜಿ ವರೆಗೆ ₹${buyerReq.offeredPricePerKg}/ಕೆಜಿ ನೀಡುತ್ತಿದ್ದಾರೆ.`
            : 'ಪ್ರಸ್ತುತ ನೇರ ಖರೀದಿದಾರರ ಕೊಡುಗೆ ಲಭ್ಯವಿಲ್ಲ.'
        }`;
      }
      return `[Rule-Based Fallback] Sample dataset for ${matchedCrop.name}: latest mandi average is ₹${priceRec?.pricePerKg ?? matchedCrop.baseMspInr}/kg (ref MSP ₹${matchedCrop.baseMspInr}/kg). ${
        buyerReq
          ? `Simulated buyer ${buyerReq.companyName} offers ₹${buyerReq.offeredPricePerKg}/kg in ${buyerReq.district} for up to ${buyerReq.requiredQuantityKg} kg.`
          : 'No open simulated buyer offers match directly right now.'
      } Note: Rule-based mode uses keyword matching over local platform tables.`;
    }
    if (q.includes('transport') || q.includes('freight') || q.includes('ಸಾರಿಗೆ')) {
      return lang === 'kn'
        ? '[ನಿಯಮ ಆಧಾರಿತ ಪ್ರತಿಕ್ರಿಯೆ] HARVEST IQ ಸಾರಿಗೆ ವೆಚ್ಚವನ್ನು ₹350–₹950 ಮೂಲ ಲೋಡಿಂಗ್ + ರಸ್ತೆ ದೂರ × max(₹11/ಕಿಮೀ, ಪ್ರಮಾಣ × ₹0.016/ಕಿಮೀ) ಮತ್ತು 1.5% ಮಂಡಿ ನಿರ್ವಹಣೆಯೊಂದಿಗೆ ಲೆಕ್ಕಹಾಕುತ್ತದೆ.'
        : '[Rule-Based Fallback] HARVEST IQ calculates freight as ₹350–₹950 base loading + road distance × max(₹11/km, qty × ₹0.016/km), plus 1.5% mandi handling.';
    }
    return lang === 'kn'
      ? `[ನಿಯಮ ಆಧಾರಿತ ಪ್ರತಿಕ್ರಿಯೆ] ಪ್ರಸ್ತುತ ${data.crops.length} ಬೆಳೆಗಳು ಮತ್ತು ${data.buyerRequirements.length} ಸಿಮ್ಯುಲೇಟೆಡ್ ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲಾಗುತ್ತಿದೆ. ಮಾದರಿ ಬೆಲೆ ತಿಳಿಯಲು ಬೆಳೆಯ ಹೆಸರನ್ನು (ಉದಾ. ಟೊಮೆಟೊ, ಭತ್ತ, ರಾಗಿ, ಅಡಿಕೆ) ನಮೂದಿಸಿ.`
      : `[Rule-Based Fallback] Currently tracking ${data.crops.length} crops and ${data.buyerRequirements.length} simulated buyer requirements. Mention a specific crop name (e.g. Tomato, Paddy, Wheat, Onion) to look up sample rates.`;
  };

  const sendMessage = async (textOverride?: string, forceRuleBased = false) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setApiError('');

    if (forceRuleBased) {
      const reply = runRuleBasedFallback(query);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          mode: 'rule-based',
        },
      ]);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    try {
      const resp = await fetch('/api/ai/agribot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: query,
          lang,
          history: messages
            .filter((m) => m.id !== 'welcome')
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const rawText = await resp.text();
      let json: { reply?: string; error?: string } = {};
      try {
        json = rawText ? (JSON.parse(rawText) as { reply?: string; error?: string }) : {};
      } catch {
        // non-JSON response
      }
      if (!resp.ok || !json.reply) {
        throw new Error(
          json.error || t('AgriBot could not answer right now. Please try again.', 'ಅಗ್ರಿಬಾಟ್ ಸದ್ಯ ಉತ್ತರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'),
        );
      }
      const replyText = json.reply;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          mode: 'ai',
        },
      ]);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const errMsg = isAbort
        ? t('AgriBot took too long to respond. Please try again or use Rule-Based Fallback below.', 'ಅಗ್ರಿಬಾಟ್ ಪ್ರತಿಕ್ರಿಯಿಸಲು ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನಿಯಮ ಆಧಾರಿತ ಉತ್ತರ ಪಡೆಯಿರಿ.')
        : err instanceof Error
        ? err.message
        : t('Unable to reach AI assistant.', 'AI ಸಹಾಯಕರನ್ನು ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.');
      setApiError(errMsg);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const suggested = lang === 'kn' ? SUGGESTED_QUESTIONS_KN : SUGGESTED_QUESTIONS_EN;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('AgriBot – Your Smart Farming Companion', 'ಅಗ್ರಿಬಾಟ್ (AgriBot) – ನಿಮ್ಮ ಸ್ಮಾರ್ಟ್ ಕೃಷಿ ಸಹಾಯಕ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              'Grounded in live PostgreSQL crop prices, buyer requirements, and transport cost formulas.',
              'ನೇರ PostgreSQL ಬೆಳೆ ಬೆಲೆಗಳು, ಖರೀದಿದಾರರ ಬೇಡಿಕೆಗಳು ಮತ್ತು ಸಾರಿಗೆ ವೆಚ್ಚದ ಸೂತ್ರಗಳನ್ನು ಆಧರಿಸಿದೆ.',
            )}
          </p>
        </div>
        <span className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start">
          {t('Uses Sample & Simulated Market Context', 'ಮಾದರಿ ಮತ್ತು ಸಿಮ್ಯುಲೇಟೆಡ್ ಮಾರುಕಟ್ಟೆ ದತ್ತಾಂಶ')}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Suggested Questions Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
            <h2 className="font-display text-sm font-bold text-emerald-950 mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>{t('Suggested Questions', 'ಸೂಚಿಸಲಾದ ಪ್ರಶ್ನೆಗಳು')}</span>
            </h2>
            <div className="space-y-2">
              {suggested.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="w-full text-left p-3 rounded-lg bg-[#fafbf8] hover:bg-emerald-50 border border-emerald-950/10 text-xs text-emerald-950 leading-relaxed transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Chat Interface */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-emerald-950/10 flex flex-col h-[560px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex items-start gap-3 ${
                  m.role === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    m.role === 'user'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#fafbf8] border border-emerald-950/10 text-emerald-950'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>
                  <p
                    className={`text-[10px] mt-1.5 ${
                      m.role === 'user' ? 'text-emerald-100/75' : 'text-emerald-900/55'
                    }`}
                  >
                    {m.timestamp}
                    {m.mode === 'rule-based'
                      ? t(' · Rule-Based Fallback', ' · ನಿಯಮ ಆಧಾರಿತ ಪ್ರತಿಕ್ರಿಯೆ')
                      : ''}
                  </p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-900 flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="px-4 py-3 rounded-xl bg-[#fafbf8] border border-emerald-950/10 text-xs text-emerald-900/70">
                  {t(
                    'AgriBot is checking market tables and calculating...',
                    'ಅಗ್ರಿಬಾಟ್ ಮಾರುಕಟ್ಟೆ ದತ್ತಾಂಶವನ್ನು ಪರಿಶೀಲಿಸುತ್ತಿದೆ...',
                  )}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {apiError && (
            <div className="mx-5 mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex flex-wrap items-center justify-between gap-2">
              <span>{t('AI service error:', 'AI ಸೇವಾ ದೋಷ:')} {apiError}</span>
              <button
                type="button"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
                  if (lastUser) {
                    const reply = runRuleBasedFallback(lastUser.text);
                    setMessages((prev) => [
                      ...prev,
                      {
                        id: `rb-${Date.now()}`,
                        role: 'assistant',
                        text: reply,
                        timestamp: new Date().toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                        mode: 'rule-based',
                      },
                    ]);
                    setApiError('');
                  }
                }}
                className="px-2.5 py-1 bg-red-800 text-white rounded-md font-semibold cursor-pointer"
              >
                {t('Use Rule-Based Fallback', 'ನಿಯಮ ಆಧಾರಿತ ಉತ್ತರ ಪಡೆಯಿರಿ')}
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-emerald-950/10 flex items-center gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(
                'Ask about crop prices, buyer matching, transport costs, or harvest timing...',
                'ಬೆಳೆ ಬೆಲೆಗಳು, ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆ, ಸಾರಿಗೆ ವೆಚ್ಚ ಅಥವಾ ಕೊಯ್ಲು ಸಮಯದ ಬಗ್ಗೆ ಕೇಳಿ...',
              )}
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{t('Send', 'ಕಳುಹಿಸಿ')}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
