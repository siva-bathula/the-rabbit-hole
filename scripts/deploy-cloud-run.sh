#!/usr/bin/env bash
# Rebuild the container (client + server) and deploy to Cloud Run.
# firebase deploy --only hosting does NOT refresh this image — run this when app code changes.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="${GCP_PROJECT:-therabbithole-491011}"
REGION="${GCP_REGION:-asia-south1}"
SERVICE="${CLOUD_RUN_SERVICE:-the-rabbit-hole}"
VERIFY_URL="${DEPLOY_VERIFY_URL:-https://rabbitholeorg.org}"
BUILD_ID="$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo manual)"

cd "$ROOT"
gcloud run deploy "$SERVICE" \
  --project="$PROJECT" \
  --region="$REGION" \
  --source . \
  --set-build-env-vars "RH_BUILD_ID=$BUILD_ID"

echo "Deployed $SERVICE ($BUILD_ID). Verify:"
echo "  curl -s \"${VERIFY_URL}/api/build-info\""
echo "  curl -sI \"${VERIFY_URL}/\" | grep -i cache-control"