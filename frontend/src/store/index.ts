import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import localforage from 'localforage';
import { v4 as uuidv4 } from 'uuid';
import { ProductFormData, GeneratedImage, VisualMatrix } from '../types';
import { analyzeProduct, analyzeImage, translateToChinese, parseSKUVariants, SKUVariant, generateScenarios } from '../services/GeminiService';
import { generateProductImage } from '../services/ImageGenService';

export interface BatchTask {
  id: string;
  productName: string;
  specifications: string;
  status: 'WAITING' | 'GENERATING' | 'COMPLETED' | 'FAILED';
  progress: number;
  results: VisualMatrix | null;
  error?: string;
}

interface AppState {
  formData: ProductFormData;
  setFormData: (data: ProductFormData) => void;
  isAnalyzing: boolean;
  isGeneratingMain: boolean;
  isGeneratingSub: boolean;
  isGeneratingSKU: boolean;
  isPausedMain: boolean;
  isPausedSub: boolean;
  isPausedSKU: boolean;
  isDownloading: boolean;
  mainImages: GeneratedImage[];
  subImages: GeneratedImage[];
  skuVariants: GeneratedImage[];
  mainImagesGlobalPrompt: string;
  setMainImagesGlobalPrompt: (prompt: string) => void;
  category: string;
  scene: string;
  vibe: string;
  generateMainImages: () => Promise<void>;
  generateSubImages: () => Promise<void>;
  generateSKUImages: () => Promise<void>;
  regenerateSingleImage: (category: 'main' | 'sub' | 'sku', imageId: string, prompt?: string) => Promise<void>;
  togglePauseMain: () => void;
  togglePauseSub: () => void;
  togglePauseSKU: () => void;
  generateSellingPoints: () => Promise<void>;
  analyzeImage: (imageFile: File) => Promise<void>;
  translateTextToChinese: (text: string) => Promise<string | null>;
  downloadImagesZip: () => Promise<void>;
  batchTasks: BatchTask[];
  setBatchTasks: (tasks: BatchTask[]) => void;
  executeBatchTasks: () => Promise<void>;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      formData: {
        productName: '',
        sellingPoints: '',
        specifications: '',
        skuInfo: '',
        referenceImages: [],
        referenceImagesBase64: [],
      },
      setFormData: (data) => set({ formData: data }),
      isAnalyzing: false,
      isGeneratingMain: false,
      isGeneratingSub: false,
      isGeneratingSKU: false,
      isPausedMain: false,
      isPausedSub: false,
      isPausedSKU: false,
      isDownloading: false,
      mainImages: [],
      subImages: [],
      skuVariants: [],
      mainImagesGlobalPrompt: '',
      setMainImagesGlobalPrompt: (prompt) => set({ mainImagesGlobalPrompt: prompt }),
      category: '',
      scene: '',
      vibe: '',
      
      togglePauseMain: () => set(state => ({ isPausedMain: !state.isPausedMain })),
      togglePauseSub: () => set(state => ({ isPausedSub: !state.isPausedSub })),
      togglePauseSKU: () => set(state => ({ isPausedSKU: !state.isPausedSKU })),

