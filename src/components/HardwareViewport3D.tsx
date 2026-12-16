import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Eye, Play, Pause, RotateCcw } from 'lucide-react';
import {
  CameraPresetId,
  FinishId,
  PartInfo,
  SiliconRigScene,
} from '../three/SiliconRigScene';

const FINISH_OPTIONS: Array<{ id: FinishId; label: string; swatch: string }> = [
  { id: 'silicon-gold', label: 'Silicon Gold', swatch: '#EAB308' },
  { id: 'obsidian-carbon', label: 'Obsidian', swatch: '#64748B' },
  { id: 'copper-trace', label: 'Copper Trace', swatch: '#D97706' },
];

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'die', label: 'Silicon Die' },
  { id: 'prober', label: 'Robotic Arm' },
  { id: 'exploded', label: 'Exploded' },
];

export function HardwareViewport3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SiliconRigScene | null>(null);

  const [explode, setExplode] = useState(0.22);
  const [finish, setFinish] = useState<FinishId>('silicon-gold');
  const [preset, setPreset] = useState<CameraPresetId>('overview');
  const [autoProbe, setAutoProbe] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [activePart, setActivePart] = useState<PartInfo | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rig = new SiliconRigScene(container, {
      onSelectPart: (part) => setActivePart(part),
      onContextLost: (lost) => setContextLost(lost),
    });
    sceneRef.current = rig;

    const handleKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);
      rig.dispose();
      sceneRef.current = null;
    };
  }, []);

  const handleExplodeChange = (value: number) => {
    setExplode(value);
    sceneRef.current?.setExplode(value);
  };

  const handleFinishChange = (id: FinishId) => {
    setFinish(id);
    sceneRef.current?.setFinish(id);
  };

  const handlePresetChange = (id: CameraPresetId) => {
    setPreset(id);
    if (id === 'exploded') {
      setExplode(0.85);
    }
    sceneRef.current?.setCameraPreset(id);
  };

  const handleToggleProbe = () => {
    const next = !autoProbe;
    setAutoProbe(next);
    sceneRef.current?.setAutoProbe(next);
  };

  const handleReset = () => {
    setExplode(0.22);
    setFinish('silicon-gold');
    setPreset('overview');
    setAutoProbe(true);
    setActivePart(null);
    sceneRef.current?.setExplode(0.22);
    sceneRef.current?.setFinish('silicon-gold');
    sceneRef.current?.setAutoProbe(true);
    sceneRef.current?.setCameraPreset('overview');
  };

  return (
    <section
      id="lab-3d"
      aria-label="Interactive 3D VLSI and Robotics Assembly"
      className="relative w-full border-y border-white/8 bg-[#090B0F]"
    >
      <div className="relative h-[560px] w-full overflow-hidden lg:h-[640px]">
        {/* Isolated WebGL canvas mount */}
        <div
          ref={mountRef}
          className="h-full w-full"
          aria-label="3D Hardware Canvas"
        />

        {/* WebGL Fallback Banner */}
        {contextLost && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#090B0F] p-8 text-center">
            <Cpu className="mb-3 h-8 w-8 text-[#00D9FF]" />
            <p className="font-display text-lg font-semibold text-white">
              3D WebGL Context Paused
            </p>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Hardware graphics paused by the browser. Scroll below to inspect the animated 3D diagrams and README studio.
            </p>
          </div>
        )}

        {/* Top-left subtle scene caption (no backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-xs rounded-lg border border-white/10 bg-[#0D1117]/92 px-3.5 py-2.5 sm:top-6 sm:left-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#00D9FF]">
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span>Interactive 3D Hardware Bench</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {activePart
              ? `${activePart.name} · ${activePart.layer}`
              : 'Drag to orbit · Scroll to zoom · Click any part to inspect'}
          </p>
          {activePart && (
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              {activePart.detail}
            </p>
          )}
        </div>

        {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion, solid rgba surface) */}
        <div
          className="absolute bottom-4 left-1/2 z-10 w-[min(900px,94vw)] -translate-x-1/2 transition-transform duration-200 ease-out"
          style={{
            transform: dockOpen
              ? 'translateX(-50%) translateY(0)'
              : 'translateX(-50%) translateY(calc(100% - 34px))',
          }}
        >
          {/* Toggle Tab */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#0E131B]/95 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:text-[#00D9FF] focus-visible:outline-2 focus-visible:outline-[#00D9FF] whitespace-nowrap shrink-0"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Hide Controls</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>Show Controls</span>
                </>
              )}
            </button>
          </div>

          {/* Dock Body */}
          <div className="rounded-xl border border-white/12 bg-[#0E131B]/95 px-4 py-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Explode Slider */}
              <label className="flex min-w-[180px] flex-1 items-center gap-3 text-xs text-slate-300">
                <span className="font-medium text-slate-200 whitespace-nowrap shrink-0">
                  Explode Stack
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explode}
                  onChange={(e) => handleExplodeChange(Number(e.target.value))}
                  aria-label="Explode IC package layers"
                  className="h-1.5 w-full cursor-pointer accent-[#00D9FF]"
                />
                <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-400">
                  {Math.round(explode * 100)}%
                </span>
              </label>

              {/* Camera Presets */}
              <div className="flex items-center gap-1 rounded-lg bg-[#090B0F] p-1 border border-white/8">
                {CAMERA_OPTIONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handlePresetChange(cam.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      preset === cam.id
                        ? 'bg-[#00D9FF] text-[#090B0F]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              {/* Finish Swatches */}
              <div className="flex items-center gap-2">
                {FINISH_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleFinishChange(item.id)}
                    title={item.label}
                    aria-label={`Material finish: ${item.label}`}
                    className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                      finish === item.id
                        ? 'border-[#00D9FF] bg-[#00D9FF]/10 text-white'
                        : 'border-white/10 bg-[#090B0F] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                ))}
              </div>

              {/* Probe & Reset Actions */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleProbe}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#090B0F] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-[#00D9FF]/50 hover:text-white whitespace-nowrap shrink-0"
                >
                  {autoProbe ? (
                    <>
                      <Pause className="h-3 w-3 text-[#00D9FF]" />
                      <span>Pause Arm</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-[#00D9FF]" />
                      <span>Run Arm</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset 3D view"
                  aria-label="Reset 3D view"
                  className="inline-flex items-center justify-center rounded-md border border-white/10 bg-[#090B0F] p-1.5 text-slate-300 transition-colors hover:border-[#00D9FF]/50 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
