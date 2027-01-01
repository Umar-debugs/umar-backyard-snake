import { Infinity as InfinityIcon, Lock, Play, X } from 'lucide-react';
import { ItemSpriteKey, LEVEL_DEFS, LevelDef } from '../game/types';

interface WorldMapModalProps {
  currentLevel: number;
  maxUnlockedLevel: number;
  highScore: number;
  itemIcons: Partial<Record<ItemSpriteKey, string>>;
  onClose: () => void;
  onSelectLevel: (level: number) => void;
  onPlayLevel: (level: number) => void;
}

export function WorldMapModal({
  currentLevel,
  maxUnlockedLevel,
  highScore,
  itemIcons,
  onClose,
  onSelectLevel,
  onPlayLevel,
}: WorldMapModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D140A]/82 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5 md:absolute md:inset-0"
      role="dialog"
      aria-modal="true"
      aria-label="World map and levels"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-[660px] flex-col overflow-hidden rounded-[4px] bg-[#4D2D16] retro-panel-border md:max-h-full"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#331B0B] bg-[#3B210E] px-4 py-2.5 sm:px-5">
          <div>
            <h2 className="font-pixel text-base text-[#FFE082] sm:text-lg">World Map</h2>
            <p className="font-retro text-base leading-tight text-[#E3C59B] sm:text-lg">
              Reach score targets to unlock new worlds & themed collectibles
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close world map"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm bg-[#6E4220] text-[#FFF3D6] retro-panel-border hover:bg-[#824F27] focus-visible:outline-2 focus-visible:outline-[#FFD966]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable World Nodes Grid */}
        <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-3 sm:grid-cols-2 sm:gap-3 sm:p-4">
          {LEVEL_DEFS.map((lvl: LevelDef) => {
            const unlocked = lvl.level <= maxUnlockedLevel;
            const isSelected = lvl.level === currentLevel;
            const icon = itemIcons[lvl.iconItemId];

            return (
              <div
                key={lvl.level}
                onClick={() => {
                  if (unlocked) onSelectLevel(lvl.level);
                }}
                className={`relative flex items-center gap-3 rounded-[3px] border-2 p-2.5 transition-transform sm:p-3 ${
                  unlocked
                    ? 'cursor-pointer hover:-translate-y-0.5'
                    : 'opacity-80'
                }`}
                style={{
                  backgroundColor: unlocked ? lvl.tileDark : '#2E1E12',
                  borderColor: isSelected ? lvl.frameHighlight : '#241409',
                  boxShadow: isSelected
                    ? `0 0 0 2px ${lvl.accentColor}, 0 4px 0 #1A0E06`
                    : '0 3px 0 #1A0E06',
                }}
              >
                {/* Level badge / Pixel Biome Icon */}
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[2px] border-2 border-[#1F1208]"
                  style={{
                    backgroundColor: unlocked ? lvl.frameBgDark : '#1E140D',
                  }}
                >
                  {unlocked ? (
                    icon ? (
                      <img
                        src={icon}
                        alt={lvl.name}
                        className="pixelated h-9 w-9"
                      />
                    ) : (
                      <span className="font-pixel text-sm text-[#FFE082]">{lvl.level}</span>
                    )
                  ) : (
                    <Lock className="h-5 w-5 text-[#A88F73]" />
                  )}
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="font-pixel text-xs leading-none"
                      style={{ color: unlocked ? '#FFF9E6' : '#B59B7E' }}
                    >
                      Lv {lvl.level}
                    </span>
                    <span className="text-[#FFF3D6]/50" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className="truncate font-pixel text-xs leading-none"
                      style={{ color: unlocked ? '#FFFFFF' : '#C4AB8D' }}
                    >
                      {lvl.shortName}
                    </span>
                  </div>

                  <p
                    className="mt-1 truncate font-retro text-base leading-none"
                    style={{ color: unlocked ? '#F7ECCF' : '#A68C6F' }}
                  >
                    {lvl.collectibleTheme}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span
                      className="font-retro text-sm leading-none tabular-nums"
                      style={{ color: unlocked ? '#FFF2C9' : '#D9B675' }}
                    >
                      {lvl.level === 1
                        ? 'Starter World'
                        : unlocked
                          ? `Unlocked · ${lvl.minScore}+ pts`
                          : `Score ${lvl.minScore} pts`}
                    </span>

                    {unlocked && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayLevel(lvl.level);
                        }}
                        className="flex cursor-pointer items-center gap-1 rounded-[2px] border-2 border-[#1F1208] bg-[#E8A92E] px-2 py-0.5 font-pixel text-[10px] text-[#261408] hover:bg-[#F5BC42]"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        Play
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Endless+ Infinite Worlds Banner */}
          <div className="flex items-center gap-3 rounded-[3px] border-2 border-[#2A1E45] bg-[#1C1630] p-3 sm:col-span-2">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] border-2 border-[#4B3A80] bg-[#2D2252] text-[#FFE082]">
              <InfinityIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-pixel text-xs text-[#FFE082]">
                Endless+ Mode · Lv 7 and Beyond
              </div>
              <p className="mt-0.5 font-retro text-base leading-snug text-[#D6CCF2]">
                Pass 3,400 pts in Cosmic Arcade to loop infinitely through faster remixed worlds with bonus score multipliers!
              </p>
            </div>
            {highScore > 0 && (
              <div className="hidden shrink-0 text-right sm:block">
                <div className="font-retro text-sm leading-none text-[#B5A8DE]">Best</div>
                <div className="font-pixel mt-0.5 text-sm text-[#FFE082] tabular-nums">
                  {highScore}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
