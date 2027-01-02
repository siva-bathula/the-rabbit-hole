#!/usr/bin/env bash
# Deploy the sandbox Cloud Run service (separate from production the-rabbit-hole).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export CLOUD_RUN_SERVICE="${CLOUD_RUN_SERVICE:-the-rabbit-hole-sandbox}"
export DEPLOY_VERIFY_URL="${DEPLOY_VERIFY_URL:-https://therabbithole-sandbox.web.app}"
exec "$ROOT/scripts/deploy-cloud-run.sh"