import React, { useState, useRef, useEffect } from 'react';
import { geminiService, withRetry } from '../services/geminiService';
import { fileToBase64 } from '../utils';

const niches = [
  { id: 'tech', label: 'Tech & AI', icon: '⚡' },
  { id: 'beauty', label: 'Luxury & Beauty', icon: '✨' },
  { id: 'gaming', label: 'Gaming & Esport', icon: '🎮' },
  { id: 'corporate', label: 'Business & Corp', icon: '🏢' },
  { id: 'fitness', label: 'Sport & Energy', icon: '🔥' },
  { id: 'minimal', label: 'Minimalist', icon: '⚪' },
  { id: 'media', label: 'Media & Creative', icon: '🎥' },
  { id: 'academic', label: 'Academic & Edu', icon: '🎓' },
  { id: 'wellness', label: 'Health & Wellness', icon: '🧘' },
  { id: 'finance', label: 'Finance & FinTech', icon: '💳' },
  { id: 'travel', label: 'Travel & Explore', icon: '🌍' },
  { id: 'food', label: 'Food & Dining', icon: '🍽️' },
  { id: 'music', label: 'Music & Sound', icon: '🎵' },
  { id: 'realestate', label: 'Real Estate', icon: '🏠' },
  { id: 'fashion', label: 'Fashion & Style', icon: '👗' },
  { id: 'auto', label: 'Automotive', icon: '🏎️' },
  { id: 'nature', label: 'Nature & Eco', icon: '🌿' },
  { id: 'ecommerce', label: 'E-commerce', icon: '🛍️' },
  { id: 'photography', label: 'Photography', icon: '📸' },
  { id: 'construction', label: 'Construction', icon: '🏗️' },
  { id: 'legal', label: 'Legal & Law', icon: '⚖️' },
  { id: 'security', label: 'Cyber Security', icon: '🛡️' },
  { id: 'science', label: 'Space & Science', icon: '🚀' },
  { id: 'medical', label: 'Medical & Health', icon: '🏥' },
  { id: 'events', label: 'Events & Parties', icon: '🎉' },
  { id: 'kids', label: 'Kids & Toys', icon: '🧸' },
  { id: 'nonprofit', label: 'Non-Profit', icon: '🤝' },
  { id: 'agriculture', label: 'Agriculture', icon: '🚜' }
];

