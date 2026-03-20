export interface ProductFormData {
  productName: string;
  sellingPoints: string;
  specifications: string;
  skuInfo: string;
  referenceImages: File[];
  referenceImagesBase64: string[];
}

export interface GeminiAnalysisResult {
  optimizedTitle: string;
  extractedFeatures: string[];
  suggestedImagePrompts: Record<string, string>;
}

export interface GeneratedImage {
  id: string;
  taskId: string;
  category: string;
  imageUrl: string;
  skuId?: string;
  geminiPrompt?: string;
  variantName?: string;
  loading?: boolean;
}

export interface VisualMatrix {
  main: GeneratedImage[];
  sub: {
    scene: GeneratedImage[];
    closeup: GeneratedImage[];
    sellingPoint: GeneratedImage[];
    intro: GeneratedImage[];
    aplus: GeneratedImage[];
    dimensions: GeneratedImage[];
    installation: GeneratedImage[];
    precautions: GeneratedImage[];
  };
  skuVariants: Record<string, GeneratedImage[]>;
}
