import React, { useState, useEffect } from "react";
import { Wifi, SignalHigh, BatteryMedium, Smartphone, Maximize2 } from "lucide-react";

interface AndroidFrameProps {
  children: React.ReactNode;
  isPhoneFrame: boolean;
  onToggleFrame: () => void;
}

export const AndroidFrame: React.FC<AndroidFrameProps> = ({
  children,
  isPhoneFrame,
  onToggleFrame,
}) => {
  const [timeStr, setTimeStr] = useState("11:28");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours();
      const mins = now.getMinutes();
      setTimeStr(`${hours % 12 || 12}:${mins < 10 ? "0" : ""}${mins}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col items-center justify-start sm:p-4 md:p-6 select-none">
      {/* Top Floating Utility Bar on Desktop */}
      <header className="hidden sm:flex items-center justify-between w-full max-w-md md:max-w-2xl lg:max-w-4xl mb-3 px-3 py-1.5 rounded-full bg-neutral-900/80 border border-neutral-800 text-xs text-neutral-400 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="font-medium text-neutral-200">Android 15 (Vanilla Ice Cream) Experience</span>
          <span className="text-neutral-500">•</span>
          <span className="text-neutral-400">Gemini 3.1 Flash Neural Audio</span>
        </div>
        <button
          id="toggle-device-frame-btn"
          onClick={onToggleFrame}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors font-medium cursor-pointer"
          title="Toggle between Android Device Frame and Expanded Responsive View"
        >
          {isPhoneFrame ? (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Full Width</span>
            </>
          ) : (
            <>
              <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
              <span>Android Phone Shell</span>
            </>
          )}
        </button>
      </header>

      {/* Main Container: Phone chassis or Full viewport */}
      <div
        className={`w-full transition-all duration-300 flex flex-col ${
          isPhoneFrame
            ? "max-w-[420px] h-[890px] max-h-[95vh] rounded-[48px] border-[10px] border-neutral-800 shadow-[0_0_60px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.08)] bg-neutral-950 relative overflow-hidden"
            : "max-w-5xl rounded-2xl border border-neutral-800/80 shadow-2xl bg-neutral-950/90 overflow-hidden min-h-[90vh]"
        }`}
      >
        {/* Android Status Bar */}
        <div className="h-10 px-6 flex items-center justify-between text-neutral-300 text-xs font-semibold z-30 bg-neutral-950/95 backdrop-blur-sm border-b border-neutral-900/60 shrink-0">
          <div className="flex items-center gap-2">
            <span>{timeStr}</span>
            <span className="hidden sm:inline text-[10px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 font-medium">
              5G
            </span>
          </div>

          {/* Centered Camera Punch Hole (in phone mode) */}
          {isPhoneFrame && (
            <div className="w-3.5 h-3.5 rounded-full bg-black border border-neutral-800 flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-neutral-900/80"></div>
            </div>
          )}

          <div className="flex items-center gap-2 text-neutral-300">
            <SignalHigh className="w-3.5 h-3.5 text-neutral-300" />
            <Wifi className="w-3.5 h-3.5 text-neutral-300" />
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-mono">100%</span>
              <BatteryMedium className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
        </div>

        {/* Dynamic App Content Body */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {children}
        </div>

        {/* Android Gesture Navigation Bar at Bottom */}
        <div className="h-6 w-full flex items-center justify-center bg-neutral-950 shrink-0 border-t border-neutral-900/40">
          <div className="w-32 h-1 rounded-full bg-neutral-600 hover:bg-neutral-400 transition-colors"></div>
        </div>
      </div>
    </div>
  );
};
