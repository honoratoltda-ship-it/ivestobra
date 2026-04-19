import os
import pytest
import requests
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent.parent / ".env")

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL")
if not BASE_URL:
    # fallback to frontend .env
    fe = Path(__file__).parent.parent.parent / "frontend" / ".env"
    if fe.exists():
        for line in fe.read_text().splitlines():
            if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().strip('"')
                break
BASE_URL = (BASE_URL or "http://localhost:8001").rstrip("/")


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def _login(api_client, email, password):
    r = api_client.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, f"Login failed for {email}: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def admin_token(api_client):
    return _login(api_client, "admin@gestao.pt", "Admin2026!")


@pytest.fixture(scope="session")
def gestor_token(api_client):
    return _login(api_client, "gestor@gestao.pt", "Gestor2026!")


@pytest.fixture(scope="session")
def financeiro_token(api_client):
    return _login(api_client, "financeiro@gestao.pt", "Financeiro2026!")


@pytest.fixture(scope="session")
def leitura_token(api_client):
    return _login(api_client, "leitura@gestao.pt", "Leitura2026!")


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}
