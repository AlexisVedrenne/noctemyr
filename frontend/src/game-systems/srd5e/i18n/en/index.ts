import names from './names';
import sheet from './sheet';
import equipment from './equipment';
import attacks from './attacks';
import spells from './spells';
import features from './features';
import rolls from './rolls';
import creatures from './creatures';
import creation from './creation';

// Files are merged flat: a key exists in one file only.
export default {
  ...names,
  ...sheet,
  ...equipment,
  ...attacks,
  ...spells,
  ...features,
  ...rolls,
  ...creatures,
  ...creation,
};
