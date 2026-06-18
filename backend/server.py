from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timedelta, timezone
from passlib.context import CryptContext
from jose import jwt, JWTError
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Auth
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = "HS256"
JWT_TTL_DAYS = 30
pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Stripe
STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY', 'sk_test_emergent')
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

app = FastAPI(title="Amanah Invest API")
api = APIRouter(prefix="/api")

# ============ Models ============
ContractType = Literal["mudarabah", "musharakah", "murabaha", "qard_hasan"]
UserRole = Literal["entrepreneur", "investor"]
ProjectStatus = Literal["open", "funded", "closed"]
ContractStatus = Literal["proposed", "active", "completed", "cancelled"]

def utcnow():
    return datetime.now(timezone.utc).isoformat()

class RegisterIn(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: UserRole

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class GoogleSessionIn(BaseModel):
    session_id: str
    role: Optional[UserRole] = None

class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    bio: Optional[str] = None
    role: Optional[UserRole] = None
    avatar_url: Optional[str] = None
    location: Optional[str] = None

class ProjectIn(BaseModel):
    title: str
    description: str
    contract_type: ContractType
    amount_requested: float
    profit_share_pct: Optional[float] = None  # for mudarabah/musharakah
    repayment_period_months: Optional[int] = None
    category: str
    hero_image_url: Optional[str] = None

class InterestIn(BaseModel):
    project_id: str
    message: Optional[str] = ""
    proposed_amount: Optional[float] = None

class MessageIn(BaseModel):
    body: str

class ConversationStartIn(BaseModel):
    other_user_id: str
    project_id: Optional[str] = None

class ContractIn(BaseModel):
    project_id: str
    investor_id: str
    contract_type: ContractType
    amount: float
    profit_share_pct: Optional[float] = None
    repayment_period_months: Optional[int] = None
    terms: Optional[str] = ""

class ContractStatusUpdate(BaseModel):
    status: ContractStatus

class CheckoutIn(BaseModel):
    contract_id: str
    amount: float
    kind: Literal["disbursement", "return"]
    origin_url: str

# ============ Auth helpers ============
def create_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_TTL_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

async def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing token")
    token = authorization.split(" ", 1)[1]
    # Try JWT first
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        user_id = payload.get("sub")
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
        if user:
            return user
    except JWTError:
        pass
    # Try Emergent session token
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if session:
        # Check expiry
        exp = session.get("expires_at")
        if exp and isinstance(exp, str):
            exp_dt = datetime.fromisoformat(exp)
        else:
            exp_dt = exp
        if exp_dt and exp_dt.tzinfo is None:
            exp_dt = exp_dt.replace(tzinfo=timezone.utc)
        if exp_dt and exp_dt > datetime.now(timezone.utc):
            user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0, "password_hash": 0})
            if user:
                return user
    raise HTTPException(401, "Invalid or expired token")

def public_user(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "full_name": u.get("full_name"),
        "email": u.get("email"),
        "role": u.get("role"),
        "bio": u.get("bio"),
        "avatar_url": u.get("avatar_url"),
        "location": u.get("location"),
    }

# ============ Routes ============
@api.get("/")
async def root():
    return {"message": "Amanah Invest API", "ok": True}

# ---- Auth ----
@api.post("/auth/register")
async def register(body: RegisterIn):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(409, "Email already registered")
    uid = f"user_{uuid.uuid4().hex[:12]}"
    doc = {
        "user_id": uid,
        "email": body.email.lower(),
        "full_name": body.full_name,
        "role": body.role,
        "password_hash": pwd_ctx.hash(body.password),
        "auth_provider": "password",
        "bio": "",
        "avatar_url": None,
        "location": "",
        "created_at": utcnow(),
    }
    await db.users.insert_one(doc)
    token = create_token(uid)
    return {"access_token": token, "token_type": "bearer", "user": public_user(doc)}

