export type WeatherType =
  | 'none'
  | 'rain_light'
  | 'rain_heavy'
  | 'storm'
  | 'fog'
  | 'wind'
  | 'snow'
  | 'blizzard'
  | 'sandstorm'
  | 'ash';

// Default wind angle per type (degrees, 0=down, +90=right, -90=left).
// Applied when no explicit angle is passed to setWeather.
export const DEFAULT_WIND_ANGLE: Record<WeatherType, number> = {
  none:       0,
  rain_light: -12,
  rain_heavy: -18,
  storm:      -22,
  fog:        0,
  wind:       90,
  snow:       -8,
  blizzard:   -60,
  sandstorm:  -90,
  ash:        -3,
};

type DimConfig = { color: number; maxAlpha: number };

/** Veil over the map, per weather. */
export const DIM: Partial<Record<WeatherType, DimConfig>> = {
  rain_light: { color: 0x050a18, maxAlpha: 0.14 },
  rain_heavy: { color: 0x030609, maxAlpha: 0.26 },
  storm:      { color: 0x020305, maxAlpha: 0.40 },
  fog:        { color: 0xc8d8e0, maxAlpha: 0.16 },
  wind:       { color: 0x050810, maxAlpha: 0.08 },
  snow:       { color: 0xd0e0f0, maxAlpha: 0.12 },
  blizzard:   { color: 0xc0d0e0, maxAlpha: 0.24 },
  sandstorm:  { color: 0x8b3d08, maxAlpha: 0.24 },
  ash:        { color: 0x080808, maxAlpha: 0.34 },
};
