import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || 'AIzaSyBI0DieuItT19KqCwEUcbbWFzkCIgcNFIA' });

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const IDENTITY_LOCK_PREFIX = "[STRICT CONSISTENCY MODE]: The core product MUST be an EXACT physical replica. Keep the product identity 100% identical. ZERO structural changes allowed. [PHYSICAL INTEGRITY]: Avoid overlapping, no clipping, product must be on top of surfaces, clean boundaries. [BOKEH]: High background blur, ensure scene is for product service, not distracting.";

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = reader.result as string;
      resolve(base64String.split(',')[1]);
    };
    reader.onerror = reject;
  });
};

export const urlToBase64 = async (url: string): Promise<{ base64: string, mimeType: string }> => {
  const response = await fetch(url);
  const blob = await response.blob();
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  return { base64, mimeType: blob.type };
};

export async function generateProductImage(prompt: string, referenceImagesBase64: string[] = [], referenceImages: File[] = [], retries = 3, forceWhiteBackground = false): Promise<string> {
  const finalPrompt = `${IDENTITY_LOCK_PREFIX} ${prompt}. ${forceWhiteBackground ? '[BACKGROUND]: 100% Pure White Background. [STRICT]: No other objects.' : ''} Negative prompt: low quality, text, blurry, distorted products, messy background, overlapping, clipping, structural changes.`;
  
  const parts: any[] = [{ text: finalPrompt }];
  
  for (let i = 0; i < referenceImagesBase64.length; i++) {
    parts.push({
      inlineData: {
        mimeType: referenceImages[i].type,
        data: referenceImagesBase64[i],
      },
    });
  }

  for (let i = 0; i < retries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: {
          parts: parts,
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: "1K" // 1K is 1024x1024
          },
        },
      });
      
      const responseParts = response.candidates?.[0]?.content?.parts;
      if (Array.isArray(responseParts)) {
        for (const part of responseParts) {
          if (part.inlineData) {
            const base64EncodeString: string = part.inlineData.data;
            return `data:image/png;base64,${base64EncodeString}`;
          }
        }
      }
      throw new Error("No image generated");
    } catch (error: any) {
      const errorMessage = typeof error === 'string' ? error : JSON.stringify(error);
      const isQuotaExceeded = errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED');
      const isTransient = errorMessage.includes('503') || errorMessage.includes('UNAVAILABLE') || errorMessage.includes('500') || errorMessage.includes('INTERNAL');
      
      if ((isQuotaExceeded || isTransient) && i < retries - 1) {
        const delay = Math.pow(2, i) * 2000 + Math.random() * 1000;
        console.warn(`Gemini API error (${isQuotaExceeded ? 'Quota' : 'Transient'}), retrying in ${Math.round(delay)}ms... (Attempt ${i + 1}/${retries})`);
        await sleep(delay);
        continue;
      }
      console.error("Image generation error:", error);
      throw error;
    }
  }
  throw new Error("Failed to generate image after retries");
}
