import { defineBoot } from '#q-app/wrappers';
import { initData } from 'src/composables/useInitData';

export default defineBoot(async () => {
  await initData();
});

export { initData };
