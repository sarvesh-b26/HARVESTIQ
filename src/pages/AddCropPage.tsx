import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  SwitchCamera,
  Trash2,
  Upload,
  VideoOff,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { useLanguage } from '../lib/i18n.tsx';
import {
  CROP_CATEGORIES,
  LocationCropSelector,
  SearchableDistrictSelect,
  TalukSelect,
} from '../components/KarnatakaSelectors.tsx';
import type {
  AppPage,
  CropCatalogItem,
  KarnatakaDistrictItem,
  UserRecord,
} from '../types/harvest.ts';

export interface VoiceDraftPayload {
  cropName?: string;
  quantityKg?: number;
  expectedPricePerKg?: number;
  notes?: string;
}

interface AddCropPageProps {
  crops: CropCatalogItem[];
  districts: KarnatakaDistrictItem[];
  activeUser: UserRecord;
  isFirebaseAuthed: boolean;
  voiceDraft: VoiceDraftPayload | null;
  onClearVoiceDraft: () => void;
  onCreated: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
}

const CATEGORIES = CROP_CATEGORIES.filter((c) => c !== 'All');

async function compressDataUrl(sourceUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 960;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => reject(new Error('Failed to process image file.'));
    img.src = sourceUrl;
  });
}

export function AddCropPage({
  crops,
  districts,
  activeUser,
  isFirebaseAuthed,
  voiceDraft,
  onClearVoiceDraft,
  onCreated,
  onNavigate,
}: AddCropPageProps) {
  const { lang, t, localizeCategory, localizeGrade } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedImages, setCapturedImages] = useState<string[]>([]);

  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [aiObservations, setAiObservations] = useState('');

  // Form fields (always farmer-editable & requiring explicit confirmation)
  const [cropName, setCropName] = useState(voiceDraft?.cropName || 'Tomato');
  const [category, setCategory] = useState('Vegetables');
  const [quantityKg, setQuantityKg] = useState(voiceDraft?.quantityKg ? String(voiceDraft.quantityKg) : '500');
  const [qualityGrade, setQualityGrade] = useState('Grade A');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [expectedPricePerKg, setExpectedPricePerKg] = useState(
    voiceDraft?.expectedPricePerKg ? String(voiceDraft.expectedPricePerKg) : '30',
  );
  const [district, setDistrict] = useState(activeUser.district || 'Mysuru');
  const [taluk, setTaluk] = useState(activeUser.taluk || 'Nanjangud');
  const [farmLocation, setFarmLocation] = useState(activeUser.location || 'Nanjangud Taluk');
  const [stateName, setStateName] = useState(activeUser.state || 'Karnataka');
  const [description, setDescription] = useState(voiceDraft?.notes || '');
  const [confirmed, setConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  useEffect(() => {
    if (voiceDraft) {
      if (voiceDraft.cropName) {
        setCropName(voiceDraft.cropName);
        const match = crops.find((c) => c.name.toLowerCase() === voiceDraft.cropName!.toLowerCase());
        if (match) {
          setCategory(match.category);
          if (!voiceDraft.expectedPricePerKg) {
            setExpectedPricePerKg(String(match.baseMspInr));
          }
        }
      }
      if (voiceDraft.quantityKg) setQuantityKg(String(voiceDraft.quantityKg));
      if (voiceDraft.expectedPricePerKg) setExpectedPricePerKg(String(voiceDraft.expectedPricePerKg));
      if (voiceDraft.notes) setDescription(voiceDraft.notes);
    }
  }, [voiceDraft, crops]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (modeOverride?: 'environment' | 'user') => {
    setCameraError('');
    const targetMode = modeOverride ?? facingMode;
    try {
      stopCamera();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          t(
            'Camera API is unavailable in this browser. Use gallery upload below.',
            'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗಿನ ಗ್ಯಾಲರಿ ಅಪ್‌ಲೋಡ್ ಬಳಸಿ.',
          ),
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: targetMode },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? t(
              `Camera permission or device error (${err.message}). Please upload photos from your gallery.`,
              `ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ಅಥವಾ ಸಾಧನ ದೋಷ (${err.message}). ದಯವಿಟ್ಟು ಗ್ಯಾಲರಿಯಿಂದ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.`,
            )
          : t(
              'Unable to access camera. Use gallery upload instead.',
              'ಕ್ಯಾಮೆರಾ ಪ್ರವೇಶಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ಬದಲಾಗಿ ಗ್ಯಾಲರಿ ಅಪ್‌ಲೋಡ್ ಬಳಸಿ.',
            ),
      );
    }
  };

  const switchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      startCamera(next);
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 800;
    canvas.height = video.videoHeight || 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const compressed = await compressDataUrl(canvas.toDataURL('image/jpeg', 0.9));
    setCapturedImages((prev) => [...prev, compressed]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const processed: string[] = [];
    for (let i = 0; i < Math.min(files.length, 4); i++) {
      const file = files[i];
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      const compressed = await compressDataUrl(dataUrl);
      processed.push(compressed);
    }
    setCapturedImages((prev) => [...prev, ...processed]);
    e.target.value = '';
  };

  const removeImage = (idx: number) => {
    setCapturedImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const analyzeFirstPhoto = async () => {
    if (capturedImages.length === 0) {
      setAiError(t('Capture or upload at least one crop photo first.', 'ಮೊದಲು ಕನಿಷ್ಠ ಒಂದು ಬೆಳೆ ಫೋಟೋ ತೆಗೆಯಿರಿ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'));
      return;
    }
    setAiError('');
    setAnalyzing(true);
    try {
      const resp = await fetch('/api/ai/analyze-crop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: capturedImages[0],
          mimeType: 'image/jpeg',
          lang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || t('AI crop recognition failed.', 'ಎಐ ಬೆಳೆ ಗುರುತಿಸುವಿಕೆ ವಿಫಲವಾಗಿದೆ.'));
      const a = data.analysis;
      if (a.cropName) setCropName(a.cropName);
      if (a.category) setCategory(a.category);
      if (typeof a.confidence === 'number') setAiConfidence(a.confidence);
      if (a.suggestedGrade) setQualityGrade(a.suggestedGrade);
      if (a.visualObservations) setAiObservations(a.visualObservations);
      if (a.suggestedDescription) setDescription(a.suggestedDescription);
      if (typeof a.suggestedPricePerKgInr === 'number' && a.suggestedPricePerKgInr > 0) {
        setExpectedPricePerKg(String(a.suggestedPricePerKgInr));
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t('Unable to analyze crop image.', 'ಬೆಳೆ ಚಿತ್ರವನ್ನು ವಿಶ್ಲೇಷಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDistrictChange = (nextDistrict: string, distObj?: KarnatakaDistrictItem) => {
    setDistrict(nextDistrict);
    const defaultTaluk =
      distObj?.taluks.find((tlk) => tlk.isDistrictHq)?.name ??
      distObj?.taluks[0]?.name ??
      '';
    setTaluk(defaultTaluk);
    if (defaultTaluk) setFarmLocation(`${defaultTaluk} Block, ${nextDistrict}`);
  };

  const handleCropChange = (nextCrop: string, cropObj?: CropCatalogItem) => {
    setCropName(nextCrop);
    const found = cropObj ?? crops.find((c) => c.name.toLowerCase() === nextCrop.toLowerCase());
    if (found) {
      setCategory(found.category);
      setExpectedPricePerKg(String(found.baseMspInr));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');
    if (!confirmed) {
      setSubmitError(
        t(
          'Please review all details and check the confirmation box before publishing.',
          'ಪ್ರಕಟಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಣ ಪೆಟ್ಟಿಗೆಯನ್ನು ಗುರುತಿಸಿ.',
        ),
      );
      return;
    }
    if (!isFirebaseAuthed) {
      setSubmitError(
        t(
          'To publish and save listings to PostgreSQL under your account, please sign in on the Login page.',
          'ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ಪ್ರಕಟಿಸಲು ಮತ್ತು ಉಳಿಸಲು ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
        ),
      );
      return;
    }

    setSubmitting(true);
    try {
      const districtCoords = districts.find(
        (d) => d.name.toLowerCase() === district.toLowerCase(),
      );
      const resp = await authFetch('/api/listings', {
        method: 'POST',
        body: JSON.stringify({
          cropName,
          category,
          quantityKg: Number(quantityKg),
          qualityGrade,
          harvestDate,
          expectedPricePerKg: Number(expectedPricePerKg),
          farmLocation,
          district,
          taluk,
          state: stateName,
          latitude: districtCoords?.latitude,
          longitude: districtCoords?.longitude,
          imageUrls: capturedImages.slice(0, 3),
          aiConfidence,
          aiObservations,
          description,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || t('Failed to publish crop listing.', 'ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ಪ್ರಕಟಿಸಲು ವಿಫಲವಾಗಿದೆ.'));
      onClearVoiceDraft();
      setSubmitSuccess(
        t(
          'Crop listing published to PostgreSQL! Redirecting to Crop Management...',
          'ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಪ್ರಕಟಿಸಲಾಗಿದೆ! ಬೆಳೆ ನಿರ್ವಹಣೆಗೆ ಕರೆದೊಯ್ಯಲಾಗುತ್ತಿದೆ...',
        ),
      );
      await onCreated();
      setTimeout(() => onNavigate('crops'), 900);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('Unable to publish crop listing.', 'ಬೆಳೆ ಪಟ್ಟಿಯನ್ನು ಪ್ರಕಟಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-emerald-950">
            {t('Add Crop & Smart Camera Recognition', 'ಬೆಳೆ ಸೇರಿಸಿ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ಕ್ಯಾಮೆರಾ ಗುರುತಿಸುವಿಕೆ')}
          </h1>
          <p className="text-sm text-emerald-900/70 mt-0.5">
            {t(
              'Capture or upload produce photos for AI crop classification, choose any Karnataka district & taluk, and confirm before publishing.',
              'ಎಐ ಬೆಳೆ ವರ್ಗೀಕರಣಕ್ಕಾಗಿ ಬೆಳೆ ಫೋಟೋಗಳನ್ನು ತೆಗೆಯಿರಿ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಕರ್ನಾಟಕದ ಯಾವುದೇ ಜಿಲ್ಲೆ ಮತ್ತು ತಾಲೂಕು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಪ್ರಕಟಿಸುವ ಮೊದಲು ದೃಢೀಕರಿಸಿ.',
            )}
          </p>
        </div>
        {voiceDraft && (
          <button
            type="button"
            onClick={onClearVoiceDraft}
            className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg cursor-pointer self-start"
          >
            {t('Pre-filled from AgriVoice · Clear Draft', 'ಅಗ್ರಿವಾಯ್ಸ್‌ನಿಂದ ಭರ್ತಿಯಾಗಿದೆ · ಡ್ರಾಫ್ಟ್ ತೆರವುಗೊಳಿಸಿ')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Smart Crop Camera & Gallery Upload */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-emerald-950/10 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-bold text-emerald-950">
                {t('Smart Crop Camera', 'ಸ್ಮಾರ್ಟ್ ಬೆಳೆ ಕ್ಯಾಮೆರಾ')}
              </h2>
              <span className="text-xs text-emerald-800/70">
                {t('Compressed JPEG · Multi-photo', 'ಸಂಕುಚಿತ JPEG · ಬಹು ಫೋಟೋ')}
              </span>
            </div>

            {cameraActive ? (
              <div className="space-y-3">
                <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="flex-1 py-2.5 px-4 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t('Capture Photo', 'ಫೋಟೋ ತೆಗೆಯಿರಿ')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={switchCamera}
                    aria-label={t('Switch front or rear camera', 'ಕ್ಯಾಮೆರಾ ಬದಲಿಸಿ')}
                    className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 rounded-lg border border-emerald-950/10 cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="py-2.5 px-3 bg-white border border-emerald-950/15 text-xs font-semibold text-emerald-950 rounded-lg cursor-pointer"
                  >
                    {t('Stop', 'ನಿಲ್ಲಿಸಿ')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-emerald-950/20 bg-[#fafbf8] p-6 text-center space-y-3">
                <VideoOff className="w-8 h-8 text-emerald-800/40 mx-auto" />
                <p className="text-xs text-emerald-900/75">
                  {t(
                    'Open your device camera to inspect crop color and grade, or upload photos from your gallery.',
                    'ಬೆಳೆ ಬಣ್ಣ ಮತ್ತು ಗುಣಮಟ್ಟವನ್ನು ಪರೀಕ್ಷಿಸಲು ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ ಅಥವಾ ಗ್ಯಾಲರಿಯಿಂದ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
                  )}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532D] hover:bg-[#0f3f22] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{t('Open Camera', 'ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ')}</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-emerald-50 text-emerald-950 border border-emerald-950/15 text-xs font-semibold rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t('Upload Gallery', 'ಗ್ಯಾಲರಿಯಿಂದ ಅಪ್‌ಲೋಡ್')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            {cameraError && (
              <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                {cameraError}
              </p>
            )}

            {/* Captured Previews */}
            {capturedImages.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {capturedImages.map((src, idx) => (
                    <div
                      key={idx}
                      className="relative rounded-lg overflow-hidden border border-emerald-950/10 aspect-[4/3]"
                    >
                      <img
                        src={src}
                        alt={`Captured crop ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={t('Remove image', 'ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ')}
                        className="absolute top-1.5 right-1.5 p-1.5 bg-white/90 hover:bg-white text-red-700 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={analyzeFirstPhoto}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-emerald-950 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    {analyzing ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>{t('Analyzing Crop Photo...', 'ಬೆಳೆ ಫೋಟೋ ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t('Identify Crop & Grade with AI', 'ಎಐ ಮೂಲಕ ಬೆಳೆ ಮತ್ತು ಗುಣಮಟ್ಟ ಗುರುತಿಸಿ')}</span>
                      </>
                    )}
                  </button>
                  <label className="px-3 py-2.5 bg-white border border-emerald-950/15 text-xs font-semibold text-emerald-950 rounded-lg cursor-pointer">
                    {t('+ Add More', '+ ಇನ್ನಷ್ಟು ಸೇರಿಸಿ')}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            {aiError && (
              <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {aiError}
              </div>
            )}

            {aiConfidence !== null && (
              <div className="mt-4 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-950">
                  <span>{t('AI Visual Recognition Result', 'ಎಐ ದೃಶ್ಯ ಗುರುತಿಸುವಿಕೆ ಫಲಿತಾಂಶ')}</span>
                  <span className="font-mono-num">
                    {aiConfidence.toFixed(1)}% {t('confidence', 'ವಿಶ್ವಾಸಾರ್ಹತೆ')}
                  </span>
                </div>
                <p className="text-xs text-emerald-900/80 leading-relaxed">{aiObservations}</p>
                <p className="text-[11px] text-emerald-800/70">
                  {t(
                    'Preliminary visual assessment only — confirm physical weight and moisture before dispatch.',
                    'ಇದು ಪ್ರಾಥಮಿಕ ದೃಶ್ಯ ಪರಿಶೀಲನೆ ಮಾತ್ರ — ಸಾಗಿಸುವ ಮೊದಲು ತೂಕ ಮತ್ತು ತೇವಾಂಶವನ್ನು ದೃಢೀಕರಿಸಿ.',
                  )}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Editable Listing Form */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-emerald-950/10 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-emerald-950 mb-4">
            {t('Produce Details & Farmer Confirmation', 'ಬೆಳೆ ವಿವರಗಳು ಮತ್ತು ರೈತರ ದೃಢೀಕರಣ')}
          </h2>

          {submitError && (
            <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-3">
              <span>{submitError}</span>
              {!isFirebaseAuthed && (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="px-3 py-1.5 bg-red-800 text-white text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('Go to Login', 'ಲಾಗಿನ್‌ಗೆ ಹೋಗಿ')}
                </button>
              )}
            </div>
          )}

          {submitSuccess && (
            <div className="mb-4 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>{submitSuccess}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableDistrictSelect
                label={t('Karnataka District (31 Districts)', 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆ (31 ಜಿಲ್ಲೆಗಳು)')}
                districts={districts}
                value={district}
                onChange={handleDistrictChange}
              />

              <TalukSelect
                label={t('Taluk', 'ತಾಲೂಕು')}
                district={district}
                districts={districts}
                value={taluk}
                onChange={(nextTaluk) => {
                  setTaluk(nextTaluk);
                  if (nextTaluk) setFarmLocation(`${nextTaluk} Block, ${district}`);
                }}
              />

              <LocationCropSelector
                label={t('Crop (Regional suggestions + all 54+ crops)', 'ಬೆಳೆ (ಪ್ರಾದೇಶಿಕ ಸಲಹೆ + ಎಲ್ಲಾ 54+ ಬೆಳೆಗಳು)')}
                district={district}
                taluk={taluk}
                crops={crops}
                mode="single"
                variant="dropdown"
                value={cropName}
                onChangeSingle={handleCropChange}
              />

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Category', 'ವರ್ಗ')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {localizeCategory(cat)}
                    </option>
                  ))}
                  {!CATEGORIES.includes(category as (typeof CATEGORIES)[number]) && (
                    <option value={category}>{localizeCategory(category)}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Quantity (kg)', 'ಪ್ರಮಾಣ (ಕೆಜಿ)')}
                </label>
                <input
                  type="number"
                  min="10"
                  required
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Quality Grade', 'ಗುಣಮಟ್ಟದ ದರ್ಜೆ')}
                </label>
                <select
                  value={qualityGrade}
                  onChange={(e) => setQualityGrade(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 bg-white"
                >
                  <option value="Grade A+">{localizeGrade('Grade A+')}</option>
                  <option value="Grade A">{localizeGrade('Grade A')}</option>
                  <option value="Grade B">{localizeGrade('Grade B')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Expected Price (₹ / kg)', 'ನಿರೀಕ್ಷಿತ ಬೆಲೆ (₹ / ಕೆಜಿ)')}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  required
                  value={expectedPricePerKg}
                  onChange={(e) => setExpectedPricePerKg(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15 font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Harvest Date', 'ಕೊಯ್ಲು ದಿನಾಂಕ')}
                </label>
                <input
                  type="date"
                  required
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('Farm / Village Address', 'ಜಮೀನು / ಗ್ರಾಮ ವಿಳಾಸ')}
                </label>
                <input
                  type="text"
                  required
                  value={farmLocation}
                  onChange={(e) => setFarmLocation(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  {t('State', 'ರಾಜ್ಯ')}
                </label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                {t('Crop Description & Packaging Notes', 'ಬೆಳೆ ವಿವರಣೆ ಮತ್ತು ಪ್ಯಾಕೇಜಿಂಗ್ ಟಿಪ್ಪಣಿ')}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t(
                  'Describe harvest freshness, crate/sack packaging, or moisture details...',
                  'ಬೆಳೆಯ ತಾಜಾತನ, ಕ್ರೇಟ್/ಚೀಲ ಪ್ಯಾಕೇಜಿಂಗ್ ಅಥವಾ ತೇವಾಂಶದ ವಿವರಗಳನ್ನು ಬರೆಯಿರಿ...',
                )}
                className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-950/15"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#fafbf8] border border-emerald-950/10 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 accent-[#14532D]"
              />
              <span className="text-xs text-emerald-950 leading-relaxed">
                {t(
                  'I have reviewed all crop details (including any AI-suggested fields) and confirm this produce quantity and grade are accurate for buyer matching.',
                  'ನಾನು ಎಲ್ಲಾ ಬೆಳೆ ವಿವರಗಳನ್ನು (ಎಐ ಸಲಹೆಗಳನ್ನೂ ಒಳಗೊಂಡಂತೆ) ಪರಿಶೀಲಿಸಿದ್ದೇನೆ ಮತ್ತು ಖರೀದಿದಾರರ ಹೊಂದಾಣಿಕೆಗಾಗಿ ಪ್ರಮಾಣ ಹಾಗೂ ಗುಣಮಟ್ಟ ಸರಿಯಾಗಿದೆ ಎಂದು ದೃಢೀಕರಿಸುತ್ತೇನೆ.',
                )}
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('crops')}
                className="px-4 py-2.5 text-sm font-medium text-emerald-900 hover:text-emerald-950 cursor-pointer"
              >
                {t('Cancel', 'ರದ್ದುಮಾಡಿ')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#14532D] hover:bg-[#0f3f22] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? t('Publishing...', 'ಪ್ರಕಟಿಸಲಾಗುತ್ತಿದೆ...')
                  : t('Confirm & Publish Listing', 'ದೃಢೀಕರಿಸಿ ಮತ್ತು ಪಟ್ಟಿ ಪ್ರಕಟಿಸಿ')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
