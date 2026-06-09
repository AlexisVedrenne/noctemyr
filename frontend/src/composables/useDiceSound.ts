export function useDiceSound() {
  function playDiceSound(): void {
    const audio = new Audio('/sounds/dice/roll.mp3');
    audio.volume = 0.6;
    audio.play().catch(() => {});
  }

  return { playDiceSound };
}
