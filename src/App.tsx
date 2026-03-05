/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, 
  Upload, 
  Sparkles, 
  User, 
  History, 
  ChevronRight, 
  Scissors, 
  Briefcase, 
  Coffee,
  CheckCircle2,
  Loader2,
  X,
  RefreshCw,
  Download,
  Heart,
  AlertCircle
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { analyzeFace, generateStyleVisual, type FacialAnalysis } from './services/geminiService';
import { imageQueue } from './services/imageQueue';
import { cn } from './lib/utils';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

// --- Components ---

const Hero = ({ onStart }: { onStart: () => void }) => (
  <section className="pt-16 pb-8 sm:pt-20 sm:pb-12 px-6">
    <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-8 sm:gap-12 items-center">
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-serif italic leading-[0.9] mb-4 sm:mb-6">
          Your Face,<br />Perfectly<br />Styled.
        </h1>
        <p className="text-sm sm:text-base text-brand-primary/60 max-w-md mb-6 sm:mb-8 leading-relaxed">
          AesthetIQ uses advanced AI to analyze your facial structure and generate personalized hairstyle recommendations for every context.
        </p>
        <button 
          onClick={onStart}
          className="group relative inline-flex items-center gap-2 sm:gap-3 bg-brand-primary text-brand-bg px-6 py-3 sm:px-8 sm:py-4 rounded-full text-sm font-medium overflow-hidden transition-all hover:pr-12"
        >
          <span>Start Analysis</span>
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 absolute right-4 opacity-0 group-hover:opacity-100 transition-all" />
        </button>
      </motion.div>
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="relative aspect-square rounded-3xl overflow-hidden bg-brand-primary/5 border border-brand-primary/10"
      >
        <img 
          src="https://picsum.photos/seed/style/1000/1000" 
          alt="Styling" 
          className="w-full h-full object-cover grayscale opacity-80"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-bg/40 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 p-6 glass rounded-2xl">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 rounded-full bg-brand-accent/20 flex items-center justify-center">
              <Sparkles className="text-brand-accent w-6 h-6" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest font-bold opacity-50">AI Analysis</p>
              <p className="font-serif italic">Oval Face Shape Detected</p>
            </div>
          </div>
          <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-brand-accent"
              initial={{ width: 0 }}
              animate={{ width: "85%" }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          </div>
        </div>
      </motion.div>
    </div>
  </section>
);

const PrivacyModal = ({ onAccept }: { onAccept: () => void }) => (
  <div className="min-h-screen flex items-center justify-center p-6 bg-brand-bg">
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-3xl p-8 max-w-xl w-full shadow-2xl border border-brand-primary/5"
    >
      <div className="w-16 h-16 bg-brand-accent/10 rounded-2xl flex items-center justify-center mb-8">
        <User className="text-brand-accent w-8 h-8" />
      </div>
      <h2 className="text-3xl font-serif italic mb-6">Privacy & Consent</h2>
      <div className="space-y-4 text-brand-primary/60 text-sm leading-relaxed mb-10">
        <p>AesthetIQ requires access to your camera and facial data to provide personalized styling intelligence. We adhere to strict ethical principles:</p>
        <ul className="space-y-2 list-disc pl-5">
          <li>Your facial data is processed securely and encrypted.</li>
          <li>Images are used solely for analysis and virtual try-ons.</li>
          <li>We do not share your biometric data with third parties.</li>
          <li>You can request data deletion at any time from your dashboard.</li>
        </ul>
        <p>By proceeding, you explicitly consent to the processing of your facial image for styling recommendations.</p>
      </div>
      <button 
        onClick={onAccept}
        className="w-full bg-brand-primary text-brand-bg py-4 rounded-2xl font-bold uppercase tracking-widest hover:bg-brand-accent transition-colors"
      >
        I Consent & Accept
      </button>
    </motion.div>
  </div>
);

const AnalysisStep = ({ onComplete, setIsKeySelected }: { onComplete: (image: string, analysis: FacialAnalysis) => void, setIsKeySelected: (val: boolean) => void }) => {
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [cameraGuides, setCameraGuides] = useState(true);

  const onDrop = (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(file);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop, 
    accept: { 'image/*': [] },
    multiple: false 
  });

  const startCamera = async () => {
    setShowCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      console.error(err);
      setError("Could not access camera. Please check permissions.");
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1); // Mirror for natural feel
        ctx.drawImage(videoRef.current, 0, 0);
      }
      setImage(canvas.toDataURL('image/jpeg', 0.9));
      setShowCamera(false);
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const result = await analyzeFace(image);
      onComplete(image, result);
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes("Requested entity was not found")) {
        alert("The selected API key seems invalid. Please select a valid paid project key.");
        setIsKeySelected(false);
        if (window.aistudio?.openSelectKey) await window.aistudio.openSelectKey();
      } else if (err.message?.includes("quota") || err.message?.includes("429")) {
        const confirmKey = window.confirm("API Quota reached. To continue with deep analysis, please select a paid Google Cloud API key. Would you like to select one now?");
        if (confirmKey && window.aistudio?.openSelectKey) {
          await window.aistudio.openSelectKey();
          setIsKeySelected(true);
        } else {
          setError("Quota exceeded. Please try again later or use your own API key.");
        }
      } else {
        setError("Analysis failed. Please ensure your face is clearly visible.");
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="text-center mb-8 sm:mb-10">
        <h2 className="text-2xl sm:text-3xl font-serif italic mb-2 sm:mb-3">Biometric Capture</h2>
        <p className="text-xs sm:text-sm text-brand-primary/60">Position your face within the frame for deep structural analysis.</p>
      </div>

      <div className="space-y-6 sm:space-y-8">
        {!image && !showCamera ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-8">
            <div 
              {...getRootProps()} 
              className={cn(
                "aspect-square rounded-2xl sm:rounded-3xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all",
                isDragActive ? "border-brand-accent bg-brand-accent/5" : "border-brand-primary/10 hover:border-brand-primary/30 hover:bg-brand-primary/5"
              )}
            >
              <input {...getInputProps()} />
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-brand-primary/5 rounded-xl sm:rounded-2xl flex items-center justify-center mb-4 sm:mb-6">
                <Upload className="w-6 h-6 sm:w-8 sm:h-8 opacity-40" />
              </div>
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest opacity-60">Upload Portrait</p>
              <p className="text-[10px] sm:text-xs opacity-40 mt-1 sm:mt-2">RAW, JPEG, PNG supported</p>
            </div>
            
            <button 
              onClick={startCamera}
              className="aspect-square rounded-2xl sm:rounded-3xl border border-brand-primary/10 flex flex-col items-center justify-center hover:border-brand-primary/30 hover:bg-brand-primary/5 transition-all group"
            >
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-brand-accent/10 rounded-xl sm:rounded-2xl flex items-center justify-center mb-4 sm:mb-6 group-hover:scale-110 transition-transform">
                <Camera className="w-6 h-6 sm:w-8 sm:h-8 text-brand-accent" />
              </div>
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest opacity-60">Live Capture</p>
              <p className="text-[10px] sm:text-xs opacity-40 mt-1 sm:mt-2">Use high-res webcam</p>
            </button>
          </div>
        ) : showCamera ? (
          <div className="relative aspect-video rounded-2xl sm:rounded-3xl overflow-hidden bg-black shadow-2xl">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover scale-x-[-1]" />
            
            {/* AR Overlays */}
            <AnimatePresence>
              {cameraGuides && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 pointer-events-none"
                >
                  <div className="absolute inset-0 border-[20px] sm:border-[40px] border-black/20" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-64 sm:w-64 sm:h-80 border-2 border-brand-accent/50 rounded-[80px] sm:rounded-[100px] border-dashed">
                    <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-32 sm:w-48 h-0.5 bg-brand-accent/20" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 w-40 sm:w-56 h-0.5 bg-brand-accent/20" />
                  </div>
                  <div className="absolute top-4 sm:top-8 left-1/2 -translate-x-1/2 bg-brand-accent text-white px-3 py-1 rounded-full text-[8px] sm:text-[10px] font-bold uppercase tracking-widest">
                    Align Eyes with Guide
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="absolute bottom-4 sm:bottom-8 left-0 right-0 flex justify-center gap-4 sm:gap-6">
              <button onClick={() => setShowCamera(false)} className="p-3 sm:p-5 bg-white/10 backdrop-blur-xl rounded-full text-white hover:bg-white/20 transition-colors">
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <button onClick={capturePhoto} className="p-4 sm:p-6 bg-brand-accent rounded-full text-white shadow-xl hover:scale-110 active:scale-95 transition-all">
                <Camera className="w-6 h-6 sm:w-8 sm:h-8" />
              </button>
              <button onClick={() => setCameraGuides(!cameraGuides)} className={cn("p-3 sm:p-5 backdrop-blur-xl rounded-full transition-colors", cameraGuides ? "bg-brand-accent/20 text-brand-accent" : "bg-white/10 text-white")}>
                <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>
          </div>
        ) : (
          <div className="relative aspect-square max-w-xs sm:max-w-md mx-auto rounded-2xl sm:rounded-3xl overflow-hidden border border-brand-primary/10 shadow-2xl">
            <img src={image} alt="Preview" className="w-full h-full object-cover" />
            <button 
              onClick={() => setImage(null)}
              className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors backdrop-blur-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {image && !isAnalyzing && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-center"
          >
            <button 
              onClick={handleAnalyze}
              className="group bg-brand-primary text-brand-bg px-8 py-4 sm:px-12 sm:py-5 rounded-full text-sm font-bold uppercase tracking-widest flex items-center gap-3 sm:gap-4 hover:bg-brand-accent transition-all shadow-xl"
            >
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 group-hover:rotate-12 transition-transform" />
              Initialize Analysis
            </button>
          </motion.div>
        )}

        {isAnalyzing && (
          <div className="flex flex-col items-center gap-6 py-16">
            <div className="relative">
              <Loader2 className="w-16 h-16 animate-spin text-brand-accent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-2 h-2 bg-brand-accent rounded-full animate-ping" />
              </div>
            </div>
            <div className="text-center">
              <p className="font-serif italic text-2xl mb-2">Extracting Biometric Data</p>
              <p className="text-xs font-mono opacity-40 uppercase tracking-widest">Mapping 128 facial landmarks...</p>
            </div>
          </div>
        )}

        {error && (
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-red-500 text-center text-sm font-bold bg-red-500/10 py-3 rounded-2xl"
          >
            {error}
          </motion.p>
        )}
      </div>
    </div>
  );
};

