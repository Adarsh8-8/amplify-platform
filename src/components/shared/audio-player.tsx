"use client";

import * as React from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

let activeAudioElement: HTMLAudioElement | null = null;

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function AudioPreviewPlayer({
  src,
  title,
  compact = false,
  className,
}: {
  src: string;
  title?: string;
  compact?: boolean;
  className?: string;
}) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(false);
  const [duration, setDuration] = React.useState(12);
  const [currentTime, setCurrentTime] = React.useState(0);

  React.useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onLoaded = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };
    const onTime = () => setCurrentTime(el.currentTime);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    el.addEventListener("loadedmetadata", onLoaded);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("ended", onEnded);
    el.addEventListener("pause", onPause);
    el.addEventListener("play", onPlay);

    return () => {
      el.removeEventListener("loadedmetadata", onLoaded);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("play", onPlay);
      if (activeAudioElement === el) {
        activeAudioElement = null;
      }
    };
  }, []);

  const togglePlay = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;

    if (isPlaying) {
      el.pause();
      return;
    }

    if (activeAudioElement && activeAudioElement !== el) {
      activeAudioElement.pause();
    }
    activeAudioElement = el;
    try {
      await el.play();
    } catch {
      setIsPlaying(false);
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el) return;
    const next = Number(e.target.value);
    el.currentTime = next;
    setCurrentTime(next);
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  };

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] px-2.5 py-2",
        className
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? `Pause ${title || "audio preview"}` : `Play ${title || "audio preview"}`}
        className={cn(
          "flex shrink-0 items-center justify-center rounded-[5px] transition-colors cursor-pointer",
          compact ? "h-7 w-7" : "h-8 w-8",
          isPlaying
            ? "bg-[#244D37] text-[#C7F36B]"
            : "bg-[#141713] text-[#F8F9F6] hover:bg-[#244D37]"
        )}
      >
        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0">
        {!compact && title && (
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="truncate text-[11px] font-medium text-[#141713]">{title}</span>
            <span className="text-[11px] font-mono tabular-nums text-[#6B7069]">
              {formatSeconds(currentTime)} / {formatSeconds(duration)}
            </span>
          </div>
        )}
        <div className="relative flex items-center gap-2">
          <div className="relative h-1.5 flex-1 rounded-full bg-[#E2E5DF] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#244D37] transition-[width] duration-75"
              style={{ width: `${pct}%` }}
            />
            <input
              type="range"
              min={0}
              max={duration}
              step={0.1}
              value={currentTime}
              onChange={handleScrub}
              aria-label="Audio progress"
              className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
            />
          </div>
          {compact && (
            <span className="text-[11px] font-mono tabular-nums text-[#6B7069] shrink-0">
              {formatSeconds(isPlaying ? currentTime : duration)}
            </span>
          )}
        </div>
      </div>

      {!compact && (
        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? "Unmute" : "Mute"}
          className="p-1 text-[#6B7069] hover:text-[#141713] rounded-[4px] cursor-pointer"
        >
          {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}
