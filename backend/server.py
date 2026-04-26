from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone, timedelta
import os
import logging
import secrets
import string
import bcrypt
import jwt
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'souq_soot')]

JWT_SECRET = os.environ.get('JWT_SECRET', 'fallback_secret')
JWT_ALGORITHM = "HS256"

app = FastAPI(title="Silent Market API")
api_router = APIRouter(prefix="/api")


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


# ==================== HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id, "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def gen_referral() -> str:
    chars = string.ascii_uppercase + string.digits
    return "SS" + "".join(secrets.choice(chars) for _ in range(6))


def serialize_user(u: dict) -> dict:
    expiry = u.get("premiumExpiryDate")
    created = u.get("createdAt")
    return {
        "id": str(u["_id"]),
        "name": u.get("name", ""),
        "email": u.get("email", ""),
        "phone": u.get("phone", ""),
        "city": u.get("city", ""),
        "neighborhood": u.get("neighborhood", ""),
        "isPremium": u.get("isPremium", False),
        "premiumExpiryDate": expiry.isoformat() if isinstance(expiry, datetime) else expiry,
        "referralCode": u.get("referralCode", ""),
        "profileImage": u.get("profileImage", ""),
        "role": u.get("role", "user"),
        "createdAt": created.isoformat() if isinstance(created, datetime) else created,
    }


def serialize_service(s: dict) -> dict:
    created = s.get("createdAt")
    return {
        "id": str(s["_id"]),
        "userId": s.get("userId", ""),
        "userName": s.get("userName", ""),
        "title": s.get("title", ""),
        "description": s.get("description", ""),
        "price": s.get("price"),
        "image": s.get("image", ""),
        "city": s.get("city", ""),
        "neighborhood": s.get("neighborhood", ""),
        "createdAt": created.isoformat() if isinstance(created, datetime) else created,
        "status": s.get("status", "active"),
        "isPremiumUser": s.get("isPremiumUser", False),
    }


def make_aware(dt):
    """Ensure datetime is timezone-aware UTC."""
    if dt is None:
        return None
    if not isinstance(dt, datetime):
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def is_premium_expired(user: dict) -> bool:
    """Check if premium has expired."""
    if not user.get("isPremium"):
        return False
    expiry = make_aware(user.get("premiumExpiryDate"))
    if expiry is None:
        return False
    return expiry < datetime.now(timezone.utc)


async def get_current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else None
    if not token:
        raise HTTPException(status_code=401, detail="غير مصرح")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="رمز غير صالح")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="المستخدم غير موجود")
        if is_premium_expired(user):
            await db.users.update_one({"_id": user["_id"]}, {"$set": {"isPremium": False}})
            user["isPremium"] = False
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="انتهت صلاحية الرمز")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="رمز غير صالح")


# ==================== MODELS ====================

class RegisterReq(BaseModel):
    name: str
    email: str
    password: str
    phone: str = ""
    city: str
    neighborhood: str
    referralCode: str = ""


class LoginReq(BaseModel):
    email: str
    password: str


class ServiceCreateReq(BaseModel):
    title: str
    description: str
    price: Optional[float] = None
    image: Optional[str] = None


class MessageReq(BaseModel):
    toUserId: str
    text: str


class ProfileReq(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    neighborhood: Optional[str] = None
    profileImage: Optional[str] = None


class PromoReq(BaseModel):
    code: str


class SubReq(BaseModel):
    plan: str


class RatingReq(BaseModel):
    toUserId: str
    serviceId: str
    stars: int  # 1-5
    comment: str = ""


class EmergencyReq(BaseModel):
    serviceType: str  # "كهربائي" / "سباك" / "قفال" / "أخرى"
    description: str = ""


class GratitudeReq(BaseModel):
    toUserId: str
    serviceId: str = ""
    tipAmount: float = 0
    badges: list = []
    comment: str = ""


class HelpRequestReq(BaseModel):
    title: str
    description: str
    pointsRequired: int = 0


VALID_BADGES = ["محترم", "سريع", "بشوش", "متقن", "ملتزم", "أمين", "نظيف", "متواصل"]


class CheckoutReq(BaseModel):
    plan: str  # "monthly" or "annual"
    originUrl: str


# ==================== SUBSCRIPTION PLANS (FIXED ON BACKEND) ====================
SUBSCRIPTION_PLANS = {
    "monthly": {"name": "اشتراك شهري", "amount": 9.99, "currency": "mad", "days": 30},
    "annual": {"name": "اشتراك سنوي", "amount": 49.00, "currency": "mad", "days": 365},
}


# ==================== STRIPE PAYMENT ENDPOINTS ====================

@api_router.post("/payments/checkout")
async def create_checkout(req: CheckoutReq, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    if req.plan not in SUBSCRIPTION_PLANS:
        raise HTTPException(status_code=400, detail="خطة غير صالحة")

    plan = SUBSCRIPTION_PLANS[req.plan]
    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    if not stripe_api_key:
        raise HTTPException(status_code=500, detail="Stripe غير مُعد")

    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)

    origin = req.originUrl.rstrip("/")
    success_url = f"{origin}/payment-success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/subscription"

    metadata = {
        "user_id": uid,
        "user_email": user.get("email", ""),
        "plan": req.plan,
        "plan_name": plan["name"],
        "days": str(plan["days"]),
    }

    checkout_req = CheckoutSessionRequest(
        amount=float(plan["amount"]),
        currency=plan["currency"],
        success_url=success_url,
        cancel_url=cancel_url,
        metadata=metadata,
    )

    session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_req)

    # Create payment transaction record
    await db.payment_transactions.insert_one({
        "session_id": session.session_id,
        "user_id": uid,
        "user_email": user.get("email", ""),
        "plan": req.plan,
        "amount": plan["amount"],
        "currency": plan["currency"],
        "days": plan["days"],
        "payment_status": "initiated",
        "status": "pending",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
    })

    return {"url": session.url, "session_id": session.session_id}


