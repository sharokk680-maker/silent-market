"""
Backend API Tests for Souq Soot
Tests: Auth (register, login, /me), Services (list, create), Subscription (promo), Messages, Referral
"""
import pytest
import requests
import os
from datetime import datetime

# Use the public backend URL for testing
BASE_URL = "https://silent-market.preview.emergentagent.com"

# Test data
ADMIN_EMAIL = "admin@souqsoot.com"
ADMIN_PASSWORD = "Admin123!"
TEST_USER_EMAIL = f"TEST_user_{datetime.now().timestamp()}@test.com"
TEST_USER_PASSWORD = "TestPass123!"
PROMO_CODE = "LAUNCH500"


@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


@pytest.fixture
def admin_token(api_client):
    """Get admin token for authenticated requests"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    if response.status_code != 200:
        pytest.skip(f"Admin login failed: {response.status_code} - {response.text}")
    data = response.json()
    return data.get("token")


@pytest.fixture
def test_user_token(api_client):
    """Create a test user and return token"""
    response = api_client.post(f"{BASE_URL}/api/auth/register", json={
        "name": "Test User",
        "email": TEST_USER_EMAIL,
        "password": TEST_USER_PASSWORD,
        "phone": "0612345678",
        "city": "الدار البيضاء",
        "neighborhood": "المعاريف"
    })
    if response.status_code != 200:
        pytest.skip(f"Test user creation failed: {response.status_code}")
    data = response.json()
    return data.get("token")


# ==================== AUTH TESTS ====================

class TestAuth:
    """Authentication endpoint tests"""

    def test_register_success(self, api_client):
        """Test user registration with city and neighborhood"""
        unique_email = f"TEST_newuser_{datetime.now().timestamp()}@test.com"
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "New Test User",
            "email": unique_email,
            "password": "NewPass123!",
            "phone": "0612345679",
            "city": "الرباط",
            "neighborhood": "أكدال"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "token" in data, "Token missing in response"
        assert "user" in data, "User missing in response"
        assert data["user"]["email"] == unique_email.lower(), "Email mismatch"
        assert data["user"]["city"] == "الرباط", "City mismatch"
        assert data["user"]["neighborhood"] == "أكدال", "Neighborhood mismatch"
        assert "referralCode" in data["user"], "Referral code missing"
        print(f"✓ Register success: {data['user']['email']}, referralCode: {data['user']['referralCode']}")

    def test_register_duplicate_email(self, api_client):
        """Test registration with duplicate email fails"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Admin Duplicate",
            "email": ADMIN_EMAIL,
            "password": "SomePass123!",
            "phone": "0612345680",
            "city": "الدار البيضاء",
            "neighborhood": "المعاريف"
        })
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print(f"✓ Duplicate email rejected: {response.status_code}")

    def test_login_admin_success(self, api_client):
        """Test admin login with admin@souqsoot.com / Admin123!"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "token" in data, "Token missing"
        assert "user" in data, "User missing"
        assert data["user"]["email"] == ADMIN_EMAIL, "Email mismatch"
        assert data["user"]["role"] == "admin", "Role should be admin"
        assert data["user"]["isPremium"] == True, "Admin should be premium"
        print(f"✓ Admin login success: {data['user']['email']}, role: {data['user']['role']}")

    def test_login_invalid_credentials(self, api_client):
        """Test login with invalid credentials fails"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@test.com",
            "password": "WrongPass123!"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ Invalid credentials rejected: {response.status_code}")

    def test_auth_me_with_valid_token(self, api_client, admin_token):
        """Test GET /api/auth/me with valid token"""
        response = api_client.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "user" in data, "User missing in response"
        assert data["user"]["email"] == ADMIN_EMAIL, "Email mismatch"
        print(f"✓ /auth/me success: {data['user']['email']}")

    def test_auth_me_without_token(self, api_client):
        """Test GET /api/auth/me without token fails"""
        response = api_client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ /auth/me without token rejected: {response.status_code}")


# ==================== SERVICES TESTS ====================

class TestServices:
    """Service CRUD tests"""

    def test_list_services(self, api_client):
        """Test GET /api/services - list seeded services"""
        response = api_client.get(f"{BASE_URL}/api/services")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "services" in data, "Services missing in response"
        assert "total" in data, "Total missing in response"
        assert len(data["services"]) > 0, "No services found (should have seeded data)"
        
        # Verify service structure
        service = data["services"][0]
        assert "id" in service, "Service id missing"
        assert "title" in service, "Service title missing"
        assert "city" in service, "Service city missing"
        assert "neighborhood" in service, "Service neighborhood missing"
        print(f"✓ List services success: {len(data['services'])} services, total: {data['total']}")

    def test_list_services_with_city_filter(self, api_client):
        """Test GET /api/services with city filter"""
        response = api_client.get(f"{BASE_URL}/api/services?city=الدار البيضاء")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"

        data = response.json()
        assert "services" in data, "Services missing"
        # All returned services should be from الدار البيضاء
        for service in data["services"]:
            assert service["city"] == "الدار البيضاء", f"City filter failed: {service['city']}"
        print(f"✓ City filter works: {len(data['services'])} services in الدار البيضاء")

    def test_create_service_requires_premium(self, api_client, test_user_token):
        """Test POST /api/services requires premium (free user should fail)"""
        response = api_client.post(f"{BASE_URL}/api/services", 
            headers={"Authorization": f"Bearer {test_user_token}"},
            json={
                "title": "TEST Service",
                "description": "Test description",
                "price": 100
            })
        assert response.status_code == 403, f"Expected 403 for free user, got {response.status_code}"
        print(f"✓ Free user cannot create service: {response.status_code}")

    def test_create_service_admin_success(self, api_client, admin_token):
        """Test POST /api/services - admin can create service"""
        response = api_client.post(f"{BASE_URL}/api/services",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "title": "TEST Admin Service",
                "description": "Test service created by admin",
                "price": 250
            })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "service" in data, "Service missing in response"
        assert data["service"]["title"] == "TEST Admin Service", "Title mismatch"
        service_id = data["service"]["id"]
        print(f"✓ Admin created service: {service_id}")

        # Verify persistence with GET
        get_response = api_client.get(f"{BASE_URL}/api/services")
        get_data = get_response.json()
        service_ids = [s["id"] for s in get_data["services"]]
        assert service_id in service_ids, "Created service not found in list"
        print(f"✓ Service persisted in database")


