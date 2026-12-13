// Supporteurs Fondateurs (maquette C, 13 déc. 2026) : médaillon du palier posé sur l'avatar
// et carte « A soutenu LOTBO en mai 2026 » sous le nom, sur le profil et la page membre.
import { NOM_PALIER, imagePalier, type PalierSupporteur } from '../../lib/supporteurs'

const CSS = `
.sf-medaille{position:absolute;left:-4px;bottom:-2px;width:34px;height:34px;border-radius:50%;border:3px solid #F7F2E8;box-shadow:0 3px 8px rgba(26,20,16,.25);background:#F7F2E8;object-fit:cover;z-index:1}
.sf-carte{display:flex;gap:12px;align-items:center;margin-top:14px;background:#fff;border:1px solid #E8E0D0;border-radius:16px;padding:12px 14px;max-width:460px}
.sf-carte img{width:64px;height:64px;border-radius:50%;flex:none;object-fit:cover}
.sf-carte b{font-size:14px;color:#1A1410}
.sf-carte p{margin:4px 0;font-size:12.5px;line-height:1.45;color:#8C5A40}
.sf-carte a{font-size:12.5px;color:#C8431A;font-weight:700;text-decoration:none}
@media (min-width:900px){.sf-medaille{width:40px;height:40px}}
`

export function MedailleSupporteur({ palier, titre }: { palier: PalierSupporteur; titre: string }) {
  return (
    <>
      <style>{CSS}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="sf-medaille" src={imagePalier(palier)} alt={`${titre} · ${NOM_PALIER[palier]}`} title={`${titre} · ${NOM_PALIER[palier]}`} width={34} height={34} />
    </>
  )
}

export function CarteSupporteur({ palier, titre, texte, lien }: { palier: PalierSupporteur; titre: string; texte: string; lien: string }) {
  return (
    <div className="sf-carte">
      <style>{CSS}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imagePalier(palier)} alt="" width={64} height={64} />
      <div>
        <b>{titre} · {NOM_PALIER[palier]}</b>
        <p>{texte}</p>
        <a href="https://lotbo.app/supporters" target="_blank" rel="noopener">{lien}</a>
      </div>
    </div>
  )
}
