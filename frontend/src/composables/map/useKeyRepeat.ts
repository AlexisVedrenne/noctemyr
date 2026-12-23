export function useKeyRepeat() {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  function clear() {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function trigger(callback: () => void, delay = 220, interval = 150) {
    // first immediate step
    callback();
    // then paced repeat
    clear();
    timeoutId = setTimeout(() => {
      intervalId = setInterval(callback, interval);
    }, delay);
  }

  return { trigger, clear };
}