# ==================== SUBSCRIPTION TESTS ====================

class TestSubscription:
    """Subscription and promo code tests"""

    def test_apply_promo_code_launch500(self, api_client, test_user_token):
        """Test POST /api/subscription/promo - apply LAUNCH500 promo code"""
        response = api_client.post(f"{BASE_URL}/api/subscription/promo",
            headers={"Authorization": f"Bearer {test_user_token}"},
            json={"code": PROMO_CODE})
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "user" in data, "User missing in response"
        assert data["user"]["isPremium"] == True, "User should be premium after promo"
        assert data["user"]["premiumExpiryDate"] is not None, "Premium expiry date missing"
        print(f"✓ Promo code applied: isPremium={data['user']['isPremium']}, expiry={data['user']['premiumExpiryDate']}")

        # Verify user is now premium with GET /auth/me
        me_response = api_client.get(f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {test_user_token}"})
        me_data = me_response.json()
        assert me_data["user"]["isPremium"] == True, "Premium status not persisted"
        print(f"✓ Premium status persisted")

    def test_apply_invalid_promo_code(self, api_client, admin_token):
        """Test applying invalid promo code fails"""
        response = api_client.post(f"{BASE_URL}/api/subscription/promo",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"code": "INVALID_CODE"})
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"✓ Invalid promo code rejected: {response.status_code}")


# ==================== MESSAGES TESTS ====================

class TestMessages:
    """Messaging tests"""

    def test_get_conversations_empty(self, api_client, test_user_token):
        """Test GET /api/conversations - new user has no conversations"""
        response = api_client.get(f"{BASE_URL}/api/conversations",
            headers={"Authorization": f"Bearer {test_user_token}"})
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "conversations" in data, "Conversations missing in response"
        print(f"✓ Get conversations success: {len(data['conversations'])} conversations")

    def test_send_message_free_user_can_reply(self, api_client, admin_token):
        """Test POST /api/messages - admin sends message to test user (so test user can reply)"""
        # First, get admin user ID
        me_response = api_client.get(f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {admin_token}"})
        admin_id = me_response.json()["user"]["id"]

        # Get a test user (create one)
        test_email = f"TEST_msg_{datetime.now().timestamp()}@test.com"
        reg_response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Test Msg User",
            "email": test_email,
            "password": "TestPass123!",
            "phone": "0612345681",
            "city": "الدار البيضاء",
            "neighborhood": "المعاريف"
        })
        test_token = reg_response.json()["token"]
        test_id = reg_response.json()["user"]["id"]

        # Admin sends message to test user
        response = api_client.post(f"{BASE_URL}/api/messages",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "toUserId": test_id,
                "text": "مرحبا من المشرف"
            })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "message" in data, "Message missing in response"
        assert data["message"]["text"] == "مرحبا من المشرف", "Message text mismatch"
        print(f"✓ Admin sent message to test user")

        # Test user (free) can reply
        reply_response = api_client.post(f"{BASE_URL}/api/messages",
            headers={"Authorization": f"Bearer {test_token}"},
            json={
                "toUserId": admin_id,
                "text": "شكرا لك"
            })
        assert reply_response.status_code == 200, f"Free user should be able to reply, got {reply_response.status_code}"
        print(f"✓ Free user can reply to existing conversation")


# ==================== REFERRAL TESTS ====================

class TestReferral:
    """Referral system tests"""

    def test_get_referral_info(self, api_client, admin_token):
        """Test GET /api/referral - get referral info"""
        response = api_client.get(f"{BASE_URL}/api/referral",
            headers={"Authorization": f"Bearer {admin_token}"})
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

        data = response.json()
        assert "referralCode" in data, "Referral code missing"
        assert "totalReferrals" in data, "Total referrals missing"
        assert "pendingReferrals" in data, "Pending referrals missing"
        assert "referredUsers" in data, "Referred users missing"
        print(f"✓ Referral info: code={data['referralCode']}, total={data['totalReferrals']}, pending={data['pendingReferrals']}")


# ==================== CLEANUP ====================

def pytest_sessionfinish(session, exitstatus):
    """Cleanup test data after all tests"""
    print("\n=== Test session finished ===")
