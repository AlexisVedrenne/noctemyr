import { ref, computed } from 'vue';

export function useCustomDice(rollFn: (formula: string, secret?: boolean) => void) {
  const customDice = ref({ count: 2, sides: 6, modifier: 0, secret: false });

  const customDiceFormula = computed(() => {
    const { count, sides, modifier } = customDice.value;
    const mod = modifier > 0 ? `+${modifier}` : modifier < 0 ? `${modifier}` : '';
    return `${count}d${sides}${mod}`;
  });

  const customDiceValid = computed(
    () => customDice.value.count >= 1 && customDice.value.sides >= 2,
  );

  function resetCustomDice() {
    customDice.value = { count: 2, sides: 6, modifier: 0, secret: false };
  }

  function rollCustomDice() {
    rollFn(customDiceFormula.value, customDice.value.secret);
  }

  return { customDice, customDiceFormula, customDiceValid, resetCustomDice, rollCustomDice };
}