      regenerateSingleImage: async (category, imageId, prompt) => {
        const { formData, mainImages, subImages, skuVariants, category: cat, scene, vibe } = get();
        
        // Find the image to update
        let targetImage: GeneratedImage | undefined;
        let setter: (images: GeneratedImage[]) => void;

        if (category === 'main') {
          targetImage = mainImages.find(img => img.id === imageId);
          setter = (images) => set({ mainImages: images });
        } else if (category === 'sub') {
          targetImage = subImages.find(img => img.id === imageId);
          setter = (images) => set({ subImages: images });
        } else {
          targetImage = skuVariants.find(img => img.id === imageId);
          setter = (images) => set({ skuVariants: images });
        }

        if (!targetImage) return;

        // Set loading state
        setter(category === 'main' ? mainImages.map(img => img.id === imageId ? { ...img, loading: true } : img) :
               category === 'sub' ? subImages.map(img => img.id === imageId ? { ...img, loading: true } : img) :
               skuVariants.map(img => img.id === imageId ? { ...img, loading: true } : img));

        try {
          const finalPrompt = prompt || `[IDENTITY PRESERVATION]: The product must be a 100% replica of the reference image in terms of color, style, material, and structure. [GOLDEN ANGLE]: Slight 15°-30° angle adjustments are allowed to show depth, but no major rotations or deformations. [COMPOSITION]: The product must be centered slightly above the middle, occupying 60%-80% of the frame. [SCENE REASONING]: Based on the detected product category ${cat}, place it in a high-end ${scene} background. Atmosphere: ${vibe}. [STANDARDS]: Professional e-commerce photography, clean, cinematic lighting, 8k resolution, high-end, textured background that does not distract from the product.`;
          const imageUrl = await generateProductImage(finalPrompt, formData.referenceImagesBase64, formData.referenceImages);
          setter(category === 'main' ? mainImages.map(img => img.id === imageId ? { ...img, imageUrl, loading: false, geminiPrompt: finalPrompt } : img) :
                 category === 'sub' ? subImages.map(img => img.id === imageId ? { ...img, imageUrl, loading: false, geminiPrompt: finalPrompt } : img) :
                 skuVariants.map(img => img.id === imageId ? { ...img, imageUrl, loading: false, geminiPrompt: finalPrompt } : img));
        } catch (e) {
          console.error(e);
          // Reset loading state
          setter(category === 'main' ? mainImages.map(img => img.id === imageId ? { ...img, loading: false } : img) :
                 category === 'sub' ? subImages.map(img => img.id === imageId ? { ...img, loading: false } : img) :
                 skuVariants.map(img => img.id === imageId ? { ...img, loading: false } : img));
        }
      },

