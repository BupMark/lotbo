# Sauvegarde LOTBO (base + fichiers) vers Google Cloud Storage

Demandée par Finance : sauvegarde faite **et vérifiée avant le 8 déc. 2026**. À refaire avant toute décision de changement de plan Supabase.
Tout se fait sur le Mac de Handgod, dans le Terminal, depuis le dossier `~/lotbo`. Aucun secret ne doit être collé dans un chat ni écrit dans un fichier du dépôt.

Contenu : la base PostgreSQL (`pg_dump`, ~114 Mo) et les fichiers des buckets Storage (~523 Mo), chiffrés avec une phrase secrète, puis envoyés dans un bucket privé Google Cloud (projet `driven-actor-502319-m2`, crédit Google).

## 1. Outils (une seule fois)

```bash
brew install postgresql@17 gnupg
brew install --cask google-cloud-sdk
echo 'export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
pg_dump --version          # doit afficher 17.x (compatible avec une base 15 ou 17)
gcloud auth login          # se connecter avec lotbo@bup-mark.com
gcloud config set project driven-actor-502319-m2
```

## 2. Bucket privé de sauvegarde (une seule fois)

Région Londres (Bup Mark Ltd est britannique), accès public interdit, suppression automatique après 35 jours.

```bash
gcloud storage buckets create gs://lotbo-sauvegardes --location=europe-west2 \
  --uniform-bucket-level-access --public-access-prevention
printf '{"rule":[{"action":{"type":"Delete"},"condition":{"age":35}}]}' > /tmp/cycle.json
gcloud storage buckets update gs://lotbo-sauvegardes --lifecycle-file=/tmp/cycle.json
```

## 3. Phrase secrète de chiffrement

Choisir une phrase longue (au moins 5 mots) et la ranger **dans le gestionnaire de mots de passe**, sous « LOTBO sauvegardes ». Sans elle, la sauvegarde est illisible, y compris pour nous.

## 4. Faire la sauvegarde

```bash
cd ~/lotbo
JOUR=$(date +%Y-%m-%d)
mkdir -p ~/sauvegardes-lotbo/$JOUR && cd ~/sauvegardes-lotbo/$JOUR

# a) Base : chaîne de connexion dans Supabase › Connect › « Session pooler » (URI),
#    mot de passe de la base inclus. La saisir sans qu'elle reste dans l'historique :
read -s "DB_URL?Chaîne de connexion Supabase : " && echo
pg_dump "$DB_URL" --format=custom --no-owner --no-privileges -f base.dump
unset DB_URL
pg_restore --list base.dump | grep -c "TABLE DATA"     # doit afficher un nombre > 50

# b) Fichiers : URL du projet et clé service (Supabase › Settings › API) :
export SUPABASE_URL="https://cwshefnimydmycttzish.supabase.co"
read -s "SUPABASE_SERVICE_ROLE_KEY?Clé service : " && echo && export SUPABASE_SERVICE_ROLE_KEY
node ~/lotbo/scripts/sauvegarde/telecharger-storage.mjs ./storage
unset SUPABASE_SERVICE_ROLE_KEY

# c) Archive chiffrée (la phrase secrète est demandée deux fois)
cd ~/sauvegardes-lotbo
tar -czf lotbo-$JOUR.tar.gz $JOUR
gpg --symmetric --cipher-algo AES256 lotbo-$JOUR.tar.gz
shasum -a 256 lotbo-$JOUR.tar.gz.gpg > lotbo-$JOUR.sha256

# d) Envoi
gcloud storage cp lotbo-$JOUR.tar.gz.gpg lotbo-$JOUR.sha256 gs://lotbo-sauvegardes/
```

## 5. Vérifier (obligatoire)

```bash
cd /tmp && gcloud storage cp gs://lotbo-sauvegardes/lotbo-$JOUR.tar.gz.gpg .
gpg --decrypt lotbo-$JOUR.tar.gz.gpg | tar -tzf - | grep -c "storage/"   # nombre de fichiers ≈ 1 780
gpg --decrypt lotbo-$JOUR.tar.gz.gpg | tar -xzf - $JOUR/base.dump -O | pg_restore --list | grep -c "TABLE DATA"
rm -f /tmp/lotbo-$JOUR.tar.gz.gpg
```

Puis supprimer les copies en clair du Mac : `rm -rf ~/sauvegardes-lotbo/$JOUR ~/sauvegardes-lotbo/lotbo-$JOUR.tar.gz`.

Envoyer à Technique : la taille du fichier `.gpg`, les deux nombres de la vérification et la date. Rien d'autre (ni chaîne de connexion, ni clé, ni phrase secrète).

## Notes
- Les sauvegardes contiennent des données personnelles : chiffrées, conservées 35 jours, entrée à ajouter au registre Art. 30 (« Sauvegardes de la base et des fichiers »).
- Restauration : `pg_restore --clean --if-exists -d "<chaîne de connexion d'un projet de secours>" base.dump`, à faire seulement avec Technique.
