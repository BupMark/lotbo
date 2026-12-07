# Sauvegarde LOTBO (base + fichiers) vers Google Cloud Storage

À refaire avant toute décision de changement de plan Supabase et, sur le plan gratuit, chaque semaine.
Première sauvegarde faite et vérifiée le 7 déc. 2026 (104 tables, 1 731 fichiers, archive chiffrée de 532 Mo).

Tout se fait dans **Google Cloud Shell** (https://shell.cloud.google.com, compte lotbo@bup-mark.com, projet `driven-actor-502319-m2`), et non sur le Mac : le Mac de Handgod est un Intel, que Homebrew ne prend plus en charge. Cloud Shell est un terminal **bash** dans le navigateur ; les fichiers vont directement de Supabase au bucket Google.

**Règles** : aucun secret (chaîne de connexion, mot de passe, clé, phrase secrète) dans un chat ni dans un fichier. Les commandes qui en demandent un affichent d'abord une question (« Chaîne de connexion : », « Clé service : ») : **attendre la question, puis coller** (rien ne s'affiche), puis Entrée. Ne jamais coller un secret directement après l'invite `lotbo@cloudshell:` ; si cela arrive, effacer l'historique (`history -c && history -w`) et changer ce secret.

Lancer les commandes **une à la fois** et attendre le retour de l'invite avant la suivante.

## 0. Ce qui est déjà en place (fait le 7 déc. 2026)

- Bucket privé `gs://lotbo-sauvegardes` : région europe-west2 (Londres), accès public interdit, suppression automatique après 35 jours.
- Dossier `~/sauvegarde` dans Cloud Shell : `@supabase/supabase-js` et `telecharger-storage.mjs`.
- Phrase secrète de chiffrement : dans le gestionnaire de mots de passe de Handgod, sous « LOTBO sauvegardes ». Sans elle, la sauvegarde est illisible, y compris pour nous.
- Mot de passe de la base : dans le gestionnaire, sous « LOTBO base de données » (réinitialisé le 7 déc. 2026). Ce n'est pas la connexion Gmail au tableau de bord Supabase. L'app ne l'utilise pas : le réinitialiser ne coupe rien (Supabase › Project Settings › Database › Reset database password ; choisir un mot de passe fait **seulement de lettres et de chiffres**).

Si le dossier `~/sauvegarde` a disparu (Cloud Shell efface le dossier personnel après 120 jours sans utilisation) :

```bash
mkdir -p ~/sauvegarde && cd ~/sauvegarde && npm init -y >/dev/null && npm i @supabase/supabase-js@2 --silent && curl -fsSLO https://raw.githubusercontent.com/BupMark/lotbo/main/scripts/sauvegarde/telecharger-storage.mjs
```

Si le bucket n'existe plus :

```bash
gcloud storage buckets create gs://lotbo-sauvegardes --location=europe-west2 --uniform-bucket-level-access --public-access-prevention
printf '{"rule":[{"action":{"type":"Delete"},"condition":{"age":35}}]}' > /tmp/cycle.json && gcloud storage buckets update gs://lotbo-sauvegardes --lifecycle-file=/tmp/cycle.json
```

## 1. Préparer la session (à chaque fois)

`pg_dump` 17 n'est pas conservé entre deux sessions Cloud Shell : le réinstaller. La commande `pg_dump` seule lance la version 16, qui refuse une base 17 ; on appelle donc la 17 par son chemin complet.

```bash
gcloud config set project driven-actor-502319-m2
sudo apt-get install -y postgresql-common && sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y && sudo apt-get install -y postgresql-client-17
/usr/lib/postgresql/17/bin/pg_dump --version     # doit afficher 17.x
```

## 2. Base de données