const LogoAnimator: React.FC = () => {
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [selectedNiche, setSelectedNiche] = useState('tech');
  const [orientation, setOrientation] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState(5);
  const [customDirection, setCustomDirection] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const progressIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (isGenerating) {
      setProgress(0);
      progressIntervalRef.current = window.setInterval(() => {
        setProgress(prev => {
          if (prev < 90) return prev + Math.random() * 2;
          if (prev < 98) return prev + Math.random() * 0.2;
          return prev;
        });
      }, 1000);
    } else {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    }
    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [isGenerating]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
      setVideoUrl(null);
      setError(null);
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsGenerating(false);
    setStatusMessage("Generation cancelled.");
    setProgress(0);
  };

  const handleAnimate = async () => {
    if (!logoFile) return;
    setIsGenerating(true);
    setStatusMessage("Analyzing brand geometry...");
    setVideoUrl(null);
    setError(null);
    
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const signal = controller.signal;

    try {
      const base64 = await fileToBase64(logoFile);
      const nicheLabel = niches.find(n => n.id === selectedNiche)?.label || 'Tech';
      
      if (signal.aborted) return;
      
      const op = await geminiService.generateLogoAnimation(base64, nicheLabel, logoFile.type, orientation, customDirection, duration);
      setStatusMessage("Synthesizing cinematic reveal...");
      
      const result = await geminiService.pollOperation(op, signal);
      const downloadLink = result.response?.generatedVideos?.[0]?.video?.uri;
      
      if (downloadLink) {
        setStatusMessage("Encoding production file...");
        setProgress(99);
        
        const blob = await withRetry(async () => {
          const apiKey = process.env.API_KEY;
          const response = await fetch(`${downloadLink}&key=${apiKey}`, { signal });
          if (!response.ok) {
            if (response.status === 429) throw new Error("429");
            throw new Error(`Failed to download video: ${response.statusText}`);
          }
          return await response.blob();
        });

        if (signal.aborted) return;
        setVideoUrl(URL.createObjectURL(blob));
        setProgress(100);
      } else {
        throw new Error("No download link found in production response.");
      }
    } catch (err: any) {
      if (err.name === "AbortError" || err.message === "AbortError") {
        setStatusMessage("Cancelled.");
      } else {
        console.error(err);
        let userMessage = err.message;
        if (err.message === "DAILY_QUOTA_EXHAUSTED" || err.message === "429") {
          userMessage = "API Quota Exhausted. This usually resets daily at Midnight UTC. For higher limits, try a different project key.";
        } else if (err.message === "RETRY_KEY_SELECTION") {
          userMessage = "Identity verification required. Please re-select your API key.";
        }
        setError(userMessage);
      }
    } finally {
      setIsGenerating(false);
      setStatusMessage("");
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-4 space-y-8 h-fit lg:sticky lg:top-32">
        <div className="space-y-2">
          <h2 className="text-3xl font-black">Logo FX</h2>
          <p className="text-white/40 text-sm font-medium uppercase tracking-widest">Premium Motion Graphics</p>
        </div>

        <div className="space-y-6 bg-white/5 p-6 rounded-3xl border border-white/10 shadow-2xl">
          <div className="space-y-3">
            <label className="text-xs font-black text-white/40 uppercase tracking-widest">1. Upload Logo</label>
            <div className="relative group">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleLogoUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <div className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${logoPreview ? 'border-primary-teal bg-primary-teal/5' : 'border-white/10 hover:border-white/30 bg-black/40'}`}>
                {logoPreview ? (
                  <img src={logoPreview} alt="Logo Preview" className="h-16 mx-auto object-contain" />
                ) : (
                  <div className="py-4">
                    <p className="text-white/30 text-xs font-bold uppercase">PNG or JPG</p>
                    <p className="text-[10px] text-white/20 mt-1">Transparent BG recommended</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-black text-white/40 uppercase tracking-widest flex justify-between items-center">
              <span>2. Select Brand Niche</span>
              <span className="text-[10px] bg-primary-teal/10 text-primary-teal px-1.5 py-0.5 rounded">28 STYLES</span>
            </label>
            <div className="grid grid-cols-2 gap-2 max-h-[160px] overflow-y-auto pr-2 custom-scrollbar">
              {niches.map(n => (
                <button
                  key={n.id}
                  onClick={() => setSelectedNiche(n.id)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-[9px] font-black uppercase transition-all ${selectedNiche === n.id ? 'bg-primary-teal border-primary-teal text-white shadow-lg shadow-teal-500/10' : 'bg-black/40 border-white/5 text-white/40 hover:border-white/20 hover:bg-white/5'}`}
                >
                  <span className="text-sm">{n.icon}</span>
                  <span className="truncate">{n.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-black text-white/40 uppercase tracking-widest">3. Animation Duration</label>
            <div className="grid grid-cols-4 gap-2">
              {[5, 6, 7, 8].map((s) => (
                <button
                  key={s}
                  onClick={() => setDuration(s)}
                  className={`py-2 rounded-lg text-xs font-black uppercase border transition-all ${duration === s ? 'bg-primary-teal border-primary-teal text-white shadow-lg' : 'bg-black/40 border-white/10 text-white/40 hover:border-white/20'}`}
                >
                  {s}s
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-black text-white/40 uppercase tracking-widest">4. Creative Direction (Optional)</label>
            <textarea 
              value={customDirection}
              onChange={(e) => setCustomDirection(e.target.value)}
              placeholder="e.g., Use liquid gold transitions, add cosmic stardust..."
              className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] focus:outline-none focus:border-primary-teal h-24 resize-none placeholder:text-white/10"
            />
          </div>

          <div className="space-y-3">
            <label className="text-xs font-black text-white/40 uppercase tracking-widest">5. Orientation</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setOrientation('16:9')}
                className={`p-2.5 rounded-xl border text-[9px] font-black uppercase transition-all ${orientation === '16:9' ? 'bg-primary-teal border-primary-teal text-white' : 'bg-black/40 border-white/5 text-white/40 hover:bg-white/5'}`}
              >
                Landscape (16:9)
              </button>
              <button
                onClick={() => setOrientation('9:16')}
                className={`p-2.5 rounded-xl border text-[9px] font-black uppercase transition-all ${orientation === '9:16' ? 'bg-primary-teal border-primary-teal text-white' : 'bg-black/40 border-white/5 text-white/40 hover:bg-white/5'}`}
              >
                Portrait (9:16)
              </button>
            </div>
          </div>

          <button
            onClick={handleAnimate}
            disabled={!logoFile || isGenerating}
            className="w-full py-5 bg-primary-teal hover:bg-teal-600 disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-teal-500/20 transition-all uppercase tracking-[0.2em] text-xs"
          >
            {isGenerating ? "Processing FX..." : "Create Animation"}
          </button>
          
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-[10px] font-bold leading-relaxed uppercase tracking-wider">
              {error}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-8 flex flex-col gap-6">
        <div className={`relative bg-black/90 rounded-[40px] border border-white/10 overflow-hidden shadow-2xl flex items-center justify-center transition-all duration-500 ${orientation === '16:9' ? 'aspect-video' : 'aspect-[9/16] max-h-[80vh] mx-auto'}`}>
          {isGenerating && (
            <div className="flex flex-col items-center gap-8 p-10 z-20 w-full max-w-sm">
              <div className="relative">
                <div className="w-24 h-24 border-4 border-primary-teal/10 border-t-primary-teal rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[12px] font-black text-primary-teal">{Math.floor(progress)}%</span>
                </div>
              </div>
              <div className="space-y-4 text-center w-full">
                <p className="text-xl font-black text-white uppercase tracking-tighter">{statusMessage}</p>
                <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                  <div 
                    className="h-full bg-primary-teal transition-all duration-500 ease-out" 
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.3em]">Temporal Neural Engine • Render Active</p>
              </div>
              <button 
                onClick={handleCancel}
                className="px-6 py-2 bg-red-500/20 hover:bg-red-500/40 text-red-500 text-[10px] font-black uppercase rounded-full border border-red-500/20 transition-all"
              >
                Cancel Generation
              </button>
            </div>
          )}

          {!videoUrl && !isGenerating && (
            <div className="text-center p-12 space-y-6">
              <div className="w-24 h-24 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mx-auto opacity-40">
                <span className="text-4xl animate-bounce-slow">🎬</span>
              </div>
              <div className="space-y-2">
                <p className="text-white/30 font-black uppercase tracking-[0.4em] text-sm">Production Monitor</p>
                <p className="text-white/20 text-[10px] max-w-xs mx-auto leading-relaxed uppercase font-bold">Upload brand identity to generate a cinematic reveal sequence.</p>
              </div>
            </div>
          )}

          {videoUrl && (
            <video 
              src={videoUrl} 
              className="w-full h-full object-contain" 
              controls 
              autoPlay 
              loop
            />
          )}
        </div>

        {videoUrl && (
          <div className="flex justify-between items-center p-8 bg-white/5 rounded-[32px] border border-white/10 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex gap-4 items-center">
              <div className="w-12 h-12 bg-primary-teal flex items-center justify-center rounded-2xl text-xl shadow-lg shadow-teal-500/20">✅</div>
              <div>
                <p className="text-lg font-black text-white/90">Production Ready</p>
                <p className="text-[10px] text-white/40 font-black uppercase tracking-widest">Motion Graphics • {niches.find(n => n.id === selectedNiche)?.label} Style</p>
              </div>
            </div>
            <a 
              href={videoUrl} 
              download="jyb_logo_reveal.mp4"
              className="px-10 py-4 bg-white text-black font-black rounded-2xl hover:bg-white/90 transition-all text-xs uppercase tracking-widest shadow-xl"
            >
              Download MP4
            </a>
          </div>
        )}
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.02);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(91, 178, 194, 0.3);
          border-radius: 10px;
        }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        .animate-bounce-slow {
          animation: bounce-slow 4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default LogoAnimator;