FROM ghcr.io/astral-sh/uv:0.10.12 AS uv
FROM python:3.12-slim-bookworm

COPY --from=uv /uv /usr/local/bin/uv
ENV UV_PYTHON_DOWNLOADS=never PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY pyproject.toml uv.lock ./
ARG ONTO_INSTALL_AGENT=0
RUN case "$ONTO_INSTALL_AGENT" in \
      0) uv sync --locked --no-dev ;; \
      1) uv sync --locked --no-dev --extra agent ;; \
      *) exit 1 ;; \
    esac

COPY app.py agent_budget.py briefs.py adk_brief.py healthcheck.py ./
RUN groupadd --gid 10001 onto && useradd --uid 10001 --gid 10001 --no-create-home onto \
    && install -d -o onto -g onto -m 0700 /var/lib/onto
USER 10001:10001
EXPOSE 8000
CMD ["/app/.venv/bin/uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers", "--no-access-log", "--limit-concurrency", "32"]
