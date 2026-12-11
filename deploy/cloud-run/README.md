# Protected Onto Gemini demo on Cloud Run

This is an optional **private test flow** for GitHub Pages. It does not replace the public, Gemini-free API on `ibm-bob`. The GitHub Pages build may carry public HTTPS origins, but no access code, Vertex credential, or customer data.

## Before deploying

- Use Cloud Shell signed in to project `brun3y-d3d2a`. The principal running the script needs permission to enable services, create the named Cloud Run, Artifact Registry, service account and Secret Manager resources, assign IAM, and read the demo secret for a smoke test. Use the organization's approved deployment principal; do not create service-account keys.
- Run against the reviewed, merged commit that contains the hosted-agent request limits and the separate `VITE_ONTO_GEMINI_API_ORIGIN` Pages mode. Do **not** use a revision that lacks those limits, and verify the Cloud project's Vertex AI quota and billing settings before enabling service access.
- Plan for normal Vertex AI, Cloud Run, Artifact Registry and Secret Manager charges. The test service scales from zero to at most one instance. The container holds its own demo SQLite file; **test projects and invitations can disappear when it scales to zero, restarts, or is redeployed**. They are not suitable for durable data. Only use fictitious inputs.

## First deployment

From a clean checkout of the reviewed commit in Cloud Shell, run the following, replacing `REVIEWED_COMMIT_SHA` with the full SHA of the reviewed release:

```sh
bash deploy/cloud-run/deploy-private-gemini.sh REVIEWED_COMMIT_SHA
```

If a Docker push from Cloud Shell fails to connect to `*.pkg.dev`, repeat the command with `ONTO_BUILD_METHOD=cloud-build` before `bash`. Cloud Build fetches the exact public commit from GitHub and pushes the image from Google's build environment, with no local checkout upload. This requires permission to enable and submit Cloud Build jobs and act as the dedicated build account. That account can write only to the demo image repository and to Cloud Logging; it cannot read the demo code or call Vertex AI. A retry before Cloud Run creation reuses the existing demo secret and resources. If a Cloud Run service already exists, the script stops instead of replacing it.

The script defaults to `gemini-3.5-flash` and Vertex's `global` location, testing one brief with real inference before making the API reachable from GitHub Pages. It uses a dedicated Cloud Run service account for ADC, a randomly generated code from Secret Manager, and app-level code checks for Gemini. The code is kept only in browser memory, so opening a fresh owner session or reloading requires activation again. Provider links use their independent tokens and never require this code. The Pages origin must match the exact host, `https://brun3y.github.io`. CORS is not authentication.

The public smoke test checks that the routes used by Pages reach the app and reject requests without the Onto code (`401`), and that the Pages origin passes CORS preflight. It does not use `/healthz`: the `run.app` frontend can return its own `404` on that path even while the API is healthy. Failed checks restore the Cloud Run IAM requirement.

When the smoke test passes, set **only** `VITE_ONTO_GEMINI_API_ORIGIN` to the reported Cloud Run origin (no path) in the repository's Actions variables, then run **Deploy to GitHub Pages** from `main`. Keep both `VITE_ONTO_API_ORIGIN` and `VITE_ONTO_PUBLIC_DEMO` as-is. In a fresh browser session, verify that the public demo still works without code; then verify the Gemini view rejects missing/incorrect code and completes a fictitious brief, invitation and quote with a valid code. An authorized operator can retrieve the code from the `onto-gemini-demo-code` secret in their own Cloud Console or terminal. Never paste it into chat, a CI variable or a URL.

## Disable only the Gemini demo

Immediately re-enable Cloud Run IAM checks:

```sh
gcloud run services update onto-gemini-demo --invoker-iam-check \
  --region us-west1 --project brun3y-d3d2a
```

Unset `VITE_ONTO_GEMINI_API_ORIGIN` and rerun the Pages workflow. This leaves the public demo and `ibm-bob` untouched. If the service is being retired permanently, also review the dedicated service account, Secret Manager secret, and container images for cleanup.
