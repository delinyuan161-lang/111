import React from 'react';
import { BaseCard } from '@/components/ui/BaseCard';

const mockHistory = [
  { id: 1, name: '挂脖风扇' },
  { id: 2, name: '蓝牙耳机' },
  { id: 3, name: '智能手表' },
  { id: 4, name: '便携咖啡机' },
  { id: 5, name: '无线充电器' },
  { id: 6, name: '加湿器' },
];

export const HistoryGrid: React.FC = () => {
  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-6">历史记录</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {mockHistory.map((item) => (
          <BaseCard 
            key={item.id} 
            className="h-32 border border-purple-100 flex flex-col items-center justify-center hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group"
          >
            <span className="text-gray-600 font-medium group-hover:text-purple-700 transition-colors">{item?.name}</span>
            <span className="text-xs text-gray-400 mt-2">2026-03-15</span>
          </BaseCard>
        ))}
      </div>
    </div>
  );
};
