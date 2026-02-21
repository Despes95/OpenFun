#!/bin/bash

# ============================================================
# obsidian-sync.sh — Sync memory → Obsidian via Gemini CLI
# Usage : ./scripts/obsidian-sync.sh [nom-du-projet]
# Déclenché manuellement — économie de tokens
# ============================================================

set -euo pipefail

# ────────────────────────────────────────────
# CONFIG — adapter si besoin
# ────────────────────────────────────────────
PROJECT_NAME="${1:-$(basename "$(pwd)")}"
OBSIDIAN_BASE="/c/Users/Despes/iCloudDrive/iCloud~md~obsidian"
OBSIDIAN_DIR="$OBSIDIAN_BASE/$PROJECT_NAME"
MEMORY_FILE="memory.md"
MEMORY_ALL="memory_all.md"
ARCHIVES_DIR="/c/IA/_archives"

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}[obsidian-sync] Démarrage pour : $PROJECT_NAME${NC}"

# ────────────────────────────────────────────
# 1. VÉRIFICATIONS
# ────────────────────────────────────────────
if ! command -v gemini &> /dev/null; then
  echo -e "${RED}[obsidian-sync] ERREUR : Gemini CLI non trouvé.${NC}"
  echo -e "${YELLOW}  → Installe avec : npm install -g @google/generative-ai-sdk${NC}"
  exit 1
fi

if [ ! -f "$MEMORY_FILE" ]; then
  echo -e "${RED}[obsidian-sync] ERREUR : $MEMORY_FILE introuvable.${NC}"
  echo -e "${YELLOW}  → Lance depuis la racine du projet.${NC}"
  exit 1
fi

# ────────────────────────────────────────────
# 2. MISE À JOUR memory_all.md
# ────────────────────────────────────────────
echo -e "${YELLOW}[obsidian-sync] Mise à jour memory_all.md...${NC}"

mkdir -p "$ARCHIVES_DIR"

TIMESTAMP=$(date +"%Y-%m-%d %H:%M")
{
  echo ""
  echo "---"
  echo "## Snapshot $TIMESTAMP"
  echo ""
  cat "$MEMORY_FILE"
  echo ""
} >> "$MEMORY_ALL"

# Copie dans _archives aussi
cp "$MEMORY_ALL" "$ARCHIVES_DIR/${PROJECT_NAME}_archive.md"

echo -e "${GREEN}[obsidian-sync] memory_all.md mis à jour.${NC}"

# ────────────────────────────────────────────
# 3. CRÉATION DOSSIER OBSIDIAN
# ────────────────────────────────────────────
mkdir -p "$OBSIDIAN_DIR"

# ────────────────────────────────────────────
# 4. GÉNÉRATION VIA GEMINI CLI
# ────────────────────────────────────────────
echo -e "${YELLOW}[obsidian-sync] Appel Gemini CLI pour générer les notes Obsidian...${NC}"

MEMORY_CONTENT=$(cat "$MEMORY_ALL")

GEMINI_PROMPT="Tu es un assistant de documentation. Analyse ce fichier de mémoire de projet IA et génère UNIQUEMENT du JSON valide (pas de markdown, pas de commentaires) avec cette structure exacte :

{
  \"done\": \"contenu markdown des tâches terminées avec rétroliens [[backlog]] et [[bugs]] si pertinent\",
  \"bugs\": \"contenu markdown des bugs connus avec rétroliens [[done]] si corrigé\",
  \"backlog\": \"contenu markdown du backlog et idées futures avec rétroliens [[done]] et [[architecture]]\",
  \"architecture\": \"contenu markdown de l'architecture technique high-level avec rétroliens [[done]] et [[backlog]]\",
  \"journal\": \"contenu markdown du journal de sessions (historique) avec rétroliens [[done]] et [[bugs]]\"
}

Utilise la syntaxe Obsidian pour les rétroliens : [[nom-du-fichier]]
Chaque valeur doit être du markdown complet avec titre H1 au début.

Voici le fichier memory_all.md à analyser :

$MEMORY_CONTENT"

# Appel Gemini CLI
GEMINI_RESPONSE=$(gemini -p "$GEMINI_PROMPT" 2>/dev/null || echo "ERROR")

if [ "$GEMINI_RESPONSE" = "ERROR" ]; then
  echo -e "${RED}[obsidian-sync] ERREUR Gemini CLI. Vérif clé API ou connexion.${NC}"
  exit 1
fi

# ────────────────────────────────────────────
# 5. PARSING ET ÉCRITURE DES FICHIERS OBSIDIAN
# ────────────────────────────────────────────
echo -e "${YELLOW}[obsidian-sync] Écriture des fichiers Obsidian...${NC}"

# Parser le JSON Gemini avec Python (disponible sur Windows avec Git Bash)
python3 << PYEOF
import json
import sys
import os

obsidian_dir = "$OBSIDIAN_DIR"
response = """$GEMINI_RESPONSE"""

# Nettoyer si Gemini a ajouté des backticks
response = response.strip()
if response.startswith('\`\`\`json'):
    response = response[7:]
if response.startswith('\`\`\`'):
    response = response[3:]
if response.endswith('\`\`\`'):
    response = response[:-3]
response = response.strip()

try:
    data = json.loads(response)
except json.JSONDecodeError as e:
    print(f"Erreur parsing JSON: {e}")
    print("Réponse brute:", response[:200])
    sys.exit(1)

files = {
    'done.md': data.get('done', '# Done\nAucune tâche terminée pour l instant.'),
    'bugs.md': data.get('bugs', '# Bugs\nAucun bug connu.'),
    'backlog.md': data.get('backlog', '# Backlog\nAucune idée en attente.'),
    'architecture.md': data.get('architecture', '# Architecture\nArchitecture non définie.'),
    'journal.md': data.get('journal', '# Journal\nAucune session enregistrée.')
}

for filename, content in files.items():
    filepath = os.path.join(obsidian_dir, filename)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f"  ✅ {filename}")

print("OK")
PYEOF

# ────────────────────────────────────────────
# 6. INDEX.md — point d'entrée Obsidian
# ────────────────────────────────────────────
cat > "$OBSIDIAN_DIR/index.md" << INDEXEOF
# $PROJECT_NAME — Index

> Dernière sync : $(date +"%Y-%m-%d %H:%M")
> Source : memory_all.md via Gemini CLI

## Navigation
- [[architecture]] — Stack technique et choix d'architecture
- [[done]] — Tâches terminées et features stables
- [[bugs]] — Bugs connus et résolus
- [[backlog]] — Idées futures et tâches en attente
- [[journal]] — Historique des sessions IA

## Synchronisation
Ce dossier est généré automatiquement depuis \`memory_all.md\`.
Pour mettre à jour : \`./scripts/obsidian-sync.sh\`
INDEXEOF

echo ""
echo -e "${GREEN}════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Obsidian sync terminé pour : $PROJECT_NAME${NC}"
echo -e "${GREEN}════════════════════════════════════════${NC}"
echo ""
echo -e "📁 Fichiers créés dans : $OBSIDIAN_DIR"
echo -e "   index.md · done.md · bugs.md · backlog.md · architecture.md · journal.md"
echo ""
