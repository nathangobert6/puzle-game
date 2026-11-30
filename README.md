# PULZE

**ONE MORE PULZE.**

Jeu casual puzzle mobile-first original. Relie des groupes orthogonaux de blocs de même couleur, marque des points et vide la grille avant qu'il n'y ait plus de coups.

## Développement local

```bash
npm install
npm run dev
```

Vite affiche l’adresse locale et son adresse réseau pour tester sur un smartphone connecté au même réseau.

Pour vérifier la version de production :

```bash
npm test
npm run build
npm run preview
```

## Préparation Capacitor

Capacitor 8 est configuré pour `dist/` avec l’identifiant `com.pulzegame.app`.
Les projets natifs Android et iOS sont initialisés en portrait avec le thème sombre PULZE.
Les plugins haptics, status bar, splash et AdMob sont installés. Sur Android natif,
le consentement UMP est vérifié avant l’initialisation ou le chargement d’AdMob ;
un refus, une indisponibilité ou une erreur désactive les annonces sans bloquer le jeu.
Le navigateur continue sans SDK publicitaire.

Après toute modification web :

```bash
npm run build
npx cap sync
```

Ouvrir ensuite `npm run cap:open:android` ou `npm run cap:open:ios`. Android nécessite
Android Studio et un SDK ; iOS nécessite macOS et Xcode. Les images d’icône des projets
natif sont les images temporaires du scaffold Capacitor et doivent être remplacées par
les ressources PULZE approuvées avant toute publication.

## Architecture

```text
src/
  app/        Démarrage et composition de l’application
  audio/      Catalogue audio, effets synthétisés, musique et chargement d’assets optionnels
  config/     Identité, constantes et calendrier local stable
  gameplay/   Règles de groupes, gravité et boucle de partie
  missions/   Pools déterministes de missions quotidiennes/hebdomadaires
  daily-challenge/ Défis quotidiens déterministes basés sur la date locale
  achievements/ Succès permanents catégorisés et mise en avant hebdomadaire
  ads/        Services rewarded/interstitial, configuration de test et fournisseur AdMob Capacitor
  analytics/  Événements de jeu centralisés et fournisseur analytics injectable
  progression/ Système d’XP, niveaux et récompenses
  rendering/  Écrans d’accueil et de jeu
  statistics/ Agrégation locale des statistiques et score cumulé
  storage/    Préférences, scores, progression, rotations, achievements et tokens locaux
  ui/         Contrôles et interface
```

Phaser n'est pas nécessaire pour cette grille DOM/CSS responsive ; les animations et interactions restent légères et nettes au toucher.

## Fonctionnalités actuelles