@api_router.get("/payments/status/{session_id}")
async def check_payment_status(session_id: str, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    # Find the transaction
    txn = await db.payment_transactions.find_one({"session_id": session_id, "user_id": uid})
    if not txn:
        raise HTTPException(status_code=404, detail="معاملة غير موجودة")

    # If already processed, return cached status
    if txn.get("payment_status") == "paid":
        return {"status": "complete", "payment_status": "paid", "message": "تم الدفع بنجاح"}

    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)

    try:
        status: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
    except Exception as e:
        logger.error(f"Stripe status check failed: {e}")
        return {"status": txn.get("status", "pending"), "payment_status": txn.get("payment_status", "initiated")}

    # Update transaction
    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {"payment_status": status.payment_status, "status": status.status, "updated_at": datetime.now(timezone.utc)}}
    )

    # If paid, activate premium (only if not already activated for this session)
    if status.payment_status == "paid" and txn.get("payment_status") != "paid":
        days = txn.get("days", 30)
        exp = datetime.now(timezone.utc) + timedelta(days=days)
        current_expiry = make_aware(user.get("premiumExpiryDate"))
        if current_expiry and current_expiry > datetime.now(timezone.utc):
            exp = current_expiry + timedelta(days=days)

        await db.users.update_one({"_id": user["_id"]}, {"$set": {"isPremium": True, "premiumExpiryDate": exp}})
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"premium_activated": True, "updated_at": datetime.now(timezone.utc)}}
        )

    return {
        "status": status.status,
        "payment_status": status.payment_status,
        "message": "تم الدفع بنجاح" if status.payment_status == "paid" else "جاري المعالجة",
    }


@app.post("/api/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature", "")

    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)

    try:
        webhook_response = await stripe_checkout.handle_webhook(body, sig)
        logger.info(f"Webhook event: {webhook_response.event_type}, session: {webhook_response.session_id}")

        if webhook_response.payment_status == "paid":
            txn = await db.payment_transactions.find_one({"session_id": webhook_response.session_id})
            if txn and txn.get("payment_status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": webhook_response.session_id},
                    {"$set": {"payment_status": "paid", "status": "complete", "updated_at": datetime.now(timezone.utc)}}
                )
                # Activate premium
                days = txn.get("days", 30)
                user = await db.users.find_one({"_id": ObjectId(txn["user_id"])})
                if user:
                    exp = datetime.now(timezone.utc) + timedelta(days=days)
                    current_expiry = make_aware(user.get("premiumExpiryDate"))
                    if current_expiry and current_expiry > datetime.now(timezone.utc):
                        exp = current_expiry + timedelta(days=days)
                    await db.users.update_one({"_id": user["_id"]}, {"$set": {"isPremium": True, "premiumExpiryDate": exp}})

        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"status": "error"}

@api_router.post("/auth/register")
async def register(req: RegisterReq):
    email = req.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="البريد الإلكتروني مسجل بالفعل")

    ref = gen_referral()
    while await db.users.find_one({"referralCode": ref}):
        ref = gen_referral()

    doc = {
        "name": req.name, "email": email,
        "password_hash": hash_password(req.password),
        "phone": req.phone, "city": req.city, "neighborhood": req.neighborhood,
        "isPremium": False, "premiumExpiryDate": None,
        "referralCode": ref, "profileImage": "", "role": "user",
        "createdAt": datetime.now(timezone.utc),
    }
    result = await db.users.insert_one(doc)
    uid = str(result.inserted_id)
    doc["_id"] = result.inserted_id

    if req.referralCode:
        referrer = await db.users.find_one({"referralCode": req.referralCode.upper().strip()})
        if referrer:
            await db.referrals.insert_one({
                "referrerUserId": str(referrer["_id"]),
                "referredUserId": uid,
                "date": datetime.now(timezone.utc),
                "isRewarded": False,
            })
            count = await db.referrals.count_documents({"referrerUserId": str(referrer["_id"]), "isRewarded": False})
            if count >= 3:
                exp = datetime.now(timezone.utc) + timedelta(days=30)
                referrer_expiry = make_aware(referrer.get("premiumExpiryDate"))
                if referrer_expiry and referrer_expiry > datetime.now(timezone.utc):
                    exp = referrer_expiry + timedelta(days=30)
                await db.users.update_one({"_id": referrer["_id"]}, {"$set": {"isPremium": True, "premiumExpiryDate": exp}})
                await db.referrals.update_many({"referrerUserId": str(referrer["_id"]), "isRewarded": False}, {"$set": {"isRewarded": True}})
                new_exp = datetime.now(timezone.utc) + timedelta(days=30)
                await db.users.update_one({"_id": result.inserted_id}, {"$set": {"isPremium": True, "premiumExpiryDate": new_exp}})
                doc["isPremium"] = True
                doc["premiumExpiryDate"] = new_exp

    return {"token": create_token(uid, email), "user": serialize_user(doc)}


