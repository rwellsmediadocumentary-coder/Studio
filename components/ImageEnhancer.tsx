
import React, { useState, useRef, useEffect } from 'react';
import { fileToBase64, downloadMedia } from '../utils';
import { geminiService } from '../services/geminiService';

const ImageEnhancer: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [mode, setMode] = useState<'auto' | 'prompt'>('auto');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const progressIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (loading) {
      setProgress(0);
      progressIntervalRef.current = window.setInterval(() => {
        setProgress(prev => {
          if (prev < 95) return prev + Math.random() * 10;
          return prev;
        });
      }, 500);
    } else {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    }
    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [loading]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setPreview(URL.createObjectURL(selected));
      setResult(null);
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setLoading(false);
    setProgress(0);
  };

  const handleEnhance = async () => {
    if (!file) return;
    setLoading(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const signal = controller.signal;

    try {
      const base64 = await fileToBase64(file);
      if (signal.aborted) return;
      const enhanced = await geminiService.enhanceImage(base64, mode === 'prompt' ? prompt : undefined);
      if (signal.aborted) return;
      setProgress(100);
      setResult(enhanced);
    } catch (err: any) {
      if (err.name === "AbortError" || err.message === "AbortError") {
        console.log("Enhancement cancelled.");
      } else {
        alert(`Failed to enhance image: ${err.message || 'Please try again.'}`);
      }
    } finally {
      setLoading(false);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-8">
        <div>
          <h2 className="text-3xl font-bold mb-2">Image Studio</h2>
          <p className="text-white/60">Professional enhancement for your visual assets.</p>
        </div>

        <div className="space-y-6 bg-white/5 p-6 rounded-2xl border border-white/10">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-white/80">Input Image</label>
            <div className="relative group">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <div className="border-2 border-dashed border-white/20 group-hover:border-primary-teal rounded-xl p-8 text-center transition-colors">
                <p className="text-white/40 text-sm">{file ? file.name : 'Click or drag to upload'}</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-sm font-semibold text-white/80">Enhancement Mode</label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-black/40 rounded-lg">
              <button 
                onClick={() => setMode('auto')}
                className={`py-2 text-xs font-bold rounded-md transition-all ${mode === 'auto' ? 'bg-primary-teal text-white' : 'text-white/50'}`}
              >
                AUTOMATIC
              </button>
              <button 
                onClick={() => setMode('prompt')}
                className={`py-2 text-xs font-bold rounded-md transition-all ${mode === 'prompt' ? 'bg-primary-teal text-white' : 'text-white/50'}`}
              >
                PROMPT-BASED
              </button>
            </div>
          </div>

          {mode === 'prompt' && (
            <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
              <label className="text-sm font-semibold text-white/80">Custom Instructions</label>
              <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., Increase sharpness, remove grain..."
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-sm focus:outline-none focus:border-primary-teal h-24 resize-none"
              />
            </div>
          )}

          {!loading ? (
            <button 
              disabled={!file || loading}
              onClick={handleEnhance}
              className="w-full py-4 bg-primary-teal disabled:opacity-50 disabled:cursor-not-allowed hover:bg-teal-600 text-white font-bold rounded-xl shadow-lg shadow-teal-500/20 transition-all flex items-center justify-center gap-2"
            >
              ENHANCE IMAGE
            </button>
          ) : (
            <div className="space-y-4">
               <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary-teal transition-all duration-300" 
                    style={{ width: `${progress}%` }}
                  ></div>
               </div>
               <button 
                onClick={handleCancel}
                className="w-full py-4 bg-red-500/20 hover:bg-red-500/30 text-red-500 font-bold rounded-xl border border-red-500/20 transition-all flex items-center justify-center gap-2"
              >
                <div className="w-5 h-5 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin"></div>
                CANCEL {Math.floor(progress)}%
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-6">
        <div className="flex-1 bg-black/60 rounded-3xl border border-white/10 flex flex-col items-center justify-center overflow-hidden min-h-[400px] relative shadow-2xl">
          {loading && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-20 flex flex-col items-center justify-center gap-4">
              <div className="w-16 h-16 border-4 border-primary-teal/20 border-t-primary-teal rounded-full animate-spin"></div>
              <p className="text-white font-black uppercase tracking-widest text-sm">Synthesizing Asset... {Math.floor(progress)}%</p>
            </div>
          )}

          {!preview && !result && !loading && (
            <div className="text-center p-12 space-y-4">
              <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-3xl">🖼️</div>
              <p className="text-white/30 font-medium">Your preview will appear here</p>
            </div>
          )}
          
          {(preview || result) && (
            <div className="relative w-full h-full group">
              <img 
                src={result || preview!} 
                alt="Studio Preview" 
                className="w-full h-full object-contain"
              />
              {result && (
                <div className="absolute top-4 right-4 bg-primary-teal text-white text-[10px] font-black px-2 py-1 rounded shadow-lg">
                  ENHANCED
                </div>
              )}
            </div>
          )}
        </div>

        {result && (
          <button 
            onClick={() => downloadMedia(result, 'jybtv_enhanced.png')}
            className="bg-white/10 hover:bg-white/20 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all border border-white/5 shadow-lg"
          >
            DOWNLOAD ASSET
          </button>
        )}
      </div>
    </div>
  );
};

export default ImageEnhancer;