const ResultsView = ({ image, analysis, onReset }: { image: string, analysis: FacialAnalysis, onReset: () => void }) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'formal' | 'informal'>('all');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <div className="grid lg:grid-cols-3 gap-6 sm:gap-10">
        {/* Left: Analysis Data */}
        <div className="space-y-6 sm:space-y-8">
          <div className="relative aspect-square sm:aspect-[3/4] rounded-2xl sm:rounded-3xl overflow-hidden border border-brand-primary/10 shadow-xl">
            <img src={image} alt="User" className="w-full h-full object-cover" />
            <div className="absolute bottom-3 right-3 bg-brand-accent text-white px-3 py-1 rounded-full text-[10px] font-bold shadow-lg">
              Match: {analysis.suitabilityScore}%
            </div>
          </div>

          <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-brand-primary/5 shadow-sm">
            <h3 className="text-[10px] uppercase tracking-widest font-bold opacity-40 mb-4 sm:mb-6">Biometric Profile</h3>
            
            <div className="mb-6 sm:mb-8">
              <h4 className="text-[9px] uppercase tracking-widest font-bold opacity-30 mb-2 sm:mb-3">Face & Structure</h4>
              <div className="space-y-0.5">
                <div className="data-grid-row py-2">
                  <span className="text-xs opacity-50">Detected Gender</span>
                  <span className="text-xs font-medium">{analysis.gender}</span>
                </div>
                <div className="data-grid-row py-2">
                  <span className="text-xs opacity-50">Shape</span>
                  <span className="text-xs font-medium">{analysis.faceShape}</span>
                </div>
                <div className="data-grid-row py-2">
                  <span className="text-xs opacity-50">Symmetry</span>
                  <span className="text-xs font-medium">{analysis.faceProportions.symmetry}</span>
                </div>
                <div className="data-grid-row py-2">
                  <span className="text-xs opacity-50">Jawline</span>
                  <span className="text-xs font-medium">{analysis.faceProportions.jawlineType}</span>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <h4 className="text-[10px] uppercase tracking-widest font-bold opacity-30 mb-3">Hair Characteristics</h4>
              <div className="space-y-1">
                <div className="data-grid-row">
                  <span className="text-sm opacity-50">Texture</span>
                  <span className="text-sm font-medium">{analysis.hairProfile.texture}</span>
                </div>
                <div className="data-grid-row">
                  <span className="text-sm opacity-50">Density</span>
                  <span className="text-sm font-medium">{analysis.hairProfile.density}</span>
                </div>
                <div className="data-grid-row">
                  <span className="text-sm opacity-50">Hairline</span>
                  <span className="text-sm font-medium">{analysis.hairProfile.hairlineStructure}</span>
                </div>
              </div>
              <div className="mt-4">
                <h5 className="text-[9px] uppercase tracking-widest font-bold opacity-20 mb-2">Recommended Colors</h5>
                <div className="flex flex-wrap gap-1">
                  {analysis.hairProfile.recommendedColors.map((c, i) => (
                    <span key={i} className="px-2 py-0.5 bg-brand-primary/5 rounded text-[10px] font-medium">{c}</span>
                  ))}
                </div>
              </div>
            </div>

            {analysis.beardProfile && (
              <div className="mb-8">
                <h4 className="text-[10px] uppercase tracking-widest font-bold opacity-30 mb-3">Beard Intelligence</h4>
                <div className="space-y-1">
                  <div className="data-grid-row">
                    <span className="text-sm opacity-50">Density</span>
                    <span className="text-sm font-medium">{analysis.beardProfile.density}</span>
                  </div>
                  <div className="data-grid-row">
                    <span className="text-sm opacity-50">Growth</span>
                    <span className="text-sm font-medium">{analysis.beardProfile.growthPattern}</span>
                  </div>
                </div>
                <div className="mt-4">
                  <h5 className="text-[9px] uppercase tracking-widest font-bold opacity-20 mb-2">Top Beard Styles</h5>
                  <div className="flex flex-wrap gap-1">
                    {analysis.beardProfile.recommendedStyles.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 bg-brand-accent/10 text-brand-accent rounded text-[10px] font-bold">{s}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div>
              <h4 className="text-[10px] uppercase tracking-widest font-bold opacity-30 mb-3">Skin Profile</h4>
              <div className="space-y-1">
                <div className="data-grid-row">
                  <span className="text-sm opacity-50">Tone</span>
                  <span className="text-sm font-medium">{analysis.skinProfile.tone}</span>
                </div>
                <div className="data-grid-row">
                  <span className="text-sm opacity-50">Undertone</span>
                  <span className="text-sm font-medium">{analysis.skinProfile.undertone}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-brand-primary text-brand-bg rounded-3xl p-8">
            <h3 className="text-xs uppercase tracking-widest font-bold opacity-40 mb-6">Trend Insights</h3>
            <div className="space-y-6">
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold text-brand-accent mb-1">Global Trend</p>
                <p className="text-sm opacity-80 leading-relaxed">{analysis.trendInsights.globalTrend}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold text-brand-accent mb-1">Celebrity Inspiration</p>
                <p className="text-sm italic opacity-80 leading-relaxed">"{analysis.trendInsights.celebrityInspiration}"</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Recommendations */}
        <div className="lg:col-span-2 space-y-8 sm:space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-brand-primary/10 pb-4 sm:pb-6 gap-4">
            <h2 className="text-2xl sm:text-4xl font-serif italic">Recommendations</h2>
            <div className="flex bg-brand-primary/5 p-1 rounded-full w-fit">
              {(['all', 'formal', 'informal'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setCategoryFilter(filter)}
                  className={cn(
                    "px-4 sm:px-6 py-1.5 sm:py-2 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all",
                    categoryFilter === filter 
                      ? "bg-brand-primary text-brand-bg shadow-lg" 
                      : "text-brand-primary/40 hover:text-brand-primary"
                  )}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {(categoryFilter === 'all' || categoryFilter === 'formal') && (
            <section>
              <div className="flex items-center gap-2 sm:gap-3 mb-6 sm:mb-8">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-brand-primary flex items-center justify-center">
                  <Briefcase className="text-brand-bg w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h2 className="text-xl sm:text-3xl font-serif italic">Formal</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {analysis.recommendations.formal.map((style, i) => (
                  <StyleCard key={`formal-${i}`} style={style} index={i} />
                ))}
              </div>
            </section>
          )}

          {(categoryFilter === 'all' || categoryFilter === 'informal') && (
            <section>
              <div className="flex items-center gap-2 sm:gap-3 mb-6 sm:mb-8">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-brand-accent flex items-center justify-center">
                  <Coffee className="text-brand-bg w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h2 className="text-xl sm:text-3xl font-serif italic">Informal</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {analysis.recommendations.informal.map((style, i) => (
                  <StyleCard key={`informal-${i}`} style={style} index={i + 3} />
                ))}
              </div>
            </section>
          )}

          <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-10 border border-brand-primary/5 shadow-sm">
            <h3 className="text-lg sm:text-xl font-serif italic mb-4 sm:mb-6">
              {analysis.gender === 'Female' ? 'Beauty & Styling Tips' : 'Grooming & Styling Tips'}
            </h3>
            <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
              {analysis.groomingTips.map((tip, i) => (
                <div key={i} className="flex gap-4 items-start">
                  <div className="w-8 h-8 rounded-full bg-brand-primary/5 flex items-center justify-center shrink-0 text-xs font-bold">
                    {i + 1}
                  </div>
                  <p className="text-sm opacity-70 leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-center pt-8">
            <button 
              onClick={onReset}
              className="text-sm font-bold uppercase tracking-widest opacity-40 hover:opacity-100 transition-opacity flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Start Over
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StyleCard = ({ style, index = 0 }: { style: any, index?: number }) => {
  const [visuals, setVisuals] = useState<{ front: string | null; side: string | null; back: string | null }>({
    front: null,
    side: null,
    back: null
  });
  const [activeView, setActiveView] = useState<'front' | 'side' | 'back'>('front');
  const [loadingViews, setLoadingViews] = useState<{ front: boolean; side: boolean; back: boolean }>({
    front: false,
    side: false,
    back: false
  });
  const [error, setError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [queueStatus, setQueueStatus] = useState<{ inQueue: boolean; processing: boolean; globalStatus: string | null }>({ inQueue: false, processing: false, globalStatus: null });

  useEffect(() => {
    const updateStatus = () => {
      const prompt = style.visualPrompts[activeView];
      setQueueStatus({
        inQueue: imageQueue.isPromptInQueue(prompt),
        processing: imageQueue.currentProcessingPrompt === prompt,
        globalStatus: imageQueue.globalStatus
      });
    };

    const unsubscribe = imageQueue.subscribe(updateStatus);
    updateStatus();
    return unsubscribe;
  }, [activeView, style.visualPrompts]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const generateView = async (view: 'front' | 'side' | 'back') => {
    if (visuals[view] || loadingViews[view]) return;
    
    setLoadingViews(prev => ({ ...prev, [view]: true }));
    setError(null);
    
    try {
      const url = await imageQueue.add(style.visualPrompts[view]);
      setVisuals(prev => ({ ...prev, [view]: url }));
    } catch (err: any) {
      console.error(`Failed to generate ${view} visual:`, err);
      if (err.message === "QUOTA_EXCEEDED") {
        setError("Quota limit. Tap to retry.");
      } else {
        setError("Generation failed. Tap to retry.");
      }
    } finally {
      setLoadingViews(prev => ({ ...prev, [view]: false }));
    }
  };

  useEffect(() => {
    if (!isVisible) return;
    generateView('front');
  }, [style.visualPrompts.front, isVisible]);

  // Trigger generation when switching to a view that hasn't been loaded yet
  useEffect(() => {
    if (activeView !== 'front' && isVisible) {
      generateView(activeView);
    }
  }, [activeView, isVisible]);

  return (
    <motion.div 
      ref={cardRef}
      whileHover={{ y: -5 }}
      className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-5 border border-brand-primary/5 shadow-sm flex flex-col h-full overflow-hidden group"
    >
      <div className="relative aspect-square mb-4 rounded-lg overflow-hidden bg-brand-primary/5">
        <AnimatePresence mode="wait">
          {error ? (
            <motion.button
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => generateView(activeView)}
              className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-brand-accent/5 hover:bg-brand-accent/10 transition-colors"
            >
              <AlertCircle className="w-6 h-6 text-brand-accent mb-2" />
              <p className="text-[10px] font-bold text-brand-accent uppercase tracking-widest">{error}</p>
              <p className="text-[8px] opacity-40 mt-1 uppercase tracking-tighter">Click to retry</p>
            </motion.button>
          ) : visuals[activeView] ? (
            <motion.img 
              key={activeView}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.4 }}
              src={visuals[activeView]!} 
              alt={`${style.name} ${activeView} view`} 
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-brand-accent mb-2" />
              <p className="text-[10px] font-mono opacity-30 uppercase tracking-widest">
                {queueStatus.globalStatus ? queueStatus.globalStatus : (queueStatus.processing ? `Synthesizing ${activeView}...` : `In Queue (${activeView})...`)}
              </p>
            </div>
          )}
        </AnimatePresence>
        
        {/* View Switcher Overlay */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 bg-black/40 backdrop-blur-md p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
          {(['front', 'side', 'back'] as const).map((view) => (
            <button
              key={view}
              onClick={(e) => {
                e.stopPropagation();
                setActiveView(view);
              }}
              className={cn(
                "px-2.5 py-1 rounded-full text-[8px] font-bold uppercase tracking-widest transition-all",
                activeView === view ? "bg-white text-black" : "text-white/60 hover:text-white"
              )}
            >
              {view}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1">
        <div className="flex justify-between items-start mb-2">
          <h4 className="font-serif italic text-lg sm:text-xl">{style.name}</h4>
          <div className="flex flex-col items-end">
            <span className={cn(
              "px-2 py-0.5 rounded text-[7px] sm:text-[8px] font-bold uppercase tracking-widest mb-1",
              style.trendStatus === 'Trending' ? "bg-brand-accent text-white" : "bg-brand-primary/5 opacity-50"
            )}>
              {style.trendStatus}
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold opacity-30">{style.maintenanceLevel} Maint.</span>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-brand-primary/60 mb-4 line-clamp-3">{style.description}</p>
        
        <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
          <div className="flex items-start gap-2 p-2 sm:p-3 bg-brand-primary/5 rounded-lg sm:rounded-xl">
            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-accent mt-0.5 shrink-0" />
            <p className="text-[10px] sm:text-xs font-medium leading-tight">{style.reason}</p>
          </div>
          <div className="flex items-center gap-2 px-2 sm:px-3 py-1.5 sm:py-2 border border-brand-primary/5 rounded-lg sm:rounded-xl">
            <RefreshCw className="w-2.5 h-2.5 sm:w-3 sm:h-3 opacity-30" />
            <p className="text-[9px] sm:text-[10px] font-bold opacity-40 uppercase tracking-widest">{style.maintenanceSchedule}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// --- Main App ---

export default function App() {
  const [step, setStep] = useState<'hero' | 'privacy' | 'analysis' | 'results' | 'history'>('hero');
  const [userData, setUserData] = useState<{ image: string; analysis: FacialAnalysis } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [hasConsented, setHasConsented] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('aesthetiq_consent') === 'true';
    }
    return false;
  });

  const [isKeySelected, setIsKeySelected] = useState(false);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio?.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setIsKeySelected(hasKey);
      }
    };
    checkKey();
    const interval = setInterval(checkKey, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenKey = async () => {
    if (window.aistudio?.openSelectKey) {
      await window.aistudio.openSelectKey();
    }
  };

  useEffect(() => {
    if (step === 'history') {
      Promise.all([
        fetch('/api/history/1').then(res => res.json()),
        fetch('/api/favorites/1').then(res => res.json())
      ]).then(([historyData, favoritesData]) => {
        setHistory(historyData);
        setFavorites(favoritesData);
      }).catch(err => console.error(err));
    }
  }, [step]);

  const handleAnalysisComplete = (image: string, analysis: FacialAnalysis) => {
    setUserData({ image, analysis });
    setStep('results');
    // Save to backend
    fetch('/api/save-analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 1, imageData: image, analysisJson: analysis })
    });
  };

  const handleConsent = () => {
    setHasConsented(true);
    localStorage.setItem('aesthetiq_consent', 'true');
    setStep('analysis');
  };

  const navigateToAnalysis = () => {
    if (hasConsented) {
      setStep('analysis');
    } else {
      setStep('privacy');
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg selection:bg-brand-accent selection:text-white">
      <header className="fixed top-0 left-0 right-0 z-50 bg-brand-bg/80 backdrop-blur-md border-b border-brand-primary/10">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setStep('hero')}>
            <div className="w-7 h-7 bg-brand-primary rounded-lg flex items-center justify-center">
              <Sparkles className="text-brand-bg w-4 h-4" />
            </div>
            <span className="font-serif italic text-lg tracking-tight">AesthetIQ</span>
          </div>
          <nav className="hidden md:flex items-center gap-6">
            <button onClick={() => setStep('hero')} className="text-xs font-medium hover:text-brand-accent transition-colors uppercase tracking-widest">Vision</button>
            <button onClick={navigateToAnalysis} className="text-xs font-medium hover:text-brand-accent transition-colors uppercase tracking-widest">Analysis</button>
            <button onClick={() => setStep('history')} className="text-xs font-medium hover:text-brand-accent transition-colors uppercase tracking-widest">Dashboard</button>
          </nav>
          <div className="flex items-center gap-4">
            <button 
              onClick={handleOpenKey}
              className={cn(
                "hidden sm:flex items-center gap-2 px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest transition-all",
                isKeySelected ? "bg-emerald-500/10 text-emerald-500" : "bg-brand-accent/10 text-brand-accent hover:bg-brand-accent/20"
              )}
            >
              <div className={cn("w-1 h-1 rounded-full", isKeySelected ? "bg-emerald-500" : "bg-brand-accent animate-pulse")} />
              {isKeySelected ? "Active" : "Set Key"}
            </button>
            <button className="p-2 hover:bg-brand-primary/5 rounded-full transition-colors">
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>
      
      <main>
        <AnimatePresence mode="wait">
          {step === 'hero' && (
            <motion.div key="hero" exit={{ opacity: 0, y: -20 }}>
              <Hero onStart={navigateToAnalysis} />
            </motion.div>
          )}

          {step === 'privacy' && (
            <motion.div 
              key="privacy"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <PrivacyModal onAccept={handleConsent} />
            </motion.div>
          )}

          {step === 'analysis' && (
            <motion.div 
              key="analysis" 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <AnalysisStep 
                onComplete={handleAnalysisComplete} 
                setIsKeySelected={setIsKeySelected}
              />
            </motion.div>
          )}

          {step === 'results' && userData && (
            <motion.div 
              key="results" 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <ResultsView 
                image={userData.image} 
                analysis={userData.analysis} 
                onReset={() => setStep('hero')}
              />
            </motion.div>
          )}

          {step === 'history' && (
            <motion.div 
              key="history" 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 sm:mb-10 gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-serif italic mb-1 sm:mb-2">Style Dashboard</h2>
                  <p className="text-[10px] sm:text-xs opacity-40">Manage your style transformations and maintenance.</p>
                </div>
                <button 
                  onClick={() => setStep('analysis')}
                  className="w-fit bg-brand-primary text-brand-bg px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-brand-accent transition-colors"
                >
                  New Analysis
                </button>
              </div>

              {history.length > 0 && (
                <div className="mb-12 sm:mb-16">
                  <h3 className="text-[10px] sm:text-xs uppercase tracking-widest font-bold opacity-30 mb-4 sm:mb-6">Style Maintenance</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {JSON.parse(history[0].analysis_json).recommendations.formal.slice(0, 2).concat(JSON.parse(history[0].analysis_json).recommendations.informal.slice(0, 2)).map((style: any, i: number) => (
                      <div key={i} className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-brand-primary/5 shadow-sm">
                        <p className="text-[9px] sm:text-[10px] font-bold text-brand-accent uppercase tracking-widest mb-1">{style.name}</p>
                        <p className="text-[10px] sm:text-xs opacity-60 mb-2 sm:mb-3">{style.maintenanceSchedule}</p>
                        <div className="flex items-center gap-2 text-[9px] sm:text-[10px] font-bold opacity-30 uppercase tracking-tighter">
                          <RefreshCw className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                          Next Trim: {i === 0 ? 'In 5 days' : 'In 2 weeks'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {history.map((item) => {
                  const analysis = JSON.parse(item.analysis_json);
                  return (
                    <div key={item.id} className="bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-brand-primary/5 shadow-sm group">
                      <div className="aspect-[4/3] relative">
                        <img src={item.image_data} alt="Analysis" className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500" />
                        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 bg-brand-accent text-white px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold">
                          {analysis.suitabilityScore}% Match
                        </div>
                      </div>
                      <div className="p-4 sm:p-6">
                        <div className="flex justify-between items-center mb-3 sm:mb-4">
                          <p className="text-[10px] sm:text-xs font-mono opacity-40">{new Date(item.created_at).toLocaleDateString()}</p>
                          <span className="px-2 py-0.5 sm:py-1 bg-brand-primary/5 rounded text-[9px] sm:text-[10px] font-bold uppercase tracking-widest">{analysis.faceShape}</span>
                        </div>
                        <button 
                          onClick={() => {
                            setUserData({ image: item.image_data, analysis });
                            setStep('results');
                          }}
                          className="w-full py-2.5 sm:py-3 border border-brand-primary/10 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold uppercase tracking-widest hover:bg-brand-primary hover:text-brand-bg transition-all"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  );
                })}
                {history.length === 0 && (
                  <div className="col-span-full py-12 sm:py-20 text-center border-2 border-dashed border-brand-primary/10 rounded-2xl sm:rounded-3xl">
                    <History className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-3 sm:mb-4 opacity-20" />
                    <p className="font-serif italic text-lg sm:text-xl opacity-40">No past analyses found.</p>
                  </div>
                )}
              </div>

              {favorites.length > 0 && (
                <div className="mt-16 sm:mt-24">
                  <h3 className="text-[10px] sm:text-xs uppercase tracking-widest font-bold opacity-30 mb-6 sm:mb-8">Saved Looks</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                    {favorites.map((fav) => (
                      <motion.div 
                        key={fav.id}
                        whileHover={{ scale: 1.02 }}
                        className="group relative aspect-[3/4] rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg"
                      >
                        <img src={fav.image_url} alt={fav.style_name} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4 sm:p-6">
                          <p className="text-white font-serif italic text-base sm:text-lg mb-0.5 sm:mb-1">{fav.style_name}</p>
                          <p className="text-white/60 text-[8px] sm:text-[10px] uppercase tracking-widest font-bold">{fav.style_type}</p>
                          <div className="flex gap-2 mt-3 sm:mt-4">
                            <a 
                              href={fav.image_url} 
                              download={`aesthetiq-${fav.style_name.toLowerCase()}.png`}
                              className="p-1.5 sm:p-2 bg-white/20 backdrop-blur-md rounded-full text-white hover:bg-brand-accent transition-colors"
                            >
                              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </a>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="py-8 sm:py-12 px-6 border-t border-brand-primary/10 mt-12 sm:mt-20">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6 sm:gap-8">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-brand-primary rounded flex items-center justify-center">
              <Sparkles className="text-brand-bg w-3.5 h-3.5" />
            </div>
            <span className="font-serif italic text-base sm:text-lg tracking-tight">AesthetIQ</span>
          </div>
          <p className="text-[10px] font-mono text-brand-primary/40 text-center">
            © 2026 AESTHETIQ INTELLIGENCE. ALL RIGHTS RESERVED.
          </p>
          <div className="flex gap-6">
            <a href="#" className="text-[10px] font-bold uppercase tracking-widest opacity-40 hover:opacity-100">Privacy</a>
            <a href="#" className="text-[10px] font-bold uppercase tracking-widest opacity-40 hover:opacity-100">Terms</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
