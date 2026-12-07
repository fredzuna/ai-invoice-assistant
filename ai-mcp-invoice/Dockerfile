FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY pyproject.toml ./
COPY app ./app
RUN --mount=type=cache,target=/root/.cache/pip pip install .

EXPOSE 8085
CMD ["uvicorn", "app.mcp_main:app", "--host", "0.0.0.0", "--port", "8085"]
