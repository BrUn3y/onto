# Deploy Onto on `ibm-bob`

GitHub Pages at `https://brun3y.github.io/onto/` serves only the static frontend. FastAPI and SQLite run on the VM in `brun3y-d3d2a` (`us-west1-b`). The public example works without the API. The connected workflow defaults to private access; it can also run as a public demo with fictitious providers and Gemini disabled. Provider invitations use separate, expiring tokens and never reveal the customer's brief.

## Existing Caddy on `ibm-bob` (no Docker)

When Caddy already serves ports 80 and 443, leave it and any existing Uvicorn process alone. Use Python 3.12 (with `python3.12-venv`) and the `systemd` files in this directory. The new `onto-demo` unit binds only `127.0.0.1:8011` and uses a separate SQLite state directory. On your development machine, from the repository root, assemble a first-install package with only runtime files and locked dependency hashes:

```sh
work=$(mktemp -d)
mkdir "$work/onto-demo"
cp backend/app.py backend/agent_budget.py backend/briefs.py deploy/vm/systemd/install.sh deploy/vm/systemd/onto-demo.service "$work/onto-demo/"
uv export --project backend --locked --no-default-groups --no-emit-project \
  --format requirements.txt --output-file "$work/onto-demo/requirements.txt"
tar --format ustar -C "$work" -czf "$work/onto-demo.tar.gz" onto-demo
printf '%s\n' "$work/onto-demo.tar.gz"
```

Upload the archive to the VM home directory, extract it to a new directory, then run `sudo sh onto-demo/install.sh` from the extraction directory. Check `/healthz` (200) and `/api/capabilities` without a demo code (401) at `http://127.0.0.1:8011`. The installer creates a private code in `/etc/onto-demo.env`, never prints it, and does not change Caddy. Keep this initial service in manual mode (no Gemini).

After confirming local health, add a site for a dedicated API hostname in the existing Caddy configuration. Route `/api/*` and `/healthz` to `127.0.0.1:8011`, enforce a 32 KiB body limit, and return 404 for other routes. Back up the existing configuration and validate the complete config before a graceful reload. Verify HTTPS before configuring GitHub Pages. To stop the new service without touching its database or the existing sites, run `sudo systemctl disable --now onto-demo.service`.

### Public connected demo on `ibm-bob`

Deploy the current `backend/app.py` and `backend/agent_budget.py` in `/opt/onto-demo` before switching modes. Keep `/etc/onto-demo.env` private and leave its demo key intact. With `sudo systemctl edit onto-demo.service`, add a drop-in:

```ini
[Service]
Environment=ONTO_PUBLIC_DEMO=1
UnsetEnvironment=ONTO_VERTEX_PROJECT ONTO_VERTEX_MODEL
```

Restart only `onto-demo.service`, then check the live HTTPS API:

```sh
API=https://onto-136-66-247-18.sslip.io
curl --fail "$API/healthz"
curl --fail -H 'Origin: https://brun3y.github.io' "$API/api/capabilities"
```

Capabilities should return `{"gemini":false,"publicDemo":true}` with no code. Set the repository Actions variable `VITE_ONTO_PUBLIC_DEMO=1` and rerun **Deploy to GitHub Pages** on `main`. A fresh visitor can activate the connected demo without a code or use the local preview without contacting the API.

Public mode has no global end date. Each public project and its links expire after 24 hours; expired rows are removed on restart or the next successful project creation. Public projects live in a separate `onto-public.sqlite3` database; the private database is not opened in this mode. Only the fictitious catalog is available. The service caps creation at 30 projects per minute and 500 active projects across all visitors. The allowed `Origin` is a browser restriction, not authentication; the API is public. Owner and provider tokens still protect access to existing projects and invitations. Use only example data.

Disabling GitHub Pages removes the website but does **not** stop the VM API. To take both offline, disable Pages and run `sudo systemctl disable --now onto-demo.service` on `ibm-bob`. To switch back to private mode instead, remove the public-mode drop-in, reload systemd and restart Onto, unset `VITE_ONTO_PUBLIC_DEMO`, and redeploy Pages. Neither option requires changing Caddy or deleting data.

## Optional private Gemini demo from Pages

Keep the public no-code service (including its API origin and database) unchanged. Deploy a **separate HTTPS origin**, SQLite file/volume, and least-privilege Vertex service identity (ADC, no downloaded keys). Build the private image with `ONTO_INSTALL_AGENT=1`, or install with `uv sync --project backend --locked --extra agent` on a VM. Use a single Uvicorn worker/instance with a persistent volume; the default image runs one worker. Configure only on the private server:

- `ONTO_HOSTED=1`, `ONTO_PUBLIC_DEMO=0`, `ONTO_PAGES_ORIGIN=https://brun3y.github.io`.
- `ONTO_DEMO_KEY`: a fresh random URL-safe code (43–128 characters). Share only through a private channel; never place it in Actions, the Pages build, URLs, recordings, or access logs.
- `ONTO_VERTEX_PROJECT`, `ONTO_VERTEX_MODEL`, `ONTO_VERTEX_LOCATION` (e.g. `global` if supported by the model). Enable Vertex AI and billing and grant `roles/aiplatform.user` to the dedicated service identity in the target project. Do not configure Vertex on the public server.
- `ONTO_DB_PATH`: an absolute path on the private writable volume. If reusing the Compose layout, give the services distinct Compose project names, volumes, and hosts. Do not start a second proxy on the same ports; route the separate TLS hostname through the existing proxy instead.

