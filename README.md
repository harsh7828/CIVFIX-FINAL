# CIVFIX — AI-Powered Civic Accountability Platform

> India's first civic platform where AI doesn't just receive complaints — it verifies they're actually fixed.

## Live Demo


## Demo Credentials
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@civiq.in | Admin@123 |
| Citizen | rahul@example.com | Test@123 |
| Officer | suresh@civiq.in | Admin@123 |

## Features
- 📸 AI photo classification using Gemini Vision
- ✅ Before/after AI verification of fixes
- 🗺️ Live heatmap of civic issues
- 🏅 Citizen trust score & gamification
- 💰 Budget impact estimator with real SOR rates
- 📊 Real-time admin dashboard with Socket.IO
- 🔄 Smart duplicate complaint detection
- 📱 WhatsApp reporting integration
- 📶 Offline-first PWA support

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion, Leaflet.js
- **Backend:** Node.js, Express.js, MongoDB, Socket.IO
- **AI:** Google Gemini Vision API
- **Storage:** Cloudinary
- **Deploy:** Vercel (frontend) + Render (backend)

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (free)
- Gemini API key (free at makersuite.google.com)
- Cloudinary account (free)

### Setup

1. Clone the repo
   ```bash
   git clone https://github.com/harsh7828/civicQ.git
   cd civicQ
   ```

2. Setup Backend
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. Setup Frontend
   ```bash
   cd ../frontend
   npm install
   cp .env.example .env
   # Edit .env with your backend URL
   ```

4. Seed the database
   ```bash
   cd ../backend
   npm run seed
   ```

5. Run development servers
   ```bash
   # Terminal 1 — Backend
   cd backend && npm run dev

   # Terminal 2 — Frontend
   cd frontend && npm run dev
   ```

6. Open http://localhost:5173

## Project Structure
```
civicQ/
├── backend/          # Node.js + Express API
│   ├── controllers/  # Route handlers
│   ├── models/       # MongoDB schemas
│   ├── services/     # AI, duplicate detection, health score
│   ├── routes/       # API endpoints
│   └── utils/        # Seed data, helpers
└── frontend/         # React + Vite
    └── src/
        ├── pages/    # citizen/ and admin/ pages
        ├── components/
        └── services/ # API calls
```

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register citizen |
| POST | /api/auth/login | Login |
| POST | /api/complaints | Submit complaint |
| GET | /api/complaints/heatmap | Heatmap data |
| GET | /api/admin/dashboard | Admin stats |
| GET | /api/analytics/health-score | City health score |
| GET | /api/budget/estimate/:id | Cost estimate + BoQ |
| GET | /api/budget/estimate/:id/csv | Download BoQ as CSV |






