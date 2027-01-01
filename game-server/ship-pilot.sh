#!/usr/bin/env bash
# Run from a reviewed checkout in Cloud Shell. Never upload the rest of CalebDeck.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
: "${PROJECT_ID:?Set the existing Firebase project ID}"
: "${REGION:?Set the approved Cloud Run region}"
: "${ROOM_IDENTITY:?Set the dedicated runtime service account email}"
: "${REGISTRY:?Set the existing regional Artifact Registry repository name}"
: "${DECK_ORIGIN:?Set the exact student HTTPS origin}"
: "${ADMIN_ORIGIN:?Set the exact admin HTTPS origin}"
for site in "$DECK_ORIGIN" "$ADMIN_ORIGIN"; do
  [[ "$site" =~ ^https://[A-Za-z0-9.-]+$ ]] || { echo 'Expected an HTTPS origin without a path.' >&2; exit 1; }
done
revision=$(git rev-parse HEAD)
image="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REGISTRY}/caleb-life:${revision}"
service=caleb-life-pilot
printf 'Pilot %s in %s (%s)\nStudent site %s\nAdmin site %s\nImage %s\n' "$service" "$PROJECT_ID" "$REGION" "$DECK_ORIGIN" "$ADMIN_ORIGIN" "$image"
if [[ "${1:-}" != --deploy ]]; then
  echo 'Plan only. Use --deploy after reviewing the pilot configuration and costs.'
  exit 0
fi
gcloud artifacts repositories describe "$REGISTRY" --location "$REGION" --project "$PROJECT_ID" >/dev/null
gcloud iam service-accounts describe "$ROOM_IDENTITY" --project "$PROJECT_ID" >/dev/null
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
git archive "$revision" package.json game-server public/assets/caleb-life/{world,routes,tour-map}.js | tar -x -C "$dir"
cp "$dir/game-server/Dockerfile" "$dir/Dockerfile"
cp "$dir/game-server/Dockerfile.dockerignore" "$dir/.dockerignore"
gcloud builds submit "$dir" --project "$PROJECT_ID" --region "$REGION" --tag "$image"
# Cloud Run accepts browser upgrades. Room admission still requires a pilot Firebase claim.
gcloud run deploy "$service" --project "$PROJECT_ID" --region "$REGION" \
  --image "$image" --service-account "$ROOM_IDENTITY" --allow-unauthenticated \
  --min-instances 0 --max-instances 1 --concurrency 40 --timeout 3600 \
  --set-env-vars "FIREBASE_PROJECT_ID=$PROJECT_ID,DECK_ORIGIN=$DECK_ORIGIN,ADMIN_ORIGIN=$ADMIN_ORIGIN,PILOT_ONLY=true"
url=$(gcloud run services describe "$service" --project "$PROJECT_ID" --region "$REGION" --format='value(status.url)')
[[ "$url" == https://* ]]
curl --fail --silent --show-error --retry 6 --max-time 12 "$url/readyz"
printf 'Set both frontend builds to VITE_CALEB_LIFE_WS=wss://%s/room\n' "${url#https://}"
