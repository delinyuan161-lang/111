import React from 'react';
import { useAppStore } from '@/store';
import { BaseCard } from '@/components/ui/BaseCard';

export const HistoryPage: React.FC = () => {
  const { batchTasks } = useAppStore();
  
  // Filter only completed tasks and limit to 20
  const history = batchTasks
    .filter(task => task.status === 'COMPLETED')
    .slice(0, 20);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">最近记录</h1>
      {history.length === 0 ? (
        <div className="text-center py-20 text-gray-500">暂无生成记录</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {history.map((task) => (
            <BaseCard key={task.id} className="border border-purple-100 p-4">
              <h3 className="font-semibold text-gray-900 truncate">{task.productName}</h3>
              <p className="text-sm text-gray-500 mt-1">状态: 已完成</p>
              {task.results?.main[0]?.imageUrl && (
                <img 
                  src={task.results.main[0].imageUrl} 
                  alt={task.productName} 
                  className="w-full h-32 object-cover mt-3 rounded"
                  referrerPolicy="no-referrer"
                />
              )}
            </BaseCard>
          ))}
        </div>
      )}
    </div>
  );
};
