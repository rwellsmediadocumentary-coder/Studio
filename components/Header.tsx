import React from 'react';
import { AppTab } from '../types';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
}

const Header: React.FC<HeaderProps> = ({ activeTab, onTabChange }) => {
  const tabs: { id: AppTab; label: string; icon: string }[] = [
    { id: 'logo', label: 'Logo FX', icon: 'L' },
    { id: 'generate', label: 'Video Gen', icon: 'V' },
    { id: 'enhance', label: 'Image Studio', icon: 'E' },
  ];

  return (
    <header className="sticky top-0 z-50 glass-effect border-b border-white/10 px-6 py-4 flex justify-between items-center">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-primary-teal flex items-center justify-center font-bold text-white text-xl shadow-lg shadow-teal-500/20">
          Jyb
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Studio</h1>
          <p className="text-[10px] uppercase tracking-widest text-white/50 -mt-1 font-semibold">Production Engine</p>
        </div>
      </div>

      <nav className="flex gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
              activeTab === tab.id 
                ? 'bg-primary-teal text-white shadow-lg shadow-teal-500/20' 
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-4">
        <div className="hidden md:block h-2 w-2 rounded-full bg-primary-teal animate-pulse"></div>
        <span className="text-[10px] text-white/40 font-black uppercase tracking-[0.2em]">PRO READY</span>
      </div>
    </header>
  );
};

export default Header;