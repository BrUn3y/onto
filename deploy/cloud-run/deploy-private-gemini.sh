#!/usr/bin/env bash
# First deploy only, from the reviewed Git revision in Cloud Shell. Never run with bash -x.
set +x
set -euo pipefail

project=brun3y-d3d2a
region=us-west1
service=onto-gemini-demo
repo=onto-demo-images
secret=onto-gemini-demo-code
origin=https://brun3y.github.io
model=${ONTO_VERTEX_MODEL:-gemini-3.5-flash}
location=${ONTO_VERTEX_LOCATION:-global}
identity="onto-gemini-demo@${project}.iam.gserviceaccount.com"
container_host="${region}-docker.pkg.dev"
build_method=${ONTO_BUILD_METHOD:-docker}

cd -- "$(dirname -- "$0")/../.."
revision=$(git rev-parse HEAD)
if [[ ${1:-} != "$revision" ]] || [[ -n $(git status --porcelain -- backend deploy/cloud-run) ]]; then
  printf 'Pass the exact reviewed commit SHA from a clean deployment checkout.\n' >&2
  exit 1
fi
if ! git cat-file -e "$revision:backend/agent_budget.py" 2>/dev/null; then
  printf 'This revision does not include the hosted Gemini request limits.\n' >&2
  exit 1
fi
for program in gcloud curl openssl python3; do command -v "$program" >/dev/null; done
case "$build_method" in
  docker) command -v docker >/dev/null ;;
  cloud-build) ;;
  *) printf 'ONTO_BUILD_METHOD must be docker or cloud-build.\n' >&2; exit 1 ;;
esac
[[ -n $(gcloud auth list --filter=status:ACTIVE --format='value(account)') ]] || {
  printf 'Open or authorize Cloud Shell in the browser before deploying.\n' >&2
  exit 1
}
gcloud projects describe "$project" --format='value(projectId)' >/dev/null

gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com aiplatform.googleapis.com --project "$project"
if ! gcloud artifacts repositories describe "$repo" --location "$region" --project "$project" >/dev/null 2>&1; then
  gcloud artifacts repositories create "$repo" --location "$region" --repository-format docker --project "$project"
fi
if ! gcloud iam service-accounts describe "$identity" --project "$project" >/dev/null 2>&1; then
  gcloud iam service-accounts create onto-gemini-demo --display-name 'Onto protected Gemini demo' --project "$project"
fi
if gcloud run services describe "$service" --region "$region" --project "$project" >/dev/null 2>&1; then
  printf 'Refusing to overwrite the existing %s service.\n' "$service" >&2
  exit 1
fi

gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:${identity}" \
  --role=roles/aiplatform.user --condition=None --quiet >/dev/null
if ! gcloud secrets describe "$secret" --project "$project" >/dev/null 2>&1; then
  gcloud secrets create "$secret" --replication-policy=automatic --project "$project"
  openssl rand -hex 32 | tr -d '\n' | gcloud secrets versions add "$secret" --data-file=- --project "$project"
fi
secret_version=$(gcloud secrets versions list "$secret" --filter='state=ENABLED' --sort-by='~createTime' \
  --limit=1 --format='value(name)' --project "$project")