@api.post("/auth/login")
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not user.get("password_hash"):
        raise HTTPException(401, "Invalid credentials")
    if not pwd_ctx.verify(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid credentials")
    token = create_token(user["user_id"])
    return {"access_token": token, "token_type": "bearer", "user": public_user(user)}

@api.post("/auth/google/session")
async def google_session(body: GoogleSessionIn):
    # Verify session_id with Emergent
    async with httpx.AsyncClient(timeout=15) as cli:
        r = await cli.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": body.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(401, "Invalid session")
    data = r.json()
    email = data["email"].lower()
    session_token = data["session_token"]
    existing = await db.users.find_one({"email": email})
    if existing:
        uid = existing["user_id"]
        # Allow role update if user picks one explicitly later, otherwise keep
        if body.role and not existing.get("role"):
            await db.users.update_one({"user_id": uid}, {"$set": {"role": body.role}})
    else:
        uid = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": uid,
            "email": email,
            "full_name": data.get("name") or email.split("@")[0],
            "avatar_url": data.get("picture"),
            "role": body.role,
            "auth_provider": "google",
            "bio": "",
            "location": "",
            "created_at": utcnow(),
        })
    # Store session
    await db.user_sessions.delete_many({"session_token": session_token})
    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": uid,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": utcnow(),
    })
    user = await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0})
    return {"access_token": session_token, "token_type": "bearer", "user": public_user(user)}

@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return public_user(user)

@api.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1]
        await db.user_sessions.delete_many({"session_token": token})
    return {"ok": True}

# ---- Profile ----
@api.put("/profile")
async def update_profile(body: ProfileUpdate, user=Depends(get_current_user)):
    updates = {k: v for k, v in body.dict().items() if v is not None}
    if updates:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
    fresh = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0, "password_hash": 0})
    return public_user(fresh)

@api.get("/users/{user_id}")
async def get_user(user_id: str):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    if not u:
        raise HTTPException(404, "Not found")
    return public_user(u)

# ---- Projects ----
@api.post("/projects")
async def create_project(body: ProjectIn, user=Depends(get_current_user)):
    if user.get("role") != "entrepreneur":
        raise HTTPException(403, "Only entrepreneurs can post proposals")
    pid = f"proj_{uuid.uuid4().hex[:12]}"
    doc = {
        "project_id": pid,
        "owner_id": user["user_id"],
        "owner_name": user.get("full_name"),
        **body.dict(),
        "status": "open",
        "amount_raised": 0.0,
        "interests_count": 0,
        "created_at": utcnow(),
    }
    await db.projects.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/projects")
async def list_projects(contract_type: Optional[str] = None, status: Optional[str] = "open", category: Optional[str] = None):
    q: dict = {}
    if contract_type:
        q["contract_type"] = contract_type
    if status:
        q["status"] = status
    if category:
        q["category"] = category
    items = await db.projects.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.get("/projects/me")
