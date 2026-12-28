# GuinéeSign1

GuinéeSign1 est une version modifiée de [Documenso](https://github.com/documenso/documenso) v2.23.1, © Documenso, Inc. et ses contributeurs. Elle n'est ni affiliée à Documenso, Inc. ni approuvée par cette société.

## Licence

- Le programme et ses modifications sont sous [AGPL-3.0](../LICENSE).
- Le dossier `packages/ee` de Documenso, sous licence commerciale, **a été retiré**. Ses fonctions ne sont pas incluses : facturation Stripe, connexion unique par organisation, domaines d'e-mail, règles d'administration et signature par prestataire de confiance (CSC). Les limites d'utilisation, encore nécessaires, ont été réécrites dans `packages/lib/limits`. Les autres fonctions Enterprise restent verrouillées par le contrôle de licence d'origine.
- Toute personne qui utilise le service doit pouvoir obtenir le code source exact de la version en ligne. La page `/source-code`, ouverte par le lien « À propos » (connexion, bas des pages, menu mobile) et par le logo de la page de signature, remplit ce rôle. Ne pas retirer ces liens.

## Modifications apportées (décembre 2026)

| Domaine | Changement |
| --- | --- |
| Marque | Nom, logo, favicons et images de partage. Sources dans `packages/assets/guineesign1`, images régénérées par `node scripts/generate-brand-assets.mjs` |
| Couleurs | Vert `#00704B` et or `#F2B90C`, thèmes clair et sombre |
| Connexion | Logo au-dessus du formulaire ; panneau promotionnel retiré de l'inscription |
| Langue | Français par défaut, 843 textes traduits, pluriels corrigés. Modifiable avec `NEXT_PUBLIC_DEFAULT_LANGUAGE` |
| E-mails | Marque et couleurs, mention et adresse postale de Documenso retirées (l'attribution reste sur la page `/source-code`) |
| Conformité | Page « Licence et code source », ouverte par le lien « À propos » |
| Assistant (en essai) | Lit un brouillon et propose les destinataires, les champs et le message. Caché sans `GROQ_API_KEY` |
| Aide | Page `/help` : fiches en français et réponses rédigées à partir de ces fiches. Sans `GROQ_API_KEY`, seules les fiches trouvées sont affichées |
| Forfaits | Gratuit, Pro, Entreprise, Institution, activés par un administrateur. Éteints sans `NEXT_PUBLIC_PLANS_ENABLED=true` |

Le détail complet : `git diff v2.23.1`.

## Développement local

Prérequis : Docker et Node 24 (`nvm install 24`).

```bash
nvm use 24
docker compose -f guineesign1/local/compose.yaml up -d --wait
npm ci
npm run prisma:migrate-deploy
npm run dev
```

Le fichier `.env` se crée à partir de `.env.example`. Sur le poste d'origine, l'application écoute sur le port 3100.

| Service | Adresse |
| --- | --- |
| Application | http://localhost:3100 |
| E-mails de test | http://localhost:9000 |
| PostgreSQL | `127.0.0.1:54320` |

Tests :

```bash
# Parcours français : deux signataires, e-mails, PDF signé
guineesign1/local/test-parcours.sh

# Tests Documenso, écrits en anglais : le serveur et les tests doivent être en anglais
NEXT_PUBLIC_DEFAULT_LANGUAGE=en npm run dev
NEXT_PUBLIC_DEFAULT_LANGUAGE=en CI=true npm run test:dev -w @documenso/app-tests -- e2e/user/auth-flow.spec.ts
```

### Assistant de préparation (en essai)

`guineesign1/local/regler-groq.sh` enregistre une clé Groq dans le `.env` local. Un administrateur active ensuite l'assistant pour son équipe, dans la fenêtre « Préparer le document ».

- Le texte du document et la demande sont envoyés à Groq, aux États-Unis. Pendant les essais, n'utiliser que des documents fictifs.
- Rien n'est enregistré avant l'accord de l'utilisateur, et l'assistant n'envoie jamais de document à signer.
- Les noms, e-mails et numéros absents du document et de la demande sont retirés de la proposition.
- Les scans ne sont pas lus. Seule une partie des longs documents l'est (`GROQ_ASSISTANT_MAX_CHARS`).

```bash
# Tests avec un faux Groq : l'application et les tests reçoivent les mêmes variables
export GROQ_API_KEY=test GROQ_BASE_URL=http://localhost:3999
NEXT_PUBLIC_DEFAULT_LANGUAGE=en CI=true npm run test:dev -w @documenso/app-tests -- e2e/envelope-editor-v2/envelope-assistant.spec.ts
```

### Aide

Les fiches sont dans `packages/lib/constants/help-sheets.ts`. Pour en ajouter ou en corriger une, modifier ce fichier : la recherche la prend en compte sans autre réglage. Les boutons cités entre « » doivent exister dans l'interface, un test le vérifie.

- PostgreSQL choisit au plus quatre fiches, puis Groq rédige la réponse à partir d'elles seules.
- Une réponse qui contient un nombre, un bouton, un lien ou un contact absent de ces fiches n'est pas affichée. Une phrase fausse sans aucun de ces éléments peut passer : relire les réponses de l'évaluation après un changement.
- Seule la question est envoyée à Groq, aux États-Unis. Elle n'est écrite dans aucun journal.
- Chaque utilisateur peut poser 6 questions par minute. La limite gratuite de Groq est commune à toute la plateforme.

```bash
# Mesure la recherche avec les questions de contrôle ; --assistant interroge aussi Groq
guineesign1/local/evaluer-aide.sh

# Test dans le navigateur, avec le même faux Groq que l'assistant
NEXT_PUBLIC_DEFAULT_LANGUAGE=en CI=true npm run test:dev -w @documenso/app-tests -- e2e/features/help.spec.ts
```

### Forfaits

Les limites et les fonctions de départ sont dans `packages/lib/constants/plans.ts`. Avec `NEXT_PUBLIC_PLANS_ENABLED=true`, un administrateur installe les forfaits une seule fois depuis la liste des forfaits de l'administration, puis active celui de chaque client depuis la page de son organisation.

- L'installation donne le forfait Gratuit aux organisations existantes, et Institution à celles des administrateurs.
- Une limite atteinte bloque la création de documents. Les documents déjà envoyés peuvent toujours être signés et téléchargés.
- Une entreprise voit un menu de paramètres court. L'interrupteur « Afficher tous les menus de paramètres », sur la page de son organisation dans l'administration, lui rend le menu complet. Les pages cachées restent accessibles par leur adresse.
- Un forfait n'a pas de date de fin : l'administrateur le change à la main.
- `NEXT_PUBLIC_FEATURE_BILLING_ENABLED` est la facturation de Documenso, soumise à sa licence commerciale. Elle reste éteinte.

```bash
# Ces tests changent le forfait gratuit de tout le monde : utiliser une copie de la base
export NEXT_PUBLIC_PLANS_ENABLED=true
NEXT_PUBLIC_DEFAULT_LANGUAGE=en CI=true npm run test:dev -w @documenso/app-tests -- e2e/organisations/organisation-plans.spec.ts
```

## Déploiement sur un VPS

Prévoir Ubuntu LTS, Docker, 4 vCPU, 8 Go de RAM au minimum pour construire l'image (ajouter 8 Go de swap) et 60 Go de disque. Le domaine doit pointer vers le serveur, avec les ports 80 et 443 ouverts.

1. Publier le code dans un dépôt public **sans l'historique git**, car les anciens commits contiennent `packages/ee` : `git checkout --orphan publication && git commit`, puis pousser uniquement cette branche.
2. Sur le serveur, cloner ce dépôt, puis `cd guineesign1/vps`.
3. Lancer `./init.sh` : il crée `.env` avec des secrets aléatoires et un certificat.
4. Compléter `.env` : domaine, SMTP, support, URL du code source.
5. Lancer `./deploy.sh`. Il refuse de continuer si la configuration est incomplète, si le code en service n'est pas public ou si `packages/ee` est présent dans le code ou dans l'historique.
6. Créer son compte sur le site, puis lui donner les droits d'administration :

   ```bash
   GS1_VERSION=x GS1_COMMIT=x docker compose exec database \
     psql -U guineesign1 -c "UPDATE \"User\" SET roles='{USER,ADMIN}' WHERE email='adresse@exemple.org'"
   ```

7. Programmer la sauvegarde quotidienne (`crontab -e`) : `0 2 * * * /chemin/guineesign1/vps/backup.sh`
   puis, sur un **autre ordinateur** au disque chiffré, la copie quotidienne : `guineesign1/vps/copie-locale.sh <serveur ssh> <dossier>`

Ne pas exécuter `prisma:seed` en production : il crée des comptes de démonstration dont le mot de passe est public.

### Avant l'ouverture au public

- [ ] Relecture juridique du retrait de `packages/ee`
- [ ] Certificat de signature adapté : le certificat auto-signé est affiché comme « émetteur inconnu » par les lecteurs PDF
- [ ] Avis juridique sur la valeur des signatures en Guinée
- [ ] Page `/articles/signature-disclosure` relue : elle cite encore la loi américaine E-Sign Act
- [ ] Conditions d'utilisation, confidentialité et mentions légales
- [ ] `security.txt` : remplacer le contact de Documenso
- [ ] SPF, DKIM et DMARC du domaine d'envoi
- [ ] Restauration d'une sauvegarde testée, copies hors du serveur (`backups/`, `.env`, `secrets/`)

## Mettre à jour Documenso

```bash
git fetch upstream --tags
git merge v2.X.Y          # refuser le retour de packages/ee : git rm -r packages/ee
npm ci && npm run translate:extract && npm run typecheck -w @documenso/remix
```

Relancer ensuite les tests. `translate:extract` signale les nouveaux textes à traduire.

## Serveur où nginx tourne déjà

Dans `.env`, décommenter `COMPOSE_FILE` et `APP_PORT` : Caddy n'est pas lancé et l'application
n'écoute que sur `127.0.0.1`. Installer ensuite `vps/nginx-site.conf` dans le nginx du serveur, avec
un certificat Certbot pour le domaine.

`GS1_INSTALLATION_PARTIELLE=true` permet d'installer avant que l'envoi d'e-mails soit réglé, avec les
inscriptions fermées. À retirer avant d'ouvrir la plateforme.