      generateMainImages: async () => {
        const { formData, category, scene, vibe, mainImagesGlobalPrompt } = get();
        set({ isGeneratingMain: true, mainImages: [], isPausedMain: false });
        
        // Ensure we have reasoning
        let cat = category, scn = scene, vb = vibe;
        if (!cat) {
          const result = await analyzeProduct(formData.productName, formData.specifications);
          if (result.success) {
            cat = result.data.category; scn = result.data.scene; vb = result.data.vibe;
            set({ category: cat, scene: scn, vibe: vb });
          }
        }

        // Generate dynamic scenarios
        const dynamicScenarios = await generateScenarios(formData.productName, cat || '', scn || '', vb || '');
        const dynamicMaskedScenarios = await generateScenarios(formData.productName, cat || '', scn || '', vb || '');

        // Parse SKU variants
        const variants = formData.skuInfo ? await parseSKUVariants(formData.skuInfo) : [];
        const variantInstruction = variants.length > 1 
          ? ` [SKU VARIANTS]: Include ALL of the following variants in the image: ${variants.map(v => v.variantName).join(', ')}.` 
          : '';

        const fusionLogicProtocol = `[FUSION LOGIC]: Create a visual duet with two distinct layers. [MAIN SUBJECT AREA]: Product centered on a clean, premium off-white or Morandi-colored background, occupying 50%-60% of the frame. [CREATIVE ZONE]: Embed one or more geometric shapes (ellipse, circle, or hexagon) containing a high-end, blurred (bokeh) usage scene. [PHYSICAL INTEGRITY]: 1:1 PIXEL-PERFECT REPLICA. STRICTLY MAINTAIN ORIGINAL COLOR, MATERIAL, TEXTURE, AND STRUCTURE. NO SHAPE DEFORMATION. NO COLOR SHIFT. [LIGHTING & TEXTURE]: Generate realistic physical drop shadows and soft reflections. [CINEMATIC LIGHTING]: Side lighting, soft cinematic glow, dramatic shadows. [STRICT RULE]: Absolutely no Chinese characters in the image. NO LINES, NO BORDERS, NO CALLOUTS. KEEP THE IMAGE CLEAN.${variantInstruction}`;

        const maskedFusionProtocol = `[FUSION LOGIC]: Clean white background composition. [MAIN SUBJECT AREA]: Product centered on a 100% pure white background, occupying 50%-60% of the frame. [MASKED SCENE OVERLAY]: Use a creative mask or overlay technique to embed a high-end, blurred (bokeh) usage scene in the background whitespace, ensuring the product core is highlighted and not obscured. [PHYSICAL INTEGRITY]: 1:1 PIXEL-PERFECT REPLICA. STRICTLY MAINTAIN ORIGINAL COLOR, MATERIAL, TEXTURE, AND STRUCTURE. NO SHAPE DEFORMATION. NO COLOR SHIFT. [LIGHTING & TEXTURE]: Generate realistic physical drop shadows and soft reflections. [STRICT RULE]: Absolutely no Chinese characters in the image. NO LINES, NO BORDERS, NO CALLOUTS. KEEP THE IMAGE CLEAN.${variantInstruction}`;

        const CONCURRENT_LIMIT = 3;
        const totalImages = 20;
        
        // Initialize with loading states
        const initialImages: GeneratedImage[] = Array.from({ length: totalImages }, (_, i) => ({
          id: uuidv4(),
          taskId: '1',
          category: 'main',
          imageUrl: '',
          loading: true
        }));
        set({ mainImages: initialImages });

        const runTask = async (i: number) => {
          while (get().isPausedMain) {
            await new Promise(r => setTimeout(r, 100));
          }
          console.log(`Starting task ${i}`);
          try {
            let finalPrompt = "";
            if (i < 10) {
              const zone = dynamicScenarios[i % dynamicScenarios.length] || { shape: "ellipse", scene: scn, angle: "dynamic" };
              const skuInfo = formData.skuInfo ? ` [SKU INFO]: ${formData.skuInfo}` : '';
              const globalPrompt = mainImagesGlobalPrompt ? ` [GLOBAL STYLE]: ${mainImagesGlobalPrompt}` : '';
              finalPrompt = `${formData.productName} - main view ${i + 1}. ${fusionLogicProtocol} [CREATIVE ZONE]: ${zone.shape || 'ellipse'} containing "${zone.scene}". [ANGLE]: ${zone.angle}. [VIBE]: ${vb}. ${skuInfo}${globalPrompt}`;
            } else {
              const zone = dynamicMaskedScenarios[(i - 10) % dynamicMaskedScenarios.length] || { mask: "soft gradient mask", scene: scn, angle: "dynamic" };
              const skuInfo = formData.skuInfo ? ` [SKU INFO]: ${formData.skuInfo}` : '';
              const globalPrompt = mainImagesGlobalPrompt ? ` [GLOBAL STYLE]: ${mainImagesGlobalPrompt}` : '';
              finalPrompt = `${formData.productName} - main view ${i + 1}. ${maskedFusionProtocol} [MASKED SCENE]: ${zone.mask || 'soft gradient mask'} containing "${zone.scene}". [ANGLE]: ${zone.angle}. [VIBE]: ${vb}. ${skuInfo}${globalPrompt}`;
            }
            
            const imageUrl = await generateProductImage(finalPrompt, formData.referenceImagesBase64, formData.referenceImages);
            console.log(`Task ${i} completed`);
            
            set(state => ({ 
              mainImages: state.mainImages.map((img, idx) => idx === i ? { ...img, imageUrl, loading: false, geminiPrompt: finalPrompt } : img)
            }));
          } catch (e) {
            console.error(`Task ${i} failed:`, e);
            set(state => ({ 
              mainImages: state.mainImages.map((img, idx) => idx === i ? { ...img, loading: false, imageUrl: 'error' } : img)
            }));
          }
        };

        const tasks = Array.from({ length: totalImages }, (_, i) => i);
        for (let i = 0; i < tasks.length; i += CONCURRENT_LIMIT) {
          const batch = tasks.slice(i, i + CONCURRENT_LIMIT);
          await Promise.all(batch.map(runTask));
        }
        set({ isGeneratingMain: false });
      },
      generateSubImages: async () => {
        const { formData, category, scene, vibe } = get();
        set({ isGeneratingSub: true, subImages: [], isPausedSub: false });
        
        // Ensure we have reasoning
        let cat = category, scn = scene, vb = vibe;
        if (!cat) {
          const result = await analyzeProduct(formData.productName, formData.specifications);
          if (result.success) {
            cat = result.data.category; scn = result.data.scene; vb = result.data.vibe;
            set({ category: cat, scene: scn, vibe: vb });
          }
        }

        const roles = [
          { role: "Foto Produk Utama", task: `Hero shot, extreme light and shadow, clean white background, focus on product texture, luxurious feel. Include the product name "${formData.productName}" prominently.` },
          { role: "Foto Gaya Hidup", task: `Lifestyle scene in ${scn}, product in use, realistic, Indonesian home/lifestyle context, warm atmosphere.` },
          { role: "Detail Produk", task: "Multiple local detail shots of the product, geometric layout, product close-ups embedded in geometric shapes (circles, squares, triangles), with explanatory detail text in Indonesian." },
          { role: "Infografis Fitur", task: "Infographic style, visual icons for key features (e.g., long battery, quiet), clean layout, Indonesian text labels." },
          { role: "Foto Estetik", task: "Magazine editorial style, cinematic lighting, strong color contrast, artistic atmosphere, high-end hook." },
          { role: "Foto Branding A+", task: "Creative composition, floating product or artistic background, emphasize uniqueness and premium feel." },
          { role: "Diagram Dimensi", task: "Pure white background, product with clear dimension lines (length, width, weight), industrial design style, Indonesian text labels." },
          { role: "Instruksi Penggunaan", task: "Pure white background. Step-by-step usage instructions (Step 1-2-3) or detailed product information if no installation is required. Indonesian text." },
          { role: "Jaminan Layanan", task: "Product expert style, highlight quality assurance and key notes, final reassurance, Indonesian text." }
        ];

        const CONCURRENT_LIMIT = 3;
        const totalImages = roles.length;
        
        // Initialize with loading states
        const initialImages: GeneratedImage[] = roles.map((_, i) => ({
          id: uuidv4(),
          taskId: '1',
          category: 'sub',
          imageUrl: '',
          loading: true
        }));
        set({ subImages: initialImages });

        const runTask = async (i: number) => {
          while (get().isPausedSub) {
            await new Promise(r => setTimeout(r, 100));
          }
          console.log(`Starting sub task ${i}`);
          try {
            const role = roles[i];
            const isWhiteBg = [0, 2, 6].includes(i);
            const prompt = `[VIBE]: ${vb}. [ROLE]: ${role.role}. [TASK]: ${role.task}. ${isWhiteBg ? '[BACKGROUND]: Pure white background.' : ''}`;
            
            const imageUrl = await generateProductImage(`${formData.productName} - sub view ${i + 1}. ${prompt}`, formData.referenceImagesBase64, formData.referenceImages);
            console.log(`Sub task ${i} completed`);
            
            set(state => ({ 
              subImages: state.subImages.map((img, idx) => idx === i ? { ...img, imageUrl, loading: false, geminiPrompt: prompt } : img)
            }));
          } catch (e) {
            console.error(`Sub task ${i} failed:`, e);
            set(state => ({ 
              subImages: state.subImages.map((img, idx) => idx === i ? { ...img, loading: false, imageUrl: 'error' } : img)
            }));
          }
        };

        const subTasks = Array.from({ length: totalImages }, (_, i) => i);
        for (let i = 0; i < subTasks.length; i += CONCURRENT_LIMIT) {
          const batch = subTasks.slice(i, i + CONCURRENT_LIMIT);
          await Promise.all(batch.map(runTask));
        }
        set({ isGeneratingSub: false });
      },
      generateSKUImages: async () => {
        const { formData, category, scene, vibe } = get();
        if (!formData.skuInfo) {
          alert('请先填写 SKU 变体信息');
          return;
        }
        set({ isGeneratingSKU: true, skuVariants: [], isPausedSKU: false });
        
        // Ensure we have reasoning
        let cat = category, scn = scene, vb = vibe;
        if (!cat) {
          const result = await analyzeProduct(formData.productName, formData.specifications);
          if (result.success) {
            cat = result.data.category; scn = result.data.scene; vb = result.data.vibe;
            set({ category: cat, scene: scn, vibe: vb });
          }
        }

        const promptTemplate = `[IDENTITY PRESERVATION]: The product is a 100% replica of the reference image in terms of structure and orientation. [SCENE REASONING]: Based on the detected product category ${cat}, place it in a high-end ${scn} background. Atmosphere: ${vb}. Standards: Professional photography, clean, cinematic lighting, 8k resolution.`;

        try {
          const variants = await parseSKUVariants(formData.skuInfo);
          
          // Initialize with loading state
          set({ skuVariants: variants.map(v => ({ id: Date.now().toString() + v.variantName, taskId: '1', category: 'sku', imageUrl: '', loading: true, variantName: v.variantName })) });

          const CONCURRENT_LIMIT = 3;
          const runTask = async (variant: any) => {
            while (get().isPausedSKU) {
              await new Promise(r => setTimeout(r, 100));
            }
            try {
              const prompt = `[SINGLE VARIANT FOCUS]: This image is STRICTLY for the ${variant.variantName} variant only. Generate EXACTLY ONE item representing this specific variant. DO NOT include other sizes, models, or sibling products from the reference image. The scene must contain ONLY the ${variant.variantName} item. ${formData.productName}. [SKU]: ${variant.indonesianLabel}. [BACKGROUND]: 100% Pure White Background. [COMPOSITION]: Product centered, 1:1 ratio. [TEXT]: Display "${variant.indonesianLabel}" clearly on the image. [LANGUAGE]: Bahasa Indonesia. [STRICT RULE]: No Chinese characters.`;
              
              const finalPrompt = `${prompt}. ${promptTemplate}`;
              const imageUrl = await generateProductImage(finalPrompt, formData.referenceImagesBase64, formData.referenceImages, 3, true);
              set(state => ({ 
                skuVariants: state.skuVariants.map(v => v.variantName === variant.variantName ? { ...v, imageUrl, loading: false, geminiPrompt: finalPrompt } : v) 
              }));
            } catch (e) {
              console.error(e);
            }
          };

          for (let i = 0; i < variants.length; i += CONCURRENT_LIMIT) {
            const batch = variants.slice(i, i + CONCURRENT_LIMIT);
            await Promise.all(batch.map(runTask));
          }
        } catch (e) {
          console.error(e);
        }
        set({ isGeneratingSKU: false });
      },
      