The server limits authenticated requests to 12 drafts in any minute, 30 combined drafts and approved saves in any hour, and 2 concurrent agent requests per process. Rejected credentials never reach ADK or consume the budget; admitted requests count even if Vertex fails. The sliding windows are shared by all users of the private deployment and survive restarts when SQLite is on a persistent volume. On an ephemeral container filesystem (such as the initial Cloud Run demo), instance replacement also resets the database and limits. Over-limit responses use `429` and `Retry-After`. One model call per agent request, no SDK retries, 35-second deadline; output caps are 4,096 tokens for drafts and 1,024 for saves. These are application safeguards, not a hard cloud spend limit; also configure Vertex quotas and billing alerts.

Before linking Pages, verify the private origin answers `/healthz`, unauthenticated/incorrect-code `/api/capabilities` and agent requests return `401`, and authenticated capabilities return `{"gemini":true}`. Verify public capabilities still return `{"gemini":false,"publicDemo":true}`. Only then set the non-secret Actions variable `VITE_ONTO_GEMINI_API_ORIGIN` to the private service's HTTPS origin (no `/api` path) and redeploy Pages. Leave `VITE_ONTO_API_ORIGIN` and `VITE_ONTO_PUBLIC_DEMO=1` unchanged.

From Pages, select **Probar con Gemini (requiere código)** or open `?demo=gemini#demo`. No API request occurs before the code is submitted. The code is kept only in memory; after a reload, re-enter it to restore the separately stored project. Verify a Spanish draft with fictitious text, explicit approval, then quote submission in a clean browser using `?demo=gemini#cotizar=…` (invitation token only). Keep that link and the code out of recordings. Photos stay in the customer browser. To remove Gemini from Pages, unset only `VITE_ONTO_GEMINI_API_ORIGIN` and redeploy. That also removes access from old private invitation links; stop the private service to disable the API itself. Neither step changes the public demo.

## Fresh VM with Docker Compose

1. Confirm the VM's OS, free disk and memory, Docker Engine with the Compose plugin, and current listeners before making changes. Do not replace an existing reverse proxy or stop other services. If 80/443 are in use, use the existing proxy for a dedicated hostname and bind the Onto API on loopback instead of starting the bundled Caddy service.
2. Use a DNS hostname you control with an A record pointing to the VM's reserved external IPv4 address. For bundled Caddy, allow TCP 80/443 on that VM only; never expose Uvicorn's port 8000. Caddy manages certificates; keep the Caddy data volume. If using an existing proxy, configure its trusted TLS certificate and enforce a 32 KiB body limit for the Onto API.
3. From a dedicated checkout on the VM, copy `deploy/vm/.env.example` to `deploy/vm/.env` with `umask 077`, replace the sample hostname, then append a random demo code (do not print it or put it in GitHub):

   ```sh
   cd deploy/vm
   umask 077
   cp .env.example .env  # first deploy only; preserve an existing .env
   python3 -c 'import secrets; print("ONTO_DEMO_KEY=" + secrets.token_urlsafe(32))' >> .env
   # Edit ONTO_API_HOST in .env before continuing.
   docker compose config --quiet
   docker compose up -d --build --wait
   docker compose ps
   ```

   `.env` stays private on the VM. Share the code only with demo participants via a private channel. A shared code is not an account or a per-person quota; use fictitious data only. Keep Vertex AI disabled for the first deployment. If enabling it later, use least-privilege service-account ADC (no key files), set quotas, configure the `ONTO_VERTEX_*` variables and set `ONTO_INSTALL_AGENT=1` before rebuilding.

## Verify and connect GitHub Pages

After DNS and TLS are ready, verify from outside the VM:

```sh
API=https://onto-api.example.org # replace with the real hostname
curl --fail "$API/healthz"
curl -i "$API/api/capabilities" # must return 401 without a code
curl -i -X OPTIONS "$API/api/projects" \
  -H 'Origin: https://brun3y.github.io' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,x-onto-demo-key'
```

Only then set the repository Actions variable `VITE_ONTO_API_ORIGIN` to the API's public HTTPS origin (no `/api` path). The Pages workflow deploys from `main`. Check Pages first without a code, then activate the connected demo and save a fictitious project, approve invitations, submit quotes in separate tabs, and reload the customer page to confirm persistence. No secrets or database files should be included in the Pages build.

To roll back Pages to the static demo, remove both `VITE_ONTO_API_ORIGIN` and `VITE_ONTO_GEMINI_API_ORIGIN`, then rerun **Deploy to GitHub Pages** on `main`. To take the VM service offline, run `docker compose down` from `deploy/vm`. Do not use `--volumes`: `onto_data` contains the SQLite database. Back up SQLite with the SQLite backup API or a service-stopped copy before destructive maintenance.
