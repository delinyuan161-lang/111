import React, { useState } from 'react';
import { useAppStore, BatchTask } from '../store';
import Papa from 'papaparse';
import { Upload, Play, Loader2, CheckCircle, XCircle } from 'lucide-react';

export const BatchGeneration: React.FC = () => {
  const { batchTasks, setBatchTasks, executeBatchTasks } = useAppStore();
  const [isDragging, setIsDragging] = useState(false);

  const handleFileUpload = (file: File) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const tasks: BatchTask[] = results.data.map((row: any, index: number) => ({
          id: `task-${index}`,
          productName: row.productName || '未知产品',
          specifications: row.specifications || '',
          status: 'WAITING',
          progress: 0,
          results: null,
        }));
        setBatchTasks(tasks);
      },
    });
  };

  const completedTasks = batchTasks.filter(t => t.status === 'COMPLETED').length;
  const totalTasks = batchTasks.length;
  const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  return (
    <div className="flex h-full gap-6 p-6">
      {/* Left: Import */}
      <div className="w-1/3 flex flex-col gap-4">
        <div 
          className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-4 ${isDragging ? 'border-purple-500 bg-purple-50' : 'border-gray-200'}`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileUpload(e.dataTransfer.files[0]); }}
        >
          <Upload className="w-10 h-10 text-gray-400" />
          <p className="text-sm text-gray-500">拖拽 CSV 文件到此处</p>
        </div>
        <button 
          onClick={executeBatchTasks}
          disabled={batchTasks.length === 0 || batchTasks.some(t => t.status === 'GENERATING')}
          className="w-full py-3 bg-purple-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-purple-700 disabled:bg-gray-300"
        >
          <Play className="w-4 h-4" /> 一键开启全量任务
        </button>
      </div>

      {/* Right: Monitor */}
      <div className="w-2/3 flex flex-col gap-4">
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex justify-between text-sm font-bold mb-2">
            <span>总进度: {completedTasks}/{totalTasks}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-purple-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-4">
          {batchTasks.map(task => (
            <div key={task.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm">{task.productName}</span>
                {task.status === 'COMPLETED' && <CheckCircle className="w-4 h-4 text-green-500" />}
                {task.status === 'FAILED' && <XCircle className="w-4 h-4 text-red-500" title={task.error} />}
                {task.status === 'GENERATING' && <Loader2 className="w-4 h-4 text-purple-500 animate-spin" />}
              </div>
              {task.error && <p className="text-xs text-red-500">{task.error}</p>}
              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className={`h-full transition-all ${task.status === 'FAILED' ? 'bg-red-500' : 'bg-purple-500'}`} style={{ width: `${task.progress}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
