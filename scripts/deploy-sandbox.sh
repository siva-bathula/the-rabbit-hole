#!/usr/bin/env bash
# Sandbox: rebuild Cloud Run image + deploy Firebase Hosting (sandbox target only).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="${GCP_PROJECT:-therabbithole-491011}"

"$ROOT/scripts/deploy-cloud-run-sandbox.sh"

echo ""
echo "Deploying Firebase Hosting (sandbox target only — production unchanged)…"
cd "$ROOT"
firebase deploy --only hosting:sandbox --project="$PROJECT"

echo ""
echo "Sandbox ready. Open: ${DEPLOY_VERIFY_URL:-https://therabbithole-sandbox.web.app}"
echo "  curl -s \"${DEPLOY_VERIFY_URL:-https://therabbithole-sandbox.web.app}/api/build-info\""