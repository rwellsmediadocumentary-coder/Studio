import React, { useState, useRef, useEffect } from 'react';
import { geminiService, withRetry } from '../services/geminiService';

const VideoGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cinematic');
  const [orientation, setOrientation] = useState('16:9');
  const [resolution, setResolution] = useState('720p');
  const [duration, setDuration] = useState(5);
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
          if (prev < 90) return prev + Math.random() * 1.5;
          if (prev < 98) return prev + Math.random() * 0.1;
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

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsGenerating(false);
    setStatusMessage("Generation cancelled.");
    setProgress(0);
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsGenerating(true);
    setStatusMessage("Initializing creation engine...");
    setVideoUrl(null);
    setError(null);
    
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const signal = controller.signal;

    try {
      const op = await geminiService.generateVideo(prompt, { style, orientation, resolution, duration });
      setStatusMessage("Synthesizing cinematic motion...");
      
      const result = await geminiService.pollOperation(op, signal);
      const downloadLink = result.response?.generatedVideos?.[0]?.video?.uri;
      
      if (downloadLink) {
        setStatusMessage("Encoding production file...");
        setProgress(99);
        
        const blob = await withRetry(async () => {
          const apiKey = process.env.API_KEY;
          const response = await fetch(`${downloadLink}&key=${apiKey}`, { signal });
          if (!response.ok) {
            if (response.status === 429) {
              setStatusMessage("Download pending (Quota)...");
              throw new Error("429");
            }
            throw new Error(`Download failed: ${response.statusText}`);
          }
          return await response.blob();
        });

        if (signal.aborted) return;
        setVideoUrl(URL.createObjectURL(blob));
        setProgress(100);
      } else {
        throw new Error("Generation complete, but no video data was found.");
      }
    } catch (err: any) {
      if (err.name === "AbortError" || err.message === "AbortError") {
        setStatusMessage("Cancelled.");
      } else {
        console.error("Video Gen Error:", err);
        const errStr = JSON.stringify(err).toLowerCase() + String(err).toLowerCase();
        
        if (errStr.includes("429") || errStr.includes("resource_exhausted") || err.message === "DAILY_QUOTA_EXHAUSTED") {
          setError("API Quota Exhausted. Veo generation is highly restricted on some tiers. Please wait or check your GCP billing settings.");
        } else if (err.message === "RETRY_KEY_SELECTION") {
          setError("Session expired or API key invalid. Please refresh the page or re-select your key.");
        } else {
          setError(err.message || "An unexpected error occurred during generation.");
        }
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
    <div className="max-w-7xl mx-auto p-8 flex flex-col lg:flex-row gap-12">
      <div className="w-full lg:w-1/3 space-y-8">
        <div>
          <h2 className="text-3xl font-bold mb-2">Director Mode</h2>
          <p className="text-white/60">Generate zero-compromise cinematic sequences from text using Veo 3.1.</p>
        </div>

        <div className="space-y-6 bg-white/5 p-6 rounded-2xl border border-white/10 shadow-xl">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-white/80">Scene Prompt</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your scene in detail..."
              className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-sm focus:outline-none focus:border-primary-teal h-40 resize-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase tracking-widest">Duration (Seconds)</label>
            <div className="grid grid-cols-4 gap-2">
              {[5, 6, 7, 8].map((s) => (
                <button
                  key={s}
                  onClick={() => setDuration(s)}
                  className={`py-2 rounded-lg text-xs font-bold border transition-all ${duration === s ? 'bg-primary-teal border-primary-teal text-white shadow-lg' : 'bg-black/40 border-white/10 text-white/40 hover:border-white/20'}`}
                >
                  {s}s
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-white/40 uppercase tracking-widest">Style</label>
              <select 
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:outline-none"
              >
                <option>Cinematic</option>
                <option>Realistic</option>
                <option>Animation</option>
                <option>Cyberpunk</option>
                <option>Vintage Film</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-white/40 uppercase tracking-widest">Ratio</label>
              <select 
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:outline-none"
              >
                <option value="16:9">Landscape (16:9)</option>
                <option value="9:16">Portrait (9:16)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-white/40 uppercase tracking-widest">Resolution</label>
            <select 
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm focus:outline-none"
            >
              <option>720p</option>
              <option>1080p</option>
            </select>
          </div>

          <button 
            onClick={handleGenerate}
            disabled={isGenerating || !prompt}
            className="w-full py-5 bg-primary-teal hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black rounded-xl shadow-lg shadow-teal-500/20 transition-all flex flex-col items-center"
          >
            {isGenerating ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>GENERATING {Math.floor(progress)}%</span>
              </div>
            ) : 'START GENERATION'}
          </button>
          
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs font-medium leading-relaxed">
              <p className="font-bold uppercase mb-1">Production Halt</p>
              {error}
            </div>
          )}
        </div>
      </div>

      <div className="w-full lg:w-2/3 flex flex-col gap-6">
        <div className="relative aspect-video bg-black/80 rounded-[32px] border border-white/10 overflow-hidden flex items-center justify-center shadow-2xl">
          {!videoUrl && !isGenerating && (
            <div className="text-center p-12 space-y-6">
              <div className="w-24 h-24 rounded-[30%] bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-4xl transform rotate-12">🎬</div>
              <div className="space-y-2">
                <p className="text-white/30 font-bold text-xl uppercase tracking-widest">Awaiting Command</p>
                <p className="text-white/20 text-sm max-w-xs mx-auto">Configure your scene and click generate to start the production process.</p>
              </div>
            </div>
          )}

          {isGenerating && (
            <div className="flex flex-col items-center gap-6 p-10 w-full max-w-md text-center z-10">
              <div className="relative">
                <div className="w-20 h-20 border-4 border-primary-teal/20 border-t-primary-teal rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-primary-teal">{Math.floor(progress)}%</div>
              </div>
              <div className="space-y-4 w-full text-center">
                <p className="text-white font-medium text-lg">{statusMessage}</p>
                <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                  <div 
                    className="h-full bg-primary-teal transition-all duration-500 ease-out" 
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>
              <button 
                onClick={handleCancel}
                className="mt-4 px-6 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 text-[10px] font-black uppercase rounded-full border border-red-500/10 transition-all"
              >
                Abort Generation
              </button>
            </div>
          )}

          {videoUrl && (
            <video 
              src={videoUrl} 
              className="w-full h-full object-cover" 
              controls 
              autoPlay 
              loop
            />
          )}
        </div>

        {videoUrl && (
          <div className="flex justify-between items-center p-6 bg-white/5 rounded-2xl border border-white/10 animate-in fade-in slide-in-from-bottom-2">
            <div>
              <p className="text-sm font-bold text-white/80">Production Complete</p>
              <p className="text-[10px] text-white/40 uppercase tracking-widest font-black">Export Ready (MP4)</p>
            </div>
            <a 
              href={videoUrl} 
              download="jybtv_production.mp4"
              className="px-8 py-3 bg-white text-black font-black rounded-lg hover:bg-white/90 transition-all text-sm"
            >
              DOWNLOAD EXPORT
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoGenerator;