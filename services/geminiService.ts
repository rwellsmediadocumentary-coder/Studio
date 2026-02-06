import { GoogleGenAI, Type } from "@google/genai";

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Export MontageSegment for use in components
export interface MontageSegment {
  start_timestamp: string;
  end_timestamp: string;
  visual_description: string;
}

/**
 * Creates a new GoogleGenAI instance using the current environment API key.
 * Guideline: Create right before making an API call to ensure current key selection is used.
 */
const getAI = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

/**
 * Enhanced retry logic for handling API errors, specifically 429 Resource Exhausted.
 * Implements exponential backoff with jitter and handles specific error object structures.
 */
export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 7): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      const message = (error?.message || "").toLowerCase();
      const status = (error?.status || "").toString().toLowerCase();
      const code = (error?.code || error?.error?.code || "").toString();
      
      let detailedError = "";
      try {
        detailedError = JSON.stringify(error).toLowerCase();
      } catch (e) {
        detailedError = String(error).toLowerCase();
      }

      const isQuotaError = 
        code === "429" ||
        status.includes("429") ||
        status.includes("resource_exhausted") ||
        message.includes("429") ||
        message.includes("quota") ||
        message.includes("resource_exhausted") ||
        message.includes("rate limit") ||
        detailedError.includes("429") ||
        detailedError.includes("resource_exhausted") ||
        detailedError.includes("quota exceeded");

      if (isQuotaError && i < maxRetries - 1) {
        const baseDelay = 5000;
        const waitTime = Math.pow(2, i) * baseDelay + Math.random() * 3000;
        
        console.warn(
          `[Jyb Studio] Quota limit reached (429). Attempt ${i + 1}/${maxRetries}. ` +
          `Waiting ${Math.round(waitTime / 1000)}s before retrying...`
        );
        
        await sleep(waitTime);
        continue;
      }
      
      if (message.includes("requested entity was not found")) {
        throw new Error("RETRY_KEY_SELECTION");
      }
      
      throw error;
    }
  }
  
  const finalMessage = String(lastError?.message || lastError).toLowerCase();
  if (finalMessage.includes("quota") || finalMessage.includes("429") || finalMessage.includes("exhausted")) {
    throw new Error("DAILY_QUOTA_EXHAUSTED");
  }
  
  throw lastError;
}

export const geminiService = {
  async enhanceImage(base64Image: string, prompt?: string) {
    return withRetry(async () => {
      const ai = getAI();
      const systemPrompt = `
        You are an expert image enhancement AI. Your goal is to improve image quality including:
        - Resolution upscaling
        - Noise reduction
        - Sharpness improvement
        - Color correction and lighting enhancement
        - Maintaining strict fidelity to original subjects.
      `;

      const userPrompt = prompt 
        ? `Enhance this image according to: ${prompt}`
        : "Perform professional automatic enhancement on this image. Improve clarity, dynamic range, and color balance while maintaining realism.";

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: base64Image, mimeType: 'image/png' } },
            { text: userPrompt }
          ]
        },
        config: {
          systemInstruction: systemPrompt
        }
      });

      const candidate = response.candidates?.[0];
      if (!candidate?.content?.parts) throw new Error("Invalid response from enhancement API.");

      for (const part of candidate.content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
      throw new Error("No image data returned from enhancement.");
    });
  },

  async generateVideo(prompt: string, config: { 
    style: string, 
    orientation: string, 
    resolution: string,
    duration: number
  }) {
    return withRetry(async () => {
      const ai = getAI();
      const finalPrompt = `Create a ${config.duration} second cinematic video. Style: ${config.style}. Content: ${prompt}`;
      
      const operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: finalPrompt,
        config: {
          numberOfVideos: 1,
          resolution: config.resolution as any,
          aspectRatio: config.orientation as any,
        }
      });
      return operation;
    });
  },

  async generateLogoAnimation(logoBase64: string, niche: string, mimeType: string, aspectRatio: '16:9' | '9:16' = '16:9', customDirection: string = '', duration: number = 5) {
    return withRetry(async () => {
      const ai = getAI();
      const prompt = `Create a high-end cinematic logo reveal for a ${niche} brand. 
      Duration: The animation MUST be exactly ${duration} seconds long.
      IMPORTANT:
      1. The animation MUST NOT show the logo at the start. 
      2. Start with abstract motion representing ${niche}.
      3. Reveal the uploaded logo in the final 2 seconds of the ${duration}s clip.
      ${customDirection ? `ADDITIONAL DIRECTION: ${customDirection}` : ''}
      Style: Premium Motion Graphics.`;

      const operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        image: {
          imageBytes: logoBase64,
          mimeType: niche.includes('png') ? 'image/png' : 'image/jpeg' // fall back to input type if possible, logic here is simple
        },
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: aspectRatio
        }
      });
      return operation;
    });
  },

  async analyzeVideoForMontage(clips: { data: string, mimeType: string }[]) {
    return withRetry(async () => {
      const ai = getAI();
      const prompt = `Analyze these video clips and identify the most cinematic segments for a montage. 
      Return a JSON array of segments, each with start_timestamp, end_timestamp, and visual_description.`;

      const parts: any[] = clips.map(clip => ({
        inlineData: { data: clip.data, mimeType: clip.mimeType }
      }));
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                start_timestamp: { type: Type.STRING },
                end_timestamp: { type: Type.STRING },
                visual_description: { type: Type.STRING }
              },
              propertyOrdering: ["start_timestamp", "end_timestamp", "visual_description"]
            }
          }
        }
      });

      try {
        const text = response.text || "[]";
        return JSON.parse(text) as MontageSegment[];
      } catch (e) {
        console.error("Failed to parse montage analysis response", e);
        return [];
      }
    });
  },

  async pollOperation(operation: any, signal?: AbortSignal) {
    let currentOp = operation;
    const POLLING_INTERVAL = 10000; 

    while (!currentOp.done) {
      if (signal?.aborted) throw new Error("AbortError");
      await sleep(POLLING_INTERVAL);
      if (signal?.aborted) throw new Error("AbortError");
      
      try {
        currentOp = await withRetry(async () => {
          const ai = getAI();
          return await ai.operations.getVideosOperation({ operation: currentOp });
        });
      } catch (error: any) {
        const message = error?.message?.toLowerCase() || "";
        if (message.includes("requested entity was not found")) {
           throw new Error("RETRY_KEY_SELECTION");
        }
        throw error;
      }
    }
    
    if (currentOp.error) {
      throw new Error(`Video generation failed: ${currentOp.error.message || 'Unknown error'}`);
    }
    
    return currentOp;
  }
};