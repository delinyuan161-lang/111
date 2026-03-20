import React from 'react';
import { BaseCard } from '@/components/ui/BaseCard';
import { HistoryGrid } from './HistoryGrid';
import { Clock, Image, Layers } from 'lucide-react';

import { useNavigate } from 'react-router-dom';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const features = [
    { title: '最近记录', desc: '快速找回之前的生成结果', icon: Clock, path: '/history' },
    { title: '单品模式', desc: '精细化调整，适合打造爆款主图', icon: Image, path: '/single' },
    { title: '批量模式', desc: '自动化解析，一次处理多个产品', icon: Layers, path: '/batch' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {features.map((f) => (
          <BaseCard
            key={f.title}
            onClick={() => navigate(f.path)}
            className="transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer border border-purple-100"
          >
            <f.icon className="w-8 h-8 text-purple-600 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{f.title}</h3>
            <p className="text-sm text-gray-500 mb-4">{f.desc}</p>
            <span className="text-purple-600 text-sm font-medium">立即开始 →</span>
          </BaseCard>
        ))}
      </div>
      <HistoryGrid />
    </div>
  );
};
