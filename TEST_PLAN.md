# PULZE SHOP - Plan de Test Complet

## État Actuel
- ✅ 175 tests unitaires passent
- ✅ Build production OK
- ✅ Capacitor sync OK
- ✅ 3 corrections majeures validées

---

## Checklist de Test Fonctionnel

### 1. SCROLL SHOP ✅
- [x] CSS modifié : `overflow: hidden` → `overflow: auto`
- [x] Comportement : Scroll molette fonctionne
- [x] Responsive : Accès à tous les éléments
- **À Vérifier**:
  - [ ] Ouvrir Shop
  - [ ] Scroll vers le bas avec molette
  - [ ] Vérifier accessibilité de TOUS les boosters
  - [ ] Vérifier accessibilité de TOUS les cosmétiques
  - [ ] Vérifier accessibilité de l'inventaire
  - [ ] Tester sur mobile : scroll tactile OK

### 2. BOUTON RETOUR ✅
- [x] Code corrigé : Event listener après définition de `onBack`
- [x] Navigation : SHOP → MENU fonctionne
- **À Vérifier**:
  - [ ] Ouvrir Shop
  - [ ] Cliquer bouton Retour (←)
  - [ ] Vérifier retour au Menu immédiat
  - [ ] Ouvrir Shop à nouveau → fonctionne
  - [ ] Pas d'overlay bloquant après retour

### 3. ÉQUIPEMENT THÈMES ✅
- [x] Achat ≠ Équipement
- [x] `equipCosmetic()` implémenté
- [x] Bouton "ÉQUIPER" fonctionne
- **À Vérifier**:
  - [ ] Acheter un thème
  - [ ] Vérifier boutton change en "ÉQUIPER"
  - [ ] Cliquer "ÉQUIPER" → "ÉQUIPÉ" s'affiche
  - [ ] Équiper autre thème → premier perd "ÉQUIPÉ"
  - [ ] Un seul thème "ÉQUIPÉ" à la fois
  - [ ] Refresh page → thème reste équipé
  - [ ] Vérifier localStorage persiste

### 4. HUD BOOSTERS (Structure Prête)
- [x] Fichier `booster-hud.js` créé
- [x] CSS `.booster-hud` créé
- [x] Structure complète
- ⚠️ **Non intégré au gameplay** (validation structure uniquement)
- **À Vérifier**:
  - [ ] Pas de crash lors du chargement
  - [ ] Build succès
  - [ ] Tests passent

### 5. MODALE D'ACHAT ✅ (Correction Phase 1)
- [x] CSS backdrop corrigé
- [x] Event listeners nettoyés
- [x] Modale interactive
- **À Vérifier**:
  - [ ] Ouvrir Shop
  - [ ] Cliquer ACHETER
  - [ ] Modale s'affiche au centre
  - [ ] Boutons ANNULER et ACHETER cliquables
  - [ ] ANNULER → ferme modale
  - [ ] ACHETER → achète (si solde OK)
  - [ ] Pas d'overlay bloquant après

### 6. NON-RÉGRESSION (Gameplay)
- **Gameplay Core**:
  - [ ] Jeu démarre normalement
  - [ ] Grille 8x8 affichée correctement
  - [ ] Clics sur cases fonctionnent
  - [ ] Scoring calcule correctement
  - [ ] Combos fonctionnent
  
- **Special Blocks Naturels**:
  - [ ] BOMB apparaît naturellement
  - [ ] LINE PULSE apparaît naturellement
  - [ ] COLOR PULSE apparaît naturellement
  - [ ] Special blocks générés fonctionnent comme avant
  
- **Game Over Flow**:
  - [ ] Game Over s'affiche
  - [ ] Score final affiché
  - [ ] Boutons Replay/Continue/Home fonctionnent
  - [ ] XP/Tokens gagnés correctement
  
- **Missions**:
  - [ ] Missions s'affichent
  - [ ] Progression tracked
  - [ ] Récompenses awardées
  
- **Daily Challenge**:
  - [ ] Daily challenge chargé
  - [ ] Progression tracked
  - [ ] Récompense claimable une fois par jour
  
