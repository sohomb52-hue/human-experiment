import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppScreen } from '../types/experiment';

interface TopNavProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onQuickStart: () => void;
  hasActiveExperiment: boolean;
}

const NAV_ITEMS: { id: AppScreen; label: string }[] = [
  { id: 'control-room', label: 'Control Room' },
  { id: 'categories', label: 'Categories' },
  { id: 'archive', label: 'Archive' },
  { id: 'classifications', label: 'Classifications' },
  { id: 'settings', label: 'Settings' },
];

export function TopNav({
  activeScreen,
  onNavigate,
  onQuickStart,
  hasActiveExperiment,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (screen: AppScreen) => {
    setMobileOpen(false);
    onNavigate(screen);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#080A0D]/90 backdrop-blur-md border-b border-[#1E2731]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 md:gap-8">
        <button
          type="button"
          onClick={() => handleNav('control-room')}
          className="font-display text-sm sm:text-lg font-semibold tracking-tight text-[#F2F4F5] whitespace-nowrap shrink-0 hover:text-[#B5FF55] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B5FF55]"
        >
          The Human Experiment
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#89939D]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B5FF55] ${
                  isActive
                    ? 'text-[#F2F4F5] border-[#B5FF55]'
                    : 'border-transparent hover:text-[#F2F4F5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              if (hasActiveExperiment) {
                onNavigate('experiment');
              } else {
                onQuickStart();
              }
            }}
            className="px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c7ff7d] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B5FF55]"
          >
            {hasActiveExperiment ? 'Resume Trial' : 'Begin Experiment'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 text-[#89939D] hover:text-[#F2F4F5] border border-[#1E2731] rounded-md shrink-0"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#1E2731] bg-[#10151A] px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-left px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#151B22] text-[#B5FF55]'
                    : 'text-[#89939D] hover:text-[#F2F4F5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
