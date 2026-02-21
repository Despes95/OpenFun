# Nexus Hive - OpenFun

Système multi-agents avec Ollama pour la génération de code et la recherche d'informations.

## Prérequis

- Node.js (v18+)
- Python 3.8+
- Ollama installé et lancé

## Installation

```bash
npm install
```

## Modèles Ollama requis

Avant de lancer l'application, assure-toi d'avoir installé les modèles suivants :

```bash
# Coordinator & Web Agent
ollama pull qwen2.5:7b-instruct

# Code Agent
ollama pull qwen25-coder:latest

# Vision Agent
ollama pull qwen3-vision:latest

# Reviewer (nouveau : utilise llama3.2:3b)
ollama pull llama3.2:3b
```

Pour vérifier tes modèles installés :

```bash
ollama list
```

## Lancer le projet

### Option 1 : Lancer avec Electron (application de bureau)

Assure-toi qu'Ollama est lancé :

```bash
ollama serve
```

Puis lance l'application :

```bash
run-electron.bat
```

### Option 2 : Lancer en mode développement (Vite)

```bash
npm run dev
```

## Structure du projet

- `src/lib/ollama.ts` - Client Ollama
- `src/lib/types.ts` - Types et configurations des agents
- `electron/main.js` - Point d'entrée Electron
- `src/App.tsx` - Application React principale

## Agents disponibles

| Agent        | Modèle              | Description                   |
| ------------ | ------------------- | ----------------------------- |
| Coordinator  | qwen2.5:7b-instruct | Analyse et route les requêtes |
| Code Agent   | qwen25-coder:latest | Génère et analyse du code     |
| Web Agent    | qwen2.5:7b-instruct | Recherche d'informations      |
| Vision Agent | qwen3-vision:latest | Analyse d'images              |
| Reviewer     | llama3.2:3b         | Vérification et debug         |

## Résolution de problèmes

### Ollama ne répond pas

- Vérifie qu'Ollama est lancé : `ollama serve`
- Le serveur doit être sur `http://127.0.0.1:11434`

### Erreur de modèle

- Télécharge le modèle manquant : `ollama pull <nom-du-modèle>`
