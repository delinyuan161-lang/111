import React, { useState } from 'react';
import { GeneratedImage } from '../../types';
import { BaseCard } from '@/components/ui/BaseCard';
import { Download, Image as ImageIcon, Loader2, ZoomIn, RefreshCw, Edit2, X } from 'lucide-react';
import { useAppStore } from '../../store';

interface ResultMatrixProps {
  activeTab: 'main' | 'sub' | 'sku';
  onTabChange: (tab: 'main' | 'sub' | 'sku') => void;
}

export const ResultMatrix: React.FC<ResultMatrixProps> = ({ activeTab, onTabChange }) => {
  const { isDownloading, downloadImagesZip, mainImages, subImages, skuVariants, isGeneratingMain, isGeneratingSub, isGeneratingSKU, regenerateSingleImage, mainImagesGlobalPrompt, setMainImagesGlobalPrompt } = useAppStore();
  const [previewImage, setPreviewImage] = useState<GeneratedImage | null>(null);
  const [editingImage, setEditingImage] = useState<GeneratedImage | null>(null);
  const [newPrompt, setNewPrompt] = useState('');

  interface ImageCardProps {
    img?: GeneratedImage;
    category: 'main' | 'sub' | 'sku';
    label: string;
  }

  const ImageCard: React.FC<ImageCardProps> = ({ img, category, label }) => (
    <BaseCard className="aspect-square flex flex-col items-center justify-center border-gray-100 bg-white group cursor-pointer hover:border-purple-300 hover:shadow-md transition-all p-1 relative">
      {img?.loading ? (
        <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
      ) : img?.imageUrl ? (
        <img src={img.imageUrl} alt={label} className="w-full h-full object-cover rounded-lg" referrerPolicy="no-referrer" />
      ) : (
        <div className="w-full h-full border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center text-gray-300">
          <ImageIcon className="w-8 h-8" />
        </div>
      )}
      
      {/* Top-Right Actions */}
      {!img?.loading && img?.imageUrl && (
        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={() => setPreviewImage(img)} className="p-1.5 bg-white/90 rounded-full text-gray-700 hover:text-purple-600 shadow-sm"><ZoomIn className="w-4 h-4" /></button>
          <button onClick={() => regenerateSingleImage(category, img.id)} className="p-1.5 bg-white/90 rounded-full text-gray-700 hover:text-purple-600 shadow-sm"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={() => { setEditingImage(img); setNewPrompt(img.geminiPrompt || ''); }} className="p-1.5 bg-white/90 rounded-full text-gray-700 hover:text-purple-600 shadow-sm"><Edit2 className="w-4 h-4" /></button>
        </div>
      )}
      {img?.variantName && <span className="text-xs text-gray-500 mt-1">{img.variantName}</span>}
    </BaseCard>
  );

  const renderScrollableImages = (images: GeneratedImage[], label: string, category: 'main' | 'sub' | 'sku', fixedCount?: number) => (
    <div className={`grid ${category === 'main' ? 'grid-cols-4' : 'grid-cols-3'} gap-4 overflow-y-auto h-full pb-4 pr-2`}>
      {fixedCount ? Array.from({ length: fixedCount }).map((_, idx) => (
        <ImageCard key={images[idx]?.id || idx} img={images[idx]} category={category} label={label} />
      )) : images.map((img, idx) => (
        <ImageCard key={img.id || idx} img={img} category={category} label={label} />
      ))}
    </div>
  );

  return (
    <div className="flex flex-col h-[calc(100vh-200px)]">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">生成结果</h2>
        <button 
          onClick={downloadImagesZip}
          disabled={isDownloading}
          className={`px-5 py-2 rounded-full text-sm font-bold flex items-center gap-2 transition-all ${
            isDownloading 
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
              : 'bg-purple-600 text-white hover:bg-purple-700 shadow-sm hover:shadow'
          }`}
        >
          {isDownloading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> 打包中...
            </>
          ) : (
            <>
              <Download className="w-4 h-4" /> 批量打包下载
            </>
          )}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-3 mb-6">
        {[
          { id: 'main', label: `主图 (20)`, loading: isGeneratingMain },
          { id: 'sub', label: `副图 (9)`, loading: isGeneratingSub },
          { id: 'sku', label: `SKU变体 (${skuVariants.length})`, loading: isGeneratingSKU },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id as any)}
            className={`flex-1 py-3 rounded-xl border-2 transition-all font-bold text-sm ${
              activeTab === tab.id
                ? 'border-purple-500 bg-purple-50 text-purple-700 shadow-sm'
                : 'border-gray-100 bg-white text-gray-500 hover:border-gray-200'
            }`}
          >
            {tab.label} {tab.loading && <Loader2 className="w-3 h-3 animate-spin inline ml-1" />}
          </button>
        ))}
      </div>

      {activeTab === 'main' && (
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">主图全局提示词 (风格/元素)</label>
          <input
            type="text"
            value={mainImagesGlobalPrompt}
            onChange={(e) => setMainImagesGlobalPrompt(e.target.value)}
            placeholder="例如: 极简主义, 科技感, 暖色调..."
            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
      )}

      {/* Matrix Area */}
      <div className="flex-1 min-h-0 overflow-y-auto scroll-smooth custom-scrollbar pb-10">
        {activeTab === 'main' && renderScrollableImages(mainImages, '主图', 'main', 20)}
        {activeTab === 'sub' && renderScrollableImages(subImages, '副图', 'sub', 9)}
        {activeTab === 'sku' && renderScrollableImages(skuVariants, 'SKU', 'sku')}
      </div>

      {/* Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPreviewImage(null)}>
          <img src={previewImage.imageUrl} alt="Preview" className="max-w-full max-h-full object-contain rounded-lg" />
          <button className="absolute top-4 right-4 text-white p-2" onClick={() => setPreviewImage(null)}><X className="w-8 h-8" /></button>
        </div>
      )}

      {/* Edit Prompt Modal */}
      {editingImage && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <BaseCard className="w-full max-w-lg p-6 space-y-4">
            <h3 className="text-lg font-bold">编辑提示词</h3>
            <textarea 
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              className="w-full p-2 border rounded-lg"
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditingImage(null)} className="px-4 py-2 text-gray-600">取消</button>
              <button onClick={() => { regenerateSingleImage(activeTab, editingImage.id, newPrompt); setEditingImage(null); }} className="px-4 py-2 bg-purple-600 text-white rounded-lg">重新生成</button>
            </div>
          </BaseCard>
        </div>
      )}
    </div>
  );
};
