import React, { useState, useRef, useEffect } from 'react';
import { ResultMatrix } from './ResultMatrix';
import { BaseCard } from '@/components/ui/BaseCard';
import { Sparkles, Upload, ArrowLeft, Loader2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';

export const SingleProduct: React.FC = () => {
  const navigate = useNavigate();
  const { formData, setFormData, isAnalyzing, generateSellingPoints, analyzeImage, translateTextToChinese, generateMainImages, generateSubImages, generateSKUImages, isGeneratingMain, isGeneratingSub, isGeneratingSKU, isPausedMain, isPausedSub, isPausedSKU, togglePauseMain, togglePauseSub, togglePauseSKU } = useAppStore();
  const [activeTab, setActiveTab] = useState<'main' | 'sub' | 'sku'>('main');
  const [uploadedImages, setUploadedImages] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [flash, setFlash] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData({ ...formData, [field]: value });
    setFlash(true);
  };

  const handleFiles = async (files: FileList | File[]) => {
    console.log('handleFiles called with:', files);
    const newFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
    console.log('Filtered files:', newFiles);
    const totalFiles = formData.referenceImages.length + newFiles.length;
    
    if (totalFiles > 6) {
      alert('最多只能上传 6 张参考图');
      return;
    }

    const newBase64 = await Promise.all(newFiles.map(file => new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    })));

    const updatedFiles = [...formData.referenceImages, ...newFiles];
    const updatedBase64 = [...(formData.referenceImagesBase64 || []), ...newBase64];
    
    console.log('Updating form data with:', updatedFiles);
    setUploadedImages(updatedFiles);
    setPreviewUrls(updatedFiles.filter(file => typeof file.slice === 'function').map(file => URL.createObjectURL(file)));
    setFormData({ ...formData, referenceImages: updatedFiles, referenceImagesBase64: updatedBase64 });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files);
  };

  const handleDrop = (e: React.DragEvent) => {
    console.log('handleDrop called');
    e.preventDefault();
    e.stopPropagation();
    console.log('files:', e.dataTransfer.files);
    console.log('items:', e.dataTransfer.items);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    } else if (e.dataTransfer.items) {
      const files = Array.from(e.dataTransfer.items)
        .filter(item => (item as DataTransferItem).kind === 'file')
        .map(item => (item as DataTransferItem).getAsFile())
        .filter((file): file is File => file !== null);
      if (files.length > 0) {
        handleFiles(files);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData.items);
    const imageItems = items.filter(item => (item as DataTransferItem).type.startsWith('image/'));
    
    if (imageItems.length > 0) {
      e.preventDefault();
      const files = imageItems
        .map(item => (item as DataTransferItem).getAsFile())
        .filter((file): file is File => file !== null);
      
      if (files.length > 0) handleFiles(files);
    }
  };

  const handleRemoveImage = (index: number) => {
    const updatedFiles = formData.referenceImages.filter((_, i) => i !== index);
    const updatedBase64 = formData.referenceImagesBase64.filter((_, i) => i !== index);
    
    setUploadedImages(updatedFiles);
    setPreviewUrls(updatedFiles.filter(file => typeof file.slice === 'function').map(file => URL.createObjectURL(file)));
    setFormData({ ...formData, referenceImages: updatedFiles, referenceImagesBase64: updatedBase64 });
  };

  const handleAnalyze = async () => {
    if (uploadedImages.length > 0) {
      // For now, analyze the first image as before
      await analyzeImage(uploadedImages[0]);
      setFlash(true);
    } else {
      await generateSellingPoints();
      setFlash(true);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-4 p-6 h-[calc(100vh-64px)] overflow-hidden items-start" onPaste={handlePaste}>
      {/* Left Sidebar: Rules */}
      <div className="col-span-2 h-full overflow-y-auto space-y-4 pr-2 custom-scrollbar">
        <BaseCard className="bg-purple-50/50 border-purple-200">
          <h2 className="text-xl font-bold text-center mb-4 font-serif">单品生成</h2>
          <div className="text-sm space-y-2 text-gray-700 leading-relaxed">
            <p className="font-bold">默认输出尺寸</p>
            <textarea 
              className="w-full p-2 bg-white/50 border border-purple-200 rounded-md text-xs resize-none focus:ring-1 focus:ring-purple-500 outline-none"
              rows={4}
              defaultValue="当前使用免费极速模型，默认生成1:1 (1024x1024) 的方形图片，完美适配Shopee、Lazada等跨境电商平台800x800的主图标准，无需额外裁剪。"
            />
          </div>
        </BaseCard>

        <BaseCard className="bg-orange-50/50 border-orange-200">
          <div className="flex items-center gap-2 text-orange-600 font-bold mb-2">
            <span className="w-5 h-5 rounded-full border-2 border-orange-600 flex items-center justify-center text-xs">!</span>
            全局限制与注意事项
          </div>
          <textarea 
            className="w-full p-2 bg-white/50 border border-orange-200 rounded-md text-xs resize-none focus:ring-1 focus:ring-orange-500 outline-none"
            rows={8}
            defaultValue={`1. 绝对禁止出现任何中文字符，所有文字必须是印尼语。
2. 保持产品原本形态，严禁产品变形、穿模或结构错误。
3. 避免过多纯白底图，使用渐变背景、光影效果或真实场景来衬托产品。
4. 确保产品细节清晰，质感真实。`}
          />
          <p className="text-[10px] text-orange-400 mt-2">在此输入的规则将强制应用于所有生成的图片，用于防止幻觉、错别字或风格偏差。</p>
        </BaseCard>

        <button 
          onClick={() => navigate('/dashboard')}
          className="w-full py-2 border border-purple-300 text-purple-600 rounded-full hover:bg-purple-50 transition-colors flex items-center justify-center gap-2 text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> 返回首页
        </button>
      </div>

      {/* Middle: Form */}
      <div className="col-span-4 h-full overflow-y-auto pr-2 custom-scrollbar">
        <BaseCard className="space-y-6">
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-sm font-medium text-gray-700">产品名称</label>
              <button 
                onClick={async () => {
                  const translated = await translateTextToChinese(formData.productName);
                  if (translated) handleInputChange('productName', translated);
                }}
                className="text-xs text-purple-600 hover:underline"
              >
                翻译为中文
              </button>
            </div>
            <input 
              type="text" 
              value={formData.productName}
              onChange={(e) => handleInputChange('productName', e.target.value)}
              placeholder="例如：便携式挂脖风扇" 
              className={`w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none transition-colors ${flash ? 'animate-flash' : ''}`}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-sm font-medium text-gray-700">标题及核心卖点 (AI可自动生成)</label>
              <div className="flex gap-2">
                <button 
                  onClick={async () => {
                    const translated = await translateTextToChinese(formData.sellingPoints);
                    if (translated) handleInputChange('sellingPoints', translated);
                  }}
                  className="text-xs text-purple-600 hover:underline"
                >
                  翻译为中文
                </button>
                <button 
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || (!formData.productName && uploadedImages.length === 0)}
                  className={`text-xs flex items-center gap-1 hover:underline ${
                    isAnalyzing || (!formData.productName && uploadedImages.length === 0) ? 'text-gray-400 cursor-not-allowed' : 'text-purple-600'
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" /> 生成中...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" /> AI 智能解析
                    </>
                  )}
                </button>
              </div>
            </div>
            <textarea 
              rows={4}
              value={formData.sellingPoints}
              onChange={(e) => handleInputChange('sellingPoints', e.target.value)}
              placeholder="例如：便携式挂脖风扇 - 超长续航，强劲风力..."
              className={`w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none resize-none transition-colors ${flash ? 'animate-flash' : ''}`}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-sm font-medium text-gray-700">SKU 变体信息</label>
              <button 
                onClick={async () => {
                  const translated = await translateTextToChinese(formData.skuInfo);
                  if (translated) handleInputChange('skuInfo', translated);
                }}
                className="text-xs text-purple-600 hover:underline"
              >
                翻译为中文
              </button>
            </div>
            <input 
              type="text" 
              value={formData.skuInfo}
              onChange={(e) => handleInputChange('skuInfo', e.target.value)}
              placeholder="例如：黑色、白色、5个装、10个装（用逗号分隔）" 
              className={`w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none transition-colors ${flash ? 'animate-flash' : ''}`}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-sm font-medium text-gray-700">产品规格 (容量/重量/功率等)</label>
              <button 
                onClick={async () => {
                  const translated = await translateTextToChinese(formData.specifications);
                  if (translated) handleInputChange('specifications', translated);
                }}
                className="text-xs text-purple-600 hover:underline"
              >
                翻译为中文
              </button>
            </div>
            <input 
              type="text" 
              value={formData.specifications}
              onChange={(e) => handleInputChange('specifications', e.target.value)}
              placeholder="例如：150ml, 500g, 20W" 
              className={`w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none transition-colors ${flash ? 'animate-flash' : ''}`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">参考图上传</label>
            <div 
              className="border-2 border-dashed border-gray-200 rounded-xl p-4 flex flex-col items-center justify-center text-gray-400 hover:border-purple-300 hover:bg-purple-50 transition-all cursor-pointer relative"
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" multiple />
              {previewUrls.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 w-full">
                  {previewUrls.map((url, index) => (
                    <div key={index} className="relative aspect-square">
                      <img src={url} alt={`Preview ${index}`} className="w-full h-full object-cover rounded-lg" />
                      <button 
                        className="absolute -top-1 -right-1 p-0.5 bg-red-500 text-white rounded-full hover:bg-red-600"
                        onClick={(e) => { e.stopPropagation(); handleRemoveImage(index); }}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {previewUrls.length < 6 && (
                    <div className="aspect-square border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center">
                      <Upload className="w-6 h-6" />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Upload className="w-10 h-10 mb-2" />
                  <p className="text-sm">点击、拖拽或 <span className="text-purple-600 font-medium">Ctrl+V 粘贴</span> 上传参考图</p>
                  <p className="text-xs mt-1">支持多图上传，最多 6 张</p>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => { generateMainImages(); setActiveTab('main'); }}
                disabled={isGeneratingMain || !formData.productName}
                className="py-3 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700 transition-all shadow-lg shadow-purple-200 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isGeneratingMain ? <><Loader2 className="w-4 h-4 animate-spin" /> 生成中...</> : '🖼️ 主图一键生成'}
              </button>
              <button 
                onClick={togglePauseMain}
                disabled={!isGeneratingMain}
                className="py-3 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isPausedMain ? '▶️ 继续生成' : '⏸️ 暂停生成'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => { generateSubImages(); setActiveTab('sub'); }}
                disabled={isGeneratingSub || !formData.productName}
                className="py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isGeneratingSub ? <><Loader2 className="w-4 h-4 animate-spin" /> 生成中...</> : '📷 副图一键生成'}
              </button>
              <button 
                onClick={togglePauseSub}
                disabled={!isGeneratingSub}
                className="py-3 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isPausedSub ? '▶️ 继续生成' : '⏸️ 暂停生成'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => { generateSKUImages(); setActiveTab('sku'); }}
                disabled={isGeneratingSKU || !formData.productName}
                className="py-3 bg-cyan-600 text-white rounded-lg font-bold hover:bg-cyan-700 transition-all shadow-lg shadow-cyan-200 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isGeneratingSKU ? <><Loader2 className="w-4 h-4 animate-spin" /> 生成中...</> : '🎨 SKU 变体一键生成'}
              </button>
              <button 
                onClick={togglePauseSKU}
                disabled={isGeneratingSKU}
                className="py-3 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isPausedSKU ? '▶️ 继续生成' : '⏸️ 暂停生成'}
              </button>
            </div>
          </div>
        </BaseCard>
      </div>

      {/* Right: Result Matrix */}
      <div className="col-span-6 h-full flex flex-col overflow-hidden">
        <ResultMatrix activeTab={activeTab} onTabChange={setActiveTab} />
      </div>
    </div>
  );
};