@api_router.post("/auth/login")
async def login(req: LoginReq):
    email = req.email.lower().strip()
    attempt = await db.login_attempts.find_one({"identifier": email})
    if attempt and isinstance(attempt.get("locked_until"), datetime) and attempt["locked_until"] > datetime.now(timezone.utc):
        raise HTTPException(status_code=429, detail="تم تجاوز عدد المحاولات. حاول بعد 15 دقيقة")

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user["password_hash"]):
        if attempt:
            n = attempt.get("attempts", 0) + 1
            upd = {"attempts": n, "last_attempt": datetime.now(timezone.utc)}
            if n >= 5:
                upd["locked_until"] = datetime.now(timezone.utc) + timedelta(minutes=15)
            await db.login_attempts.update_one({"identifier": email}, {"$set": upd})
        else:
            await db.login_attempts.insert_one({"identifier": email, "attempts": 1, "last_attempt": datetime.now(timezone.utc)})
        raise HTTPException(status_code=401, detail="بريد إلكتروني أو كلمة مرور غير صحيحة")

    await db.login_attempts.delete_many({"identifier": email})

    if is_premium_expired(user):
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"isPremium": False}})
        user["isPremium"] = False

    return {"token": create_token(str(user["_id"]), email), "user": serialize_user(user)}


@api_router.get("/auth/me")
async def me(request: Request):
    user = await get_current_user(request)
    return {"user": serialize_user(user)}


@api_router.post("/auth/logout")
async def logout():
    return {"message": "تم تسجيل الخروج"}


# ==================== SERVICES ====================

@api_router.get("/services")
async def list_services(request: Request, city: str = "", neighborhood: str = "", mine: str = "", page: int = 1, limit: int = 20):
    query = {"status": "active"}
    if mine == "true":
        user = await get_current_user(request)
        query = {"userId": str(user["_id"])}
    if city:
        query["city"] = city
    if neighborhood:
        query["neighborhood"] = neighborhood

    skip = (page - 1) * limit
    services = await db.services.find(query).sort([("isPremiumUser", -1), ("createdAt", -1)]).skip(skip).limit(limit).to_list(limit)
    total = await db.services.count_documents(query)

    return {"services": [serialize_service(s) for s in services], "total": total, "page": page}


@api_router.post("/services")
async def create_service(req: ServiceCreateReq, request: Request):
    user = await get_current_user(request)

    doc = {
        "userId": str(user["_id"]), "userName": user.get("name", ""),
        "title": req.title, "description": req.description,
        "price": req.price, "image": req.image or "",
        "city": user.get("city", ""), "neighborhood": user.get("neighborhood", ""),
        "createdAt": datetime.now(timezone.utc),
        "status": "active", "isPremiumUser": user.get("isPremium", False),
    }
    result = await db.services.insert_one(doc)
    doc["_id"] = result.inserted_id
    return {"service": serialize_service(doc)}