Chaîne de connexion : Supabase › bouton **Connect** › onglet Connection String › méthode **Session pooler** (et non « Direct connection », qui ne passe qu'en IPv6, absent de Cloud Shell). Elle doit commencer par `postgresql://postgres.cwshefnimydmycttzish:`, se terminer par `pooler.supabase.com:5432/postgres`, et `[YOUR-PASSWORD]` (crochets compris) doit être remplacé par le mot de passe de la base.

```bash
JOUR=$(date +%Y-%m-%d); mkdir -p ~/sauvegarde/$JOUR && cd ~/sauvegarde/$JOUR && read -s -p "Chaîne de connexion : " DB_URL && echo && /usr/lib/postgresql/17/bin/pg_dump "$DB_URL" --format=custom --no-owner --no-privileges -f base.dump; unset DB_URL; ls -lh base.dump; /usr/lib/postgresql/17/bin/pg_restore --list base.dump | grep -c "TABLE DATA"
```

Attendu : environ 14 Mo, et un nombre supérieur à 100 (104 le 7 déc. 2026).

## 3. Fichiers Storage

Clé : Supabase › Project Settings › API Keys › **Secret key** (`sb_secret_…`) ou, dans « Legacy API Keys », la clé `service_role`. Pas la clé « Publishable ».

```bash
JOUR=$(date +%Y-%m-%d); cd ~/sauvegarde/$JOUR && export SUPABASE_URL="https://cwshefnimydmycttzish.supabase.co" && read -s -p "Clé service : " SUPABASE_SERVICE_ROLE_KEY && echo && export SUPABASE_SERVICE_ROLE_KEY && node ~/sauvegarde/telecharger-storage.mjs ./storage; unset SUPABASE_SERVICE_ROLE_KEY
```

Attendu : une ligne par bucket, puis « Terminé : N fichiers …, 0 échec(s) » (1 731 le 7 déc. 2026). En cas de coupure, relancer : les fichiers déjà téléchargés sont sautés.

## 4. Archive chiffrée et envoi

La phrase secrète est demandée deux fois.

```bash
JOUR=$(date +%Y-%m-%d); cd ~/sauvegarde && tar -czf lotbo-$JOUR.tar.gz $JOUR && gpg --pinentry-mode loopback --symmetric --cipher-algo AES256 lotbo-$JOUR.tar.gz && sha256sum lotbo-$JOUR.tar.gz.gpg > lotbo-$JOUR.sha256 && gcloud storage cp lotbo-$JOUR.tar.gz.gpg lotbo-$JOUR.sha256 gs://lotbo-sauvegardes/ && ls -lh lotbo-$JOUR.tar.gz.gpg
```

## 5. Vérifier (obligatoire)

On retélécharge la copie du bucket, on contrôle l'empreinte, on la déchiffre et on recompte.

```bash
JOUR=$(date +%Y-%m-%d); mkdir -p /tmp/verif && cd /tmp/verif && gcloud storage cp gs://lotbo-sauvegardes/lotbo-$JOUR.tar.gz.gpg gs://lotbo-sauvegardes/lotbo-$JOUR.sha256 . && sha256sum -c lotbo-$JOUR.sha256 && gpg --pinentry-mode loopback --decrypt -o verif.tar.gz lotbo-$JOUR.tar.gz.gpg && tar -tzf verif.tar.gz | grep '/storage/' | grep -vc '/$' && tar -xzf verif.tar.gz $JOUR/base.dump && /usr/lib/postgresql/17/bin/pg_restore --list $JOUR/base.dump | grep -c "TABLE DATA"; cd ~ && rm -rf /tmp/verif
```

Attendu : `…gpg: OK`, puis le nombre de fichiers de l'étape 3, puis le nombre de tables de l'étape 2.

## 6. Nettoyer

Supprimer les copies en clair et l'historique :

```bash
JOUR=$(date +%Y-%m-%d); rm -rf ~/sauvegarde/$JOUR ~/sauvegarde/lotbo-$JOUR.tar.gz ~/sauvegarde/lotbo-$JOUR.tar.gz.gpg ~/sauvegarde/lotbo-$JOUR.sha256 && history -c && history -w && ls ~/sauvegarde
```

Il ne doit rester que `node_modules`, `package.json`, `package-lock.json` et `telecharger-storage.mjs`.

Envoyer à Technique : la taille du fichier `.gpg`, les nombres des étapes 2, 3 et 5 et la date. Rien d'autre (ni chaîne de connexion, ni clé, ni phrase secrète).

## Notes

- Chaque sauvegarde consomme environ 0,55 Go de trafic sortant (egress) Supabase.
- Les sauvegardes contiennent des données personnelles : chiffrées, conservées 35 jours, inscrites au registre Art. 30 (« Sauvegardes de la base et des fichiers »).
- Restauration : `pg_restore --clean --if-exists -d "<chaîne de connexion d'un projet de secours>" base.dump`, à faire seulement avec Technique.
