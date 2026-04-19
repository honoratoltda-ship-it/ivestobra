"""
Backend regression tests for Gestão de Obra e Investimento.
Tests cover: health, auth (all 4 roles), public endpoints (leads + contact),
CRUD across modules, RBAC (leitura read-only), dashboard KPIs, and filtered endpoints.
"""
import pytest
import requests
import uuid
from conftest import BASE_URL, auth_headers


# ---------- Health ----------
class TestHealth:
    def test_root_endpoint(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200
        assert "Gestão" in r.json().get("app", "")


# ---------- Auth ----------
class TestAuth:
    def test_login_admin(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "admin@gestao.pt", "password": "Admin2026!"})
        assert r.status_code == 200
        d = r.json()
        assert "token" in d and d["user"]["role"] == "admin"

    def test_login_gestor(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "gestor@gestao.pt", "password": "Gestor2026!"})
        assert r.status_code == 200 and r.json()["user"]["role"] == "gestor"

    def test_login_financeiro(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "financeiro@gestao.pt", "password": "Financeiro2026!"})
        assert r.status_code == 200 and r.json()["user"]["role"] == "financeiro"

    def test_login_leitura(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "leitura@gestao.pt", "password": "Leitura2026!"})
        assert r.status_code == 200 and r.json()["user"]["role"] == "leitura"

    def test_login_bad_credentials(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "admin@gestao.pt", "password": "wrong"})
        assert r.status_code == 401

    def test_me_with_token(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/auth/me", headers=auth_headers(admin_token))
        assert r.status_code == 200
        assert r.json()["email"] == "admin@gestao.pt"
        assert "password_hash" not in r.json()
        assert "_id" not in r.json()

    def test_me_no_token(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_list_users_admin_only(self, api_client, admin_token, leitura_token):
        r = api_client.get(f"{BASE_URL}/api/auth/users", headers=auth_headers(admin_token))
        assert r.status_code == 200
        assert len(r.json()) >= 4
        r2 = api_client.get(f"{BASE_URL}/api/auth/users", headers=auth_headers(leitura_token))
        assert r2.status_code == 403


# ---------- Public ----------
class TestPublic:
    def test_public_contact(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/public/contact")
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == "honoratoimv@gmail.com"
        assert d["telefone"] == "+351918139370"

    def test_public_lead_create_no_auth(self, api_client):
        payload = {
            "nome": "TEST_Playwright User",
            "email": "test_playwright@example.com",
            "telefone": "+351911111111",
            "tipo_pedido": "contacto",
            "mensagem": "Teste automatizado",
        }
        r = api_client.post(f"{BASE_URL}/api/public/leads", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d["ok"] is True and "id" in d

    def test_public_lead_invalid(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/public/leads", json={"nome": "X"})
        assert r.status_code == 400


# ---------- Seed data presence ----------
class TestSeedData:
    def test_obras_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/obras", headers=auth_headers(admin_token))
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 3
        assert all("_id" not in i for i in items)

    def test_fornecedores_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/fornecedores", headers=auth_headers(admin_token))
        assert r.status_code == 200 and len(r.json()) >= 5

    def test_orcamentos_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/orcamentos", headers=auth_headers(admin_token))
        assert r.status_code == 200 and len(r.json()) >= 6

    def test_faturas_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/faturas", headers=auth_headers(admin_token))
        assert r.status_code == 200 and len(r.json()) >= 8

    def test_fases_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/fases", headers=auth_headers(admin_token))
        assert r.status_code == 200 and len(r.json()) >= 5

    def test_leads_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/leads", headers=auth_headers(admin_token))
        assert r.status_code == 200 and len(r.json()) >= 4

    def test_cotacoes_seed(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/cotacoes", headers=auth_headers(admin_token))
        assert r.status_code == 200 and len(r.json()) >= 1


# ---------- CRUD Obras ----------
class TestObrasCRUD:
    created_id = None

    def test_create_obra(self, api_client, admin_token):
        payload = {"nome": "TEST_Obra Auto", "referencia": "TEST-1",
                   "valor_aquisicao": 100000, "valor_venda_estimado": 150000}
        r = api_client.post(f"{BASE_URL}/api/obras", json=payload, headers=auth_headers(admin_token))
        assert r.status_code == 200
        d = r.json()
        assert d["nome"] == "TEST_Obra Auto"
        TestObrasCRUD.created_id = d["id"]

    def test_get_obra(self, api_client, admin_token):
        oid = TestObrasCRUD.created_id
        assert oid
        r = api_client.get(f"{BASE_URL}/api/obras/{oid}", headers=auth_headers(admin_token))
        assert r.status_code == 200 and r.json()["id"] == oid

    def test_update_obra(self, api_client, admin_token):
        oid = TestObrasCRUD.created_id
        r = api_client.put(f"{BASE_URL}/api/obras/{oid}",
                           json={"nome": "TEST_Obra Updated"},
                           headers=auth_headers(admin_token))
        assert r.status_code == 200
        # verify persistence
        g = api_client.get(f"{BASE_URL}/api/obras/{oid}", headers=auth_headers(admin_token))
        assert g.json()["nome"] == "TEST_Obra Updated"

    def test_delete_obra(self, api_client, admin_token):
        oid = TestObrasCRUD.created_id
        r = api_client.delete(f"{BASE_URL}/api/obras/{oid}", headers=auth_headers(admin_token))
        assert r.status_code == 200
        g = api_client.get(f"{BASE_URL}/api/obras/{oid}", headers=auth_headers(admin_token))
        assert g.status_code == 404


# ---------- RBAC (leitura) ----------
class TestRBAC:
    def test_leitura_can_read_obras(self, api_client, leitura_token):
        r = api_client.get(f"{BASE_URL}/api/obras", headers=auth_headers(leitura_token))
        assert r.status_code == 200

    def test_leitura_cannot_create_obra(self, api_client, leitura_token):
        r = api_client.post(f"{BASE_URL}/api/obras",
                            json={"nome": "TEST_ForbiddenObra"},
                            headers=auth_headers(leitura_token))
        assert r.status_code == 403

    def test_leitura_cannot_create_fornecedor(self, api_client, leitura_token):
        r = api_client.post(f"{BASE_URL}/api/fornecedores",
                            json={"nome": "TEST_Forbidden"},
                            headers=auth_headers(leitura_token))
        assert r.status_code == 403

    def test_leitura_cannot_update_lead(self, api_client, leitura_token, admin_token):
        leads = api_client.get(f"{BASE_URL}/api/leads", headers=auth_headers(admin_token)).json()
        lid = leads[0]["id"]
        r = api_client.put(f"{BASE_URL}/api/leads/{lid}",
                           json={"estado": "fechado"},
                           headers=auth_headers(leitura_token))
        assert r.status_code == 403

    def test_gestor_can_create_obra(self, api_client, gestor_token):
        r = api_client.post(f"{BASE_URL}/api/obras",
                            json={"nome": "TEST_GestorObra"},
                            headers=auth_headers(gestor_token))
        assert r.status_code == 200
        # cleanup
        api_client.delete(f"{BASE_URL}/api/obras/{r.json()['id']}",
                          headers=auth_headers(gestor_token))


# ---------- Dashboard ----------
class TestDashboard:
    def test_kpis(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/dashboard/kpis", headers=auth_headers(admin_token))
        assert r.status_code == 200
        d = r.json()
        for k in ["obras_ativas", "custo_previsto", "custo_real",
                  "lucro_estimado", "roi", "alertas", "gastos_por_mes", "por_obra"]:
            assert k in d, f"Missing KPI key: {k}"
        assert isinstance(d["alertas"], list)
        assert isinstance(d["gastos_por_mes"], list)
        assert d["obras_ativas"] >= 2


# ---------- Filtered endpoints ----------
class TestFiltered:
    def test_fases_da_obra(self, api_client, admin_token):
        obras = api_client.get(f"{BASE_URL}/api/obras", headers=auth_headers(admin_token)).json()
        assert obras
        oid = obras[0]["id"]
        r = api_client.get(f"{BASE_URL}/api/obras/{oid}/fases", headers=auth_headers(admin_token))
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_faturas_da_obra(self, api_client, admin_token):
        obras = api_client.get(f"{BASE_URL}/api/obras", headers=auth_headers(admin_token)).json()
        oid = obras[0]["id"]
        r = api_client.get(f"{BASE_URL}/api/obras/{oid}/faturas", headers=auth_headers(admin_token))
        assert r.status_code == 200

    def test_pagamentos_da_fatura(self, api_client, admin_token):
        faturas = api_client.get(f"{BASE_URL}/api/faturas", headers=auth_headers(admin_token)).json()
        fid = faturas[0]["id"]
        r = api_client.get(f"{BASE_URL}/api/faturas/{fid}/pagamentos",
                           headers=auth_headers(admin_token))
        assert r.status_code == 200


# ---------- Lead update ----------
class TestLeadUpdate:
    def test_update_lead_state(self, api_client, admin_token):
        leads = api_client.get(f"{BASE_URL}/api/leads", headers=auth_headers(admin_token)).json()
        lid = leads[0]["id"]
        r = api_client.put(f"{BASE_URL}/api/leads/{lid}",
                           json={"estado": "em_analise"},
                           headers=auth_headers(admin_token))
        assert r.status_code == 200
        assert r.json()["estado"] == "em_analise"
