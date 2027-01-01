import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { Direction } from '../game/types';

interface SlideDPadProps {
  frameBg: string;
  onDirection: (dir: Direction) => void;
}

const DIRECTIONS: { dir: Direction; label: string; Icon: typeof ArrowUp; gridClass: string }[] = [
  { dir: 'UP', label: 'Move up', Icon: ArrowUp, gridClass: 'col-start-2 row-start-1' },
  { dir: 'LEFT', label: 'Move left', Icon: ArrowLeft, gridClass: 'col-start-1 row-start-2' },
  { dir: 'DOWN', label: 'Move down', Icon: ArrowDown, gridClass: 'col-start-2 row-start-2' },
  { dir: 'RIGHT', label: 'Move right', Icon: ArrowRight, gridClass: 'col-start-3 row-start-2' },
];

/**
 * Arcade D-pad supporting both crisp single taps and continuous slide-to-steer:
 * press anywhere on the pad and glide your thumb between arrows without lifting.
 */
export function SlideDPad({ frameBg, onDirection }: SlideDPadProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Partial<Record<Direction, HTMLDivElement | null>>>({});
  const activePointerIdRef = useRef<number | null>(null);
  const lastDirRef = useRef<Direction | null>(null);

  const [activeDir, setActiveDir] = useState<Direction | null>(null);
  const [thumbPos, setThumbPos] = useState<{ x: number; y: number } | null>(null);

  const pickDirection = (clientX: number, clientY: number) => {
    const zone = zoneRef.current;
    if (!zone) return;

    const rect = zone.getBoundingClientRect();
    const x = Math.max(10, Math.min(rect.width - 10, clientX - rect.left));
    const y = Math.max(10, Math.min(rect.height - 10, clientY - rect.top));
    setThumbPos({ x, y });

    // Nearest button center makes diagonal slides super forgiving under a thumb
    let bestDir: Direction | null = null;
    let bestDist = Infinity;
    for (const { dir } of DIRECTIONS) {
      const btn = btnRefs.current[dir];
      if (!btn) continue;
      const br = btn.getBoundingClientRect();
      const cx = br.left + br.width / 2;
      const cy = br.top + br.height / 2;
      const dist = Math.hypot(clientX - cx, clientY - cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = dir;
      }
    }

    if (bestDir) {
      setActiveDir(bestDir);
      if (bestDir !== lastDirRef.current) {
        lastDirRef.current = bestDir;
        onDirection(bestDir);
      }
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId;
    lastDirRef.current = null;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback if pointer capture isn't supported
    }
    pickDirection(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    pickDirection(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    lastDirRef.current = null;
    setActiveDir(null);
    setThumbPos(null);
  };

  return (
    <div className="mt-auto shrink-0 pt-1.5 pb-0.5 md:hidden">
      <div
        ref={zoneRef}
        role="group"
        aria-label="Slide-to-steer direction controls"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        className="relative grid touch-none grid-cols-3 grid-rows-2 gap-2 rounded-[10px] border-2 border-dashed border-[#FFE082]/35 bg-[#22140A]/52 p-2 sm:gap-2.5 sm:p-2.5"
      >
        {DIRECTIONS.map(({ dir, label, Icon, gridClass }) => {
          const isActive = activeDir === dir;
          return (
            <div
              key={dir}
              ref={(el) => {
                btnRefs.current[dir] = el;
              }}
              aria-label={label}
              className={`${gridClass} pointer-events-none flex h-[50px] w-[76px] sm:h-14 sm:w-[82px] items-center justify-center rounded-[6px] border-[3px] border-[#1F1208] transition-transform duration-75 ${
                isActive
                  ? 'translate-y-0.5 bg-[#E8A92E] text-[#261408] shadow-[0_0_0_2px_#FFF3C4,0_2px_0_rgba(16,26,10,0.65)]'
                  : 'text-[#FFF3D6] retro-panel-border'
              }`}
              style={!isActive ? { backgroundColor: frameBg } : undefined}
            >
              <Icon className="h-7 w-7" />
            </div>
          );
        })}

        {/* Glowing thumb tracker dot while sliding */}
        {thumbPos && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FFF6DE] bg-[#FFE082]/55 shadow-[0_0_12px_rgba(255,224,130,0.85)]"
            style={{ left: `${thumbPos.x}px`, top: `${thumbPos.y}px` }}
          />
        )}
      </div>
    </div>
  );
}
