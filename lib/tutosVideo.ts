// Tutoriels vidéo LOTBO (Shorts YouTube, format 9:16).
// Un tuto sans youtubeId n'est pas affiché ; la section entière disparaît s'il n'y en a aucun.
export type Tuto = {
  numero: number
  titre: string
  duree: string
  youtubeId: string
}

export const TUTOS: Tuto[] = [
  { numero: 1, titre: 'Trouver un événement', duree: '0:45', youtubeId: 'kL1UV_EaN_I' },
  { numero: 2, titre: 'Chercher une ville et filtrer', duree: '0:44', youtubeId: '82Kozwf1DjY' },
  { numero: 3, titre: 'Publier avec Scan & Publie', duree: '0:25', youtubeId: 'ZJ0Pk4cfjTQ' },
  { numero: 4, titre: '« Je serai là » et calendrier', duree: '0:24', youtubeId: 'x_8CQH5t4_k' },
  { numero: 5, titre: 'Kreyòl et mode sombre', duree: '0:31', youtubeId: 'uRvuwrNwqnM' },
  { numero: 6, titre: 'Ansanm et le classement', duree: '0:30', youtubeId: 'nCteBK5I_2U' },
]

export const TUTOS_EN_LIGNE: Tuto[] = TUTOS.filter(t => t.youtubeId !== '')
