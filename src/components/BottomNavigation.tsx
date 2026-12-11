import React from "react";
import { Mic, Users, Sparkles, FolderHeart, AudioWaveform } from "lucide-react";

export type NavTab = "create" | "my-voice" | "dialogue" | "templates" | "library";

interface BottomNavigationProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  savedCount: number;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  currentTab,
  onSelectTab,
  savedCount,
}) => {
  const tabs = [
    {
      id: "create" as NavTab,
      label: "Create",
      icon: Mic,
    },
    {
      id: "my-voice" as NavTab,
      label: "My Voice",
      icon: AudioWaveform,
    },
    {
      id: "dialogue" as NavTab,
      label: "Dialogue",
      icon: Users,
    },
    {
      id: "templates" as NavTab,
      label: "Templates",
      icon: Sparkles,
    },
    {
      id: "library" as NavTab,
      label: "Saved",
      icon: FolderHeart,
      badge: savedCount,
    },
  ];

  return (
    <nav className="px-2 py-2 bg-neutral-950/95 backdrop-blur-md border-t border-neutral-900 grid grid-cols-5 items-center z-20 shrink-0">
      {tabs.map((tab) => {
        const isActive = currentTab === tab.id;
        const IconComp = tab.icon;

        return (
          <button
            key={tab.id}
            id={`nav-tab-${tab.id}`}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className="flex flex-col items-center gap-1 group py-1 px-1 rounded-2xl transition-all cursor-pointer relative min-w-0"
          >
            <div
              className={`w-12 h-7 rounded-full flex items-center justify-center transition-all ${
                isActive
                  ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                  : "text-neutral-400 group-hover:text-neutral-200"
              }`}
            >
              <IconComp className={`w-4 h-4 ${isActive ? "text-indigo-400" : ""}`} />
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="absolute top-0.5 right-2 w-4 h-4 rounded-full bg-indigo-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {tab.badge > 99 ? "99+" : tab.badge}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap truncate max-w-full ${
                isActive ? "text-indigo-300 font-bold" : "text-neutral-400"
              }`}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