@api_router.delete("/services/{service_id}")
async def delete_service(service_id: str, request: Request):
    user = await get_current_user(request)
    try:
        service = await db.services.find_one({"_id": ObjectId(service_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="خدمة غير موجودة")
    if not service:
        raise HTTPException(status_code=404, detail="خدمة غير موجودة")
    if service["userId"] != str(user["_id"]) and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="غير مصرح بحذف هذه الخدمة")
    await db.services.delete_one({"_id": ObjectId(service_id)})
    return {"message": "تم حذف الخدمة"}


# ==================== MESSAGES ====================

@api_router.get("/conversations")
async def conversations(request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    pipeline = [
        {"$match": {"$or": [{"fromUserId": uid}, {"toUserId": uid}]}},
        {"$sort": {"timestamp": -1}},
        {"$group": {
            "_id": {"$cond": [{"$eq": ["$fromUserId", uid]}, "$toUserId", "$fromUserId"]},
            "lastMessage": {"$first": "$text"},
            "lastTimestamp": {"$first": "$timestamp"},
            "unreadCount": {"$sum": {"$cond": [{"$and": [{"$eq": ["$toUserId", uid]}, {"$eq": ["$isRead", False]}]}, 1, 0]}},
        }},
    ]
    convs = await db.messages.aggregate(pipeline).to_list(100)

    # Batch fetch all partner users to avoid N+1 queries
    partner_ids = []
    for c in convs:
        try:
            partner_ids.append(ObjectId(c["_id"]))
        except Exception:
            pass
    partners = await db.users.find({"_id": {"$in": partner_ids}}).to_list(100) if partner_ids else []
    partner_map = {str(u["_id"]): u for u in partners}

    result = []
    for c in convs:
        partner = partner_map.get(c["_id"])
        if partner:
            ts = c.get("lastTimestamp")
            result.append({
                "userId": c["_id"],
                "userName": partner.get("name", ""),
                "profileImage": partner.get("profileImage", ""),
                "lastMessage": c.get("lastMessage", ""),
                "lastTimestamp": ts.isoformat() if isinstance(ts, datetime) else ts,
                "unreadCount": c.get("unreadCount", 0),
            })

    result.sort(key=lambda x: x.get("lastTimestamp") or "", reverse=True)
    return {"conversations": result}


@api_router.get("/messages/{partner_id}")
async def get_messages(partner_id: str, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    msgs = await db.messages.find({
        "$or": [
            {"fromUserId": uid, "toUserId": partner_id},
            {"fromUserId": partner_id, "toUserId": uid},
        ]
    }).sort("timestamp", 1).to_list(200)

    await db.messages.update_many(
        {"fromUserId": partner_id, "toUserId": uid, "isRead": False},
        {"$set": {"isRead": True}}
    )

    result = []
    for m in msgs:
        ts = m.get("timestamp")
        result.append({
            "id": str(m["_id"]),
            "fromUserId": m["fromUserId"], "toUserId": m["toUserId"],
            "text": m["text"],
            "timestamp": ts.isoformat() if isinstance(ts, datetime) else ts,
            "isRead": m.get("isRead", False),
        })
    return {"messages": result}


@api_router.post("/messages")
async def send_message(req: MessageReq, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    if not user.get("isPremium") and user.get("role") != "admin":
        # App is free - all users can message. Keep check commented for reference.
        pass

    doc = {
        "fromUserId": uid, "toUserId": req.toUserId,
        "text": req.text,
        "timestamp": datetime.now(timezone.utc),
        "isRead": False,
    }
    result = await db.messages.insert_one(doc)

    return {"message": {
        "id": str(result.inserted_id),
        "fromUserId": uid, "toUserId": req.toUserId,
        "text": req.text,
        "timestamp": doc["timestamp"].isoformat(),
        "isRead": False,
    }}


# ==================== PROFILE ====================

@api_router.get("/profile/{user_id}")
async def get_profile(user_id: str):
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="معرف غير صالح")
    if not user:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    return {"user": serialize_user(user)}


@api_router.put("/profile")
async def update_profile(req: ProfileReq, request: Request):
    user = await get_current_user(request)
    upd = {}
    if req.name is not None:
        upd["name"] = req.name
    if req.phone is not None:
        upd["phone"] = req.phone
    if req.city is not None:
        upd["city"] = req.city
    if req.neighborhood is not None:
        upd["neighborhood"] = req.neighborhood
    if req.profileImage is not None:
        upd["profileImage"] = req.profileImage

    if upd:
        await db.users.update_one({"_id": user["_id"]}, {"$set": upd})
    updated = await db.users.find_one({"_id": user["_id"]})
    return {"user": serialize_user(updated)}


# ==================== SUBSCRIPTIONS ====================

@api_router.post("/subscription/activate")
async def activate_sub(req: SubReq, request: Request):
    user = await get_current_user(request)
    days = 30 if req.plan == "monthly" else 365 if req.plan == "annual" else 0
    if not days:
        raise HTTPException(status_code=400, detail="خطة غير صالحة")

    exp = datetime.now(timezone.utc) + timedelta(days=days)
    current_expiry = make_aware(user.get("premiumExpiryDate"))
    if current_expiry and current_expiry > datetime.now(timezone.utc):
        exp = current_expiry + timedelta(days=days)

    await db.users.update_one({"_id": user["_id"]}, {"$set": {"isPremium": True, "premiumExpiryDate": exp}})
    updated = await db.users.find_one({"_id": user["_id"]})
    return {"user": serialize_user(updated), "message": "تم تفعيل الاشتراك بنجاح"}


@api_router.post("/subscription/promo")
async def apply_promo(req: PromoReq, request: Request):
    user = await get_current_user(request)
    code = req.code.upper().strip()

    promo = await db.promo_codes.find_one({"code": code, "isActive": True})
    if not promo:
        raise HTTPException(status_code=404, detail="كود غير صالح")
    if promo.get("maxUses") and promo.get("usedCount", 0) >= promo["maxUses"]:
        raise HTTPException(status_code=400, detail="تم استنفاد هذا الكود")

    used = await db.promo_usage.find_one({"userId": str(user["_id"]), "code": code})
    if used:
        raise HTTPException(status_code=400, detail="لقد استخدمت هذا الكود من قبل")

    days = promo.get("premiumDays", 30)
    exp = datetime.now(timezone.utc) + timedelta(days=days)
    current_expiry = make_aware(user.get("premiumExpiryDate"))
    if current_expiry and current_expiry > datetime.now(timezone.utc):
        exp = current_expiry + timedelta(days=days)

    await db.users.update_one({"_id": user["_id"]}, {"$set": {"isPremium": True, "premiumExpiryDate": exp}})
    await db.promo_codes.update_one({"_id": promo["_id"]}, {"$inc": {"usedCount": 1}})
    await db.promo_usage.insert_one({"userId": str(user["_id"]), "code": code, "date": datetime.now(timezone.utc)})

    updated = await db.users.find_one({"_id": user["_id"]})
    return {"user": serialize_user(updated), "message": f"تم تفعيل الكود! حصلت على {days} يوم Premium"}


# ==================== REFERRALS ====================

# ==================== RATINGS ====================

@api_router.post("/ratings")
async def create_rating(req: RatingReq, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    if uid == req.toUserId:
        raise HTTPException(status_code=400, detail="لا يمكنك تقييم نفسك")
    if req.stars < 1 or req.stars > 5:
        raise HTTPException(status_code=400, detail="التقييم يجب أن يكون بين 1 و 5")

    existing = await db.ratings.find_one({"fromUserId": uid, "serviceId": req.serviceId})
    if existing:
        raise HTTPException(status_code=400, detail="لقد قيّمت هذه الخدمة بالفعل")

    doc = {
        "fromUserId": uid, "toUserId": req.toUserId,
        "serviceId": req.serviceId,
        "stars": req.stars, "comment": req.comment,
        "fromUserName": user.get("name", ""),
        "createdAt": datetime.now(timezone.utc),
    }
    await db.ratings.insert_one(doc)

    # Update user average rating
    pipeline = [
        {"$match": {"toUserId": req.toUserId}},
        {"$group": {"_id": None, "avg": {"$avg": "$stars"}, "count": {"$sum": 1}}},
    ]
    stats = await db.ratings.aggregate(pipeline).to_list(1)
    if stats:
        avg = round(stats[0]["avg"], 1)
        count = stats[0]["count"]
        level = "bronze"
        if count >= 50 and avg >= 4.5:
            level = "diamond"
        elif count >= 25 and avg >= 4.0:
            level = "gold"
        elif count >= 10 and avg >= 3.5:
            level = "silver"
        await db.users.update_one(
            {"_id": ObjectId(req.toUserId)},
            {"$set": {"rating": avg, "totalRatings": count, "workerLevel": level}}
        )

    return {"message": "تم التقييم بنجاح", "stars": req.stars}


@api_router.get("/ratings/{user_id}")
async def get_ratings(user_id: str, page: int = 1, limit: int = 20):
    skip = (page - 1) * limit
    ratings = await db.ratings.find({"toUserId": user_id}).sort("createdAt", -1).skip(skip).limit(limit).to_list(limit)
    total = await db.ratings.count_documents({"toUserId": user_id})

    result = []
    for r in ratings:
        created = r.get("createdAt")
        result.append({
            "id": str(r["_id"]),
            "fromUserId": r.get("fromUserId", ""),
            "fromUserName": r.get("fromUserName", ""),
            "stars": r.get("stars", 0),
            "comment": r.get("comment", ""),
            "createdAt": created.isoformat() if isinstance(created, datetime) else created,
        })

    pipeline = [
        {"$match": {"toUserId": user_id}},
        {"$group": {"_id": None, "avg": {"$avg": "$stars"}, "count": {"$sum": 1}}},
    ]
    stats = await db.ratings.aggregate(pipeline).to_list(1)
    avg = round(stats[0]["avg"], 1) if stats else 0
    count = stats[0]["count"] if stats else 0

    return {"ratings": result, "total": total, "average": avg, "count": count}


# ==================== EMERGENCY ====================

@api_router.post("/emergency")
async def create_emergency(req: EmergencyReq, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    active = await db.emergency_requests.find_one({"userId": uid, "status": "pending"})
    if active:
        raise HTTPException(status_code=400, detail="لديك طلب طوارئ نشط بالفعل")

    doc = {
        "userId": uid, "userName": user.get("name", ""),
        "serviceType": req.serviceType,
        "description": req.description,
        "city": user.get("city", ""), "neighborhood": user.get("neighborhood", ""),
        "status": "pending", "acceptedBy": None, "acceptedByName": None,
        "createdAt": datetime.now(timezone.utc),
        "expiresAt": datetime.now(timezone.utc) + timedelta(hours=2),
    }
    result = await db.emergency_requests.insert_one(doc)
    doc["_id"] = result.inserted_id

    return {"emergency": {
        "id": str(result.inserted_id),
        "serviceType": doc["serviceType"], "description": doc["description"],
        "city": doc["city"], "neighborhood": doc["neighborhood"],
        "status": "pending", "createdAt": doc["createdAt"].isoformat(),
    }}


@api_router.get("/emergency")
async def list_emergencies(request: Request, city: str = "", status: str = "pending"):
    user = await get_current_user(request)
    query = {"status": status}
    if city:
        query["city"] = city
    else:
        query["city"] = user.get("city", "")

    emergencies = await db.emergency_requests.find(query).sort("createdAt", -1).to_list(20)
    result = []
    for e in emergencies:
        created = e.get("createdAt")
        result.append({
            "id": str(e["_id"]),
            "userId": e.get("userId", ""), "userName": e.get("userName", ""),
            "serviceType": e.get("serviceType", ""),
            "description": e.get("description", ""),
            "city": e.get("city", ""), "neighborhood": e.get("neighborhood", ""),
            "status": e.get("status", ""),
            "acceptedBy": e.get("acceptedBy"), "acceptedByName": e.get("acceptedByName"),
            "createdAt": created.isoformat() if isinstance(created, datetime) else created,
        })
    return {"emergencies": result}


@api_router.post("/emergency/{emergency_id}/accept")
async def accept_emergency(emergency_id: str, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    try:
        emg = await db.emergency_requests.find_one({"_id": ObjectId(emergency_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="طلب غير موجود")
    if not emg:
        raise HTTPException(status_code=404, detail="طلب غير موجود")
    if emg["status"] != "pending":
        raise HTTPException(status_code=400, detail="تم قبول هذا الطلب بالفعل")
    if emg["userId"] == uid:
        raise HTTPException(status_code=400, detail="لا يمكنك قبول طلبك الخاص")

    await db.emergency_requests.update_one(
        {"_id": ObjectId(emergency_id)},
        {"$set": {"status": "accepted", "acceptedBy": uid, "acceptedByName": user.get("name", "")}}
    )
    return {"message": "تم قبول طلب الطوارئ", "acceptedBy": uid}


@api_router.post("/emergency/{emergency_id}/complete")
async def complete_emergency(emergency_id: str, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    try:
        emg = await db.emergency_requests.find_one({"_id": ObjectId(emergency_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="طلب غير موجود")
    if not emg:
        raise HTTPException(status_code=404, detail="طلب غير موجود")
    if emg["userId"] != uid and emg.get("acceptedBy") != uid:
        raise HTTPException(status_code=403, detail="غير مصرح")

    await db.emergency_requests.update_one(
        {"_id": ObjectId(emergency_id)},
        {"$set": {"status": "completed"}}
    )
    return {"message": "تم إتمام الخدمة الطارئة"}


# ==================== REFERRALS (original) ====================

# ==================== LEADERBOARD ====================

@api_router.get("/leaderboard")
async def get_leaderboard(city: str = ""):
    query = {}
    if city:
        query["city"] = city

    # Top workers by rating
    top_workers = await db.users.find(
        {**query, "totalRatings": {"$gt": 0}},
        {"_id": 1, "name": 1, "city": 1, "neighborhood": 1, "rating": 1, "totalRatings": 1, "workerLevel": 1}
    ).sort([("rating", -1), ("totalRatings", -1)]).limit(10).to_list(10)

    workers = []
    for w in top_workers:
        workers.append({
            "id": str(w["_id"]),
            "name": w.get("name", ""),
            "city": w.get("city", ""),
            "neighborhood": w.get("neighborhood", ""),
            "rating": w.get("rating", 0),
            "totalRatings": w.get("totalRatings", 0),
            "workerLevel": w.get("workerLevel", "bronze"),
        })

    # Top active users (most services posted this week)
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    pipeline = [
        {"$match": {"createdAt": {"$gte": week_ago}}},
        {"$group": {"_id": "$userId", "count": {"$sum": 1}, "userName": {"$first": "$userName"}}},
        {"$sort": {"count": -1}},
        {"$limit": 5},
    ]
    top_active = await db.services.aggregate(pipeline).to_list(5)
    active = [{"userId": a["_id"], "userName": a.get("userName", ""), "servicesCount": a["count"]} for a in top_active]

    return {"topWorkers": workers, "topActive": active}


# ==================== GRATITUDE (TIPS + BADGES) ====================

@api_router.post("/gratitude")
async def send_gratitude(req: GratitudeReq, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])
    if uid == req.toUserId:
        raise HTTPException(status_code=400, detail="لا يمكنك شكر نفسك")

    valid_badges = [b for b in req.badges if b in VALID_BADGES]

    doc = {
        "fromUserId": uid, "fromUserName": user.get("name", ""),
        "toUserId": req.toUserId, "serviceId": req.serviceId,
        "tipAmount": max(0, req.tipAmount), "tipStatus": "paid" if req.tipAmount > 0 else "none",
        "badges": valid_badges, "comment": req.comment,
        "createdAt": datetime.now(timezone.utc),
    }
    await db.gratitude.insert_one(doc)

    # Update worker badges count
    for badge in valid_badges:
        await db.worker_badges.update_one(
            {"workerId": req.toUserId, "badge": badge},
            {"$inc": {"count": 1}, "$set": {"lastReceived": datetime.now(timezone.utc)}},
            upsert=True
        )

    # Give gratitude points to the giver (for being grateful)
    if valid_badges or req.tipAmount > 0:
        points = len(valid_badges) + (2 if req.tipAmount > 0 else 0)
        await db.gratitude_points.update_one(
            {"userId": uid},
            {"$inc": {"balance": points, "totalEarned": points}, "$set": {"lastUpdated": datetime.now(timezone.utc)}},
            upsert=True
        )
        await db.gratitude_transactions.insert_one({
            "userId": uid, "amount": points, "type": "earn",
            "reason": "شكر عامل", "relatedUserId": req.toUserId,
            "createdAt": datetime.now(timezone.utc),
        })

    return {"message": "شكراً لك! تم إرسال الامتنان", "badges": valid_badges, "tipAmount": req.tipAmount}


@api_router.get("/gratitude/worker/{worker_id}")
async def get_worker_badges(worker_id: str):
    badges = await db.worker_badges.find({"workerId": worker_id}).to_list(20)
    result = []
    for b in badges:
        result.append({"badge": b.get("badge", ""), "count": b.get("count", 0)})
    result.sort(key=lambda x: x["count"], reverse=True)

    tips = await db.gratitude.aggregate([
        {"$match": {"toUserId": worker_id, "tipAmount": {"$gt": 0}}},
        {"$group": {"_id": None, "total": {"$sum": "$tipAmount"}, "count": {"$sum": 1}}},
    ]).to_list(1)
    tip_total = tips[0]["total"] if tips else 0
    tip_count = tips[0]["count"] if tips else 0

    return {"badges": result, "tipTotal": tip_total, "tipCount": tip_count}


# ==================== GRATITUDE POINTS ====================

@api_router.get("/points")
async def get_my_points(request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])
    points = await db.gratitude_points.find_one({"userId": uid})
    if not points:
        return {"balance": 0, "totalEarned": 0, "totalSpent": 0}
    return {"balance": points.get("balance", 0), "totalEarned": points.get("totalEarned", 0), "totalSpent": points.get("totalSpent", 0)}


@api_router.get("/points/history")
async def get_points_history(request: Request, page: int = 1, limit: int = 20):
    user = await get_current_user(request)
    uid = str(user["_id"])
    skip = (page - 1) * limit
    txns = await db.gratitude_transactions.find({"userId": uid}).sort("createdAt", -1).skip(skip).limit(limit).to_list(limit)
    result = []
    for t in txns:
        created = t.get("createdAt")
        result.append({
            "id": str(t["_id"]),
            "amount": t.get("amount", 0), "type": t.get("type", ""),
            "reason": t.get("reason", ""),
            "createdAt": created.isoformat() if isinstance(created, datetime) else created,
        })
    return {"transactions": result}


@api_router.post("/points/give")
async def give_points(request: Request, toUserId: str = "", amount: int = 0, reason: str = ""):
    user = await get_current_user(request)
    uid = str(user["_id"])

    body = await request.json()
    to_uid = body.get("toUserId", "")
    amt = body.get("amount", 0)
    rsn = body.get("reason", "مساعدة جار")

    if amt <= 0:
        raise HTTPException(status_code=400, detail="المبلغ يجب أن يكون أكبر من صفر")

    my_points = await db.gratitude_points.find_one({"userId": uid})
    balance = my_points.get("balance", 0) if my_points else 0
    if balance < amt:
        raise HTTPException(status_code=400, detail="رصيد النقاط غير كافٍ")

    # Deduct from giver
    await db.gratitude_points.update_one(
        {"userId": uid},
        {"$inc": {"balance": -amt, "totalSpent": amt}, "$set": {"lastUpdated": datetime.now(timezone.utc)}}
    )
    await db.gratitude_transactions.insert_one({
        "userId": uid, "amount": -amt, "type": "spend",
        "reason": rsn, "relatedUserId": to_uid,
        "createdAt": datetime.now(timezone.utc),
    })

    # Add to receiver
    if to_uid:
        await db.gratitude_points.update_one(
            {"userId": to_uid},
            {"$inc": {"balance": amt, "totalEarned": amt}, "$set": {"lastUpdated": datetime.now(timezone.utc)}},
            upsert=True
        )
        await db.gratitude_transactions.insert_one({
            "userId": to_uid, "amount": amt, "type": "earn",
            "reason": rsn, "relatedUserId": uid,
            "createdAt": datetime.now(timezone.utc),
        })

    return {"message": f"تم إرسال {amt} نقطة امتنان", "newBalance": balance - amt}


# ==================== HELP REQUESTS ====================

@api_router.post("/help-requests")
async def create_help_request(req: HelpRequestReq, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    doc = {
        "userId": uid, "userName": user.get("name", ""),
        "title": req.title, "description": req.description,
        "pointsRequired": req.pointsRequired,
        "city": user.get("city", ""), "neighborhood": user.get("neighborhood", ""),
        "status": "pending", "acceptedBy": None, "acceptedByName": None,
        "createdAt": datetime.now(timezone.utc),
    }
    result = await db.help_requests.insert_one(doc)

    return {"helpRequest": {
        "id": str(result.inserted_id), "title": doc["title"],
        "description": doc["description"], "pointsRequired": doc["pointsRequired"],
        "city": doc["city"], "neighborhood": doc["neighborhood"],
        "status": "pending", "createdAt": doc["createdAt"].isoformat(),
    }}


@api_router.get("/help-requests")
async def list_help_requests(request: Request, city: str = "", status: str = "pending"):
    user = await get_current_user(request)
    query = {"status": status}
    if city:
        query["city"] = city
    else:
        query["city"] = user.get("city", "")

    requests_list = await db.help_requests.find(query).sort("createdAt", -1).to_list(20)
    result = []
    for r in requests_list:
        created = r.get("createdAt")
        result.append({
            "id": str(r["_id"]), "userId": r.get("userId", ""),
            "userName": r.get("userName", ""), "title": r.get("title", ""),
            "description": r.get("description", ""),
            "pointsRequired": r.get("pointsRequired", 0),
            "city": r.get("city", ""), "neighborhood": r.get("neighborhood", ""),
            "status": r.get("status", ""), "acceptedBy": r.get("acceptedBy"),
            "acceptedByName": r.get("acceptedByName"),
            "createdAt": created.isoformat() if isinstance(created, datetime) else created,
        })
    return {"helpRequests": result}


@api_router.post("/help-requests/{request_id}/accept")
async def accept_help_request(request_id: str, request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    try:
        hr = await db.help_requests.find_one({"_id": ObjectId(request_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="طلب غير موجود")
    if not hr:
        raise HTTPException(status_code=404, detail="طلب غير موجود")
    if hr["status"] != "pending":
        raise HTTPException(status_code=400, detail="تم قبول هذا الطلب بالفعل")
    if hr["userId"] == uid:
        raise HTTPException(status_code=400, detail="لا يمكنك قبول طلبك الخاص")

    await db.help_requests.update_one(
        {"_id": ObjectId(request_id)},
        {"$set": {"status": "accepted", "acceptedBy": uid, "acceptedByName": user.get("name", "")}}
    )

    # Give points to the helper
    points = max(hr.get("pointsRequired", 1), 1)
    await db.gratitude_points.update_one(
        {"userId": uid},
        {"$inc": {"balance": points, "totalEarned": points}, "$set": {"lastUpdated": datetime.now(timezone.utc)}},
        upsert=True
    )
    await db.gratitude_transactions.insert_one({
        "userId": uid, "amount": points, "type": "earn",
        "reason": f"مساعدة: {hr.get('title', '')}", "relatedUserId": hr["userId"],
        "createdAt": datetime.now(timezone.utc),
    })

    return {"message": "تم قبول طلب المساعدة! ستحصل على نقاط امتنان عند إتمامها"}


# ==================== WELCOME BONUS ====================

@api_router.post("/points/welcome-bonus")
async def request_welcome_bonus(request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])

    existing = await db.gratitude_points.find_one({"userId": uid, "welcomeBonus": True})
    if existing:
        raise HTTPException(status_code=400, detail="لقد حصلت على بونص الترحيب بالفعل")

    await db.gratitude_points.update_one(
        {"userId": uid},
        {"$inc": {"balance": 20, "totalEarned": 20}, "$set": {"lastUpdated": datetime.now(timezone.utc), "welcomeBonus": True}},
        upsert=True
    )
    await db.gratitude_transactions.insert_one({
        "userId": uid, "amount": 20, "type": "bonus",
        "reason": "بونص ترحيب - مرحباً بك في مجتمع السوق الصامت",
        "createdAt": datetime.now(timezone.utc),
    })

    return {"message": "مبروك! حصلت على 20 نقطة امتنان كبونص ترحيب", "points": 20}


# ==================== REFERRALS ====================

@api_router.get("/referral")
async def referral_info(request: Request):
    user = await get_current_user(request)
    uid = str(user["_id"])
    refs = await db.referrals.find({"referrerUserId": uid}).to_list(100)

    # Batch fetch all referred users to avoid N+1 queries
    ref_user_ids = []
    for r in refs:
        try:
            ref_user_ids.append(ObjectId(r["referredUserId"]))
        except Exception:
            pass
    ref_users = await db.users.find({"_id": {"$in": ref_user_ids}}).to_list(100) if ref_user_ids else []
    ref_user_map = {str(u["_id"]): u for u in ref_users}

    referred = []
    for r in refs:
        u = ref_user_map.get(r["referredUserId"])
        if u:
            d = r.get("date")
            referred.append({
                "name": u.get("name", ""),
                "date": d.isoformat() if isinstance(d, datetime) else d,
                "isRewarded": r.get("isRewarded", False),
            })

    total = len(refs)
    pending = sum(1 for r in refs if not r.get("isRewarded"))

    return {
        "referralCode": user.get("referralCode", ""),
        "totalReferrals": total,
        "pendingReferrals": pending,
        "referredUsers": referred,
        "needMore": max(0, 3 - (pending % 3)) if pending % 3 != 0 else (0 if pending > 0 else 3),
    }


# ==================== STARTUP ====================

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("referralCode", unique=True)
    await db.services.create_index([("city", 1), ("neighborhood", 1)])
    await db.services.create_index("createdAt")
    await db.messages.create_index([("fromUserId", 1), ("toUserId", 1)])
    await db.messages.create_index("timestamp")
    await db.login_attempts.create_index("identifier")

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@souqsoot.com")
    admin_pw = os.environ.get("ADMIN_PASSWORD", "Admin123!")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "name": "المشرف", "email": admin_email,
            "password_hash": hash_password(admin_pw),
            "phone": "", "city": "الدار البيضاء", "neighborhood": "المعاريف",
            "isPremium": True,
            "premiumExpiryDate": datetime.now(timezone.utc) + timedelta(days=3650),
            "referralCode": "SSADMIN1", "profileImage": "", "role": "admin",
            "createdAt": datetime.now(timezone.utc),
        })
    elif not verify_password(admin_pw, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_pw)}})

    if not await db.promo_codes.find_one({"code": "LAUNCH500"}):
        await db.promo_codes.insert_one({
            "code": "LAUNCH500", "usedCount": 0, "maxUses": 500,
            "premiumDays": 30, "isActive": True,
        })

    if await db.services.count_documents({}) == 0:
        admin = await db.users.find_one({"email": admin_email})
        if admin:
            aid = str(admin["_id"])
            samples = [
                {"userId": aid, "userName": "المشرف", "title": "كهربائي منازل محترف", "description": "خدمات كهربائية شاملة للمنازل والمكاتب. إصلاح الأعطال وتركيب جديد.", "price": 150, "image": "", "city": "الدار البيضاء", "neighborhood": "المعاريف", "createdAt": datetime.now(timezone.utc), "status": "active", "isPremiumUser": True},
                {"userId": aid, "userName": "المشرف", "title": "سباك متخصص", "description": "إصلاح تسربات المياه وتركيب الأنابيب. خدمة سريعة وموثوقة.", "price": 200, "image": "", "city": "الدار البيضاء", "neighborhood": "عين السبع", "createdAt": datetime.now(timezone.utc) - timedelta(hours=2), "status": "active", "isPremiumUser": True},
                {"userId": aid, "userName": "المشرف", "title": "مدرس خصوصي - رياضيات", "description": "دروس خصوصية في الرياضيات لجميع المستويات. نتائج مضمونة.", "price": 100, "image": "", "city": "الرباط", "neighborhood": "أكدال", "createdAt": datetime.now(timezone.utc) - timedelta(hours=5), "status": "active", "isPremiumUser": True},
                {"userId": aid, "userName": "المشرف", "title": "مربية أطفال", "description": "مربية ذات خبرة في رعاية الأطفال. متوفرة صباحاً ومساءً.", "price": 80, "image": "", "city": "مراكش", "neighborhood": "جليز", "createdAt": datetime.now(timezone.utc) - timedelta(hours=8), "status": "active", "isPremiumUser": True},
                {"userId": aid, "userName": "المشرف", "title": "نجار أثاث", "description": "تصنيع وإصلاح الأثاث المنزلي. تصاميم عصرية وتقليدية.", "price": 300, "image": "", "city": "فاس", "neighborhood": "المدينة القديمة", "createdAt": datetime.now(timezone.utc) - timedelta(hours=12), "status": "active", "isPremiumUser": True},
            ]
            await db.services.insert_many(samples)

    logger.info("Silent Market API started successfully!")

    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n## Admin\n- Email: {admin_email}\n- Password: {admin_pw}\n- Role: admin\n\n")
        f.write("## Promo Code\n- Code: LAUNCH500\n- Gives: 30 days Premium\n- Max uses: 500\n\n")
        f.write("## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- GET /api/auth/me\n- POST /api/auth/logout\n")


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown():
    client.close()
