import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clapperboard,
  Download,
  Lock,
  Map,
  MessageSquarePlus,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FeedbackModal } from './components/FeedbackModal';
import { SlideDPad } from './components/SlideDPad';
import { WorldMapModal } from './components/WorldMapModal';
import { SnakeGameEngine } from './game/engine';

const REEL_COVER_URL = './snake-reel-cover.jpg';
import {
  ALL_COLLECTIBLES,
  BiomeId,
  DIFFICULTY_CONFIGS,
  Difficulty,
  Direction,
  getLevelDef,
  HudSnapshot,
  ItemSpriteKey,
  LEVEL_DEFS,
  SNAKE_BROWN_PALETTE,
  WallMode,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE_MENU',
  score: 0,
  highScore: 0,
  length: 4,
  fruitsEaten: 0,
  currentLevel: 1,
  maxUnlockedLevel: 1,
  levelName: 'Backyard Lawn',
  levelShortName: 'Backyard',
  levelTheme: 'Orchard Fruits',
  levelStartScore: 0,
  levelNextScore: 300,
  nextLevelName: 'Beach',
  biome: 'backyard',
  frameBg: '#5E381B',
  frameTrim: '#8A5B32',
  frameHighlight: '#FFE082',
  accentColor: '#8CE04B',
  backdropBg: '#2E5420',
  backdropStripe: '#2A4D1D',
  borderOuter: '#331C0B',
  currentPaletteName: SNAKE_BROWN_PALETTE.name,
  currentPaletteBase: SNAKE_BROWN_PALETTE.base,
  currentPaletteLight: SNAKE_BROWN_PALETTE.light,
  currentItemId: null,
  difficulty: 'CLASSIC',
  wallMode: 'FENCE',
  muted: false,
  gameOverReason: null,
  isNewHighScore: false,
  wallName: 'picket fence',
  itemCounts: {},
  levelUpBanner: null,
  tourWorldIndex: 1,
  tourProgress: 0,
};

const DIFFICULTY_LIST: Difficulty[] = ['RELAXED', 'CLASSIC', 'BRISK'];
const WALL_MODES: { id: WallMode; label: string }[] = [
  { id: 'FENCE', label: 'Walls' },
  { id: 'WRAP', label: 'Wrap' },
];

