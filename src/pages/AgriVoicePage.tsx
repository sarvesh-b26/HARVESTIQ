import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VoiceDraftPayload } from './AddCropPage.tsx';
import { useLanguage } from '../lib/i18n.tsx';
import type { AppPage } from '../types/harvest.ts';

type VoiceLang = 'en-IN' | 'kn-IN' | 'hi-IN';

interface AgriVoicePageProps {
  onApplyVoiceDraft: (draft: VoiceDraftPayload) => void;
  onNavigate: (page: AppPage) => void;
}

interface VoiceTurn {
  id: string;
  speaker: 'farmer' | 'agrivoice';
  text: string;
  language: VoiceLang;
  timestamp: string;
}

const SUGGESTED_COMMANDS: Record<VoiceLang, string[]> = {
  'en-IN': [
    'I have 500 kilograms of tomatoes to sell',
    'Find the best market for my Rice harvest',
    'Check today’s available crop prices',
    'Calculate estimated selling profit for 1200 kg Onion',
  ],
  'kn-IN': [
    'ನನ್ನ ಬಳಿ ಮಾರಾಟ ಮಾಡಲು 500 ಕೆಜಿ ಟೊಮೆಟೊ ಇದೆ',
    'ಇಂದಿನ ಅಕ್ಕಿ ಮತ್ತು ರಾಗಿ ಬೆಲೆಗಳನ್ನು ತಿಳಿಸಿ',
    'ನನ್ನ ಬೆಳೆಗೆ ಉತ್ತಮ ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ',
  ],
  'hi-IN': [
    'मेरे पास बेचने के लिए 500 किलो टमाटर हैं',
    'आज के गेहूं और धान के मंडी भाव बताएं',
    'मेरी फसल के लिए सबसे अच्छा खरीदार खोजें',
  ],
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read recorded audio data.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio data.'));
    reader.readAsDataURL(blob);
  });
}

