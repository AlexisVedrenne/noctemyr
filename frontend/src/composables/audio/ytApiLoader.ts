interface YTWindow extends Window {
  onYouTubeIframeAPIReady: () => void;
  YT: {
    Player: new (el: HTMLElement, opts: YTPlayerOptions) => YTPlayer;
  };
}

export interface YTPlayerOptions {
  videoId: string;
  playerVars: Record<string, number | string>;
  events: {
    onReady?: (e: { target: YTPlayer }) => void;
    onStateChange?: (e: { data: number }) => void;
  };
}

export interface YTPlayer {
  setVolume(v: number): void;
  playVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

let apiLoaded = false;
let apiLoading = false;
const callbacks: Array<() => void> = [];

export function loadYouTubeAPI(cb: () => void): void {
  if (apiLoaded) { cb(); return; }
  callbacks.push(cb);
  if (apiLoading) return;
  apiLoading = true;
  (window as unknown as YTWindow).onYouTubeIframeAPIReady = () => {
    apiLoaded = true;
    callbacks.forEach((f) => f());
    callbacks.length = 0;
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}

export function createYTPlayer(
  parent: HTMLElement,
  videoId: string,
  opts: Omit<YTPlayerOptions, 'videoId'>,
): YTPlayer {
  return new (window as unknown as YTWindow).YT.Player(parent, { videoId, ...opts });
}

export function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}
