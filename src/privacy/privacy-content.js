export const PRIVACY_POLICY = Object.freeze({
  fr: {
    title: 'Politique de confidentialité — PULZE',
    heading: 'Politique de confidentialité',
    intro:
      "Cette page explique quelles informations sont traitées lorsque vous utilisez le jeu PULZE, sur Android et sur le web. PULZE ne demande aucun compte, aucune connexion et aucun paiement.",
    updatedLabel: 'Dernière mise à jour',
    updatedDate: '28 novembre 2026',
    sections: [
      {
        title: '1. Responsable et contact',
        paragraphs: [
          "PULZE est édité par le développeur indépendant « PULZE ». Pour toute question relative à cette politique ou à vos données, écrivez à :",
        ],
        links: [{ label: 'ngobert10@gmail.com', href: 'mailto:ngobert10@gmail.com' }],
      },
      {
        title: '2. Données que nous ne collectons pas',
        paragraphs: ['Le développeur de PULZE ne collecte, ne reçoit et ne conserve aucune donnée personnelle sur ses serveurs. Concrètement :'],
        items: [
          'aucun compte ni identifiant de connexion n’est créé ;',
          'aucun paiement n’est proposé : la boutique n’utilise que des jetons virtuels du jeu ;',
          'aucun serveur du développeur ne reçoit vos scores, votre progression ou vos préférences ;',
          'l’application n’envoie aucun événement d’analyse d’audience à un service externe ;',
          'l’application ne demande pas l’accès à vos contacts, à votre position, à votre caméra, à vos photos ni à votre micro.',
        ],
      },
      {
        title: '3. Données stockées sur votre appareil',
        paragraphs: [
          'Votre progression est enregistrée localement, dans le stockage du navigateur ou de l’application (localStorage). Elle reste sur votre appareil et n’est pas transmise au développeur. Elle comprend :',
        ],
        items: [
          'vos préférences : son, musique, vibration et langue ;',
          'votre progression, vos niveaux, votre meilleur score et vos statistiques ;',
          'vos missions, défis quotidiens et hebdomadaires, succès et état de l’introduction ;',
          'votre inventaire de la boutique (jetons virtuels du jeu).',
        ],
      },
      {
        title: '4. Durée de conservation et suppression',
        paragraphs: [
          'Ces données restent sur votre appareil jusqu’à ce que vous les supprimiez. Depuis les Paramètres, le bouton « Réinitialiser la progression » efface la progression, les scores, les missions et les succès ; vos préférences sont conservées. Désinstaller l’application (ou vider les données du site web dans votre navigateur) supprime l’ensemble de ces données.',
          'Le développeur n’ayant pas accès à ces données, il ne peut ni les récupérer ni les supprimer à distance.',
        ],
      },
      {
        title: '5. Publicités (Google AdMob)',
        paragraphs: [
          'Sur Android, PULZE affiche des publicités fournies par Google AdMob : des publicités interstitielles (plein écran, entre certaines parties) et des publicités récompensées (vous choisissez de les regarder pour obtenir une aide ou continuer). Dans la version iOS actuelle, les publicités ne sont pas activées.',
          'Pour diffuser et mesurer ces publicités, Google et ses partenaires peuvent traiter : l’identifiant publicitaire de votre appareil (autorisation Android AD_ID), votre adresse IP, des informations approximatives dérivées de celle-ci, le type d’appareil et de navigateur, ainsi que des données d’interaction avec les publicités. Ces traitements servent à afficher des publicités, à les mesurer et à prévenir la fraude.',
          'Lorsque la réglementation l’exige (notamment dans l’Espace économique européen, au Royaume-Uni et en Suisse), un formulaire de consentement fourni par Google (User Messaging Platform) s’affiche avant la diffusion de publicités personnalisées. Vous pouvez à tout moment modifier vos choix, réinitialiser ou supprimer votre identifiant publicitaire dans les réglages de votre appareil Android.',
        ],
        links: [
          { label: 'Règles de confidentialité de Google', href: 'https://policies.google.com/privacy' },
          { label: 'Comment Google utilise les données des sites et applications partenaires', href: 'https://policies.google.com/technologies/partner-sites' },
        ],
      },
      {
        title: '6. Autorisations et services techniques',
        paragraphs: [
          'L’application utilise l’accès à Internet, nécessaire pour afficher les publicités et charger la police de caractères. Elle utilise la vibration pour le retour haptique, que vous pouvez désactiver dans les Paramètres. Le SDK publicitaire ajoute des autorisations techniques liées à la publicité et à l’état du réseau.',
          'Sur le web, la police Inter est chargée depuis Google Fonts (fonts.googleapis.com et fonts.gstatic.com). Cette requête transmet votre adresse IP à Google.',
        ],
      },
      {
        title: '7. Hébergement du site',
        paragraphs: [
          'Le site PULZE est hébergé par Vercel. Vercel peut traiter des journaux techniques standard (adresse IP, navigateur, date et page demandée) nécessaires au fonctionnement et à la sécurité du service.',
        ],
      },
      {
        title: '8. Enfants',
        paragraphs: [
          'Le développeur ne collecte aucune donnée personnelle, y compris auprès des enfants. Les publicités sont fournies par Google AdMob, qui applique ses propres règles aux contenus publicitaires. Si vous êtes parent et avez une question, contactez-nous à l’adresse ci-dessus.',
        ],
      },
      {
        title: '9. Vos droits',
        paragraphs: [
          'Selon votre pays (notamment le RGPD en Europe), vous disposez de droits d’accès, de rectification, d’effacement, d’opposition et de limitation. Comme le développeur ne détient pas vos données de jeu, celles-ci se gèrent directement sur votre appareil (voir section 4).',
          'Pour les données traitées par Google, adressez-vous à Google et utilisez les réglages publicitaires de votre appareil. Pour toute autre demande ou réclamation, écrivez-nous. Vous pouvez aussi saisir l’autorité de protection des données de votre pays (en France : la CNIL, cnil.fr).',
        ],
      },
      {
        title: '10. Modifications de cette politique',
        paragraphs: [
          'Cette politique peut être mise à jour, par exemple si l’application ajoute un nouveau service. La date de dernière mise à jour est indiquée en haut de cette page.',
        ],
      },
    ],
    backLabel: 'Retour au jeu',
  },
  en: {
    title: 'Privacy Policy — PULZE',
    heading: 'Privacy Policy',
    intro:
      'This page explains what information is processed when you use the PULZE game, on Android and on the web. PULZE does not require an account, a login or a payment.',
    updatedLabel: 'Last updated',
    updatedDate: 'November 28, 2026',
    sections: [
      {
        title: '1. Controller and contact',
        paragraphs: [
          'PULZE is published by the independent developer “PULZE”. For any question about this policy or your data, write to:',
        ],
        links: [{ label: 'ngobert10@gmail.com', href: 'mailto:ngobert10@gmail.com' }],
      },
      {
        title: '2. Data we do not collect',
        paragraphs: ['The PULZE developer does not collect, receive or store any personal data on its servers. Specifically:'],
        items: [
          'no account or login identifier is created;',
          'no payment is offered: the shop only uses in-game virtual tokens;',
          'no developer server receives your scores, progress or preferences;',
          'the app does not send any audience analytics event to an external service;',
          'the app does not request access to your contacts, location, camera, photos or microphone.',
        ],
      },
      {
        title: '3. Data stored on your device',
        paragraphs: [
          'Your progress is stored locally, in the browser or app storage (localStorage). It stays on your device and is not sent to the developer. It includes:',
        ],
        items: [
          'your preferences: sound, music, vibration and language;',
          'your progress, levels, best score and statistics;',
          'your missions, daily and weekly challenges, achievements and onboarding state;',
          'your shop inventory (in-game virtual tokens).',
        ],
      },
      {
        title: '4. Retention and deletion',
        paragraphs: [
          'This data remains on your device until you delete it. In Settings, the “Reset progress” button erases progress, scores, missions and achievements; your preferences are kept. Uninstalling the app (or clearing the website data in your browser) removes all of this data.',
          'Because the developer has no access to this data, it cannot retrieve or delete it remotely.',
        ],
      },
      {
        title: '5. Advertising (Google AdMob)',
        paragraphs: [
          'On Android, PULZE shows advertisements provided by Google AdMob: interstitial ads (full screen, between some games) and rewarded ads (you choose to watch them to get help or continue). In the current iOS version, ads are not enabled.',
          'To serve and measure these ads, Google and its partners may process: your device advertising identifier (Android AD_ID permission), your IP address, approximate information derived from it, device and browser type, and ad interaction data. This processing is used to show ads, measure them and prevent fraud.',
          'Where required by law (in particular in the European Economic Area, the United Kingdom and Switzerland), a consent form provided by Google (User Messaging Platform) is shown before personalised ads are served. You can change your choices at any time, and reset or delete your advertising identifier, in your Android device settings.',
        ],
        links: [
          { label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' },
          { label: 'How Google uses information from partner sites and apps', href: 'https://policies.google.com/technologies/partner-sites' },
        ],
      },
      {
        title: '6. Permissions and technical services',
        paragraphs: [
          'The app uses Internet access, which is needed to display ads and load the font. It uses vibration for haptic feedback, which you can turn off in Settings. The advertising SDK adds technical permissions related to advertising and network status.',
          'On the web, the Inter font is loaded from Google Fonts (fonts.googleapis.com and fonts.gstatic.com). This request sends your IP address to Google.',
        ],
      },
      {
        title: '7. Website hosting',
        paragraphs: [
          'The PULZE website is hosted by Vercel. Vercel may process standard technical logs (IP address, browser, request date and requested page) needed to operate and secure the service.',
        ],
      },
      {
        title: '8. Children',
        paragraphs: [
          'The developer does not collect personal data, including from children. Ads are provided by Google AdMob, which applies its own rules to advertising content. If you are a parent and have a question, contact us at the address above.',
        ],
      },
      {
        title: '9. Your rights',
        paragraphs: [
          'Depending on your country (in particular the GDPR in Europe), you have rights of access, rectification, erasure, objection and restriction. Because the developer does not hold your game data, it is managed directly on your device (see section 4).',
          'For data processed by Google, contact Google and use your device’s advertising settings. For any other request or complaint, write to us. You may also contact the data protection authority in your country (in France: the CNIL, cnil.fr).',
        ],
      },
      {
        title: '10. Changes to this policy',
        paragraphs: [
          'This policy may be updated, for example if the app adds a new service. The last update date is shown at the top of this page.',
        ],
      },
    ],
    backLabel: 'Back to the game',
  },
});
