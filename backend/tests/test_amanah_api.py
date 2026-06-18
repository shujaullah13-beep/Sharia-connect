"""End-to-end backend tests for Amanah Invest API."""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://sharia-connect.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def investor_token(session):
    r = session.post(f"{API}/auth/login", json={"email": "fatima@demo.com", "password": "demo1234"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def entrepreneur_token(session):
    r = session.post(f"{API}/auth/login", json={"email": "amina@demo.com", "password": "demo1234"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


# ----- Health -----
class TestHealth:
    def test_root(self, session):
        r = session.get(f"{API}/")
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ----- Auth -----
class TestAuth:
    def test_register_new_user(self, session):
        email = f"TEST_new_{uuid.uuid4().hex[:8]}@example.com"
        r = session.post(f"{API}/auth/register", json={
            "email": email, "password": "Pass1234!", "full_name": "TEST New Entrep", "role": "entrepreneur"
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert "access_token" in body
        assert body["user"]["email"] == email.lower()
        assert body["user"]["role"] == "entrepreneur"
        # Save for later cleanup-ish - keep in module global
        pytest.new_user_token = body["access_token"]
        pytest.new_user_id = body["user"]["user_id"]

    def test_login_investor(self, investor_token):
        assert isinstance(investor_token, str) and len(investor_token) > 10

    def test_me_with_token(self, session, investor_token):
        r = session.get(f"{API}/auth/me", headers=auth(investor_token))
        assert r.status_code == 200, r.text
        assert r.json()["email"] == "fatima@demo.com"
        assert r.json()["role"] == "investor"

    def test_me_without_token_401(self, session):
        r = session.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_login_wrong_password(self, session):
        r = session.post(f"{API}/auth/login", json={"email": "fatima@demo.com", "password": "wrong"})
        assert r.status_code == 401


# ----- Projects -----
class TestProjects:
    def test_list_public(self, session):
        r = session.get(f"{API}/projects")
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list) and len(items) >= 3
        ids = {p["project_id"] for p in items}
        assert "proj_demo_001" in ids

    def test_filter_mudarabah(self, session):
        r = session.get(f"{API}/projects", params={"contract_type": "mudarabah"})
        assert r.status_code == 200
        for p in r.json():
            assert p["contract_type"] == "mudarabah"

    def test_project_detail(self, session):
        r = session.get(f"{API}/projects/proj_demo_001")
        assert r.status_code == 200
        assert r.json()["project_id"] == "proj_demo_001"
        assert r.json()["title"]

    def test_project_detail_404(self, session):
        r = session.get(f"{API}/projects/proj_does_not_exist_xyz")
        assert r.status_code == 404


# ----- Interest, Contract, Conversation, Stripe flow -----
class TestFullFlow:
    def test_express_interest_as_investor(self, session, investor_token):
        # Use a project owned by amina (proj_demo_001). Allow duplicate 409 since seeded once.
        r = session.post(
            f"{API}/projects/proj_demo_001/interest",
            json={"project_id": "proj_demo_001", "message": "TEST interested", "proposed_amount": 5000.0},
            headers=auth(investor_token),
        )
        assert r.status_code in (200, 409), r.text
        if r.status_code == 200:
            body = r.json()
            assert body["project_id"] == "proj_demo_001"
            assert body["status"] == "pending"

    def test_interests_received_for_entrepreneur(self, session, entrepreneur_token):
        r = session.get(f"{API}/interests/received", headers=auth(entrepreneur_token))
        assert r.status_code == 200, r.text
        items = r.json()
        assert isinstance(items, list) and len(items) >= 1
        match = [i for i in items if i["project_id"] == "proj_demo_001"]
        assert match, f"No interest for proj_demo_001 found: {items}"
        pytest.investor_id_from_interest = match[0]["investor_id"]

    def test_create_contract(self, session, entrepreneur_token):
        investor_id = getattr(pytest, "investor_id_from_interest", "user_demo_inv1")
        r = session.post(
            f"{API}/contracts",
            json={
                "project_id": "proj_demo_001",
                "investor_id": investor_id,
                "contract_type": "musharakah",
                "amount": 5000.0,
                "profit_share_pct": 30.0,
                "repayment_period_months": 24,
                "terms": "TEST terms",
            },
            headers=auth(entrepreneur_token),
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["status"] == "proposed"
        assert body["amount"] == 5000.0
        pytest.contract_id = body["contract_id"]

    def test_update_contract_active(self, session, entrepreneur_token):
        cid = pytest.contract_id
        r = session.put(f"{API}/contracts/{cid}/status",
                        json={"status": "active"},
                        headers=auth(entrepreneur_token))
        assert r.status_code == 200, r.text
        # verify
        r2 = session.get(f"{API}/contracts/{cid}", headers=auth(entrepreneur_token))
        assert r2.status_code == 200
        assert r2.json()["status"] == "active"

    def test_conversation_flow(self, session, investor_token, entrepreneur_token):
        # Investor starts conversation with entrepreneur
        r = session.post(f"{API}/conversations", json={
            "other_user_id": "user_demo_ent1",
            "project_id": "proj_demo_001",
        }, headers=auth(investor_token))
        assert r.status_code == 200, r.text
        conv = r.json()
        assert "conversation_id" in conv
        cid = conv["conversation_id"]

        # Send message
        r2 = session.post(f"{API}/conversations/{cid}/messages",
                          json={"body": "TEST hello from investor"},
                          headers=auth(investor_token))
        assert r2.status_code == 200, r2.text
        assert r2.json()["body"] == "TEST hello from investor"

        # Get messages as entrepreneur
        r3 = session.get(f"{API}/conversations/{cid}/messages", headers=auth(entrepreneur_token))
        assert r3.status_code == 200
        msgs = r3.json()
        assert any(m["body"] == "TEST hello from investor" for m in msgs)

    def test_stripe_checkout_and_status(self, session, entrepreneur_token):
        cid = pytest.contract_id
        r = session.post(f"{API}/payments/checkout", json={
            "contract_id": cid,
            "amount": 100.0,
            "kind": "disbursement",
            "origin_url": BASE_URL,
        }, headers=auth(entrepreneur_token))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("url", "").startswith("http")
        assert "session_id" in body and body["session_id"]
        sid = body["session_id"]

        # Wait a moment then poll status
        time.sleep(2)
        r2 = session.get(f"{API}/payments/status/{sid}", headers=auth(entrepreneur_token))
        assert r2.status_code == 200, r2.text
        st = r2.json()
        assert st["session_id"] == sid
        assert st["contract_id"] == cid
        assert "payment_status" in st
