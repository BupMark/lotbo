# Vidéo d'en-tête d'Ansanm (motion design maison, 30 nov. 2026)

Boucle de 10 s à 30 i/s, rendue sans service payant : `scene.html` dessine chaque image
(photo de groupe + icônes 3D Fluent + épingles + confettis), `rendu.py` les capture avec
Playwright et les encode en H.264 avec ffmpeg.

- `entete-mobile.mp4` : 780 × 600, panoramique gauche → droite → gauche
- `entete-large.mp4` : 1920 × 560, zoom lent aller-retour

Pour régénérer : copier dans un même dossier `scene.html`, `rendu.py`, la photo source
(`fond.jpg`, 1672 × 941) et les icônes `public/icones3d/*-192.webp`, puis `python3 rendu.py`.
