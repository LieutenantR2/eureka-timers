import { Location, Weather, WEATHER_LABELS } from '../weather/index.ts'
import { NotoriousMonster } from './NotoriousMonster.ts'

export type Element = 'fire' | 'ice' | 'wind' | 'earth' | 'lightning' | 'water'

/** Real seconds before an NM can spawn again after it's killed: 2 hours. */
export const NM_RESPAWN_IN_SECONDS = 2 * 60 * 60

/** NM fights start with 30 minutes on the clock, so the time left shows how long ago it popped. */
export const NM_FIGHT_DURATION_IN_SECONDS = 30 * 60

/** The regular mob that spawns an NM when enough of it are killed. */
export interface TriggerMob {
  name: string
  /** Whether the mob only appears at night (ET 19:00-06:00). */
  nightOnly: boolean
}

export interface NotoriousMonsterInfo {
  name: string
  shortName: string
  location: Location
  level: number
  element: Element
  /** The weather the NM needs in order to spawn, or `null` if it can spawn in any weather. */
  spawnWeather: Weather | null
  triggerMob: TriggerMob
  /** Empty for an NM tracked for its spawn conditions rather than a rare drop. */
  rareDrops: readonly string[]
}

export const NOTORIOUS_MONSTERS: Record<NotoriousMonster, NotoriousMonsterInfo> = {
  [NotoriousMonster.KING_ARTHRO]: {
    name: 'King Arthro',
    shortName: 'Crab',
    location: Location.EUREKA_PAGOS,
    level: 29,
    element: 'water',
    spawnWeather: Weather.FOG,
    triggerMob: { name: 'Val Snipper', nightOnly: false },
    rareDrops: ['Blitzring'],
  },
  [NotoriousMonster.COPYCAT_CASSIE]: {
    name: 'Copycat Cassie',
    shortName: 'Cassie',
    location: Location.EUREKA_PAGOS,
    level: 35,
    element: 'ice',
    spawnWeather: Weather.BLIZZARDS,
    triggerMob: { name: 'Ameretat', nightOnly: false },
    rareDrops: ['Cassie Earring'],
  },
  [NotoriousMonster.LAMEBRIX_STRIKEBOCKS]: {
    name: 'Lamebrix Strikebocks',
    shortName: 'Lame',
    location: Location.EUREKA_PYROS,
    level: 45,
    element: 'earth',
    spawnWeather: null,
    triggerMob: { name: 'Illuminati Escapee', nightOnly: false },
    rareDrops: ["Lamebrix's Dice"],
  },
  [NotoriousMonster.YING_YANG]: {
    name: 'Ying-Yang',
    shortName: 'YY',
    location: Location.EUREKA_PYROS,
    level: 49,
    element: 'water',
    spawnWeather: null,
    triggerMob: { name: 'Pyros Hecteyes', nightOnly: false },
    rareDrops: ["Ying-Yang's Tissue"],
  },
  [NotoriousMonster.SKOLL]: {
    name: 'Skoll',
    shortName: 'Skoll',
    location: Location.EUREKA_PYROS,
    level: 50,
    element: 'ice',
    spawnWeather: Weather.BLIZZARDS,
    triggerMob: { name: 'Pyros Shuck', nightOnly: false },
    rareDrops: ["Skoll's Claw"],
  },
  [NotoriousMonster.MOLECH]: {
    name: 'Molech',
    shortName: 'Mole',
    location: Location.EUREKA_HYDATOS,
    level: 52,
    element: 'ice',
    spawnWeather: null,
    triggerMob: { name: 'Val Nullchu', nightOnly: false },
    rareDrops: ["Molech's Horn"],
  },
  [NotoriousMonster.KING_GOLDEMAR]: {
    name: 'King Goldemar',
    shortName: 'Golde',
    location: Location.EUREKA_HYDATOS,
    level: 56,
    element: 'lightning',
    spawnWeather: null,
    triggerMob: { name: 'Hydatos Wraith', nightOnly: true },
    rareDrops: ["Goldemar's Horn"],
  },
  [NotoriousMonster.CETO]: {
    name: 'Ceto',
    shortName: 'Ceto',
    location: Location.EUREKA_HYDATOS,
    level: 59,
    element: 'water',
    spawnWeather: null,
    triggerMob: { name: 'Hydatos Delphyne', nightOnly: false },
    rareDrops: ["Ceto's Claw"],
  },
  [NotoriousMonster.PAZUZU]: {
    name: 'Pazuzu',
    shortName: 'Paz',
    location: Location.EUREKA_ANEMOS,
    level: 20,
    element: 'wind',
    spawnWeather: Weather.GALES,
    triggerMob: { name: 'Shadow Wraith', nightOnly: true },
    rareDrops: [],
  },
  [NotoriousMonster.LOUHI]: {
    name: 'Louhi',
    shortName: 'Louhi',
    location: Location.EUREKA_PAGOS,
    level: 35,
    element: 'ice',
    spawnWeather: null,
    triggerMob: { name: 'Val Corpse', nightOnly: true },
    rareDrops: [],
  },
  [NotoriousMonster.PENTHESILEA]: {
    name: 'Penthesilea',
    shortName: 'Penny',
    location: Location.EUREKA_PYROS,
    level: 50,
    element: 'fire',
    spawnWeather: Weather.HEATWAVES,
    triggerMob: { name: 'Val Bloodglider', nightOnly: false },
    rareDrops: [],
  },
}

/** The tracked NMs in `location`, in level order. */
export function getNotoriousMonstersInLocation(location: Location): NotoriousMonster[] {
  return (Object.values(NotoriousMonster) as NotoriousMonster[])
    .filter((nm) => NOTORIOUS_MONSTERS[nm].location === location)
    .sort((a, b) => NOTORIOUS_MONSTERS[a].level - NOTORIOUS_MONSTERS[b].level)
}

/** Name of the NM's spawn condition, e.g. `Blizzards`, `Night` or `Gales at night`; `null` if it has none. */
export function getConditionLabel(info: NotoriousMonsterInfo): string | null {
  if (info.spawnWeather !== null) {
    const weather = WEATHER_LABELS[info.spawnWeather]
    return info.triggerMob.nightOnly ? `${weather} at night` : weather
  }
  return info.triggerMob.nightOnly ? 'Night' : null
}
