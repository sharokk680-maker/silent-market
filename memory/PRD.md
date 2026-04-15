# Souq Soot - السوق الصامت - PRD

## Overview
A local services marketplace mobile app for Morocco connecting neighbors who offer/request services (electricians, plumbers, babysitters, tutors, etc.) with a focus on digital calm - no ads, no infinite scroll, no addictive algorithms.

## Tech Stack
- **Frontend**: Expo React Native (SDK 54) with expo-router
- **Backend**: FastAPI (Python)
- **Database**: MongoDB

## Core Features

### 1. Authentication (JWT)
- Email/password registration and login
- City and neighborhood selection during registration
- Brute force protection (5 attempts, 15min lockout)
- Admin seeding on startup

### 2. Service Listings ("جدار الصمت" - Wall of Silence)
- No infinite scroll (digital calm concept)
- Manual refresh button
- City and neighborhood filtering
- Premium users get priority listing
- Service cards show: title, description, price, location, time ago

### 3. Messaging
- Text-only private messaging between users
- Free users can only reply to existing conversations
- Premium users can start new conversations
- 15-second polling for new messages

### 4. Subscription System
- **Free Plan**: Browse services, reply to messages only
- **Premium Plan**: Post services, start conversations, priority listing
  - Monthly: 9.99 MAD
  - Annual: 49 MAD (59% savings)
- Promo code support (LAUNCH500 = 30 days free Premium, first 500 users)

### 5. Referral System
- Each user gets a unique referral code (SS + 6 chars)
- Invite 3 friends → both referrer and referred get 1 month free Premium
- Share via system share sheet

### 6. User Profile
- View/edit profile info (name, phone, city, neighborhood)
- Premium status display
- Navigation to subscription and referral screens

## API Endpoints
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me
- POST /api/auth/logout
- GET /api/services
- POST /api/services (Premium only)
- DELETE /api/services/{id}
- GET /api/conversations
- GET /api/messages/{partner_id}
- POST /api/messages
- GET /api/profile/{user_id}
- PUT /api/profile
- POST /api/subscription/activate
- POST /api/subscription/promo
- GET /api/referral

## Design
- Primary color: #4A5D23 (Olive Green - Moroccan heritage)
- Secondary color: #D4AF37 (Light Gold)
- Arabic RTL layout throughout
- Clean, calm design with generous spacing
- Bottom tab navigation (Home, Messages, Profile)

## Database Collections
- users, services, messages, referrals, promo_codes, promo_usage, login_attempts

## Payment Note
Subscription activation is managed locally via the database (no external payment processor integrated). Can be extended with Stripe or Google Play Billing in future versions.