      generateSellingPoints: async () => {
        const { formData } = get();
        if (!formData.productName) return;

        set({ isAnalyzing: true });
        try {
          const result = await analyzeProduct(formData.productName, formData.specifications);
          if (result.success) {
            const { optimizedTitle, extractedFeatures, category, scene, vibe } = result.data;
            const sellingPointsText = `${optimizedTitle}\n\n${extractedFeatures.join('\n')}`;
            set({ 
              formData: { 
                ...formData, 
                sellingPoints: sellingPointsText 
              },
              category: category,
              scene: scene,
              vibe: vibe
            });
          }
        } catch (error) {
          console.error('Failed to generate selling points:', error);
        } finally {
          set({ isAnalyzing: false });
        }
      },

      analyzeImage: async (imageFile: File) => {
        const { formData } = get();
        set({ isAnalyzing: true });
        try {
          const result = await analyzeImage(imageFile);
          if (result.success) {
            const { productName, titleAndPoints, specifications, category, scene, vibe, indo } = result.data;
            set({ 
              formData: { 
                ...formData, 
                productName, 
                sellingPoints: titleAndPoints, 
                specifications 
              },
              category: indo.category,
              scene: indo.scene,
              vibe: indo.vibe
            });
          }
        } catch (error) {
          console.error('Failed to analyze image:', error);
        } finally {
          set({ isAnalyzing: false });
        }
      },
      translateTextToChinese: async (text: string) => {
        const result = await translateToChinese(text);
        if (result.success) {
          return result.data;
        } else {
          console.error('Failed to translate text:', result.error);
          return null;
        }
      },
      downloadImagesZip: async () => {
        const { mainImages, subImages, skuVariants, formData } = get();
        const allImages = [
          ...mainImages.map(img => ({ url: img.imageUrl, type: 'main' })),
          ...subImages.map(img => ({ url: img.imageUrl, type: 'sub' })),
          ...skuVariants.map(img => ({ url: img.imageUrl, type: 'sku' }))
        ];

        if (allImages.length === 0) {
          alert('暂无生成结果可下载');
          return;
        }

        set({ isDownloading: true });
        try {
          const JSZip = (await import('jszip')).default;
          const { saveAs } = await import('file-saver');
          const zip = new JSZip();

          for (let i = 0; i < allImages.length; i++) {
            const img = allImages[i];
            try {
              const response = await fetch(img.url);
              const blob = await response.blob();
              zip.file(`${img.type}_${i + 1}.jpg`, blob);
            } catch (e) {
              console.error(`Failed to download image ${i}:`, e);
            }
          }

          const content = await zip.generateAsync({ type: 'blob' });
          saveAs(content, `${formData.productName || '产品'}_出图结果.zip`);
        } catch (error) {
          console.error('Failed to create zip:', error);
        } finally {
          set({ isDownloading: false });
        }
      },
      batchTasks: [],
      setBatchTasks: (tasks) => set({ batchTasks: tasks }),
      executeBatchTasks: async () => {
        const { batchTasks } = get();
        const waitingTasks = batchTasks.filter(t => t.status === 'WAITING');
        
        // Concurrency control: max 3
        const activeTasks = batchTasks.filter(t => t.status === 'GENERATING');
        if (activeTasks.length >= 3) return;

        const tasksToStart = waitingTasks.slice(0, 3 - activeTasks.length);
        
        for (const task of tasksToStart) {
          set({ batchTasks: get().batchTasks.map(t => t.id === task.id ? { ...t, status: 'GENERATING', progress: 10 } : t) });
          
          try {
            const imageUrl = await generateProductImage(task.productName);
            set({ batchTasks: get().batchTasks.map(t => t.id === task.id ? { ...t, status: 'COMPLETED', progress: 100, results: { main: [{ id: '1', taskId: '1', category: 'main', imageUrl }], sub: { scene: [], closeup: [], sellingPoint: [], intro: [], aplus: [], dimensions: [], installation: [], precautions: [] }, skuVariants: {} } } : t) });
            get().executeBatchTasks(); // Start next
          } catch (error) {
            set({ batchTasks: get().batchTasks.map(t => t.id === task.id ? { ...t, status: 'FAILED', error: '生成失败' } : t) });
            get().executeBatchTasks(); // Start next
          }
        }
      },
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => ({
        getItem: (name) => localforage.getItem(name),
        setItem: (name, value) => localforage.setItem(name, value),
        removeItem: (name) => localforage.removeItem(name).then(() => ''),
      })),
      partialize: (state) => ({
        formData: {
          productName: state.formData.productName,
          sellingPoints: state.formData.sellingPoints.slice(0, 500),
          specifications: state.formData.specifications.slice(0, 500),
          skuInfo: state.formData.skuInfo.slice(0, 500),
          referenceImages: [],
          referenceImagesBase64: [],
        },
        mainImages: state.mainImages.slice(-2),
        subImages: state.subImages.slice(-2),
        skuVariants: state.skuVariants.slice(-2),
        category: state.category,
        scene: state.scene,
        vibe: state.vibe,
      }),
    }
  )
);