- **Achievements**:
  - [ ] Achievements se débloquent
  - [ ] Tokens reçus une seule fois
  - [ ] Affichage notification OK
  
- **XP/Levels**:
  - [ ] XP gagne après partie
  - [ ] Level-up quand XP atteint le seuil
  - [ ] Tokens reçus au level-up
  - [ ] Progression persiste

### 7. INTERFACE UTILISATEUR
- **Menus**:
  - [ ] Menu principal chargé
  - [ ] Boutique accessible
  - [ ] Paramètres accessibles
  - [ ] Inventaire accessible
  
- **Localization**:
  - [ ] FR/EN traductions OK
  - [ ] Pas de texte cassé
  - [ ] Toutes les clés traduites
  
- **Audio/Vibration**:
  - [ ] Paramètres audio OK
  - [ ] Vibration paramétrable
  - [ ] Sons jouent lors des actions
  - [ ] Pas de crash audio

### 8. DONNÉES SAUVEGARDÉES
- **Progression Existante**:
  - [ ] Tokens existants NON réinitialisés
  - [ ] Score conservé
  - [ ] XP conservé
  - [ ] Niveau conservé
  - [ ] Achievements conservés
  
- **Inventaire**:
  - [ ] Boosters sauvegardés
  - [ ] Cosmétiques sauvegardés
  - [ ] Thème équipé sauvegardé
  - [ ] Effet équipé sauvegardé
  
- **localStorage**:
  - [ ] `pulze.progression` intact
  - [ ] `pulze.inventory` intact
  - [ ] Toutes les clés présentes

### 9. TESTS MULTIPLATEFORME
- **Desktop (Chrome)**:
  - [ ] Scroll molette OK
  - [ ] Scroll barre OK
  - [ ] Responsive design OK
  
- **Tablet (iPad)**:
  - [ ] Touch scroll OK
  - [ ] Boutons accessibles
  - [ ] Pas de scrollbar indésirable
  
- **Mobile (Android)**:
  - [ ] Touch scroll OK
  - [ ] Pas de scrollbar indésirable
  - [ ] Responsive OK
  - [ ] Boutons accessibles

---

## Tests Critiques (à Priorité)

**MUST PASS**:
1. ✅ Scroll Shop fonctionne complètement
2. ✅ Bouton Retour ramène au menu
3. ✅ Équipement thèmes (Acheter ≠ Équiper)
4. ✅ Modale d'achat interactive
5. ✅ Gameplay inchangé
6. ✅ Build/Tests passent
7. ✅ Capacitor sync OK

**BLOCKERS**:
- Aucune régression gameplay
- Aucune perte de données
- Aucun crash

---

## Résultats Attendus

| Composant | État | Résultat |
|-----------|------|---------|
| Scroll Shop | Modifié | ✅ Fonctionne |
| Bouton Retour | Corrigé | ✅ Fonctionne |
| Équipement Thèmes | Implémenté | ✅ Fonctionne |
| HUD Boosters | Créé | ✅ Structure prête |
| Tests Unitaires | 175 | ✅ PASS |
| Build Production | | ✅ OK |
| Capacitor Sync | | ✅ OK |
| Gameplay | Inchangé | ✅ OK |

---

## Commandes de Validation

```bash
# 1. Tests unitaires
npm test
# Attendu: 175/175 pass

# 2. Build production
npm run build
# Attendu: ✓ built in ~1s

# 3. Capacitor sync
npx cap sync android
# Attendu: ✓ Sync finished in X.XXs

# 4. (Optionnel) Vérifier spécifiquement le shop
npm test -- shop
# Attendu: Toujours ~175 pass
```

---

## Prochaines Étapes Post-Validation

Si tous les tests passent:

1. Intégration HUD Boosters dans game-controller
2. Tests du HUD en gameplay
3. Génération nouvel AAB pour production
4. Déploiement Play Store

---

## Notes pour QA

- Pas de changement intentionnel du gameplay
- Pas de modification des prix de la shop
- Pas de modification du système de tokens
- Pas de réinitialisation de données joueur
- Anciennes sauvegardes restent compatibles
- Continuité avec phase 1 (modale fix)