const DEMO_TOUR_FEATURES: {
  title: string;
  detail: string;
  showBomb?: boolean;
}[] = [
  {
    title: '6 Worlds + Endless+',
    detail: 'Color-shifting snake, voiced callouts & retro SFX.',
  },
  {
    title: 'Watch Out! Grenade Demo',
    detail: 'Hit a bomb — BOOM! Snake shrinks & score resets Lv 2.',
    showBomb: true,
  },
  {
    title: 'Live Animated Crowd',
    detail: 'Diverse pixel fans cheer wins, clap & boo misses.',
  },
  {
    title: 'Walls/Wrap & Mobile Pad',
    detail: '3 speeds, swipes & Slide-to-Steer arrows on phones.',
  },
  {
    title: 'New Bomb Every Level',
    detail: 'Color-changing bombs guard food—resets only this level!',
    showBomb: true,
  },
  {
    title: 'World Map + Feedback',
    detail: 'Jump to unlocked worlds & send ideas with no login!',
  },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SnakeGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [itemIcons, setItemIcons] = useState<Partial<Record<ItemSpriteKey, string>>>({});
  const [bombIcons, setBombIcons] = useState<Partial<Record<BiomeId, string>>>({});
  const [mapOpen, setMapOpen] = useState(false);
  const [reelFrame, setReelFrame] = useState(true);
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackInitialTab, setFeedbackInitialTab] = useState<'send' | 'admin'>('send');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('owner') === '1' || window.location.hash.toLowerCase() === '#owner') {
      setFeedbackInitialTab('admin');
      setFeedbackOpen(true);
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SnakeGameEngine(canvas, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    const icons: Partial<Record<ItemSpriteKey, string>> = {};
    (Object.keys(ALL_COLLECTIBLES) as ItemSpriteKey[]).forEach((key) => {
      icons[key] = engine.getItemIconUrl(key);
    });
    setItemIcons(icons);
    const bIcons: Partial<Record<BiomeId, string>> = {};
    LEVEL_DEFS.forEach((lvl) => {
      bIcons[lvl.biome] = engine.getBombIconUrl(lvl.biome);
    });
    setBombIcons(bIcons);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const currentLevelItems = useMemo(() => {
    return getLevelDef(hud.currentLevel).items;
  }, [hud.currentLevel]);

  const eatenEntries = useMemo(() => {
    return (Object.keys(hud.itemCounts) as ItemSpriteKey[])
      .filter((key) => (hud.itemCounts[key] || 0) > 0 && ALL_COLLECTIBLES[key])
      .map((key) => ({
        def: ALL_COLLECTIBLES[key],
        count: hud.itemCounts[key] || 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [hud.itemCounts]);

  const handleDir = (dir: Direction) => {
    engineRef.current?.unlockAudio();
    engineRef.current?.queueDirection(dir);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
    } catch {
      // Ignore on browsers without vibration support (e.g. iOS Safari)
    }
  };

  const handleDownloadCover = async () => {
    setCoverError(null);
    try {
      const res = await fetch(REEL_COVER_URL, { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.startsWith('image/')) {
        throw new Error('Could not fetch valid image file');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'snake-game-reel-cover.jpg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setCoverError('Direct download blocked here — press and hold (or right-click) the image below to save it.');
    }
  };

  const openMap = () => {
    if (hud.state === 'PLAYING') {
      engineRef.current?.pauseGame();
    }
    setMapOpen(true);
  };

  const handlePlayFromMap = (levelNum: number) => {
    setMapOpen(false);
    engineRef.current?.startGame(levelNum);
  };

  const handleSelectPreview = (levelNum: number) => {
    engineRef.current?.previewLevel(levelNum);
  };

  const isDemoTour = hud.state === 'DEMO_TOUR';
  const isPlayingOrOverlay = hud.state !== 'TITLE_MENU';
  const showReelChrome = isDemoTour && reelFrame;
  const showRightGuide = isPlayingOrOverlay && !showReelChrome;

  const levelSpan = Math.max(1, hud.levelNextScore - hud.levelStartScore);
  const levelProgressPct = Math.min(
    100,
    Math.max(0, ((hud.score - hud.levelStartScore) / levelSpan) * 100),
  );
  const ptsToNext = Math.max(0, hud.levelNextScore - hud.score);

  return (
    <div
      className={`relative flex h-[100dvh] w-screen flex-col items-center px-2 pt-[max(0.25rem,env(safe-area-inset-top))] pb-[max(0.35rem,env(safe-area-inset-bottom))] select-none transition-colors duration-700 ${
        isPlayingOrOverlay && !isDemoTour
          ? 'justify-start overflow-y-auto lg:justify-center lg:overflow-hidden'
          : 'justify-center overflow-hidden'
      }`}
      style={{
        backgroundColor: hud.backdropBg,
        backgroundImage: `repeating-linear-gradient(45deg, ${hud.backdropStripe} 0px, ${hud.backdropStripe} 12px, ${hud.backdropBg} 12px, ${hud.backdropBg} 24px)`,
      }}
    >
      {/* Non-blocking LEVEL UP Celebration Banner (outside the game box) */}
      {(hud.state === 'PLAYING' || (isDemoTour && !reelFrame)) && hud.levelUpBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-40 flex justify-center px-3">
          <div
            className="flex flex-col items-center rounded-[3px] border-[3px] border-[#1F1208] px-4 py-1.5 text-center shadow-lg"
            style={{
              backgroundColor: 'rgba(30, 18, 9, 0.94)',
              boxShadow: `0 0 0 2px ${hud.accentColor}, 0 6px 0 rgba(0,0,0,0.45)`,
            }}
          >
            <span
              className="font-pixel text-xs sm:text-sm"
              style={{ color: hud.accentColor }}
            >
              Level {hud.levelUpBanner.level} · {hud.levelUpBanner.name}
            </span>
            <span className="font-retro mt-0.5 text-sm leading-none text-[#FFF2D4] sm:text-base">
              Collect {hud.levelUpBanner.collectibleTheme}
              {hud.levelUpBanner.isEndless ? ' (Endless+ Speed!)' : ''}
            </span>
          </div>
        </div>
      )}

      {/* Compact Reel Controls Bar (visible during Demo Tour) */}
      {isDemoTour && (
        <div className="z-20 mb-2 flex w-full max-w-[680px] flex-wrap items-center justify-center gap-1.5 px-1 sm:justify-between sm:gap-2">
          <div
            className="flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 retro-panel-border"
            style={{ backgroundColor: hud.frameBg }}
          >
            <Clapperboard className="h-4 w-4 text-[#FFE082]" />
            <span className="font-pixel text-[11px] leading-none text-[#FFF6DE]">
              Demo Tour
            </span>
            <span className="font-retro text-sm leading-none text-[#E8CFA8] tabular-nums">
              {hud.tourWorldIndex}/6
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setReelFrame((v) => !v)}
              title={reelFrame ? 'Switch to Wide View' : 'Switch to 9:16 Reel Frame'}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 font-retro text-base leading-none text-[#FFF3D6] retro-panel-border hover:brightness-115"
              style={{ backgroundColor: hud.frameBg }}
            >
              {reelFrame ? (
                <>
                  <Monitor className="h-4 w-4" />
                  <span>Wide</span>
                </>
              ) : (
                <>
                  <Smartphone className="h-4 w-4" />
                  <span>9:16 Reel</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setCoverError(null);
                setCoverModalOpen(true);
              }}
              title="Preview & download 9:16 Reel cover image"
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 font-retro text-base leading-none text-[#FFE082] retro-panel-border hover:brightness-115"
              style={{ backgroundColor: hud.frameBg }}
            >
              <Download className="h-4 w-4" />
              <span>Cover</span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
              title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-[#FFF3D6] retro-panel-border hover:brightness-115"
              style={{ backgroundColor: hud.frameBg }}
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.restartDemoTour()}
              aria-label="Restart tour"
              title="Restart from Lv 1 (R)"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-[#FFF3D6] retro-panel-border hover:brightness-115"
              style={{ backgroundColor: hud.frameBg }}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.stopDemoTour()}
              aria-label="Exit demo tour"
              title="Exit Demo Tour (Esc)"
              className="flex h-9 items-center gap-1 cursor-pointer rounded-sm bg-[#8A2E25] px-2.5 font-retro text-base leading-none text-[#FFF3D6] retro-panel-border hover:bg-[#A3382D]"
            >
              <X className="h-4 w-4" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}

      {/* Top Perimeter HUD Bar (visible during Play / Pause / Game Over) */}
      {isPlayingOrOverlay && !isDemoTour && (
        <div className="z-20 mb-1.5 flex w-full shrink-0 max-w-[min(96vw,calc((100dvh-295px)*4/3))] items-center justify-between gap-2 sm:mb-2.5 sm:max-w-[min(96vw,calc((100dvh-180px)*4/3))] lg:max-w-[min(96vw,calc((100dvh-146px)*4/3+216px))]">
          {/* Score & Best */}
          <div
            className="flex items-center gap-2.5 rounded-sm px-2.5 py-1 retro-panel-border sm:gap-3.5 sm:px-3.5 sm:py-1.5"
            style={{ backgroundColor: hud.frameBg }}
          >
            <div className="flex items-baseline gap-1.5">
              <span className="font-retro text-base leading-none text-[#E8CFA8] sm:text-lg">
                Score
              </span>
              <span className="font-pixel text-sm leading-none text-[#FFF6DE] tabular-nums sm:text-base">
                {hud.score}
              </span>
            </div>
            <span className="text-[#FFF6DE]/30" aria-hidden="true">
              |
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-retro text-base leading-none text-[#E8CFA8] sm:text-lg">
                Best
              </span>
              <span
                className="font-pixel text-sm leading-none tabular-nums sm:text-base"
                style={{ color: hud.frameHighlight }}
              >
                {hud.highScore}
              </span>
            </div>
          </div>

          {/* Interactive Level Progress Meter (click to open World Map!) */}
          <button
            type="button"
            onClick={openMap}
            title="Open World Map"
            className="hidden cursor-pointer items-center gap-2.5 rounded-sm px-3 py-1.5 retro-panel-border transition-colors hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#FFD966] md:flex"
            style={{ backgroundColor: hud.frameBg }}
          >
            <div className="flex items-center gap-1.5">
              <span
                className="font-pixel text-xs leading-none"
                style={{ color: hud.accentColor }}
              >
                Lv {hud.currentLevel}
              </span>
              <span className="font-retro whitespace-nowrap text-lg leading-none text-[#FFF6DE]">
                {hud.levelShortName}
              </span>
            </div>
            <div className="relative h-2.5 w-24 overflow-hidden rounded-[1px] border border-[#1E1208] bg-[#24160C]">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${levelProgressPct}%`,
                  backgroundColor: hud.accentColor,
                }}
              />
            </div>
            <span className="font-retro text-sm leading-none text-[#E8CFA8] tabular-nums">
              {hud.score}/{hud.levelNextScore}
            </span>
          </button>

          {/* Compact Utility Actions: World Map, Sound & Pause */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openMap}
              aria-label="Open World Map"
              title="World Map"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-[#FFF3D6] retro-panel-border transition-colors hover:brightness-115 focus-visible:outline-2 focus-visible:outline-[#FFD966] sm:h-10 sm:w-10"
              style={{ backgroundColor: hud.frameBg }}
            >
              <Map className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
              title={hud.muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-[#FFF3D6] retro-panel-border transition-colors hover:brightness-115 focus-visible:outline-2 focus-visible:outline-[#FFD966] sm:h-10 sm:w-10"
              style={{ backgroundColor: hud.frameBg }}
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              aria-label={hud.state === 'PAUSED' ? 'Resume game' : 'Pause game'}
              title={hud.state === 'PAUSED' ? 'Resume (Space)' : 'Pause (Space)'}
              disabled={hud.state === 'GAME_OVER'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-[#FFF3D6] retro-panel-border transition-colors hover:brightness-115 disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#FFD966] sm:h-10 sm:w-10"
              style={{ backgroundColor: hud.frameBg }}
            >
              {hud.state === 'PAUSED' ? (
                <Play className="h-4 w-4 fill-current" />
              ) : (
                <Pause className="h-4 w-4 fill-current" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Playfield + Right-side Collectible Guide (or 9:16 Vertical Reel Stage) */}
      <div
        className={
          showReelChrome
            ? 'relative flex aspect-[9/16] h-[min(calc(100dvh-100px),calc(94vw*16/9))] flex-col items-center justify-between overflow-hidden rounded-[6px] border-4 px-3 py-4 transition-colors duration-700'
            : `flex w-full shrink-0 items-stretch justify-center gap-3 ${
                hud.state === 'TITLE_MENU'
                  ? 'max-w-[min(96vw,calc((100dvh-44px)*4/3))]'
                  : 'max-w-[min(96vw,calc((100dvh-295px)*4/3))] sm:max-w-[min(96vw,calc((100dvh-180px)*4/3))] lg:max-w-[min(96vw,calc((100dvh-146px)*4/3+216px))]'
              }`
        }
        style={
          showReelChrome
            ? {
                borderColor: hud.borderOuter,
                backgroundColor: hud.backdropBg,
                backgroundImage: `repeating-linear-gradient(45deg, ${hud.backdropStripe} 0px, ${hud.backdropStripe} 10px, ${hud.backdropBg} 10px, ${hud.backdropBg} 20px)`,
                boxShadow: '0 10px 0 rgba(10, 18, 8, 0.55), 0 20px 44px rgba(5, 10, 4, 0.68)',
              }
            : undefined
        }
      >
        {/* 9:16 Reel Top Header */}
        {showReelChrome && (
          <div className="flex w-full flex-col items-center gap-1.5 text-center">
            <span
              className="font-pixel text-[11px] uppercase tracking-wider"
              style={{ color: hud.accentColor }}
            >
              World {hud.tourWorldIndex} of 6
            </span>
            <h2
              className="font-pixel text-lg leading-tight text-[#FFF6DE] sm:text-xl"
              style={{ textShadow: '0 2px 0 rgba(0,0,0,0.6)' }}
            >
              {hud.levelName}
            </h2>
            <p className="font-retro text-lg leading-none text-[#E8CFA8]">
              {hud.levelTheme}
            </p>
            <div className="mt-1 h-2 w-full max-w-[82%] overflow-hidden rounded-[2px] border border-[#1E1208] bg-[#1D1209]">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.min(100, Math.max(4, hud.tourProgress * 100))}%`,
                  backgroundColor: hud.accentColor,
                }}
              />
            </div>
          </div>
        )}

        <div
          className={`flex w-full flex-col ${
            showRightGuide ? 'lg:flex-1 lg:min-w-0' : ''
          }`}
        >
        <div
          className="relative w-full aspect-[4/3] overflow-hidden rounded-[4px] border-4 transition-colors duration-700"
          style={{
            borderColor: hud.borderOuter,
            boxShadow: '0 8px 0 rgba(10, 18, 8, 0.55), 0 16px 36px rgba(5, 10, 4, 0.58)',
          }}
        >
          <canvas
            ref={canvasRef}
            className="pixelated block h-full w-full touch-none"
            aria-label="Backyard Snake game board"
          />

          {/* TITLE SCREEN OVERLAY */}
          {hud.state === 'TITLE_MENU' && !mapOpen && (
            <div className="fixed inset-0 z-30 flex flex-col items-center justify-between overflow-y-auto px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:absolute md:inset-0 md:p-5">
              {/* Top corner controls */}
              <div className="flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={openMap}
                    className="flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#6E4220] px-3 py-1.5 font-retro text-lg leading-none text-[#FFF3D6] retro-panel-border transition-colors hover:bg-[#824F27] focus-visible:outline-2 focus-visible:outline-[#FFD966]"
                  >
                    <Map className="h-4 w-4" />
                    <span>World Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReelFrame(true);
                      engineRef.current?.startDemoTour();
                    }}
                    title="Auto-play all 6 worlds in a 9:16 Reel frame"
                    className="flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#4A3B7A] px-3 py-1.5 font-retro text-lg leading-none text-[#FFF3D6] retro-panel-border transition-colors hover:bg-[#5B4994] focus-visible:outline-2 focus-visible:outline-[#FFD966]"
                  >
                    <Clapperboard className="h-4 w-4 text-[#FFE082]" />
                    <span>Demo Tour</span>
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackInitialTab('send');
                      setFeedbackOpen(true);
                    }}
                    aria-label="Send feedback"
                    title="Send feedback"
                    className="btn-feedback-shine flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 font-retro text-lg leading-none text-[#FFFFFF] transition-transform active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#A3F5FF]"
                  >
                    <MessageSquarePlus className="h-4 w-4 shrink-0 text-[#FFF0A8]" />
                    <span className="hidden sm:inline">Feedback</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleMute()}
                    aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm bg-[#6E4220] text-[#FFF3D6] retro-panel-border transition-colors hover:bg-[#824F27] focus-visible:outline-2 focus-visible:outline-[#FFD966]"
                  >
                    {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Center Title Lockup + CTA */}
              <div
                className="flex flex-col items-center gap-2.5 rounded-[4px] px-5 py-3.5 sm:gap-3.5 sm:px-8 sm:py-5"
                style={{
                  backgroundColor: 'rgba(38, 22, 10, 0.88)',
                  border: '3px solid #261408',
                  boxShadow:
                    'inset 0 2px 0 rgba(217, 158, 92, 0.45), 0 8px 0 rgba(16, 28, 12, 0.65)',
                }}
              >
                <svg
                  viewBox="0 0 360 110"
                  className="h-auto w-[225px] sm:w-[320px]"
                  role="img"
                  aria-label="Backyard Snake"
                >
                  <g shapeRendering="crispEdges">
                    <rect x="132" y="14" width="24" height="12" fill="#361B0A" />
                    <rect x="134" y="16" width="20" height="8" fill="#8C4B20" />
                    <rect x="136" y="16" width="16" height="3" fill="#B9733C" />
                    <rect x="150" y="10" width="20" height="16" fill="#361B0A" />
                    <rect x="152" y="12" width="16" height="12" fill="#8C4B20" />
                    <rect x="154" y="12" width="12" height="4" fill="#B9733C" />
                    <rect x="116" y="16" width="18" height="10" fill="#361B0A" />
                    <rect x="118" y="18" width="14" height="6" fill="#D9352B" />
                    <rect x="120" y="18" width="10" height="2" fill="#FF7D70" />
                    <rect x="166" y="6" width="26" height="22" fill="#361B0A" />
                    <rect x="168" y="8" width="22" height="18" fill="#8C4B20" />
                    <rect x="170" y="8" width="18" height="5" fill="#B9733C" />
                    <rect x="180" y="10" width="6" height="6" fill="#FFFDF2" />
                    <rect x="182" y="12" width="4" height="4" fill="#1C1108" />
                    <rect x="182" y="12" width="2" height="2" fill="#FFFFFF" />
                    <rect x="192" y="17" width="10" height="3" fill="#E83A51" />
                    <rect x="202" y="15" width="3" height="2" fill="#E83A51" />
                    <rect x="202" y="20" width="3" height="2" fill="#E83A51" />
                    <rect x="220" y="12" width="14" height="14" fill="#42100E" />
                    <rect x="222" y="14" width="10" height="10" fill="#D9352B" />
                    <rect x="224" y="15" width="3" height="3" fill="#FF7D70" />
                    <rect x="226" y="9" width="3" height="4" fill="#5C3116" />
                    <rect x="229" y="10" width="4" height="3" fill="#4DA83B" />
                  </g>

                  <text
                    x="180"
                    y="62"
                    textAnchor="middle"
                    fontFamily="Silkscreen, monospace"
                    fontSize="36"
                    fontWeight="700"
                    fill="#261408"
                    transform="translate(3,3)"
                  >
                    BACKYARD
                  </text>
                  <text
                    x="180"
                    y="62"
                    textAnchor="middle"
                    fontFamily="Silkscreen, monospace"
                    fontSize="36"
                    fontWeight="700"
                    fill="#FFE082"
                    stroke="#361B0A"
                    strokeWidth="2"
                  >
                    BACKYARD
                  </text>

                  <text
                    x="180"
                    y="100"
                    textAnchor="middle"
                    fontFamily="Silkscreen, monospace"
                    fontSize="34"
                    fontWeight="700"
                    fill="#1A3310"
                    transform="translate(3,3)"
                  >
                    SNAKE
                  </text>
                  <text
                    x="180"
                    y="100"
                    textAnchor="middle"
                    fontFamily="Silkscreen, monospace"
                    fontSize="34"
                    fontWeight="700"
                    fill="#8CE04B"
                    stroke="#261408"
                    strokeWidth="2"
                  >
                    SNAKE
                  </text>
                </svg>

                {/* Primary CTA + Quick Map Preview Trail */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="font-pixel cursor-pointer whitespace-nowrap rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-7 py-2 text-sm font-bold text-[#261408] retro-btn-shadow transition-colors hover:bg-[#F5BC42] focus-visible:outline-2 focus-visible:outline-[#FFF6D1] sm:px-9 sm:py-2.5 sm:text-base"
                >
                  {hud.currentLevel > 1 ? `Play Lv ${hud.currentLevel}` : 'Start Game'}
                </button>

                {/* Compact Level Road Strip so players immediately see 6+ worlds! */}
                <button
                  type="button"
                  onClick={openMap}
                  className="flex cursor-pointer items-center gap-1 rounded-sm bg-[#2E1A0C] px-2.5 py-1.5 retro-inset transition-colors hover:bg-[#3A2211]"
                  title="Explore all 6 worlds & Endless+ mode"
                >
                  {LEVEL_DEFS.map((lvl, idx) => {
                    const unlocked = lvl.level <= hud.maxUnlockedLevel;
                    const active = lvl.level === hud.currentLevel;
                    return (
                      <div key={lvl.level} className="flex items-center gap-1">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-[2px] border text-[10px] font-pixel ${
                            active
                              ? 'border-[#FFE082] bg-[#5E381B] text-[#FFE082]'
                              : unlocked
                                ? 'border-[#6E4726] bg-[#3E2411] text-[#FFF3D6]'
                                : 'border-[#332215] bg-[#21150C] text-[#7D6854]'
                          }`}
                        >
                          {unlocked ? lvl.level : <Lock className="h-3 w-3" />}
                        </span>
                        {idx < LEVEL_DEFS.length - 1 && (
                          <span className="h-[2px] w-1.5 bg-[#6E4B2D] sm:w-2.5" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                  <span className="h-[2px] w-1.5 bg-[#6E4B2D] sm:w-2.5" aria-hidden="true" />
                  <span className="font-pixel text-[11px] text-[#B99BFF]">∞</span>
                </button>

                {/* Speed & Wall Mode toggles */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <div className="flex items-center gap-1 rounded-sm bg-[#2E1A0C] p-1 retro-inset">
                    {DIFFICULTY_LIST.map((diff) => {
                      const active = hud.difficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => engineRef.current?.setDifficulty(diff)}
                          className={`font-retro cursor-pointer whitespace-nowrap rounded-[2px] px-2.5 py-0.5 text-base leading-tight transition-colors ${
                            active
                              ? 'bg-[#8C4B20] text-[#FFF6DE]'
                              : 'text-[#C9A882] hover:text-[#FFF2D4]'
                          }`}
                        >
                          {DIFFICULTY_CONFIGS[diff].label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1 rounded-sm bg-[#2E1A0C] p-1 retro-inset">
                    {WALL_MODES.map((m) => {
                      const active = hud.wallMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => engineRef.current?.setWallMode(m.id)}
                          className={`font-retro cursor-pointer whitespace-nowrap rounded-[2px] px-2.5 py-0.5 text-base leading-tight transition-colors ${
                            active
                              ? 'bg-[#4E8F2E] text-[#FFF6DE]'
                              : 'text-[#C9A882] hover:text-[#FFF2D4]'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Flat control hint line */}
              <div className="rounded-[2px] bg-[#261408]/88 px-3 py-1 text-center font-retro text-sm leading-tight text-[#F2E2C2] sm:text-lg">
                <span className="md:hidden">Swipe or use D-Pad · Turn off Silent Mode for voice</span>
                <span className="hidden md:inline">Arrows / WASD Move · Space Pause · M Mute · 6 Worlds + Endless+</span>
              </div>
            </div>
          )}

          {/* PAUSE OVERLAY */}
          {hud.state === 'PAUSED' && !mapOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#121C0D]/72 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] md:absolute md:inset-0">
              <div
                className="flex w-full max-w-[300px] flex-col items-center gap-3.5 rounded-[4px] p-6 retro-panel-border"
                style={{ backgroundColor: hud.frameBg }}
                role="dialog"
                aria-modal="true"
                aria-label="Game paused"
              >
                <div className="text-center">
                  <h2 className="font-pixel text-xl text-[#FFE082]">Paused</h2>
                  <p className="font-retro mt-0.5 text-lg text-[#E8CFA8]">
                    Lv {hud.currentLevel} · {hud.levelName}
                  </p>
                </div>

                <div className="flex w-full flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resumeGame()}
                    className="font-pixel w-full cursor-pointer whitespace-nowrap rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-4 py-2.5 text-sm text-[#261408] retro-btn-shadow hover:bg-[#F5BC42]"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={openMap}
                    className="font-pixel flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border-[3px] border-[#261408] bg-[#4E8F2E] px-4 py-2 text-xs text-[#FFF3D6] retro-btn-shadow hover:bg-[#5BA637]"
                  >
                    <Map className="h-3.5 w-3.5" />
                    World Map
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame(hud.currentLevel)}
                    className="font-pixel w-full cursor-pointer whitespace-nowrap rounded-sm border-[3px] border-[#261408] bg-[#784823] px-4 py-2 text-xs text-[#FFF3D6] retro-btn-shadow hover:bg-[#8C552B]"
                  >
                    Restart Lv {hud.currentLevel}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="font-retro w-full cursor-pointer whitespace-nowrap rounded-sm py-1 text-xl text-[#E8CFA8] hover:text-[#FFFFFF]"
                  >
                    Back to Title
                  </button>
                </div>

                <div className="flex items-center gap-2 border-t border-[#FFFFFF]/15 pt-3">
                  <span className="font-retro text-lg text-[#E0C39A]">Mode:</span>
                  <div className="flex items-center gap-1 rounded-sm bg-[#2E1A0C] p-1 retro-inset">
                    {WALL_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => engineRef.current?.setWallMode(m.id)}
                        className={`font-retro cursor-pointer whitespace-nowrap rounded-[2px] px-2.5 py-0.5 text-base leading-none ${
                          hud.wallMode === m.id
                            ? 'bg-[#4E8F2E] text-[#FFF6DE]'
                            : 'text-[#C9A882] hover:text-[#FFF2D4]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER MODAL */}
          {hud.state === 'GAME_OVER' && !mapOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0D140A]/75 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] md:absolute md:inset-0">
              <div
                className="flex w-full max-w-[360px] flex-col items-center gap-3 rounded-[4px] p-5 retro-panel-border sm:p-6"
                style={{ backgroundColor: hud.frameBg }}
                role="dialog"
                aria-modal="true"
                aria-label="Game over"
              >
                <div className="text-center">
                  <h2 className="font-pixel text-xl text-[#FF8A75]">Game Over</h2>
                  <p className="font-retro mt-0.5 text-lg text-[#E8CFA8]">
                    {hud.gameOverReason === 'WALL'
                      ? `Bumped the ${hud.wallName} on Lv ${hud.currentLevel}`
                      : `Tangled into yourself on Lv ${hud.currentLevel}`}
                  </p>
                </div>

                {/* Stats grid */}
                <div className="grid w-full grid-cols-3 gap-2 rounded-sm bg-[#2B190C] p-2.5 text-center retro-inset">
                  <div>
                    <div className="font-retro text-base leading-none text-[#CFAF85]">Score</div>
                    <div className="font-pixel mt-1 text-base leading-none text-[#FFF6DE] tabular-nums">
                      {hud.score}
                    </div>
                  </div>
                  <div>
                    <div className="font-retro text-base leading-none text-[#CFAF85]">Best</div>
                    <div className="font-pixel mt-1 text-base leading-none text-[#FFD966] tabular-nums">
                      {hud.highScore}
                    </div>
                  </div>
                  <div>
                    <div className="font-retro text-base leading-none text-[#CFAF85]">Level</div>
                    <div
                      className="font-pixel mt-1 text-base leading-none tabular-nums"
                      style={{ color: hud.accentColor }}
                    >
                      {hud.currentLevel}
                    </div>
                  </div>
                </div>

                {/* Motivational progress bar to next world */}
                <div className="w-full rounded-sm bg-[#2B190C] px-3 py-2 retro-inset">
                  <div className="flex items-center justify-between font-retro text-base leading-none text-[#E8CFA8]">
                    <span>Next: {hud.nextLevelName}</span>
                    <span className="text-[#FFE082] tabular-nums">
                      {ptsToNext} pts away
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-[1px] bg-[#1A0E06]">
                    <div
                      className="h-full"
                      style={{
                        width: `${levelProgressPct}%`,
                        backgroundColor: hud.accentColor,
                      }}
                    />
                  </div>
                </div>

                {hud.isNewHighScore && (
                  <p className="font-pixel text-xs text-[#FFE082]">New Best Score</p>
                )}

                {eatenEntries.length > 0 && (
                  <div className="flex w-full flex-wrap items-center justify-center gap-2.5 rounded-sm bg-[#2B190C] px-3 py-2 retro-inset">
                    {eatenEntries.map(({ def, count }) => (
                      <div key={def.id} className="flex items-center gap-1" title={def.label}>
                        {itemIcons[def.id] && (
                          <img
                            src={itemIcons[def.id]}
                            alt={def.label}
                            className="pixelated h-5 w-5"
                          />
                        )}
                        <span className="font-retro text-lg leading-none text-[#FFF2D4] tabular-nums">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex w-full flex-col gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame(hud.currentLevel)}
                    className="font-pixel flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-4 py-2.5 text-sm text-[#261408] retro-btn-shadow hover:bg-[#F5BC42]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {hud.currentLevel > 1 ? `Retry Lv ${hud.currentLevel}` : 'Play Again'}
                  </button>
                  <div className="flex items-center justify-center gap-4">
                    {hud.currentLevel > 1 && (
                      <button
                        type="button"
                        onClick={() => engineRef.current?.startGame(1)}
                        className="font-retro cursor-pointer whitespace-nowrap text-lg text-[#E8CFA8] hover:text-[#FFFFFF]"
                      >
                        Start Lv 1
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openMap}
                      className="font-retro cursor-pointer whitespace-nowrap text-lg text-[#E8CFA8] hover:text-[#FFFFFF]"
                    >
                      World Map
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="font-retro cursor-pointer whitespace-nowrap text-lg text-[#E8CFA8] hover:text-[#FFFFFF]"
                    >
                      Title
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WORLD MAP MODAL */}
          {mapOpen && (
            <WorldMapModal
              currentLevel={hud.currentLevel}
              maxUnlockedLevel={hud.maxUnlockedLevel}
              highScore={hud.highScore}
              itemIcons={itemIcons}
              onClose={() => setMapOpen(false)}
              onSelectLevel={handleSelectPreview}
              onPlayLevel={handlePlayFromMap}
            />
          )}
        </div>

        {/* Desktop current fruit/snake color badge (outside the game screen) */}
        {hud.state === 'PLAYING' && !isDemoTour && (
          <div className="mt-1.5 hidden w-full items-center justify-end lg:flex">
            <div
              className="flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 retro-panel-border"
              style={{ backgroundColor: hud.frameBg }}
            >
              {hud.currentItemId && itemIcons[hud.currentItemId] ? (
                <img
                  src={itemIcons[hud.currentItemId]}
                  alt={hud.currentPaletteName}
                  className="pixelated h-4 w-4 shrink-0"
                />
              ) : (
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 border border-[#120A04]"
                  style={{ backgroundColor: hud.currentPaletteBase }}
                  aria-hidden="true"
                />
              )}
              <span className="font-retro text-base leading-none text-[#FFF2D4]">
                {hud.currentPaletteName}
              </span>
            </div>
          </div>
        )}
        </div>

        {/* 9:16 Reel Bottom Showcase Card */}
        {showReelChrome && (() => {
          const feature =
            DEMO_TOUR_FEATURES[
              Math.max(0, Math.min(DEMO_TOUR_FEATURES.length - 1, hud.tourWorldIndex - 1))
            ];
          return (
            <div className="flex w-full flex-col items-center gap-2">
              {/* Feature Spotlight Card */}
              <div
                className="flex w-full items-center gap-2.5 rounded-sm border-2 border-[#1E1208] px-3 py-2 text-left"
                style={{
                  backgroundColor: 'rgba(30, 18, 9, 0.9)',
                  boxShadow: `0 0 0 1px ${hud.accentColor}66`,
                }}
              >
                {feature.showBomb && bombIcons[hud.biome] && (
                  <img
                    src={bombIcons[hud.biome]}
                    alt="Grenade bomb"
                    className="pixelated h-7 w-7 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className="font-pixel text-[10px] leading-tight uppercase"
                    style={{ color: hud.accentColor }}
                  >
                    {feature.title}
                  </div>
                  <p className="font-retro mt-0.5 text-base leading-tight text-[#FFF6DE]">
                    {feature.detail}
                  </p>
                </div>
              </div>

              <div
                className="flex w-full items-center justify-between gap-2 rounded-sm px-3 py-1.5 retro-panel-border"
                style={{ backgroundColor: hud.frameBg }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {hud.currentItemId && itemIcons[hud.currentItemId] ? (
                    <img
                      src={itemIcons[hud.currentItemId]}
                      alt={hud.currentPaletteName}
                      className="pixelated h-6 w-6 shrink-0"
                    />
                  ) : (
                    <span
                      className="inline-block h-4 w-4 shrink-0 rounded-[2px] border border-[#1E1208]"
                      style={{ backgroundColor: hud.currentPaletteBase }}
                    />
                  )}
                  <span className="font-retro truncate text-base leading-none text-[#FFF6DE]">
                    {hud.currentPaletteName}
                  </span>
                </div>
                <span
                  className="font-pixel text-xs leading-none tabular-nums"
                  style={{ color: hud.frameHighlight }}
                >
                  {hud.score} pts
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1">
                {currentLevelItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex h-7 w-7 items-center justify-center rounded-[2px] border bg-[#1C1108]/90"
                    style={{
                      borderColor:
                        hud.currentItemId === item.id
                          ? item.palette.light
                          : item.isBonusOnly
                            ? '#8C6D24'
                            : '#3C2615',
                    }}
                  >
                    {itemIcons[item.id] && (
                      <img
                        src={itemIcons[item.id]}
                        alt={item.label}
                        className="pixelated h-5 w-5"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Right-side Collectible Guide (updates automatically with each level) */}
        {showRightGuide && (
          <aside
            aria-label={`Level ${hud.currentLevel} collectible guide`}
            className="hidden max-h-[calc(100vh-116px)] w-[204px] shrink-0 flex-col overflow-hidden rounded-[4px] retro-panel-border transition-colors duration-700 lg:flex"
            style={{
              backgroundColor: hud.frameBg,
              boxShadow: '0 8px 0 rgba(10, 18, 8, 0.55), 0 16px 36px rgba(5, 10, 4, 0.58)',
            }}
          >
            {/* Panel Header */}
            <div className="border-b-2 border-[#1E1208] px-3 py-2">
              <div className="flex items-baseline justify-between gap-1">
                <span
                  className="font-pixel text-[11px] leading-none uppercase tracking-wide"
                  style={{ color: hud.accentColor }}
                >
                  Lv {hud.currentLevel} Guide
                </span>
                <span className="font-retro text-sm leading-none text-[#E8CFA8]">
                  {hud.levelShortName}
                </span>
              </div>
              <p className="font-retro mt-1 truncate text-base leading-none text-[#FFF6DE]">
                {hud.levelTheme}
              </p>
            </div>

            {/* Items List */}
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-[#23140A]/80 p-1.5 retro-inset">
              {currentLevelItems.map((item) => {
                const isLastEaten = hud.currentItemId === item.id;
                const count = hud.itemCounts[item.id] || 0;
                const isBonus = Boolean(item.isBonusOnly);

                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2 rounded-[3px] border px-2 py-1 transition-colors duration-200 ${
                      isLastEaten
                        ? 'shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : isBonus
                          ? 'border-[#8C6D24]/80 bg-[#3B2B0F]/75'
                          : 'border-[#3C2615] bg-[#2D1B0F]/80'
                    }`}
                    style={
                      isLastEaten
                        ? {
                            borderColor: item.palette.light,
                            backgroundColor: `${item.palette.base}33`,
                          }
                        : undefined
                    }
                  >
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[#1A0E06] bg-[#1C1108]"
                      style={
                        isLastEaten
                          ? { borderColor: item.palette.light }
                          : undefined
                      }
                    >
                      {itemIcons[item.id] && (
                        <img
                          src={itemIcons[item.id]}
                          alt={item.label}
                          className="pixelated h-7 w-7"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span
                          className={`font-retro truncate text-lg leading-none ${
                            isBonus ? 'text-[#FFE082]' : 'text-[#FFF6DE]'
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-1 font-retro text-xs leading-none">
                        <span className={isBonus ? 'text-[#FFD966]' : 'text-[#C9A882]'}>
                          {isBonus ? `★ +${item.points} bonus` : `+${item.points} pts`}
                        </span>
                        {count > 0 && (
                          <span className="text-[#E8CFA8] tabular-nums">×{count}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Grenade Hazard Legend Footer */}
            <div className="flex items-center gap-2 border-t-2 border-[#1E1208] bg-[#361714]/90 px-2.5 py-1.5">
              {bombIcons[hud.biome] && (
                <img
                  src={bombIcons[hud.biome]}
                  alt="Grenade bomb"
                  className="pixelated h-5 w-5 shrink-0"
                />
              )}
              <span className="font-retro text-sm leading-none text-[#FFAB91]">
                Bomb: resets Lv {hud.currentLevel}
              </span>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile / Tablet Horizontal Collectible Guide Strip (keeps guide visible on phones!) */}
      {showRightGuide && !mapOpen && (
        <div
          aria-label={`Level ${hud.currentLevel} collectible guide`}
          className="mt-1.5 flex w-full shrink-0 max-w-[min(96vw,calc((100dvh-295px)*4/3))] flex-col gap-1 rounded-[4px] px-2 py-1 retro-panel-border sm:mt-2 sm:py-1.5 sm:max-w-[min(96vw,calc((100dvh-180px)*4/3))] lg:hidden"
          style={{ backgroundColor: hud.frameBg }}
        >
          <div className="flex items-center justify-between gap-2 px-0.5 text-xs leading-none">
            <span className="font-pixel shrink-0 uppercase" style={{ color: hud.accentColor }}>
              Lv {hud.currentLevel} · {hud.levelShortName}
            </span>
            {hud.state === 'PLAYING' ? (
              <div className="flex min-w-0 items-center gap-1.5">
                {hud.currentItemId && itemIcons[hud.currentItemId] ? (
                  <img
                    src={itemIcons[hud.currentItemId]}
                    alt={hud.currentPaletteName}
                    className="pixelated h-3.5 w-3.5 shrink-0"
                  />
                ) : (
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 border border-[#120A04]"
                    style={{ backgroundColor: hud.currentPaletteBase }}
                    aria-hidden="true"
                  />
                )}
                <span className="font-retro truncate text-sm leading-none text-[#FFF2D4]">
                  {hud.currentPaletteName}
                </span>
              </div>
            ) : (
              <span className="font-retro truncate text-sm text-[#E8CFA8]">{hud.levelTheme}</span>
            )}
          </div>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <div
              className="flex shrink-0 items-center gap-1.5 rounded-[3px] border border-[#B71C1C]/80 bg-[#3B1714]/90 px-2 py-0.5 sm:py-1"
              title="Avoid the grenade — touching it resets this level's score and snake size"
            >
              {bombIcons[hud.biome] && (
                <img
                  src={bombIcons[hud.biome]}
                  alt="Grenade bomb"
                  className="pixelated h-5 w-5 shrink-0"
                />
              )}
              <span className="font-retro whitespace-nowrap text-base leading-none text-[#FFAB91]">
                Avoid!
              </span>
            </div>
            {currentLevelItems.map((item) => {
              const isLastEaten = hud.currentItemId === item.id;
              const isBonus = Boolean(item.isBonusOnly);
              return (
                <div
                  key={item.id}
                  className="flex shrink-0 items-center gap-1.5 rounded-[3px] border px-2 py-0.5 sm:py-1"
                  style={
                    isLastEaten
                      ? {
                          borderColor: item.palette.light,
                          backgroundColor: `${item.palette.base}44`,
                        }
                      : isBonus
                        ? {
                            borderColor: '#8C6D24',
                            backgroundColor: 'rgba(59,43,15,0.85)',
                          }
                        : {
                            borderColor: '#3C2615',
                            backgroundColor: 'rgba(45,27,15,0.85)',
                          }
                  }
                >
                  {itemIcons[item.id] && (
                    <img
                      src={itemIcons[item.id]}
                      alt={item.label}
                      className="pixelated h-5 w-5 shrink-0"
                    />
                  )}
                  <span
                    className={`font-retro whitespace-nowrap text-base leading-none ${
                      isBonus ? 'text-[#FFE082]' : 'text-[#FFF6DE]'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Slide-to-Steer Touch D-Pad (mobile / narrow viewports during active play) */}
      {hud.state === 'PLAYING' && !mapOpen && (
        <SlideDPad frameBg={hud.frameBg} onDirection={handleDir} />
      )}

      {/* Reliable Reel Cover Preview & Download Modal */}
      {coverModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D140A]/85 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
          role="dialog"
          aria-modal="true"
          aria-label="Save Instagram Reel cover"
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-[340px] flex-col items-center gap-3 overflow-y-auto rounded-[4px] p-4 retro-panel-border"
            style={{ backgroundColor: hud.frameBg }}
          >
            <div className="flex w-full items-center justify-between">
              <h2 className="font-pixel text-sm text-[#FFE082]">Reel Cover (9:16)</h2>
              <button
                type="button"
                onClick={() => setCoverModalOpen(false)}
                aria-label="Close cover preview"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm bg-[#6E4220] text-[#FFF3D6] retro-panel-border hover:bg-[#824F27]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <img
              src={REEL_COVER_URL}
              alt="Backyard Snake 9:16 Instagram Reel cover"
              className="max-h-[55dvh] w-auto rounded-[3px] border-2 border-[#1E1208] object-contain"
            />

            {coverError && (
              <p className="text-center font-retro text-base leading-tight text-[#FFD966]">
                {coverError}
              </p>
            )}

            <button
              type="button"
              onClick={handleDownloadCover}
              className="font-pixel flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-4 py-2.5 text-xs text-[#261408] retro-btn-shadow hover:bg-[#F5BC42]"
            >
              <Download className="h-4 w-4" />
              Download JPG
            </button>
            <p className="text-center font-retro text-sm leading-tight text-[#E8CFA8]">
              On iPhone or Android: press & hold the image to save straight to Photos.
            </p>
          </div>
        </div>
      )}
      {/* Wide-mode Demo Tour Feature Spotlight Strip (outside board) */}
      {isDemoTour && !reelFrame && (() => {
        const feature =
          DEMO_TOUR_FEATURES[
            Math.max(0, Math.min(DEMO_TOUR_FEATURES.length - 1, hud.tourWorldIndex - 1))
          ];
        return (
          <div
            className="mt-2 flex w-full shrink-0 max-w-[min(96vw,calc((100dvh-146px)*4/3+216px))] items-center justify-center gap-2.5 rounded-sm border-2 border-[#1E1208] px-3 py-1.5 text-center"
            style={{
              backgroundColor: 'rgba(30, 18, 9, 0.9)',
              boxShadow: `0 0 0 1px ${hud.accentColor}66`,
            }}
          >
            {feature.showBomb && bombIcons[hud.biome] && (
              <img
                src={bombIcons[hud.biome]}
                alt="Grenade bomb"
                className="pixelated h-6 w-6 shrink-0"
              />
            )}
            <span
              className="font-pixel text-[11px] uppercase"
              style={{ color: hud.accentColor }}
            >
              {feature.title}
            </span>
            <span className="text-[#FFF6DE]/35" aria-hidden="true">
              ·
            </span>
            <span className="font-retro text-base leading-none text-[#FFF6DE]">
              {feature.detail}
            </span>
          </div>
        );
      })()}

      {/* Anonymous Feedback Popup + Private Owner Inbox (?owner=1 or #owner) */}
      {feedbackOpen && (
        <FeedbackModal
          currentLevel={hud.currentLevel}
          frameBg={hud.frameBg}
          initialTab={feedbackInitialTab}
          onClose={() => setFeedbackOpen(false)}
        />
      )}
    </div>
  );
}
