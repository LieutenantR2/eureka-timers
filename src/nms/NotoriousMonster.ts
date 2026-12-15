/**
 * Tracked notorious monsters (NMs): the Eureka NMs with rare drops, plus a few others with spawn
 * conditions worth waiting for. Values are stable numeric ids.
 */
export const NotoriousMonster = {
  // Eureka Pagos
  KING_ARTHRO: 1,
  COPYCAT_CASSIE: 2,

  // Eureka Pyros
  LAMEBRIX_STRIKEBOCKS: 3,
  YING_YANG: 4,
  SKOLL: 5,

  // Eureka Hydatos
  MOLECH: 6,
  KING_GOLDEMAR: 7,
  CETO: 8,

  // Without rare drops
  PAZUZU: 9,
  LOUHI: 10,
  PENTHESILEA: 11,
} as const

export type NotoriousMonster = (typeof NotoriousMonster)[keyof typeof NotoriousMonster]
