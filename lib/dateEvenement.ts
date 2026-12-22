/**
 * Date d'un événement (« 2026-12-26 ») lue comme un jour du calendrier, le même partout.
 * `new Date('2026-12-26')` vaut minuit UTC : en Haïti et dans les Amériques, c'est encore le 25.
 */
export function jourEvenement(date: string): Date {
  return new Date(`${date.slice(0, 10)}T12:00:00`)
}
