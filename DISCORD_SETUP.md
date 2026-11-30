# Connexion Discord du Coach

La connexion Discord est bloquée tant que le serveur OAuth n'est pas configuré. Le code du serveur est dans `discord-worker.js`.

1. L'application Discord est créée et son URL de redirection enregistrée : `https://archives-vd-discord-auth.marionenzo26.workers.dev/callback`.
2. L'application Discord « Archives VD Coach » a été créée avec l'ID public `1572935442855108730`. Le rôle « Membre » a l'ID `1467508539017924649` sur le serveur `1467507513816518741` ; ces identifiants publics sont déjà configurés dans le Worker.
3. Le Worker `discord-worker.js` est déployé à `https://archives-vd-discord-auth.marionenzo26.workers.dev`. `APP_ORIGIN=http://localhost:4173` est configuré pour l'aperçu local. Le compte de service dédié `archives-vd-discord-signer@archives-vd-loghorizon.iam.gserviceaccount.com` est configuré sans rôle IAM projet. `DISCORD_CLIENT_SECRET` est enregistré comme secret Cloudflare. Il reste à enregistrer `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` comme secret du Worker, jamais dans le dépôt ou Vite.
4. `VITE_DISCORD_AUTH_URL=https://archives-vd-discord-auth.marionenzo26.workers.dev` est configuré dans `.env.local` pour l'aperçu local. La même variable devra être fournie lors de la construction du site publié.
5. `firestore.rules` a été publié dans le projet Firebase : les règles acceptent un jeton Firebase créé par le Worker pour un membre vérifié, pendant 7 jours. Un membre doit repasser par Discord après cette durée. La révocation d'un rôle peut donc prendre jusqu'à 7 jours à s'appliquer pour une session existante.

Le Worker demande uniquement les permissions Discord `identify` et `guilds.members.read`. Il ne conserve pas de jeton Discord. Le jeton Firebase revient dans le fragment de l'URL du site, que le client retire immédiatement de l'historique avant la connexion Firebase. Utiliser HTTPS pour le site et le Worker.

Avant une mise en ligne publique, renseigner la notice de confidentialité avec le nom et le contact du responsable du traitement, la base légale choisie, les prestataires et transferts éventuels, la durée de conservation des comptes et la procédure de demande d'accès ou d'effacement. Une revue juridique reste nécessaire pour affirmer la conformité RGPD.