[[ ${secret_version##*/} =~ ^[0-9]+$ ]] || { printf 'No enabled version of %s.\n' "$secret" >&2; exit 1; }
gcloud secrets add-iam-policy-binding "$secret" --member="serviceAccount:${identity}" \
  --role=roles/secretmanager.secretAccessor --project "$project" --quiet >/dev/null

image="${container_host}/${project}/${repo}/${service}:${revision}"
if [[ $build_method == cloud-build ]]; then
  builder_name=onto-gemini-builder
  builder="${builder_name}@${project}.iam.gserviceaccount.com"
  gcloud services enable cloudbuild.googleapis.com --project "$project"
  if ! gcloud iam service-accounts describe "$builder" --project "$project" >/dev/null 2>&1; then
    gcloud iam service-accounts create "$builder_name" --display-name 'Onto Gemini image builder' --project "$project"
  fi
  gcloud artifacts repositories add-iam-policy-binding "$repo" --location "$region" --project "$project" \
    --member="serviceAccount:${builder}" --role=roles/artifactregistry.writer --quiet >/dev/null
  gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:${builder}" \
    --role=roles/logging.logWriter --condition=None --quiet >/dev/null
  gcloud builds submit --no-source --config=deploy/cloud-run/cloudbuild.yaml --region "$region" --project "$project" \
    --service-account="projects/${project}/serviceAccounts/${builder}" \
    --substitutions="_REVISION=${revision},_IMAGE=${image}" --suppress-logs
else
  gcloud auth configure-docker "$container_host" --quiet
  docker build --platform linux/amd64 --build-arg ONTO_INSTALL_AGENT=1 --tag "$image" backend
  if ! docker push "$image"; then
    printf 'Image push failed; no Cloud Run deployment was attempted. For a network failure, retry with ONTO_BUILD_METHOD=cloud-build.\n' >&2
    exit 1
  fi
fi

# Start with Cloud Run IAM required; validate the app-level gate before allowing anonymous HTTP.
gcloud run deploy "$service" --image "$image" --region "$region" --project "$project" \
  --service-account "$identity" --port=8000 --cpu=1 --memory=768Mi --timeout=45 \
  --concurrency=4 --min=0 --max=1 --max-instances=1 --invoker-iam-check --no-allow-unauthenticated \
  --set-env-vars="ONTO_HOSTED=1,ONTO_PUBLIC_DEMO=0,ONTO_PAGES_ORIGIN=${origin},ONTO_VERTEX_PROJECT=${project},ONTO_VERTEX_MODEL=${model},ONTO_VERTEX_LOCATION=${location},ONTO_DB_PATH=/var/lib/onto/gemini.sqlite3" \
  --set-secrets="ONTO_DEMO_KEY=${secret}:${secret_version##*/}"
url=$(gcloud run services describe "$service" --region "$region" --project "$project" --format='value(status.url)')
[[ $url == https://*.run.app ]]

identity_token=$(gcloud auth print-identity-token)
no_code_status=$(printf 'X-Serverless-Authorization: Bearer %s\nOrigin: %s\n' "$identity_token" "$origin" | \
  curl --silent --show-error --max-time 55 --header @- --output /dev/null --write-out '%{http_code}' "$url/api/capabilities")
[[ $no_code_status == 401 ]] || { printf 'Expected an app-level 401, got %s. IAM remains required.\n' "$no_code_status" >&2; exit 1; }
key=$(gcloud secrets versions access "${secret_version##*/}" --secret "$secret" --project "$project")
[[ $key =~ ^[A-Za-z0-9_-]{43,128}$ ]]
capabilities=$(printf 'X-Serverless-Authorization: Bearer %s\nX-Onto-Demo-Key: %s\nOrigin: %s\n' "$identity_token" "$key" "$origin" | \
  curl --fail --silent --show-error --max-time 55 --header @- "$url/api/capabilities")
[[ $capabilities == '{"gemini":true}' ]] || { printf 'Unexpected capabilities. IAM remains required.\n' >&2; exit 1; }
draft_payload='{"turns":[{"role":"user","text":"Quiero instalar paneles solares en una casa de Zapopan. Es un ejemplo ficticio."}]}'
unauthorized_draft=$(printf 'X-Serverless-Authorization: Bearer %s\nOrigin: %s\nContent-Type: application/json\n' "$identity_token" "$origin" | \
  curl --silent --show-error --max-time 55 --header @- --data-binary "$draft_payload" \
    --output /dev/null --write-out '%{http_code}' "$url/api/agent/draft")
[[ $unauthorized_draft == 401 ]] || { printf 'Draft accepted without demo code. IAM remains required.\n' >&2; exit 1; }
printf 'X-Serverless-Authorization: Bearer %s\nX-Onto-Demo-Key: %s\nOrigin: %s\nContent-Type: application/json\n' "$identity_token" "$key" "$origin" | \
  curl --fail --silent --show-error --max-time 55 --header @- --data-binary "$draft_payload" "$url/api/agent/draft" | \
  python3 -c 'import json,sys; data=json.load(sys.stdin); assert data.get("message") and "brief" in data'
unset key identity_token

# The browser does not send Google credentials. Cost-bearing routes still enforce the Onto key.
gcloud run services update "$service" --region "$region" --project "$project" --no-invoker-iam-check
verify_browser_access() {
  # Test the same public URLs as Pages. The run.app frontend can return its own 404 at /healthz.
  [[ $(curl --silent --show-error --max-time 55 --header "Origin: $origin" --output /dev/null \
    --write-out '%{http_code}' "$url/api/capabilities") == 401 ]] &&
    [[ $(curl --silent --show-error --max-time 55 --header "Origin: $origin" \
      --header 'Content-Type: application/json' --data-binary "$draft_payload" --output /dev/null \
      --write-out '%{http_code}' "$url/api/agent/draft") == 401 ]] &&
    curl --fail --silent --show-error --max-time 55 --request OPTIONS --dump-header - --output /dev/null \
      --header "Origin: $origin" --header 'Access-Control-Request-Method: POST' \
      --header 'Access-Control-Request-Headers: content-type,x-onto-demo-key' "$url/api/agent/draft" | \
      grep -iF "access-control-allow-origin: $origin" >/dev/null
}
if ! verify_browser_access && ! (sleep 5 && verify_browser_access) && ! (sleep 10 && verify_browser_access); then
  gcloud run services update "$service" --region "$region" --project "$project" --invoker-iam-check
  printf '\nPublic HTTP smoke check failed; Cloud Run IAM was restored.\n' >&2
  exit 1
fi
printf '\nProtected Gemini API URL (not a secret): %s\n' "$url"
