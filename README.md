# 🇮🇳 Scheme Saathi - One Profile. Many Opportunities!!

**AI-Powered Government Scheme & Scholarship Assistance Platform**

Scheme Saathi is an intelligent mobile application designed to help citizens discover suitable government schemes and scholarships, check eligibility, manage documents, and track applications and payments through AI-powered assistance.

---

## 📱 Phase 1 — Project Foundation & UI/UX (Complete)

A React Native **Expo + TypeScript** mobile app, **Android-first**, with a premium
fintech-inspired design system and a fully navigable set of initial screens.

### Tech foundation
- **Expo SDK 58** with TypeScript, React Native, React Navigation (native-stack + bottom-tabs).
- **React Navigation** with a typed route graph, bottom tab bar and push screens.
- **Brand design system**: Deep Emerald Green, Midnight Navy, Royal Gold, Warm Ivory, Saffron & light green.
- **Reusable component library** (buttons, inputs, cards, badges, progress, search, filter chips, dialogs, states).
- **Environment configuration** via `.env` / `app.config.ts` (`EXPO_PUBLIC_*`), with a typed `apiClient`
  and planned REST `endpoints` ready for the FastAPI backend (Phase 2+). No fake backend calls are implemented.

### Run it
```bash
npm install
cp .env.example .env      # configure EXPO_PUBLIC_API_BASE_URL for backend (optional for UI)
npm start                 # Expo dev server  → press a / i for Android
```

### Project structure
```
App.tsx                 # Entry: font loading, providers, navigation container
app.config.ts           # Expo config (Android primary, env injection)
metro.config.js         # Expo Metro config
.env / .env.example     # Environment variables
src/
  theme/                # colors, typography, spacing, radii, shadows (design tokens)
  components/
    ui/                 # Reusable primitives (Button, Card, InputField, SearchBar, Dialog, ...)
    domain/             # SchemeCard, DocumentCard, NotificationCard, ProfileCard, ApplicationCard
    brand/              # Logo / BrandLockup
  navigation/           # RootNavigator, MainTabs, theme, typed routes
  screens/
    splash/             # SplashScreen
    auth/               # Welcome, Onboarding, Login, Register
    main/               # Home, Discover, AIAssistant, Applications, Profile + detail screens
  hooks/                # useAuth (local session store)
  services/             # apiClient, endpoints, types (backend-ready)
  data/                 # Realistic sample content
  types/                # Domain models
  config/               # Typed env access
docs/DESIGN_SYSTEM.md    # Full UI design system documentation
```

### Screens implemented
Splash · Welcome · Onboarding · Login · Registration · Home dashboard · Scheme Discovery ·
Scheme Detail · AI Assistant · Document Vault · Document Detail · Applications · Application Detail ·
Profile · Profile Edit · Notifications · Settings · Help & Support.

All screens are reachable through navigation with no dead buttons. Application statuses and AI
replies are clearly labelled as **simulated/illustrative** until live government APIs are connected.

---

## 🚀 Key Features

1. **Smart Portfolio Creation** - Create one reusable profile with personal, educational, income and family details.
2. **Multilingual AI Assistance** - Understand schemes, eligibility and application procedures through text or voice.
3. **Smart Notifications** - Receive alerts about relevant schemes, deadlines and renewals.
4. **Document Verification** - Identify missing, expired, unreadable or mismatched documents.
5. **Application & Payment Tracker** - Monitor application progress and available verified payment updates.
6. **Blockchain Payment History** - Maintain tamper-evident payment events and transaction references.
7. **Scheme Change Impact Detector** - Get alerts about changes in eligibility, benefits, deadlines and requirements.
8. **Secure Document Vault & Smart Autofill** - Store documents securely and reuse verified information.
9. **AI-Powered Rejection Analysis** - Understand possible rejection reasons and suggested corrections.
10. **Delay & Grievance Assistance** - Identify potential delays and prepare grievance or follow-up drafts.

## 🤖 Agentic AI Architecture

Scheme Saathi uses a central **AI Orchestrator** powered by LangGraph to coordinate specialised agents:

- User Profiling Agent
- Scheme Discovery Agent
- Eligibility Checking Agent
- Multilingual Assistance Agent
- Document Verification Agent
- Application Assistance Agent
- Tracking & Notification Agent
- Rejection & Grievance Agent

**Agentic Workflow:**

`OBSERVE → PLAN → SELECT AGENT / TOOL → ACT → VERIFY → REPLAN`

Unlike a basic chatbot, Scheme Saathi coordinates multiple agents to complete multi-step tasks and guides users throughout their application journey.

## 🛠️ Proposed Technology Stack

| Component | Technologies |
|---|---|
| Mobile App | React Native / Flutter |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Agentic AI | Gemini Flash, LangGraph |
| RAG | Sentence Transformers, FAISS |
| Document Processing | OCR, PyMuPDF |
| Voice Assistance | Speech-to-Text, Text-to-Speech |
| Blockchain | Polygon Testnet / Hyperledger Fabric |
| Security | Encryption, Authentication, Role-Based Access |
| Deployment & Monitoring | Docker, Secure Cloud, LangSmith, Prometheus |

## 🔄 How It Works

1. User creates a personal portfolio.
2. AI understands the user's requirements.
3. Relevant government schemes and scholarships are discovered.
4. Eligibility is checked.
5. Required documents are verified.
6. Application details are prepared using smart autofill.
7. User reviews and approves the application.
8. Application and available payment updates are tracked.
9. AI assists with delays, changes and rejection explanations.

## 🎯 Expected Impact

- Easier access to government schemes and scholarships.
- Reduced confusion around eligibility requirements.
- Better accessibility through multilingual assistance.
- Fewer document-related errors.
- Reduced repetitive paperwork.
- Improved application transparency.
- Easier grievance and follow-up processes.

## 🔐 Safety & Privacy

- User consent before collecting, storing or reusing information.
- Encrypted data and secure document storage.
- User approval before application submission.
- No passwords, OTPs or banking PINs collected.
- No personal documents or bank details stored on a public blockchain.
- Scheme information supported by official sources and verification dates.

## ⚠️ Important Limitations

- Live application and payment tracking depends on authorised government API integrations.
- Blockchain records provide tamper evidence, not independent proof of bank payments.
- Demo tracking statuses are labelled as simulated where live integrations are unavailable.
- Scheme eligibility and approval are determined by the relevant government authorities.

---

**Scheme Saathi – One Profile. Many Opportunities!**

*Making Government Benefits More Accessible to Everyone.*