async def my_projects(user=Depends(get_current_user)):
    items = await db.projects.find({"owner_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.get("/projects/{project_id}")
async def project_detail(project_id: str):
    p = await db.projects.find_one({"project_id": project_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Project not found")
    return p

# ---- Interests ----
@api.post("/projects/{project_id}/interest")
async def express_interest(project_id: str, body: InterestIn, user=Depends(get_current_user)):
    if user.get("role") != "investor":
        raise HTTPException(403, "Only investors can express interest")
    project = await db.projects.find_one({"project_id": project_id}, {"_id": 0})
    if not project:
        raise HTTPException(404, "Project not found")
    # Prevent duplicate
    existing = await db.interests.find_one({"project_id": project_id, "investor_id": user["user_id"]})
    if existing:
        raise HTTPException(409, "Already expressed interest")
    iid = f"intr_{uuid.uuid4().hex[:12]}"
    doc = {
        "interest_id": iid,
        "project_id": project_id,
        "project_title": project.get("title"),
        "owner_id": project.get("owner_id"),
        "investor_id": user["user_id"],
        "investor_name": user.get("full_name"),
        "proposed_amount": body.proposed_amount,
        "message": body.message or "",
        "status": "pending",
        "created_at": utcnow(),
    }
    await db.interests.insert_one(doc)
    await db.projects.update_one({"project_id": project_id}, {"$inc": {"interests_count": 1}})
    doc.pop("_id", None)
    return doc

@api.get("/interests/received")
async def interests_received(user=Depends(get_current_user)):
    items = await db.interests.find({"owner_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.get("/interests/sent")
async def interests_sent(user=Depends(get_current_user)):
    items = await db.interests.find({"investor_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

# ---- Conversations ----
def conv_id_for(a: str, b: str, project_id: Optional[str]) -> str:
    parts = sorted([a, b])
    base = f"{parts[0]}_{parts[1]}_{project_id or 'general'}"
    return f"conv_{uuid.uuid5(uuid.NAMESPACE_URL, base).hex[:16]}"

@api.post("/conversations")
async def start_conversation(body: ConversationStartIn, user=Depends(get_current_user)):
    if body.other_user_id == user["user_id"]:
        raise HTTPException(400, "Cannot message yourself")
    other = await db.users.find_one({"user_id": body.other_user_id}, {"_id": 0, "password_hash": 0})
    if not other:
        raise HTTPException(404, "User not found")
    cid = conv_id_for(user["user_id"], body.other_user_id, body.project_id)
    existing = await db.conversations.find_one({"conversation_id": cid}, {"_id": 0})
    if existing:
        return existing
    doc = {
        "conversation_id": cid,
        "participants": sorted([user["user_id"], body.other_user_id]),
        "participant_names": {
            user["user_id"]: user.get("full_name"),
            body.other_user_id: other.get("full_name"),
        },
        "project_id": body.project_id,
        "last_message": "",
        "last_message_at": utcnow(),
        "created_at": utcnow(),
    }
    await db.conversations.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/conversations")
async def list_conversations(user=Depends(get_current_user)):
    items = await db.conversations.find({"participants": user["user_id"]}, {"_id": 0}).sort("last_message_at", -1).to_list(200)
    return items

@api.get("/conversations/{conversation_id}/messages")
async def conv_messages(conversation_id: str, user=Depends(get_current_user)):
    conv = await db.conversations.find_one({"conversation_id": conversation_id}, {"_id": 0})
    if not conv or user["user_id"] not in conv.get("participants", []):
        raise HTTPException(404, "Conversation not found")
    items = await db.messages.find({"conversation_id": conversation_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return items

@api.post("/conversations/{conversation_id}/messages")
async def send_message(conversation_id: str, body: MessageIn, user=Depends(get_current_user)):
    conv = await db.conversations.find_one({"conversation_id": conversation_id}, {"_id": 0})
    if not conv or user["user_id"] not in conv.get("participants", []):
        raise HTTPException(404, "Conversation not found")
    mid = f"msg_{uuid.uuid4().hex[:12]}"
    doc = {
        "message_id": mid,
        "conversation_id": conversation_id,
        "sender_id": user["user_id"],
        "sender_name": user.get("full_name"),
        "body": body.body,
        "created_at": utcnow(),
    }
    await db.messages.insert_one(doc)
    await db.conversations.update_one(
        {"conversation_id": conversation_id},
        {"$set": {"last_message": body.body[:140], "last_message_at": doc["created_at"]}},
    )
    doc.pop("_id", None)
    return doc

# ---- Contracts ----
@api.post("/contracts")
async def create_contract(body: ContractIn, user=Depends(get_current_user)):
    project = await db.projects.find_one({"project_id": body.project_id}, {"_id": 0})
    if not project:
        raise HTTPException(404, "Project not found")
    if project["owner_id"] != user["user_id"]:
        raise HTTPException(403, "Only project owner can create contracts")
    investor = await db.users.find_one({"user_id": body.investor_id}, {"_id": 0, "password_hash": 0})
    if not investor:
        raise HTTPException(404, "Investor not found")
    cid = f"cont_{uuid.uuid4().hex[:12]}"
    doc = {
        "contract_id": cid,
        "project_id": body.project_id,
        "project_title": project.get("title"),
        "entrepreneur_id": user["user_id"],
        "entrepreneur_name": user.get("full_name"),
        "investor_id": body.investor_id,
        "investor_name": investor.get("full_name"),
        "contract_type": body.contract_type,
        "amount": body.amount,
        "profit_share_pct": body.profit_share_pct,
        "repayment_period_months": body.repayment_period_months,
        "terms": body.terms,
        "status": "proposed",
        "created_at": utcnow(),
    }
    await db.contracts.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/contracts")
async def list_contracts(user=Depends(get_current_user)):
    items = await db.contracts.find(
        {"$or": [{"entrepreneur_id": user["user_id"]}, {"investor_id": user["user_id"]}]},
        {"_id": 0},
    ).sort("created_at", -1).to_list(200)
    return items

@api.get("/contracts/{contract_id}")
async def get_contract(contract_id: str, user=Depends(get_current_user)):
    c = await db.contracts.find_one({"contract_id": contract_id}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Contract not found")
    if user["user_id"] not in (c.get("entrepreneur_id"), c.get("investor_id")):
        raise HTTPException(403, "Not authorized")
    return c

@api.put("/contracts/{contract_id}/status")
async def update_contract_status(contract_id: str, body: ContractStatusUpdate, user=Depends(get_current_user)):
    c = await db.contracts.find_one({"contract_id": contract_id}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Contract not found")
    if user["user_id"] not in (c.get("entrepreneur_id"), c.get("investor_id")):
        raise HTTPException(403, "Not authorized")
    await db.contracts.update_one({"contract_id": contract_id}, {"$set": {"status": body.status}})
    if body.status == "active":
        await db.projects.update_one(
            {"project_id": c["project_id"]},
            {"$inc": {"amount_raised": c["amount"]}},
        )
    return {"ok": True, "status": body.status}

# ---- Payments (Stripe) ----
@api.post("/payments/checkout")
async def payments_checkout(body: CheckoutIn, request: Request, user=Depends(get_current_user)):
    contract = await db.contracts.find_one({"contract_id": body.contract_id}, {"_id": 0})
    if not contract:
        raise HTTPException(404, "Contract not found")
    if user["user_id"] not in (contract.get("entrepreneur_id"), contract.get("investor_id")):
        raise HTTPException(403, "Not authorized")
    # Build webhook URL
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    success_url = f"{body.origin_url.rstrip('/')}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{body.origin_url.rstrip('/')}/payment/cancel"
    metadata = {
        "contract_id": body.contract_id,
        "user_id": user["user_id"],
        "kind": body.kind,
    }
    req = CheckoutSessionRequest(
        amount=float(body.amount),
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata=metadata,
    )
    session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(req)
    # Track payment
    pay_id = f"pay_{uuid.uuid4().hex[:12]}"
    await db.payments.insert_one({
        "payment_id": pay_id,
        "contract_id": body.contract_id,
        "session_id": session.session_id,
        "amount": body.amount,
        "currency": "usd",
        "kind": body.kind,
        "status": "initiated",
        "payment_status": "unpaid",
        "user_id": user["user_id"],
        "created_at": utcnow(),
    })
    return {"url": session.url, "session_id": session.session_id}

@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str, request: Request, user=Depends(get_current_user)):
    pay = await db.payments.find_one({"session_id": session_id}, {"_id": 0})
    if not pay:
        raise HTTPException(404, "Payment not found")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    try:
        status_obj: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
        updates = {
            "status": status_obj.status,
            "payment_status": status_obj.payment_status,
            "updated_at": utcnow(),
        }
        await db.payments.update_one({"session_id": session_id}, {"$set": updates})
        pay.update(updates)
    except Exception as e:
        logger.exception("stripe status error: %s", e)
    return pay

@api.get("/contracts/{contract_id}/payments")
async def contract_payments(contract_id: str, user=Depends(get_current_user)):
    items = await db.payments.find({"contract_id": contract_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature", "")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    try:
        evt = await stripe_checkout.handle_webhook(body, sig)
        if evt and evt.session_id:
            await db.payments.update_one(
                {"session_id": evt.session_id},
                {"$set": {
                    "status": evt.status if hasattr(evt, "status") else None,
                    "payment_status": evt.payment_status,
                    "updated_at": utcnow(),
                }},
            )
    except Exception as e:
        logger.exception("webhook err: %s", e)
        raise HTTPException(400, "invalid webhook")
    return {"received": True}

# Mount router
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def _startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.projects.create_index("project_id", unique=True)
    await db.contracts.create_index("contract_id", unique=True)
    await db.interests.create_index([("project_id", 1), ("investor_id", 1)], unique=True)
    await db.conversations.create_index("conversation_id", unique=True)
    await db.messages.create_index([("conversation_id", 1), ("created_at", 1)])
    await db.payments.create_index("session_id", unique=True)
    # Seed demo data if empty
    if await db.users.count_documents({}) == 0:
        await seed_demo_data()

async def seed_demo_data():
    demo_users = [
        {"user_id": "user_demo_ent1", "email": "amina@demo.com", "full_name": "Amina Hassan", "role": "entrepreneur",
         "password_hash": pwd_ctx.hash("demo1234"), "auth_provider": "password",
         "bio": "Sustainable agriculture entrepreneur in East Africa", "avatar_url": None,
         "location": "Nairobi, Kenya", "created_at": utcnow()},
        {"user_id": "user_demo_ent2", "email": "yusuf@demo.com", "full_name": "Yusuf Karim", "role": "entrepreneur",
         "password_hash": pwd_ctx.hash("demo1234"), "auth_provider": "password",
         "bio": "Building affordable solar microgrids", "avatar_url": None,
         "location": "Lahore, Pakistan", "created_at": utcnow()},
        {"user_id": "user_demo_inv1", "email": "fatima@demo.com", "full_name": "Fatima Al-Rashid", "role": "investor",
         "password_hash": pwd_ctx.hash("demo1234"), "auth_provider": "password",
         "bio": "Ethical investor focused on MENA region", "avatar_url": None,
         "location": "Dubai, UAE", "created_at": utcnow()},
    ]
    await db.users.insert_many(demo_users)
    demo_projects = [
        {"project_id": "proj_demo_001", "owner_id": "user_demo_ent1", "owner_name": "Amina Hassan",
         "title": "Organic Greenhouse Expansion", "description": "Scaling sustainable greenhouse farms to deliver organic produce across East African markets while creating dignified work for 40 local farmers.",
         "contract_type": "musharakah", "amount_requested": 45000, "profit_share_pct": 30,
         "repayment_period_months": 24, "category": "Agriculture",
         "hero_image_url": "https://images.pexels.com/photos/29440277/pexels-photo-29440277.jpeg",
         "status": "open", "amount_raised": 0, "interests_count": 0, "created_at": utcnow()},
        {"project_id": "proj_demo_002", "owner_id": "user_demo_ent2", "owner_name": "Yusuf Karim",
         "title": "Solar Microgrid for Rural Villages", "description": "Bringing clean, interest-free financed solar power to three rural villages currently without grid electricity.",
         "contract_type": "mudarabah", "amount_requested": 80000, "profit_share_pct": 25,
         "repayment_period_months": 36, "category": "Energy",
         "hero_image_url": "https://images.pexels.com/photos/934350/pexels-photo-934350.jpeg",
         "status": "open", "amount_raised": 0, "interests_count": 0, "created_at": utcnow()},
        {"project_id": "proj_demo_003", "owner_id": "user_demo_ent1", "owner_name": "Amina Hassan",
         "title": "Halal Food Truck Fleet", "description": "Five-truck halal food fleet serving universities and business districts. Inventory financed via Murabaha.",
         "contract_type": "murabaha", "amount_requested": 22000, "profit_share_pct": None,
         "repayment_period_months": 18, "category": "Food & Beverage",
         "hero_image_url": "https://images.unsplash.com/photo-1461695008884-244cb4543d74",
         "status": "open", "amount_raised": 0, "interests_count": 0, "created_at": utcnow()},
    ]
    await db.projects.insert_many(demo_projects)
    logger.info("Seeded demo data")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
