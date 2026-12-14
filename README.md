<!--
  HarvestIQ | A data-driven crop-market recommendation system
-->

<div align="center">

# 🌾 HarvestIQ

### Grow smarter. Sell better. Earn more.

**A crop-to-market decision support platform that helps farmers compare buyers, understand estimated selling returns, and make informed decisions about when and where to sell.**

[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

</div>

---

## 🌱 About the project

HarvestIQ is an agricultural market-linkage application built to make crop-selling decisions easier to evaluate. It brings crop listings, buyer requirements, market-price information, distance, and estimated selling costs into one workflow.

Instead of comparing headline prices alone, farmers can review buyer options ranked by **estimated net return** after applicable transport and handling deductions. The platform also includes price-trend guidance, collective-selling workflows, multilingual assistance, and role-based experiences for farmers, buyers, and administrators.

> **Decision-support notice:** Prices, forecasts, buyer offers, match scores, and cost deductions shown in the application are estimates or demonstration data unless independently verified. They are not guaranteed market quotes or sale outcomes.

## ✨ What you can do

| Capability | How it helps |
|---|---|
| **Create crop listings** | Record crop, quantity, grade, expected price, and location details. |
| **Compare buyer matches** | Review eligible buyers using crop, grade, quantity, distance, and estimated net-return factors. |
| **Estimate net returns** | Account for configured transport, handling, and loading costs when comparing offers. |
| **Explore price trends** | View historical sample prices and short-horizon forecast guidance. |
| **Coordinate group selling** | Explore collective selling options that can combine farmer supply. |
| **Use multilingual assistance** | Access English and Kannada interface elements, with AI chat and voice-oriented assistance. |
| **Manage role-based workflows** | Support distinct farmer, buyer, and administrator experiences. |

## 🧭 How it works

```mermaid
flowchart LR
    A[Crop listing<br/>crop · grade · quantity · location] --> B[HarvestIQ web interface]
    B --> C[Express API]
    C --> D[Validate listing and buyer requirements]
    D --> E[Match eligible buyers]
    E --> F[Estimate distance and selling costs]
    F --> G[Rank by estimated net return]
    D --> H[Price trend and forecast logic]
    C <--> I[(PostgreSQL<br/>Drizzle ORM)]
    C <--> J[Gemini AI services]
    G --> K[Buyer options and return estimates]
    H --> L[Price trend guidance]
    J --> M[Chat, voice, and image assistance]
    K --> N[Farmer decision support]
    L --> N
    M --> N
```

### Core decision logic

- **Buyer matching and net-return ranking** filters requirements against a listing, estimates the accepted quantity and configured costs, and ranks eligible options by estimated net return.
- **Price-trend forecasting** uses a ridge-regression model with seasonal Fourier features to produce short-horizon price guidance from the available time series.
- **AI assistance** uses Gemini services for supported chat, voice, and image workflows. AI-generated guidance should be reviewed before acting on it.

## 🧰 Technology

- **Frontend:** React 19, TypeScript, Vite
- **API:** Node.js, Express, TypeScript
- **Data:** PostgreSQL, Drizzle ORM
- **Authentication:** Firebase Authentication and Firebase Admin integration
- **AI:** Google GenAI SDK / Gemini API
- **Visualisation and maps:** Recharts and Leaflet
- **UI:** Motion and Lucide icons

## 🚀 Run locally

### Prerequisites

- [Bun](https://bun.sh/) installed
- A PostgreSQL database
- Firebase credentials for the authentication flows you intend to use
- A Gemini API key for AI-powered features

### 1. Get the code and install packages

```bash
git clone https://github.com/sarvesh-b26/HARVESTIQ.git
cd HARVESTIQ
bun install
```

### 2. Configure environment variables

Create a `.env.local` file in the project root:

```env
# PostgreSQL connection settings
SQL_HOST=localhost
SQL_USER=postgres
SQL_PASSWORD=your_password
SQL_DB_NAME=harvestiq

# Gemini-powered features
GEMINI_API_KEY=your_gemini_api_key

# Application URL used by supported server workflows
APP_URL=http://localhost:3000

# Optional administrator setup passcode
ADMIN_PASSCODE=
```

Make sure the PostgreSQL database exists and is reachable before starting the server. Keep real credentials out of source control. Review the repository's schema and database scripts before applying schema changes to a database.

### 3. Start the development server

```bash
bun run dev
```

The app is served by the Express/Vite development server on **port 3000**. Open [http://localhost:3000](http://localhost:3000).

### Available scripts

| Command | Purpose |
|---|---|
| `bun run dev` | Start the development server. |
| `bun run build` | Build the frontend for production. |
| `bun run preview` | Preview the built frontend. |
| `bun run lint` | Run the TypeScript type check. |
| `bun run start` | Start the application server. |

## 🔐 Configuration notes

- The server reads PostgreSQL connection values from `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME`.
- Set `GEMINI_API_KEY` to enable Gemini-backed features.
- Firebase-backed sign-in and protected workflows need the Firebase configuration expected by the application.
- Never commit API keys, passwords, private keys, or production credentials.

## 🗺️ Project status

HarvestIQ is an evolving project. Its interfaces and workflows are designed to demonstrate crop listing, market comparison, buyer matching, and farmer decision support. Availability of market data, buyer offers, distance calculations, and cost assumptions depends on the configured data and implementation. Validate values with current local market sources before making a selling decision.

## 🤝 Contributing

Suggestions and improvements are welcome. Please open an issue to discuss a substantial change, then submit a pull request with a clear summary of the update.

## 📄 License

No license file is currently included in this repository. All rights remain with the project authors unless a license is added.
