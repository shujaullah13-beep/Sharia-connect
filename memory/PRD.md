# Amanah Invest — Product Requirements (MVP)

## Vision
A mobile-first marketplace that connects entrepreneurs and investors through interest-free, Sharia-compliant contracts (Mudarabah, Musharakah, Murabaha, Qard Hasan). Trust-first editorial UI with a botanical palette (Deep Cypress, Sage, Warm Ivory, Terracotta accents).

## Roles
- **Entrepreneur** — posts proposals, reviews investor interests, forms contracts, tracks disbursements/returns.
- **Investor** — discovers projects, expresses interest, negotiates contracts, executes payments.

## Implemented in MVP
1. **Authentication**
   - JWT email/password (register/login, `/api/auth/register`, `/api/auth/login`).
   - Emergent Google social login (`/api/auth/google/session`).
   - Role selection on first sign-in.
2. **Marketplace (Discover)**
   - Browse all open proposals.
   - Filter by contract type chips (sticky horizontal scroller).
   - Hero card grid with gradient scrim, contract & category chips.
3. **Project detail**
   - Cinematic hero, terms, contract description.
   - Investor can express interest (proposed amount + message) → auto-opens chat with owner.
   - Owner can jump to interests in Portfolio.
4. **Create proposal** (entrepreneur)
   - Title, description, contract type, amount, profit share, period, category, hero image picker.
5. **Portfolio dashboard**
   - Active capital, pending capital, contract count.
   - Lists: Contracts, My proposals (entrepreneurs), Interests sent/received.
   - Tap received interest → form contract.
6. **In-app messaging**
   - 1:1 conversations bound to a project (auto-created on interest).
   - Polled refresh every 5 seconds.
7. **Contract tracking**
   - States: proposed → active → completed; or cancelled.
   - Activate/cancel/complete actions.
   - Payment ledger (disbursement / return).
8. **Stripe payments (test mode)**
   - Checkout session creation via `emergentintegrations.payments.stripe.checkout.StripeCheckout`.
   - WebBrowser deep-link flow on native; redirect flow on web.
   - Status polling on return.
9. **Profile**
   - Edit name, bio, location; sign out.

## API Surface (`/api`)
Auth: `POST /auth/register`, `POST /auth/login`, `POST /auth/google/session`, `GET /auth/me`, `POST /auth/logout`
Profile: `PUT /profile`, `GET /users/{id}`
Projects: `GET /projects`, `POST /projects`, `GET /projects/me`, `GET /projects/{id}`
Interests: `POST /projects/{id}/interest`, `GET /interests/received`, `GET /interests/sent`
Conversations: `POST /conversations`, `GET /conversations`, `GET /conversations/{id}/messages`, `POST /conversations/{id}/messages`
Contracts: `POST /contracts`, `GET /contracts`, `GET /contracts/{id}`, `PUT /contracts/{id}/status`
Payments: `POST /payments/checkout`, `GET /payments/status/{session_id}`, `GET /contracts/{id}/payments`, `POST /webhook/stripe`

## Data model (Mongo)
`users`, `user_sessions`, `projects`, `interests`, `conversations`, `messages`, `contracts`, `payments`, `stripe_webhook_events` (implicit dedupe via session_id index).

## Demo data
Auto-seeded on first boot:
- 2 entrepreneurs (Amina, Yusuf), 1 investor (Fatima) — see `/app/memory/test_credentials.md`.
- 3 open proposals across Musharakah, Mudarabah, Murabaha.

## Out of scope for MVP
- Native push notifications.
- KYC / identity verification.
- Multi-investor syndication on a single contract.
- Document e-signature.
