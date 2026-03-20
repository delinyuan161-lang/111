import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || 'AIzaSyBI0DieuItT19KqCwEUcbbWFzkCIgcNFIA' });

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function withRetry<T>(fn: () => Promise<T>, retries = 5): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      const errorMessage = typeof error === 'string' ? error : JSON.stringify(error);
      const isQuotaExceeded = errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED');
      const isTransient = errorMessage.includes('503') || errorMessage.includes('UNAVAILABLE') || errorMessage.includes('500') || errorMessage.includes('INTERNAL');
      
      if ((isQuotaExceeded || isTransient) && i < retries - 1) {
        // Longer delay for quota issues
        const baseDelay = isQuotaExceeded ? 5000 : 2000;
        const delay = Math.pow(2, i) * baseDelay + Math.random() * 2000;
        console.warn(`Gemini API error (${isQuotaExceeded ? 'Quota' : 'Transient'}), retrying in ${Math.round(delay)}ms... (Attempt ${i + 1}/${retries})`);
        await sleep(delay);
        continue;
      }
      throw error;
    }
  }
  throw new Error("Failed after retries");
}

export async function translateToIndonesian(text: string) {
  if (!process.env.GEMINI_API_KEY) {
    console.error("Gemini API key is missing");
    return { success: false, error: "API key is missing" };
  }
  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `Translate the following text to Bahasa Indonesia. Return ONLY the translated text. Text: ${text}`,
    }));
    return { success: true, data: response.text || '' };
  } catch (error: any) {
    console.error("Gemini translation error:", error);
    return { success: false, error: error.message || "Translation failed" };
  }
}

export async function analyzeProduct(productName: string, specifications: string) {
  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `Analyze product: ${productName}. Specifications: ${specifications}. Provide optimized title, features, and determine the product category, an appropriate high-end scene, and the atmosphere vibe for professional e-commerce photography. Return in JSON format with both English and Bahasa Indonesia translations.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            optimizedTitle: { type: Type.STRING },
            optimizedTitleIndo: { type: Type.STRING },
            extractedFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
            extractedFeaturesIndo: { type: Type.ARRAY, items: { type: Type.STRING } },
            category: { type: Type.STRING },
            categoryIndo: { type: Type.STRING },
            scene: { type: Type.STRING },
            sceneIndo: { type: Type.STRING },
            vibe: { type: Type.STRING },
            vibeIndo: { type: Type.STRING },
          },
          required: ["optimizedTitle", "optimizedTitleIndo", "extractedFeatures", "extractedFeaturesIndo", "category", "categoryIndo", "scene", "sceneIndo", "vibe", "vibeIndo"],
        },
      },
    }));
    const data = JSON.parse(response.text || '{}');
    
    return { 
      success: true, 
      data: { 
        optimizedTitle: data.optimizedTitleIndo, 
        extractedFeatures: data.extractedFeaturesIndo, 
        category: data.categoryIndo, 
        scene: data.sceneIndo, 
        vibe: data.vibeIndo 
      } 
    };
  } catch (error: any) {
    console.error("Gemini analysis error:", error);
    return { success: false, error: error.message || "Analysis failed" };
  }
}

export async function generateScenarios(productName: string, category: string, scene: string, vibe: string) {
  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `Product: ${productName}. Category: ${category}. Context: ${scene}. Vibe: ${vibe}. Generate 4 distinct, high-end usage scenarios for this product. Return as a JSON array of objects, each with 'shape' (for creative zone) or 'mask' (for masked overlay), 'scene' (the scenario description), and 'angle'.`,
      config: {
        responseMimeType: "application/json",
      },
    }));
    return JSON.parse(response.text || '[]');
  } catch (error) {
    console.error("Scenario generation failed:", error);
    return [];
  }
}

export interface SKUVariant {
  variantName: string;
  quantity: number;
  layout: string;
  indonesianLabel: string;
}

export async function parseSKUVariants(skuInfo: string) {
  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `Parse the following SKU information and extract a list of unique SKU variants. Return ONLY a JSON array of objects with fields: variantName (string), quantity (number), layout (string), indonesianLabel (string). SKU Info: ${skuInfo}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              variantName: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              layout: { type: Type.STRING },
              indonesianLabel: { type: Type.STRING },
            },
            required: ["variantName", "quantity", "layout", "indonesianLabel"],
          },
        },
      },
    }));
    const variants = JSON.parse(response.text || '[]') as SKUVariant[];
    return variants;
  } catch (error) {
    console.error("Gemini SKU parsing error:", error);
    return [];
  }
}

export async function analyzeImage(imageFile: File) {
  if (!process.env.GEMINI_API_KEY) {
    console.error("Gemini API key is missing");
    return { success: false, error: "API key is missing" };
  }
  try {
    const reader = new FileReader();
    const base64Data = await new Promise<string>((resolve) => {
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(imageFile);
    });

    const response = await withRetry(() => ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: imageFile.type || 'image/jpeg',
              data: base64Data,
            },
          },
          {
            text: "Analyze this product image. Provide product name, title, selling points, specifications, category, scene, and vibe in JSON format with both English and Bahasa Indonesia translations for category, scene, and vibe.",
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING },
            titleAndPoints: { type: Type.STRING },
            specifications: { type: Type.STRING },
            category: { type: Type.STRING },
            categoryIndo: { type: Type.STRING },
            scene: { type: Type.STRING },
            sceneIndo: { type: Type.STRING },
            vibe: { type: Type.STRING },
            vibeIndo: { type: Type.STRING },
          },
          required: ["productName", "titleAndPoints", "specifications", "category", "categoryIndo", "scene", "sceneIndo", "vibe", "vibeIndo"],
        },
      },
    }));
    const data = JSON.parse(response.text || '{}');
    
    return { 
      success: true, 
      data: {
        ...data,
        indo: {
          category: data.categoryIndo,
          scene: data.sceneIndo,
          vibe: data.vibeIndo,
        }
      } 
    };
  } catch (error: any) {
    console.error("Gemini image analysis error details:", error);
    return { success: false, error: error.message || "Analysis failed" };
  }
}

export async function translateToChinese(text: string) {
  if (!process.env.GEMINI_API_KEY) {
    console.error("Gemini API key is missing");
    return { success: false, error: "API key is missing" };
  }
  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `Translate the following text to Chinese. Return ONLY the translated text. Text: ${text}`,
    }));
    return { success: true, data: response.text || '' };
  } catch (error: any) {
    console.error("Gemini translation error:", error);
    return { success: false, error: error.message || "Translation failed" };
  }
}


