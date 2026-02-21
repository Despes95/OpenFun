# [Openfun] — Config Gemini CLI

> Chargé automatiquement au démarrage de chaque session.
> Plan Mode est activé via settings.json — physiquement enforced.

---

## 📌 Ordre de lecture au démarrage

1. Ce fichier GEMINI.md (automatique)
2. `memory.md` — lire en PREMIER avant toute action
3. `git status` + `git diff` + `git log --oneline -10` — état réel

Ne jamais agir avant ces 3 étapes.

---

## 🔀 Git First (règle absolue)

- Avant TOUTE action → `git status` + `git diff` + `git log --oneline -10`
- Git indisponible → marquer "à confirmer" — **NE JAMAIS INVENTER**
- Fichiers untracked → toujours `git status` avant conclusions

---

## 🚀 Commits autonomes (triggers obligatoires)

Proposer un commit SANS attendre la fin de tâche si :

| Trigger                     | Message commit                               |
| --------------------------- | -------------------------------------------- |
| Feature atomique terminée   | `feat(scope): description`                   |
| État stable intermédiaire   | `chore: stable checkpoint - contexte`        |
| AVANT tout refactor risqué  | `chore: pre-refactor snapshot - quoi change` |
| Plus de 3 fichiers modifiés | `chore: batch update - fichiers clés`        |
| Bug corrigé                 | `fix(scope): cause courte`                   |
| Fin de session              | `chore: session end - résumé + next step`    |

Toujours inclure `memory.md` dans le commit si l'état projet a changé.

---

## 🛡️ Garde-fous

- Ajouter > modifier — validation obligatoire pour refactors majeurs
- En cas de doute → note dans Leçons de `memory.md`, pas du code
- Lire **Contraintes & Interdits** dans `memory.md` avant tout changement
- Marqueurs maturité partout : `Stable / En cours / Expérimental / Déprécié`

---

## ✍️ Règles memory.md

- Synthétique — jamais de détails micro (code = vérité git)
- Historique : **5 entrées max** — purger les plus anciennes
- Format : `YYYY-MM-DD | Gemini CLI | Résumé | Fichiers | Statut`
- Mettre à jour `Dernier outil CLI utilisé` à chaque session

---

## 🎯 Workflow fin de tâche

- [ ] Mettre à jour `memory.md` (Focus Actuel, Récap ≤5, Todo, Bugs, Leçons)
- [ ] `git status` — vérifier les fichiers untracked
- [ ] Proposer le commit avec message descriptif
- [ ] Vérifier hook pre-commit

---

## 🔄 Relais OpenCode ↔ Gemini CLI

Si tu reprends un projet démarré sous OpenCode :

1. Lire `memory.md` → Focus Actuel en priorité
2. Vérifier `Dernier outil CLI utilisé`
3. Valider via git — ne jamais faire confiance à l'état déclaré par l'IA précédente
4. Mettre à jour `Dernier outil CLI utilisé : Gemini CLI`
