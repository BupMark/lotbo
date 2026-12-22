'use client'

// Vues et clics d'une plateforme partenaire : une barre par jour ou par semaine,
// la part des clics en bas de la barre. Un tableau équivalent est lu par les lecteurs d'écran.

import type { BarrePartenaire } from '../../lib/espacePartenaires'
import type { Langue } from '../../lib/i18n'
import { remplir } from '../../lib/textesAdmin'
import type fr from '../../app/messages/fr.json'

const HAUTEUR = 180

export default function GrapheVuesClics({ barres, titre, t, langue, locale }: {
  barres: BarrePartenaire[]; titre: string; t: typeof fr.partenaire; langue: Langue; locale: string
}) {
  // Un clic peut venir d'une personne déjà comptée en vue un autre jour : la barre couvre les deux
  const max = Math.max(1, ...barres.map(b => Math.max(b.vues, b.clics)))
  const jour = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
    timeZone: 'UTC', ...(langue === 'ht' ? { day: '2-digit', month: '2-digit' } : { day: 'numeric', month: 'short' }),
  })
  const periode = (b: BarrePartenaire) => b.du === b.au ? jour(b.du) : `${jour(b.du)} – ${jour(b.au)}`
  const vide = barres.every(b => b.vues === 0 && b.clics === 0)
  const h = (n: number) => n === 0 ? 0 : Math.max(3, Math.round(n / max * HAUTEUR))

  return (
    <section className="pt-section">
      <div className="pt-section-t">
        <h2>{titre}</h2>
        <div className="pt-legende" aria-hidden="true">
          <span><i className="pt-c-vues" />{t.legendeVues}</span>
          <span><i className="pt-c-clics" />{t.legendeClics}</span>
        </div>
      </div>
      {vide ? <p className="pt-carte pt-doux">{t.grapheVide}</p> : (
        <>
          <div className="pt-carte pt-graphe" aria-hidden="true">
            {barres.map(b => (
              <div key={b.du} className="pt-barre" title={remplir(t.detailBarre, { periode: periode(b), vues: b.vues.toLocaleString(locale), clics: b.clics.toLocaleString(locale) })}>
                <b>{b.vues.toLocaleString(locale)}</b>
                <div style={{ height: Math.max(h(b.vues), h(b.clics)) }} className="pt-c-vues"><div style={{ height: h(b.clics) }} className="pt-c-clics" /></div>
                <span>{jour(b.du)}</span>
              </div>
            ))}
          </div>
          <table className="pt-lecteur">
            <caption>{titre}</caption>
            <thead><tr><th scope="col">{t.periode}</th><th scope="col">{t.legendeVues}</th><th scope="col">{t.legendeClics}</th></tr></thead>
            <tbody>{barres.map(b => <tr key={b.du}><th scope="row">{periode(b)}</th><td>{b.vues}</td><td>{b.clics}</td></tr>)}</tbody>
          </table>
        </>
      )}
    </section>
  )
}
