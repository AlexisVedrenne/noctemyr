import { defineBoot } from '#q-app/wrappers';
import { initData } from 'src/composables/game/useInitData';
import 'src/game-systems';

export default defineBoot(async () => {
  await initData();
});

export { initData };