- Grille 8 × 8 et cinq couleurs, utilisables au tactile et à la souris.
- Première grille préparée avec plusieurs groupes visibles ; un indice discret apparaît après inactivité ou plusieurs sélections invalides.
- Groupes connectés horizontalement et verticalement, animation de destruction, gravité, remplissage et détection du game over.
- Score équilibrable par taille de groupe, multiplicateur x1 à x15 qui augmente sur les groupes de 5 blocs ou plus et reste stable sur les petits groupes ; meilleur score sauvegardé localement.
- Feedback de score, détails des gros coups (blocs, points, combo), messages GREAT/COMBO/MEGA/PULZE et particules légères.
- Blocs spéciaux BOMB (zone 3 × 3), LINE PULSE (ligne) et COLOR PULSE (couleur), avec effet expliqué à l’écran ; un seul peut être présent à la fois.
- Écran GAME OVER avec score, record et écart, meilleur combo, progression XP vers le prochain niveau et actions REPLAY/CONTINUE/HOME (REPLAY prioritaire).
- Progression locale en XP selon le score, les blocs détruits, le combo et la fin de partie ; les niveaux deviennent progressivement plus exigeants et accordent 10 PULZE TOKENS chacun.
- PULZE TOKENS gratuits, sauvegardés localement, avec des récompenses idempotentes pour les niveaux, missions, challenges quotidiens et achievements ; aucun achat.
- Après GAME OVER, CONTINUE propose soit un paiement immédiat de 500 PULZE TOKENS, soit une annonce rewarded gratuite sur Android. La publicité ne reprend la partie qu’après le callback natif de récompense ; fermer l’annonce ne donne aucune récompense. Le Continue rewarded reste limité à une utilisation par partie. Les blocs existants sont réorganisés pour rendre la grille jouable.
- Une interstitielle peut être affichée uniquement après confirmation de RECOMMENCER ou ACCUEIL depuis la pause, avec un cooldown de 3 minutes. Si elle n’est pas prête, l’action continue sans publicité. Les achats en boutique et le retour à l’accueil depuis Game Over ne déclenchent aucune publicité.
- Menu principal avec un objectif actif issu des missions ou du challenge quotidien, et navigation vers PLAY, Daily Challenge, Missions, Achievements, Statistics et Settings.
- Réglages SOUND, MUSIC et VIBRATION sauvegardés localement ; retour haptique adaptatif et option RESET PROGRESS avec confirmation.
- Effets sonores synthétisés pour les actions de jeu et architecture de chargement d’assets audio facultatifs avec fallback si un fichier manque.
- Challenge quotidien cyclique parmi 13 objectifs, renouvelé à minuit local, avec progression persistante, récompense XP/tokens réclamable une fois et indication du prochain renouvellement.
- Trois missions quotidiennes et trois hebdomadaires, sélectionnées de manière stable et équilibrée selon le calendrier local ; chaque récompense XP/tokens n’est réclamable qu’une fois par période.
- Les anciennes progressions de missions et de challenge du jour sont préservées ; les récompenses legacy déjà terminées restent réclamables.
- Plus de 30 achievements permanents classés par catégorie, avec progression, déblocage automatique, notification et récompense ; quatre achievements verrouillés sont mis en avant selon une rotation hebdomadaire sans affecter leur déblocage.
- Écran STATISTICS alimenté par les données persistées de partie, records, tokens et progression ; le score cumulé est enregistré à chaque coup.
- Les missions et le challenge quotidien progressent pendant les parties et accordent leurs récompenses réclamables.
- Profil initial : 0 token, niveau 1.
- Écran d’accueil et préférences audio persistées localement.
- Aucun compte, backend ou paiement requis pour lancer l’application.
- Par défaut, le fournisseur Capacitor utilise exclusivement les identifiants de test Google AdMob, y compris dans un build Web de production. Sur le Web, AdMob reste désactivé sans erreur. Les unités Android de production ne sont activées que pour un build Vite `production` avec `VITE_ADMOB_MODE=production` et les identifiants `VITE_ADMOB_ANDROID_REWARDED_ID` / `VITE_ADMOB_ANDROID_INTERSTITIAL_ID`. Les unités Google de test désactivent la configuration de production ; chaque format est également désactivé si son identifiant manque. Le build Gradle refuse le mélange des modes : en production, fournir également `-PpulzeAdmobMode=production -PpulzeAdmobAppId=<APP_ID>` ; en test, l’identifiant d’application de test est forcé et un identifiant de production passé par erreur provoque un échec.
- Le fournisseur Android demande les informations de consentement UMP avant `AdMob.initialize()` ou toute requête publicitaire. Si le formulaire UMP est requis et disponible, il est présenté automatiquement. Une erreur ou absence de consentement laisse les publicités indisponibles et le jeu utilisable. Une interstitielle déjà transmise au SDK ne peut pas être annulée de manière fiable : si aucun événement natif de fermeture ou d’échec ne revient, la transition de pause reste en attente afin d’éviter un affichage tardif. Les événements AdMob de développement sont journalisés dans la console, jamais dans l’interface.
- Le fournisseur demeure injectable via `startApp(root, { rewardedAdProvider, interstitialAdProvider })`. Il confirme la récompense via le callback natif AdMob et ne considère l’interstitiel affiché qu’après son invocation native réussie.
- Pour tester sur Android : `npm run build`, `npx cap sync android`, puis ouvrir Android Studio (`npm run cap:open:android`) et lancer sur un émulateur ou appareil connecté. Après GAME OVER, CONTINUE ouvre la rewarded de test : fermer sans recevoir la récompense ne reprend pas la partie ; obtenir la récompense reprend la grille. L’interstitiel peut apparaître avant RECOMMENCER ou ACCUEIL depuis la pause si une annonce est prête, avec un cooldown de 3 minutes depuis la dernière publicité ; une annonce indisponible ne retarde pas l’action.
- L’intégration publicitaire iOS n’est pas activée ni validée. La validation native iOS nécessite macOS/Xcode, la configuration iOS AdMob/UMP appropriée et des essais sur simulateur/appareil avant d’activer des annonces sur cette plateforme. Si Google UMP indique qu’une option de confidentialité doit rester accessible, ajouter son point d’entrée dans Settings avant d’activer les annonces de production.
- La synchronisation Capacitor peut préparer les fichiers natifs, mais aucun build Android release n’est confirmé sans Android Studio/SDK installé et configuré. Avant publication, valider le build release et le consentement sur appareil, configurer ensemble le mode et l’identifiant d’application de production, et fournir des identifiants d’unités de production cohérents.
- Identifiants Android PULZE de **production**, conservés ici pour la publication future uniquement :
  - App ID : `ca-app-pub-3201997584468434~2551385877`
  - Rewarded : `ca-app-pub-3201997584468434/5657216310`
  - Interstitial : `ca-app-pub-3201997584468434/6778726290`
  Ces valeurs ne sont pas activées par leur présence dans cette documentation. Les unités de test sont définies dans `src/ads/admob-config.js` et l’App ID de test dans `android/app/build.gradle`.
- Pour une publication Android uniquement, construire le Web avec `VITE_ADMOB_MODE=production`, `VITE_ADMOB_ANDROID_REWARDED_ID` et `VITE_ADMOB_ANDROID_INTERSTITIAL_ID` contenant les valeurs ci-dessus, puis synchroniser Android et construire Gradle avec `-PpulzeAdmobMode=production -PpulzeAdmobAppId=ca-app-pub-3201997584468434~2551385877`. Ne pas utiliser cette configuration pour les essais : utiliser les valeurs de test par défaut.
- Architecture analytics inactive par défaut : événements de lancement/session, parties, records, progression, objectifs, blocs spéciaux et cycle publicitaire, transmissibles plus tard via `startApp(root, { analyticsProvider })`.
- Les événements analytics n’incluent aucune identité ni donnée personnelle ; seuls les champs de jeu explicitement autorisés sont acceptés. En l’absence de fournisseur, ils ne sont pas transmis et le jeu reste autonome.
- Le fournisseur injectable expose `track(event)` et reçoit `{ name, occurred_at, properties }`. Les propriétés sont validées par une liste autorisée ; les erreurs du fournisseur sont journalisées sans interrompre le jeu. Aucun événement n’est conservé localement ni envoyé à un service par défaut.
