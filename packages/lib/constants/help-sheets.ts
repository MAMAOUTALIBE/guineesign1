import { APP_DOCUMENT_UPLOAD_SIZE_LIMIT, IS_AI_ASSISTANT_CONFIGURED } from './app';
import { ARE_PLANS_ENABLED } from './plans';

export const HELP_CATEGORIES = [
  'Envoyer un document',
  'Signer un document',
  'Suivre et conserver',
  'Modèles',
  'Compte et entreprise',
] as const;

export type HelpSheet = {
  id: string;
  title: string;
  category: (typeof HELP_CATEGORIES)[number];
  /** Other words people use for the subject. They are searched but not displayed. */
  keywords: string;
  intro: string;
  steps?: string[];
  notes?: string[];
};

type HelpSheetDefinition = HelpSheet & {
  /** For a sheet about a feature which can be turned off. */
  isAvailable?: () => boolean;
};

/**
 * The help of the platform, in French. The assistant answers from these sheets only, so a sheet must
 * describe the platform as it is: quote the labels exactly as displayed, between « ».
 */
const HELP_SHEETS: HelpSheetDefinition[] = [
  {
    id: 'envoyer-un-document',
    title: 'Envoyer un document à signer',
    category: 'Envoyer un document',
    keywords: 'contrat faire signer envoi commencer débuter créer nouveau démarrer premier pdf transmettre',
    intro: 'Vous importez un PDF, vous ajoutez les personnes qui signent, vous placez les champs, puis vous envoyez.',
    steps: [
      'Ouvrez « Documents », puis cliquez sur « Importer le document » et choisissez votre PDF.',
      'Ajoutez les destinataires : leur nom, avec leur adresse e-mail ou leur numéro WhatsApp.',
      'Cliquez sur « Ajouter des champs » et placez au moins un champ « Signature » pour chaque signataire.',
      'Cliquez sur « Envoyer le document », vérifiez le message, puis cliquez sur « Envoyer ».',
    ],
    notes: ['Tant que vous ne l’avez pas envoyé, le document reste un brouillon et personne ne le reçoit.'],
  },
  {
    id: 'formats-et-taille',
    title: 'Formats et taille des fichiers acceptés',
    category: 'Envoyer un document',
    keywords:
      'word docx jpg photo image scan lourd limite poids mo mégaoctet volumineux importer importation échoue refusé',
    intro: `Les documents à signer doivent être au format PDF et ne pas dépasser ${APP_DOCUMENT_UPLOAD_SIZE_LIMIT} Mo.`,
    notes: [
      'Un document Word doit d’abord être enregistré en PDF : dans Word, choisissez « Enregistrer sous », puis PDF.',
      'Si votre fichier est trop lourd, réduisez la qualité du scan ou séparez-le en plusieurs PDF.',
      'Un même envoi peut contenir plusieurs PDF.',
    ],
  },
  {
    id: 'destinataires-et-roles',
    title: 'Ajouter des destinataires et choisir leur rôle',
    category: 'Envoyer un document',
    keywords:
      'signataire approbateur approuveur lecteur copie cc valider plusieurs personnes témoin participant moi-même',
    intro: 'Chaque destinataire a un rôle, qui décide de ce qu’il doit faire avec le document.',
    steps: [
      'Dans l’éditeur, cliquez sur « Ajouter un signataire », ou sur « M’ajouter » si vous signez aussi.',
      'Indiquez le nom, avec une adresse e-mail ou un numéro WhatsApp.',
      'Choisissez le rôle avec l’icône placée à côté du destinataire.',
    ],
    notes: [
      '« Nécessite une signature » : la personne doit signer.',
      '« Nécessite une approbation » : elle doit approuver le document, sans être obligée de le signer.',
      '« Nécessite une visualisation » : elle doit seulement consulter le document.',
      '« Recevoir une copie » : elle n’a rien à faire et reçoit le document une fois terminé.',
    ],
  },
  {
    id: 'ordre-de-signature',
    title: 'Faire signer les personnes dans un ordre précis',
    category: 'Envoyer un document',
    keywords: 'premier deuxième ensuite après tour successif séquentiel directeur avant employé étape',
    intro: 'Par défaut, tout le monde peut signer en même temps. Vous pouvez imposer un ordre.',
    steps: [
      'Ajoutez au moins deux signataires.',
      'Cochez « Activer l’ordre de signature ».',
      'Donnez à chacun son numéro, ou faites glisser les personnes pour les classer.',
    ],
    notes: ['Chaque personne est invitée à signer seulement quand son tour arrive.'],
  },
  {
    id: 'placer-les-champs',
    title: 'Placer les champs de signature sur le document',
    category: 'Envoyer un document',
    keywords: 'zone emplacement case date nom initiales paraphe texte cocher endroit position manque manquent glisser',
    intro: 'Les champs indiquent à chaque personne où signer et ce qu’elle doit remplir.',
    steps: [
      'Dans l’éditeur, passez à l’étape « Ajouter des champs ».',
      'Choisissez la personne dans « Destinataire Sélectionné ».',
      'Choisissez un champ, par exemple « Signature », « Date », « Nom » ou « Texte », puis placez-le sur la page.',
      'Recommencez pour chaque personne.',
    ],
    notes: [
      'Chaque signataire doit avoir au moins un champ « Signature », sinon le document ne peut pas être envoyé.',
      'Évitez de superposer deux champs : la signature deviendrait difficile.',
    ],
  },
  {
    id: 'envoyer-par-whatsapp',
    title: 'Envoyer un document à signer par WhatsApp',
    category: 'Envoyer un document',
    keywords: 'téléphone numéro portable mobile sans email sms lien partager message',
    intro: 'Une personne sans adresse e-mail peut recevoir son lien de signature par WhatsApp.',
    steps: [
      'Ajoutez le destinataire avec son numéro WhatsApp, par exemple 622 12 34 56. Hors de Guinée, ajoutez l’indicatif du pays.',
      'Au moment de l’envoi, choisissez « WhatsApp ou lien », puis cliquez sur « Générer des liens ».',
      'Sur la page du document, cliquez sur « WhatsApp » à côté de la personne : un message prêt à envoyer s’ouvre avec son lien.',
      'Envoyez ce message depuis votre WhatsApp.',
    ],
    notes: [
      'La plateforme n’envoie pas le message à votre place : c’est vous qui l’envoyez.',
      'Chaque lien est personnel. N’envoyez pas le lien d’une personne à une autre.',
      'La plateforme n’envoie pas de SMS.',
    ],
  },
  {
    id: 'signer-un-document',
    title: 'Signer un document reçu',
    category: 'Signer un document',
    keywords: 'sans compte inscription obligatoire lien reçu comment dessiner taper téléphone smartphone invité',
    intro: 'Vous signez depuis le lien reçu par e-mail ou par WhatsApp, sur un téléphone ou un ordinateur.',
    steps: [
      'Ouvrez le lien et lisez le document.',
      'Cliquez sur chaque champ à remplir. Pour la signature, vous pouvez la saisir, la dessiner ou importer une image.',
      'Quand tout est rempli, cliquez sur « Compléter », puis confirmez avec « Signer ».',
    ],
    notes: [
      'Vous n’avez pas besoin de créer un compte pour signer, sauf si l’expéditeur a demandé une vérification.',
      'Avec une adresse e-mail, vous recevez une copie quand tout le monde a signé. Sinon, gardez le lien : il permet de télécharger le document signé.',
    ],
  },
  {
    id: 'refuser-de-signer',
    title: 'Refuser de signer un document',
    category: 'Signer un document',
    keywords: 'rejeter rejet pas d’accord désaccord erreur contrat refus',
    intro: 'Si vous n’êtes pas d’accord avec le document, vous pouvez le rejeter en donnant une raison.',
    steps: [
      'Ouvrez le lien de signature.',
      'Cliquez sur « Rejeter le Document ».',
      'Indiquez la raison, puis confirmez.',
    ],
    notes: [
      'Un rejet est définitif et arrête la signature pour tout le monde.',
      'L’expéditeur est prévenu et voit votre raison. Pour continuer, il doit envoyer un nouveau document.',
    ],
  },
  {
    id: 'email-non-recu',
    title: 'Le destinataire n’a pas reçu l’e-mail',
    category: 'Signer un document',
    keywords: 'mail courriel message spam indésirable courrier arrive pas arrivé reçoit rien boîte invitation',
    intro: 'Le plus souvent, l’e-mail est dans les courriers indésirables ou l’adresse contient une erreur.',
    steps: [
      'Demandez à la personne de regarder dans ses courriers indésirables (spam).',
      'Ouvrez le document et vérifiez son adresse e-mail dans « Destinataires ».',
      'Dans le menu du document, cliquez sur « Renvoyer » et choisissez la personne.',
      'Si rien n’arrive, cliquez sur « Liens de signature », copiez son lien et envoyez-le vous-même, par exemple par WhatsApp.',
    ],
  },
  {
    id: 'lien-expire',
    title: 'Le lien de signature a expiré',
    category: 'Signer un document',
    keywords: 'expiration délai dépassé validité durée jours mois date limite périmé valable combien de temps',
    intro:
      'Sauf réglage différent, une personne a 3 mois pour signer après l’envoi. Ensuite, son lien ne permet plus de signer.',
    steps: [
      'Si vous êtes l’expéditeur, ouvrez le menu du document et cliquez sur « Renvoyer » : la personne a de nouveau le temps de signer.',
      'Si vous êtes le signataire, demandez à l’expéditeur de vous renvoyer le document.',
    ],
    notes: [
      'La durée se règle pour un document dans ses paramètres, à la ligne « Expiration ».',
      'Pour tous les nouveaux documents, elle se règle dans « Paramètres », « Préférences », « Rappels ».',
    ],
  },
  {
    id: 'suivre-un-document',
    title: 'Savoir qui a signé et où en est un document',
    category: 'Suivre et conserver',
    keywords: 'statut état avancement suivi vu ouvert lu en attente terminé brouillon historique',
    intro: 'La page « Documents » indique le statut de chaque document.',
    notes: [
      '« Brouillon » : le document n’a pas encore été envoyé.',
      '« En attente » : au moins une personne doit encore agir.',
      '« Terminé » : tout le monde a signé.',
      '« Rejeté » : une personne a refusé de signer. « Annulé » : l’expéditeur a arrêté la signature.',
      'Ouvrez le document pour voir, à côté de chaque destinataire, s’il a vu ou signé le document. « Activité récente » montre le détail.',
    ],
  },
  {
    id: 'relancer-un-signataire',
    title: 'Relancer une personne qui n’a pas signé',
    category: 'Suivre et conserver',
    keywords: 'rappel relance automatique retard oublié renvoyer insister répéter',
    intro: 'Vous pouvez renvoyer l’e-mail vous-même ou programmer des rappels automatiques.',
    steps: [
      'Dans le menu du document, cliquez sur « Renvoyer ».',
      'Choisissez les personnes à relancer, puis cliquez sur « Envoyer un rappel ».',
    ],
    notes: [
      'Les rappels automatiques se règlent dans « Paramètres », « Préférences », « Rappels ». Ils s’arrêtent après 5 rappels ou 30 jours.',
      'Les rappels partent par e-mail. Pour une personne sans e-mail, utilisez de nouveau le bouton « WhatsApp » sur la page du document.',
    ],
  },
  {
    id: 'telecharger-un-document',
    title: 'Télécharger le document signé et son certificat',
    category: 'Suivre et conserver',
    keywords: 'récupérer copie exemplaire enregistrer preuve journal audit pdf final imprimer archiver',
    intro: 'Quand tout le monde a signé, le document passe à « Terminé » et peut être téléchargé.',
    steps: [
      'Ouvrez le document, ou son menu dans la liste « Documents ».',
      'Cliquez sur « Télécharger », puis choisissez la version « Signé ».',
    ],
    notes: [
      'Sauf réglage différent, le certificat de signature est ajouté à la fin du PDF signé. Il indique qui a signé et quand.',
      'Pour les télécharger à part, ouvrez « Journaux de vérification » dans le menu du document : vous y trouvez « Télécharger le certificat » et « Télécharger les journaux d’audit ».',
    ],
  },
  {
    id: 'verifier-un-document-signe',
    title: 'Vérifier qu’un document signé n’a pas été modifié',
    category: 'Suivre et conserver',
    keywords:
      'authentique falsifié sceau cachet cryptographique sécurité fiable émetteur inconnu adobe acrobat alerte avertissement validité signature',
    intro:
      'Chaque document terminé est scellé électroniquement. Un lecteur PDF comme Adobe Acrobat Reader signale toute modification faite après la signature.',
    steps: [
      'Ouvrez le PDF signé dans Adobe Acrobat Reader.',
      'Ouvrez le panneau des signatures.',
      'Vérifiez qu’il indique que le document n’a pas été modifié depuis la signature.',
    ],
    notes: [
      'Le lecteur peut indiquer que l’identité du signataire est inconnue ou non vérifiée : cela veut dire que l’émetteur du certificat ne figure pas dans sa liste, pas que le document a été modifié.',
      'Cette aide ne donne pas d’avis juridique. Pour la valeur d’une signature dans votre situation, demandez à un juriste.',
    ],
  },
  {
    id: 'corriger-apres-envoi',
    title: 'Corriger un document déjà envoyé',
    category: 'Suivre et conserver',
    keywords: 'erreur trompé modifier changer adresse mauvais email faute remplacer pdf destinataire après envoi',
    intro: 'Après l’envoi, vous pouvez corriger un destinataire qui n’a pas encore agi, mais pas remplacer le PDF.',
    steps: [
      'Dans le menu du document, cliquez sur « Modifier ».',
      'Corrigez le nom, l’adresse e-mail ou le numéro de la personne.',
      'Renvoyez-lui ensuite le document avec « Renvoyer ».',
    ],
    notes: [
      'Une personne qui a déjà signé un champ ou terminé ne peut plus être modifiée.',
      'Si l’erreur est dans le PDF, annulez le document, puis envoyez-en un nouveau.',
    ],
  },
  {
    id: 'annuler-ou-supprimer',
    title: 'Annuler ou supprimer un document',
    category: 'Suivre et conserver',
    keywords: 'arrêter retirer effacer enlever corbeille stopper récupérer définitif',
    intro: 'Annuler arrête la signature mais garde le document dans votre liste. Supprimer le retire de votre liste.',
    steps: [
      'Dans la liste « Documents », ouvrez le menu du document.',
      'Cliquez sur « Annuler » si le document est en attente, ou sur « Supprimer ».',
      'Lisez les conséquences affichées, puis confirmez.',
    ],
    notes: [
      'Annuler un document prévient les destinataires.',
      'Supprimer un document en attente annule aussi les signatures déjà faites.',
      'Quand un document terminé est supprimé, les destinataires gardent leur copie.',
      'La suppression est irréversible.',
    ],
  },
  {
    id: 'classer-dans-des-dossiers',
    title: 'Classer ses documents dans des dossiers',
    category: 'Suivre et conserver',
    keywords: 'ranger organiser répertoire déplacer trier rangement',
    intro: 'Les dossiers vous aident à ranger vos documents et vos modèles.',
    steps: [
      'Sur la page « Documents », cliquez sur « Créer un dossier » et donnez-lui un nom.',
      'Dans le menu d’un document, cliquez sur « Déplacer vers le dossier », puis choisissez le dossier.',
    ],
  },
  {
    id: 'creer-un-modele',
    title: 'Créer et utiliser un modèle',
    category: 'Modèles',
    keywords: 'réutiliser même contrat souvent répéter type template gagner du temps dupliquer',
    intro:
      'Un modèle garde le PDF, les rôles et les champs d’un document que vous envoyez souvent. Vous n’avez plus qu’à changer les personnes.',
    steps: [
      'Dans le menu d’un document déjà préparé, cliquez sur « Enregistrer comme modèle ».',
      'Ouvrez « Modèles » et choisissez votre modèle.',
      'Cliquez sur « Utiliser le modèle », puis indiquez les destinataires.',
      'Créez le document en brouillon, ou envoyez-le tout de suite.',
    ],
  },
  {
    id: 'lien-direct',
    title: 'Faire signer un modèle par un lien public',
    category: 'Modèles',
    keywords: 'lien direct partager site internet formulaire inscription plusieurs inconnus public même lien',
    intro:
      'Un lien direct permet à toute personne qui l’ouvre de signer votre modèle. Chaque signature crée un nouveau document.',
    steps: [
      'Ouvrez « Modèles », puis le menu du modèle, et cliquez sur « Lien direct ».',
      'Choisissez le destinataire qui sera la personne ouvrant le lien.',
      'Copiez le lien et partagez-le.',
    ],
    notes: ['Vous pouvez désactiver le lien au même endroit. Plus personne ne peut alors l’utiliser.'],
  },
  {
    id: 'envoi-en-masse',
    title: 'Envoyer un modèle à beaucoup de personnes',
    category: 'Modèles',
    keywords: 'csv excel liste groupé masse nombreux employés cent plusieurs destinataires tableau',
    intro: 'Avec un fichier CSV, vous créez un document par ligne à partir d’un modèle.',
    steps: [
      'Ouvrez « Modèles », puis le menu du modèle, et cliquez sur « Envoi en masse via CSV ».',
      'Cliquez sur « Télécharger le modèle CSV » et remplissez une ligne par document.',
      'Importez le fichier, puis cliquez sur « Importer et traiter ».',
    ],
    notes: [
      'Un fichier contient 100 lignes au maximum et ne dépasse pas 4 Mo.',
      'Chaque destinataire doit avoir une adresse e-mail. L’envoi en masse ne fonctionne pas avec WhatsApp.',
    ],
  },
  {
    id: 'creer-un-compte',
    title: 'Créer un compte et se connecter',
    category: 'Compte et entreprise',
    keywords: 'inscription inscrire enregistrer ouvrir connexion connecter vérifier confirmer adresse première fois',
    intro: 'Un compte est nécessaire pour envoyer des documents, pas pour signer ceux que vous recevez.',
    steps: [
      'Sur la page d’inscription, indiquez votre nom, votre adresse e-mail et un mot de passe.',
      'Ouvrez l’e-mail reçu et cliquez sur le lien pour vérifier votre adresse.',
      'Connectez-vous avec votre adresse e-mail et votre mot de passe.',
    ],
    notes: [
      'Le mot de passe contient au moins 8 caractères, avec une majuscule, une minuscule, un chiffre et un caractère spécial.',
      'Si l’e-mail de vérification n’arrive pas, regardez dans vos courriers indésirables (spam).',
    ],
  },
  {
    id: 'mot-de-passe-oublie',
    title: 'Mot de passe oublié ou à changer',
    category: 'Compte et entreprise',
    keywords: 'perdu réinitialiser modifier connexion impossible connecter bloqué accès code',
    intro: 'Vous pouvez choisir un nouveau mot de passe à tout moment.',
    steps: [
      'Sur la page de connexion, cliquez sur « Vous avez oublié votre mot de passe ? ».',
      'Indiquez votre adresse e-mail, puis ouvrez le lien reçu.',
      'Choisissez un nouveau mot de passe.',
    ],
    notes: ['Si vous êtes déjà connecté, changez-le dans « Paramètres », « Sécurité ».'],
  },
  {
    id: 'proteger-son-compte',
    title: 'Protéger son compte avec un deuxième code',
    category: 'Compte et entreprise',
    keywords:
      '2fa double authentification deux facteurs sécurité piratage pirater google authenticator appareil session',
    intro:
      'L’authentification à deux facteurs demande un code de votre téléphone en plus du mot de passe à chaque connexion.',
    steps: [
      'Installez une application d’authentification sur votre téléphone, par exemple Google Authenticator.',
      'Ouvrez « Paramètres », « Sécurité », puis cliquez sur « Activer 2FA ».',
      'Scannez le code QR avec l’application, puis saisissez le code affiché.',
      'Gardez les codes de récupération en lieu sûr : ils servent si vous perdez votre téléphone.',
    ],
    notes: ['« Sessions actives », sur la même page, montre les appareils connectés et permet de les déconnecter.'],
  },
  {
    id: 'profil-signature-langue',
    title: 'Changer son nom, sa signature ou la langue',
    category: 'Compte et entreprise',
    keywords: 'profil modifier prénom enregistrée anglais français traduire affichage',
    intro: 'Votre nom et votre signature se règlent dans votre profil, la langue dans le menu du compte.',
    steps: [
      'Ouvrez « Paramètres », puis « Profil ».',
      'Changez votre nom ou votre signature, puis cliquez sur « Mettre à jour le profil ».',
      'Pour la langue, ouvrez le menu en haut à droite et cliquez sur « Langue ».',
      'Choisissez la langue, par exemple « Anglais » ou « Français » : l’affichage change tout de suite.',
    ],
    notes: ['Les documents déjà signés gardent l’ancienne signature.'],
  },
  {
    id: 'inviter-des-membres',
    title: 'Inviter des collègues et créer des équipes',
    category: 'Compte et entreprise',
    keywords:
      'utilisateur collaborateur employé ajouter organisation droits administrateur gestionnaire membre service',
    intro:
      'Vos collègues rejoignent votre organisation avec leur propre compte et partagent les documents de l’équipe.',
    steps: [
      'Ouvrez « Paramètres », puis « Membres », et cliquez sur « Inviter un membre ».',
      'Indiquez son adresse e-mail et son rôle : administrateur, gestionnaire ou membre.',
      'La personne accepte l’invitation reçue par e-mail.',
    ],
    notes: [
      'Seuls les administrateurs et les gestionnaires peuvent inviter.',
      'Pour séparer les documents de plusieurs services, créez une équipe pour chacun dans « Paramètres », « Équipes ».',
      'Dans les paramètres d’un document, « Visibilité du document » limite les collègues qui peuvent le voir.',
    ],
  },
  {
    id: 'image-de-marque',
    title: 'Mettre le logo et les couleurs de son entreprise',
    category: 'Compte et entreprise',
    keywords: 'personnaliser marque apparence branding charte email page signature',
    intro: 'Vos destinataires peuvent voir votre logo et vos couleurs dans les e-mails et sur les pages de signature.',
    steps: [
      'Ouvrez « Paramètres », « Préférences », puis « Image de marque ».',
      'À la ligne « Activer le Branding Personnalisé », choisissez « Oui ».',
      'Importez votre logo (JPG, PNG ou WebP, 5 Mo au maximum) et choisissez vos couleurs.',
      'Cliquez sur « Enregistrer les modifications ».',
    ],
  },
  {
    id: 'connecter-un-logiciel',
    title: 'Connecter un autre logiciel',
    category: 'Compte et entreprise',
    keywords: 'api intégration jeton token webhook développeur site application automatiser programme',
    intro:
      'Votre logiciel peut envoyer des documents et suivre les signatures. Cette partie s’adresse à un développeur.',
    steps: [
      'Ouvrez « Paramètres », puis « Tokens API » dans les pages de l’équipe.',
      'Créez un jeton et copiez-le tout de suite : il ne sera plus affiché.',
      'Pour être prévenu quand un document est signé, ajoutez une adresse dans « Webhooks ».',
    ],
    notes: ['Un jeton donne accès aux documents de l’équipe. Ne le partagez pas et ne l’envoyez pas par message.'],
  },
  {
    id: 'supprimer-son-compte',
    title: 'Supprimer son compte',
    category: 'Compte et entreprise',
    keywords: 'fermer effacer données quitter désinscrire clôturer partir',
    intro:
      'La suppression du compte efface aussi vos documents, y compris les documents terminés. Elle est irréversible.',
    steps: [
      'Téléchargez d’abord les documents que vous devez garder.',
      'Désactivez l’authentification à deux facteurs si vous l’utilisez.',
      'Ouvrez « Paramètres », « Profil », puis cliquez sur « Supprimer le compte » et confirmez.',
    ],
  },
  {
    id: 'comprendre-son-forfait',
    title: 'Comprendre son forfait et ses limites',
    category: 'Compte et entreprise',
    keywords: 'abonnement quota limite atteinte documents mois plus augmenter gratuit pro entreprise institution',
    intro: 'Le forfait fixe le nombre de documents par mois, de membres et d’équipes, ainsi que certaines fonctions.',
    steps: ['Ouvrez « Paramètres », puis « Forfait », pour voir vos limites et ce que vous avez déjà utilisé.'],
    notes: [
      'Quand la limite est atteinte, vous ne pouvez plus créer de document. Ceux déjà envoyés peuvent toujours être signés et téléchargés.',
      'Pour changer de forfait, contactez l’assistance.',
    ],
    isAvailable: ARE_PLANS_ENABLED,
  },
  {
    id: 'preparer-avec-l-assistant',
    title: 'Préparer un document avec l’assistant',
    category: 'Envoyer un document',
    keywords: 'ia intelligence artificielle automatique proposer robot aide remplir',
    intro: 'L’assistant lit votre brouillon et propose les destinataires, les champs et le message.',
    steps: [
      'Dans l’éditeur, cliquez sur « Préparer le document ».',
      'Écrivez votre demande si vous le souhaitez, puis cliquez sur « Obtenir des propositions ».',
      'Vérifiez les propositions, puis cliquez sur « Ajouter au document ».',
    ],
    notes: [
      'Rien n’est enregistré avant votre accord, et l’assistant n’envoie jamais le document.',
      'Le texte du document est envoyé à Groq, aux États-Unis. Évitez les documents confidentiels.',
      'L’assistant ne lit pas les pages scannées.',
    ],
    isAvailable: IS_AI_ASSISTANT_CONFIGURED,
  },
];

export const getHelpSheets = (): HelpSheet[] =>
  HELP_SHEETS.filter((sheet) => sheet.isAvailable?.() ?? true).map(({ isAvailable: _, ...sheet }) => sheet);

export const HELP_QUESTION_MAX_LENGTH = 300;
