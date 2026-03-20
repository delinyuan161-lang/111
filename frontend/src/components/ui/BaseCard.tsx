import React from 'react';

interface BaseCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const BaseCard: React.FC<BaseCardProps> = ({ children, className = '', onClick }) => {
  return (
    <div className={`bg-white/70 backdrop-blur-md border border-sky-200 rounded-2xl shadow-lg p-6 ${className}`} onClick={onClick}>
      {children}
    </div>
  );
};