export function AgriVoicePage({ onApplyVoiceDraft, onNavigate }: AgriVoicePageProps) {
  const { lang, t, localizeCrop } = useLanguage();
  const [language, setLanguage] = useState<VoiceLang>(lang === 'kn' ? 'kn-IN' : 'en-IN');
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [manualText, setManualText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [pendingDraft, setPendingDraft] = useState<{
    cropName: string;
    quantityKg: number;
    expectedPricePerKg?: number;
    missingFields: string[];
  } | null>(null);

  const initVoiceText =
    lang === 'kn'
      ? 'ನಮಸ್ಕಾರ! ಮೈಕ್ರೊಫೋನ್ ಒತ್ತಿ ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ, ನಂತರ ನಿಲ್ಲಿಸಲು ಮತ್ತೊಮ್ಮೆ ಒತ್ತಿ — ಉದಾಹರಣೆಗೆ: "ನನ್ನ ಬಳಿ ಮಾರಾಟ ಮಾಡಲು 500 ಕೆಜಿ ಟೊಮೆಟೊ ಇದೆ".'
      : 'Hello! Tap the microphone, speak in Kannada, Hindi, or English, then tap again to send—for example: "I have 500 kilograms of tomatoes to sell."';

  const [history, setHistory] = useState<VoiceTurn[]>([
    {
      id: 'init',
      speaker: 'agrivoice',
      text: initVoiceText,
      language: lang === 'kn' ? 'kn-IN' : 'en-IN',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  useEffect(() => {
    setLanguage(lang === 'kn' ? 'kn-IN' : 'en-IN');
    setHistory((prev) =>
      prev.length === 1 && prev[0].id === 'init'
        ? [{ ...prev[0], text: initVoiceText, language: lang === 'kn' ? 'kn-IN' : 'en-IN' }]
        : prev,
    );
  }, [lang, initVoiceText]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const maxRecordTimerRef = useRef<number | null>(null);
  const historyEndRef = useRef<HTMLDivElement | null>(null);
  const languageRef = useRef<VoiceLang>(language);
  languageRef.current = language;

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, transcribing, processing, voiceError]);

  const stopMediaTracks = () => {
    if (maxRecordTimerRef.current !== null) {
      window.clearTimeout(maxRecordTimerRef.current);
      maxRecordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        setAvailableVoices(window.speechSynthesis.getVoices());
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopMediaTracks();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const hasExactLanguageVoice = availableVoices.some(
    (v) => v.lang.toLowerCase().startsWith(language.split('-')[0].toLowerCase()),
  );

  const speakResponse = (text: string, lang: VoiceLang) => {
    if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = speechRate;
    const matchedVoice = availableVoices.find((v) =>
      v.lang.toLowerCase().startsWith(lang.split('-')[0].toLowerCase()),
    );
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const processTranscript = async (transcript: string, activeVoiceLang?: VoiceLang) => {
    const clean = transcript.trim();
    const chosenLang = activeVoiceLang ?? languageRef.current;
    if (!clean || processing) return;
    setVoiceError('');
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setHistory((prev) => [
      ...prev,
      { id: `f-${Date.now()}`, speaker: 'farmer', text: clean, language: chosenLang, timestamp: now },
    ]);

    setProcessing(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    try {
      const resp = await fetch('/api/ai/voice-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ transcript: clean, language: chosenLang }),
      });
      const rawText = await resp.text();
      let data: { result?: Record<string, any>; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { result?: Record<string, any>; error?: string }) : {};
      } catch {
        // non-JSON response
      }
      if (!resp.ok) {
        throw new Error(
          data.error || t('AgriVoice could not process your request right now.', 'ಅಗ್ರಿವಾಯ್ಸ್ ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'),
        );
      }
      const res = data.result ?? {};

      const replyText =
        res.replyText || t('I processed your request.', 'ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗಿದೆ.');
      setHistory((prev) => [
        ...prev,
        {
          id: `v-${Date.now()}`,
          speaker: 'agrivoice',
          text: replyText,
          language: chosenLang,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakResponse(replyText, chosenLang);

      if (res.intent === 'create_listing' && res.extractedCrop) {
        setPendingDraft({
          cropName: res.extractedCrop,
          quantityKg: res.extractedQuantityKg || 500,
          expectedPricePerKg: res.extractedPricePerKg || undefined,
          missingFields: Array.isArray(res.missingFields) ? res.missingFields : [],
        });
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      setVoiceError(
        isAbort
          ? t('Voice request timed out. Please try again.', 'ಧ್ವನಿ ವಿನಂತಿ ಸಮಯ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.')
          : err instanceof Error
          ? err.message
          : t('Unable to process voice command. Please try again.', 'ಧ್ವನಿ ಆಜ್ಞೆಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'),
      );
    } finally {
      window.clearTimeout(timeoutId);
      setProcessing(false);
    }
  };

  const transcribeRecordedBlob = async (blob: Blob, mimeType: string) => {
    setTranscribing(true);
    setVoiceError('');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    try {
      const base64Audio = await blobToBase64(blob);
      const chosenLang = languageRef.current;
      const resp = await fetch('/api/ai/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          audioBase64: base64Audio,
          mimeType,
          language: chosenLang,
        }),
      });
      const rawText = await resp.text();
      let json: { transcript?: string; error?: string } = {};
      try {
        json = rawText ? (JSON.parse(rawText) as { transcript?: string; error?: string }) : {};
      } catch {
        // non-JSON response
      }
      if (!resp.ok || !json.transcript) {
        throw new Error(
          json.error || t('Could not transcribe your voice clip. Please try typing or speaking clearly.', 'ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಲಿಪ್ಯಂತರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.'),
        );
      }
      await processTranscript(json.transcript, chosenLang);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      setVoiceError(
        isAbort
          ? t('Voice transcription timed out. Please try a shorter clip or type below.', 'ಧ್ವನಿ ಲಿಪ್ಯಂತರ ಸಮಯ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ಚಿಕ್ಕದಾಗಿ ಮಾತನಾಡಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.')
          : err instanceof Error
          ? err.message
          : t('Voice transcription failed. You can type your message below.', 'ಧ್ವನಿ ಲಿಪ್ಯಂತರ ವಿಫಲವಾಗಿದೆ. ನೀವು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಬಹುದು.'),
      );
    } finally {
      window.clearTimeout(timeoutId);
      setTranscribing(false);
    }
  };

  const toggleListening = async () => {
    setVoiceError('');
    if (transcribing || processing) return;

    if (listening && mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        stopMediaTracks();
        setListening(false);
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError(
        t(
          'Microphone audio recording is not available in this browser view. Use the text box or suggested commands below.',
          'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ರೆಕಾರ್ಡಿಂಗ್ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗಿನ ಪಠ್ಯ ಪೆಟ್ಟಿಗೆ ಅಥವಾ ಸೂಚಿಸಿದ ಆಜ್ಞೆಗಳನ್ನು ಬಳಸಿ.',
        ),
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const candidateTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime =
        candidateTypes.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          audioChunksRef.current.push(evt.data);
        }
      };

      recorder.onerror = () => {
        stopMediaTracks();
        setListening(false);
        setVoiceError(
          t(
            'Audio recording was interrupted. Please try again or type your command below.',
            'ಧ್ವನಿ ರೆಕಾರ್ಡಿಂಗ್ ಸ್ಥಗಿತಗೊಂಡಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
          ),
        );
      };

      recorder.onstop = () => {
        setListening(false);
        stopMediaTracks();
        const finalMime = recorder.mimeType || chosenMime || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: finalMime });
        audioChunksRef.current = [];
        if (audioBlob.size < 250) {
          setVoiceError(
            t(
              'Recording was too short. Tap the mic, speak your full sentence, then tap again to stop.',
              'ರೆಕಾರ್ಡಿಂಗ್ ತುಂಬಾ ಚಿಕ್ಕದಾಗಿದೆ. ಮೈಕ್ ಒತ್ತಿ ಪೂರ್ಣ ವಾಕ್ಯ ಮಾತನಾಡಿ ನಂತರ ನಿಲ್ಲಿಸಲು ಮತ್ತೊಮ್ಮೆ ಒತ್ತಿ.',
            ),
          );
          return;
        }
        transcribeRecordedBlob(audioBlob, finalMime);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setListening(true);

      // Auto-stop after 20 seconds so recordings stay concise and fast
      maxRecordTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 20000);
    } catch (err) {
      stopMediaTracks();
      setListening(false);
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setVoiceError(
          t(
            'Microphone permission was denied. Allow microphone access in your browser address bar, or type / tap a command below.',
            'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
          ),
        );
      } else if (errName === 'NotFoundError') {
        setVoiceError(
          t(
            'No microphone device was found. Connect a microphone or type your command below.',
            'ಯಾವುದೇ ಮೈಕ್ರೊಫೋನ್ ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
          ),
        );
      } else {
        setVoiceError(
          t(
            'Could not access the microphone in this preview window. You can type or tap any suggested command below.',
            'ಈ ಪೂರ್ವವೀಕ್ಷಣೆ ವಿಂಡೋದಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಪ್ರವೇಶಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಕೆಳಗಿನ ಆಜ್ಞೆಗಳನ್ನು ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಒತ್ತಿರಿ.',
          ),
        );
      }
    }
  };

  const confirmAndOpenListingForm = () => {
    if (!pendingDraft) return;
    onApplyVoiceDraft({
      cropName: pendingDraft.cropName,
      quantityKg: pendingDraft.quantityKg,
      expectedPricePerKg: pendingDraft.expectedPricePerKg,
      notes: 'Drafted via AgriVoice — reviewed by farmer.',
    });
    onNavigate('add-crop');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('AgriVoice — Multilingual Voice Assistant', 'ಅಗ್ರಿವಾಯ್ಸ್ (AgriVoice) — ಬಹುಭಾಷಾ ಧ್ವನಿ ಸಹಾಯಕ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              'Speak in Kannada, Hindi, or Indian English to check prices, match buyers, or draft a crop listing safely.',
              'ಬೆಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲು, ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಲು ಅಥವಾ ಸುರಕ್ಷಿತವಾಗಿ ಬೆಳೆ ಪಟ್ಟಿ ಸಿದ್ಧಪಡಿಸಲು ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ.',
            )}
          </p>
        </div>

        {/* Language Selector */}
        <div className="flex items-center gap-1 p-1 bg-emerald-950/5 rounded-lg self-start">
          {[
            { code: 'en-IN' as VoiceLang, label: 'English (IN)' },
            { code: 'kn-IN' as VoiceLang, label: 'ಕನ್ನಡ (Kannada)' },
            { code: 'hi-IN' as VoiceLang, label: 'हिन्दी (Hindi)' },
          ].map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === l.code
                  ? 'bg-[#14532D] text-white'
                  : 'text-emerald-900/75 hover:text-emerald-950'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {!hasExactLanguageVoice && availableVoices.length > 0 && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            {t(
              `This device does not have a native ${language} Text-to-Speech voice installed. Written responses in your chosen language will still appear clearly below.`,
              `ಈ ಸಾಧನದಲ್ಲಿ ${language} ಧ್ವನಿ (Text-to-Speech) ಲಭ್ಯವಿಲ್ಲದಿರಬಹುದು. ಆದರೂ ನಿಮ್ಮ ಆಯ್ಕೆಯ ಭಾಷೆಯಲ್ಲಿ ಲಿಖಿತ ಉತ್ತರಗಳು ಕೆಳಗೆ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣಿಸುತ್ತವೆ.`,
            )}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Voice Controls Panel */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#14532D] text-white rounded-2xl p-6 text-center flex flex-col items-center">
            <p className="text-xs font-semibold text-amber-300 mb-4">
              {listening
                ? t('Recording — Speak clearly, then tap mic again to send...', 'ರೆಕಾರ್ಡಿಂಗ್ ಆಗುತ್ತಿದೆ — ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ, ನಂತರ ಕಳುಹಿಸಲು ಮತ್ತೊಮ್ಮೆ ಒತ್ತಿ...')
                : transcribing
                ? t('Transcribing your voice...', 'ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಲಿಪ್ಯಂತರಿಸಲಾಗುತ್ತಿದೆ...')
                : processing
                ? t('Analyzing voice command...', 'ಧ್ವನಿ ಆಜ್ಞೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...')
                : speaking
                ? t('Speaking response...', 'ಉತ್ತರವನ್ನು ಓದಲಾಗುತ್ತಿದೆ...')
                : `${t('Tap mic to speak', 'ಮಾತನಾಡಲು ಮೈಕ್ ಒತ್ತಿ')} (${language})`}
            </p>

            {/* Animated Mic Button */}
            <button
              type="button"
              disabled={transcribing || processing}
              onClick={toggleListening}
              aria-label={listening ? 'Stop voice recording' : 'Start voice recording'}
              className={`w-24 h-24 rounded-full flex items-center justify-center transition-transform cursor-pointer disabled:opacity-60 ${
                listening
                  ? 'bg-amber-400 text-emerald-950 scale-105'
                  : 'bg-white text-[#14532D] hover:scale-105'
              }`}
            >
              {listening ? <MicOff className="w-9 h-9" /> : <Mic className="w-9 h-9" />}
            </button>

            {/* Audio Waveform Animation */}
            <div className="flex items-center justify-center gap-1.5 h-10 mt-5">
              {[0.1, 0.25, 0.4, 0.15, 0.35, 0.5, 0.2].map((delay, idx) => (
                <span
                  key={idx}
                  className={`w-1.5 rounded-full bg-amber-300 ${
                    listening || speaking ? 'animate-voice-wave h-8' : 'h-2 opacity-40'
                  }`}
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>

            {/* Playback Controls */}
            <div className="w-full mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? t('Unmute', 'ಧ್ವನಿ ಆನ್') : t('Mute', 'ಮ್ಯೂಟ್')}</span>
                </button>
                {speaking && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-400 text-emerald-950 font-semibold cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    <span>{t('Stop', 'ನಿಲ್ಲಿಸಿ')}</span>
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2">
                <span className="text-emerald-100/80">
                  {t('Speed', 'ವೇಗ')} {speechRate.toFixed(2)}x
                </span>
                <input
                  type="range"
                  min="0.75"
                  max="1.35"
                  step="0.05"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(Number(e.target.value))}
                  className="w-20 accent-amber-400"
                />
              </label>
            </div>
          </div>

          {/* Pending Voice-Assisted Crop Listing Confirmation Card */}
          {pendingDraft && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-emerald-950">
                {t('Voice-Assisted Listing Draft (Needs Confirmation)', 'ಧ್ವನಿ-ಆಧಾರಿತ ಬೆಳೆ ಪಟ್ಟಿ (ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ)')}
              </h2>
              <div className="text-xs text-emerald-950 space-y-1">
                <p>
                  <strong>{t('Crop Identified:', 'ಗುರುತಿಸಿದ ಬೆಳೆ:')}</strong>{' '}
                  {localizeCrop(pendingDraft.cropName)}
                </p>
                <p>
                  <strong>{t('Quantity Extracted:', 'ಪ್ರಮಾಣ:')}</strong> {pendingDraft.quantityKg}{' '}
                  {t('kg', 'ಕೆಜಿ')}
                </p>
                {pendingDraft.missingFields.length > 0 && (
                  <p className="text-amber-900">
                    <strong>{t('Missing Details to Confirm:', 'ದೃಢೀಕರಿಸಬೇಕಾದ ವಿವರಗಳು:')}</strong>{' '}
                    {pendingDraft.missingFields.join(', ')}
                  </p>
                )}
              </div>
              <p className="text-[11px] text-emerald-900/75">
                {t(
                  'HARVEST IQ never publishes listings automatically from voice alone. Review and confirm all fields before publishing.',
                  'HARVEST IQ ಧ್ವನಿಯಿಂದ ನೇರವಾಗಿ ಪ್ರಕಟಿಸುವುದಿಲ್ಲ. ಪ್ರಕಟಿಸುವ ಮೊದಲು ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.',
                )}
              </p>
              <button
                type="button"
                onClick={confirmAndOpenListingForm}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <span>{t('Review & Edit Crop Listing Form', 'ಬೆಳೆ ಪಟ್ಟಿ ಫಾರ್ಮ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸಂಪಾದಿಸಿ')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Suggested Voice Commands */}
          <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
            <h2 className="font-display text-sm font-bold text-emerald-950 mb-3">
              {t('Try Speaking or Tapping a Command', 'ಮಾತನಾಡಿ ಅಥವಾ ಕೆಳಗಿನ ಆಜ್ಞೆಯನ್ನು ಒತ್ತಿರಿ')}
            </h2>
            <div className="space-y-2">
              {SUGGESTED_COMMANDS[language].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => processTranscript(cmd)}
                  className="w-full text-left p-2.5 rounded-lg bg-[#fafbf8] hover:bg-emerald-50 border border-emerald-950/10 text-xs text-emerald-950 cursor-pointer"
                >
                  &ldquo;{cmd}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Conversation History & Text Fallback */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 flex flex-col h-[580px]">
          <div className="p-4 border-b border-emerald-950/10 flex items-center justify-between">
            <span className="font-display text-sm font-bold text-emerald-950">
              {t('Voice Transcript & Responses', 'ಧ್ವನಿ ಸಂಭಾಷಣೆ ಮತ್ತು ಉತ್ತರಗಳು')}
            </span>
            <span className="text-xs text-emerald-800/70">
              {t('Grounded in Live DB', 'ನೇರ ದತ್ತಾಂಶ ಆಧಾರಿತ')}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
            {history.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.speaker === 'farmer' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    turn.speaker === 'farmer'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#fafbf8] border border-emerald-950/10 text-emerald-950'
                  }`}
                >
                  <p>{turn.text}</p>
                  <p
                    className={`text-[10px] mt-1 ${
                      turn.speaker === 'farmer' ? 'text-emerald-100/75' : 'text-emerald-900/55'
                    }`}
                  >
                    {turn.speaker === 'farmer' ? t('You', 'ನೀವು') : t('AgriVoice', 'ಅಗ್ರಿವಾಯ್ಸ್')} ·{' '}
                    {turn.language} · {turn.timestamp}
                  </p>
                </div>
              </div>
            ))}
            {(transcribing || processing) && (
              <div className="flex items-start">
                <div className="px-4 py-3 rounded-xl bg-[#fafbf8] border border-emerald-950/10 text-xs text-emerald-900/75">
                  {transcribing
                    ? t('Converting speech to text via Gemini audio...', 'ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಲಾಗುತ್ತಿದೆ...')
                    : t('Checking live Karnataka crop prices & buyers...', 'ನೇರ ಬೆಲೆ ಮತ್ತು ಖರೀದಿದಾರರ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...')}
                </div>
              </div>
            )}
            <div ref={historyEndRef} />
          </div>

          {voiceError && (
            <div className="mx-5 mb-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {voiceError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualText.trim() || processing || transcribing) return;
              const textToSend = manualText;
              setManualText('');
              processTranscript(textToSend);
            }}
            className="p-4 border-t border-emerald-950/10 flex items-center gap-2.5"
          >
            <input
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={t(
                'Type your question or command in Kannada, Hindi, or English...',
                'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಅಥವಾ ಆಜ್ಞೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ...',
              )}
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-emerald-950/15 focus:outline-none focus:border-emerald-700"
            />
            <button
              type="submit"
              disabled={processing || transcribing || !manualText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-50 text-white text-sm font-semibold rounded-lg cursor-pointer"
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
