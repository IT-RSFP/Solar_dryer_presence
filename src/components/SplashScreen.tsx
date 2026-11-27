import { Sun } from "lucide-react";

interface SplashScreenProps {
  fading: boolean;
}

export function SplashScreen({ fading }: SplashScreenProps) {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 transition-opacity duration-700 ease-out ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Radial glow behind sun */}
      <div className="relative mb-8">
        <div className="absolute -inset-8 rounded-full bg-amber-500/10 blur-2xl animate-glow" />
        <div className="relative">
          <div className="absolute inset-0 flex items-center justify-center animate-ping-slow">
            <Sun className="w-20 h-20 text-amber-400/20" strokeWidth={1} />
          </div>
          <Sun className="w-20 h-20 text-amber-500 animate-spin-slow drop-shadow-[0_0_24px_rgba(245,158,11,0.4)]" strokeWidth={1.5} />
        </div>
      </div>

      {/* Brand name */}
      <h1 className="text-5xl font-extrabold text-white tracking-[0.25em] animate-fade-up">
        RSFP
      </h1>
      <p className="text-sm text-amber-200/70 mt-3 font-medium tracking-wide animate-fade-up-d1">
        Raheja Solar Food Processing Pvt. Ltd.
      </p>

      {/* Tagline */}
      <p className="text-base text-slate-400 mt-8 italic animate-fade-up-d2 text-center px-6 max-w-md leading-relaxed">
        "Let's work together to make our farmers independent"
      </p>

      {/* Loading bar */}
      <div className="mt-12 w-56 h-0.5 bg-slate-700/60 rounded-full overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-400 to-emerald-500 animate-loading-bar" />
      </div>

      <p className="text-[11px] text-slate-500 mt-4 tracking-widest uppercase animate-fade-up-d2">
        Loading presence data
      </p>
    </div>
  );
}
