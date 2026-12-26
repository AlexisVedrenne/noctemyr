/** Campaign settings saved in `Campaign.SettingsJson` through PUT /campaign/{id}/settings. */
export interface CampaignSettings {
  permissions: {
    playersCanMoveTokens: boolean;
    playersCanRollDice: boolean;
    playersCanEditCharacters: boolean;
  };
  combat: {
    initiativeMode: 'auto' | 'manual';
    showHpToPlayers: boolean;
    /** A player sees the Defense of the GM's character they target. */
    showDefenseToPlayers: boolean;
  };
  gameplay: {
    tokenSnapEnabled: boolean;
  };
}

export function defaultCampaignSettings(): CampaignSettings {
  return {
    permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: false },
    combat: { initiativeMode: 'auto', showHpToPlayers: true, showDefenseToPlayers: true },
    gameplay: { tokenSnapEnabled: true },
  };
}

/** Saved settings over the defaults; keys saved by older versions are kept as they are. */
export function parseCampaignSettings(json: string | null | undefined): CampaignSettings {
  const settings = defaultCampaignSettings();
  if (!json) return settings;
  try {
    const saved = JSON.parse(json) as Partial<CampaignSettings>;
    if (saved.permissions) Object.assign(settings.permissions, saved.permissions);
    if (saved.combat) Object.assign(settings.combat, saved.combat);
    if (saved.gameplay) Object.assign(settings.gameplay, saved.gameplay);
  } catch { /* settingsJson malformé — on garde les defaults */ }
  return settings;
}
