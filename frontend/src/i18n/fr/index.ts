// French texts: default language and source of the types. One file per topic, same files in en/.
// A new block is exported from its topic file, then listed here.
import { common, errors } from './common';
import { layout, notFound, pwa } from './layout';
import { about } from './about';
import { login, auth, signup, register, setup, resetPassword, forgotPassword, profile } from './account';
import { media, storage, docReader } from './media';
import { ambiances, sound } from './audio';
import { map } from './map';
import { campaign } from './campaign';
import { campaignSettings } from './campaignSettings';
import { world, timeline, lore } from './world';
import { character, characterTypes, tokenStamp } from './character';
import { conditionNames } from './conditions';
import { home } from './home';
import { demo } from './demo';
import { admin } from './admin';
import { notify } from './notify';
import game from './game';

export default {
  common,
  about,
  login,
  auth,
  signup,
  register,
  setup,
  resetPassword,
  forgotPassword,
  media,
  storage,
  map,
  docReader,
  campaign,
  world,
  notFound,
  profile,
  ambiances,
  pwa,
  sound,
  layout,
  timeline,
  lore,
  tokenStamp,
  characterTypes,
  conditionNames,
  character,
  game,
  campaignSettings,
  home,
  demo,
  admin,
  notify,
  errors,
};
