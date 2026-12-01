# Connexion Discord du Coach

La connexion Discord est bloquée tant que le serveur OAuth n'est pas configuré. Le code du serveur est dans `discord-worker.js`.

1. L'application Discord est créée et son URL de redirection enregistrée : `https://archives-vd-discord-auth.marionenzo26.workers.dev/callback`.
2. L'application Discord « Archives VD Coach » a été créée avec l'ID public `1572935442855108730`. Le rôle « Membre » a l'ID `1467508539017924649` sur le serveur `1467507513816518741` ; ces identifiants publics sont déjà configurés dans le Worker.
3. Le Worker est déployé à `https://archives-vd-discord-auth.marionenzo26.workers.dev`. Configure `APP_ORIGIN=https://archives-vd.vercel.app` comme origine de production et, si nécessaire, `APP_LOCAL_ORIGIN=http://localhost:4173` pour l’aperçu local. Le Worker vérifie l’origine demandée avant la redirection et au retour de Discord. `DISCORD_CLIENT_SECRET` et `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` restent des secrets du Worker. Son compte de service dédié est `archives-vd-discord-signer@archives-vd-loghorizon.iam.gserviceaccount.com`.
4. Configure `VITE_DISCORD_AUTH_URL=https://archives-vd-discord-auth.marionenzo26.workers.dev` dans les variables de production Vercel, puis redéploie le site. Cette adresse publique peut aussi être utilisée dans `.env.local`.
5. `firestore.rules` a été publié dans le projet Firebase : les règles acceptent un jeton Firebase créé par le Worker pour un membre vérifié, pendant 7 jours. Un membre doit repasser par Discord après cette durée. La révocation d'un rôle peut donc prendre jusqu'à 7 jours à s'appliquer pour une session existante.

Le Worker demande uniquement les permissions Discord `identify` et `guilds.members.read`. Il ne conserve pas de jeton Discord. Le jeton Firebase revient dans le fragment de l'URL du site, que le client retire immédiatement de l'historique avant la connexion Firebase. Utiliser HTTPS pour le site et le Worker.

## Chat IA du coach

Vérifier que le compte Cloudflare est sur **Workers Free** avant d’activer l’IA. Déployer le Worker avec `npx wrangler deploy` depuis la racine du dépôt. La configuration conserve les variables du Worker existant. Ajouter `COACH_AI_ENABLED=true` dans les variables du Worker pour activer le chat. Le retour à `false` rétablit la recherche locale seule.

Le Worker vérifie le jeton Firebase et applique les mêmes conditions d’accès que Firestore. Il recherche parmi les fiches publiées à chaque question et limite les appels par adresse IP et par joueur. Cloudflare Workers AI reçoit le message, jusqu’à quatre échanges précédents et les extraits utiles des fiches. Le joueur autorise cet envoi dans le coach. Il peut aussi choisir d’inclure sa promotion et son étape. La discussion est conservée en mémoire sur l’écran du coach. Les captures restent traitées dans le navigateur. Les questions ne sont ni stockées dans Firestore ni écrites dans les journaux du Worker.

Avant une mise en ligne publique, renseigner la notice de confidentialité avec le nom et le contact du responsable du traitement, la base légale choisie, les prestataires et transferts éventuels, la durée de conservation des comptes et la procédure de demande d'accès ou d'effacement. Une revue juridique reste nécessaire pour affirmer la conformité RGPD.
