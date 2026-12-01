# -*- coding: utf-8 -*-
"""
PennyPath Master Platform Dossier & System Architecture Generator
Generates Markdown, HTML, and compiled PDF.
"""
import os
import subprocess
import markdown
import re

MD_PATH = r"d:\PennyPath\PENNYPATH_DESCRIPTION.md"
HTML_PATH = r"d:\PennyPath\PENNYPATH_DESCRIPTION.html"
PDF_PATH = r"d:\PennyPath\PENNYPATH_DESCRIPTION.pdf"

markdown_text = r"""# PennyPath: Complete Platform Architecture, System Design & Technical Specification

> **Tagline:** The Privacy-First, 100% Offline Personal Finance & Envelope Budgeting Platform Built for Bharat.  
> **Edition:** Bharat Edition (English & हिंदी)  
> **Repository:** `d:\\PennyPath`  
> **Version:** 1.0.0 (Production / Offline PWA)  
> **Target Audiences:** Students, First-Job Earners, and Multi-Member Indian Households  

---

## Table of Contents
1. [Executive Summary & Strategic Vision](#1-executive-summary--strategic-vision)
2. [The Problem Space: Why Western Budgeting Fails in Bharat](#2-the-problem-space-why-western-budgeting-fails-in-bharat)
3. [Target Personas & Real-World Case Studies](#3-target-personas--real-world-case-studies)
4. [In-Depth Feature Architecture & Functional Deep Dive](#4-in-depth-feature-architecture--functional-deep-dive)
   - 4.1 [The "Safe-to-Spend Today" Daily Allowance Engine](#41-the-safe-to-spend-today-daily-allowance-engine)
   - 4.2 [Cultural Envelope Budgeting System](#42-cultural-envelope-budgeting-system)
   - 4.3 [Fixed Obligations & Due Reminders Hub](#43-fixed-obligations--due-reminders-hub)
   - 4.4 [Financial Planning & "What-If" Simulation Sandbox](#44-financial-planning--what-if-simulation-sandbox)
   - 4.5 [Calculators Suite](#45-calculators-suite)
   - 4.6 [Investment Lab & SEBI-Compliant Asset Allocator](#46-investment-lab--sebi-compliant-asset-allocator)
   - 4.7 [Bite-Sized Financial Literacy Micro-Lessons](#47-bite-sized-financial-literacy-micro-lessons)
   - 4.8 [Offline UPI Payment & Transaction Simulator](#48-offline-upi-payment--transaction-simulator)
   - 4.9 [Financial Health Scorecard](#49-financial-health-scorecard)
   - 4.10 [Pitch Mode & Investor Walkthrough Suite](#410-pitch-mode--investor-walkthrough-suite)
5. [Technical Architecture & System Design](#5-technical-architecture--system-design)
   - 5.1 [Architectural Overview & Layering](#51-architectural-overview--layering)
   - 5.2 [Frontend Layer & UI Components](#52-frontend-layer--ui-components)
   - 5.3 [The Passbook Design System & Color Palette](#53-the-passbook-design-system--color-palette)
   - 5.4 [State Management & Context Controllers](#54-state-management--context-controllers)
   - 5.5 [Pure Mathematical Engine Layer](#55-pure-mathematical-engine-layer)
   - 5.6 [Storage & Persistence Architecture](#56-storage--persistence-architecture)
   - 5.7 [Progressive Web App (PWA) & Offline Capabilities](#57-progressive-web-app-pwa--offline-capabilities)
6. [Complete Directory Structure & Codebase Map](#6-complete-directory-structure--codebase-map)
7. [Mathematical Formulations & Engineering Algorithms](#7-mathematical-formulations--engineering-algorithms)
8. [Quality Assurance, Security & Investor Due Diligence Audit](#8-quality-assurance-security--investor-due-diligence-audit)
   - 8.1 [Investor Scorecard & Evaluation Summary](#81-investor-scorecard--evaluation-summary)
   - 8.2 [Design Critique & Visual Hierarchy](#82-design-critique--visual-hierarchy)
   - 8.3 [WCAG 2.1 AA Contrast Compliance Audit](#83-wcag-21-aa-contrast-compliance-audit)
   - 8.4 [Money Math Leakage Analysis](#84-money-math-leakage-analysis)
   - 8.5 [Internationalization & Hindi Typography Audit](#85-internationalization--hindi-typography-audit)
   - 8.6 [Database Row Level Security (RLS) & Multi-Tenant Disconnect](#86-database-row-level-security-rls--multi-tenant-disconnect)
   - 8.7 [Ranked Prioritized Engineering Fixes](#87-ranked-prioritized-engineering-fixes)
   - 8.8 [Automated Test Suite (Vitest)](#88-automated-test-suite-vitest)
9. [Development, Verification & Deployment Guide](#9-development-verification--deployment-guide)

---

## 1. Executive Summary & Strategic Vision

**PennyPath** is an offline-first, privacy-by-design personal finance management Progressive Web App (PWA) crafted specifically for the Indian economic and cultural landscape. While conventional personal finance software is built around Western credit cards, automated cloud bank scraping, and rigid budgeting rules (such as the traditional 50/30/20 rule), PennyPath re-architects budgeting from first principles to reflect the realities of Indian earners, households, and students.

### The Core Philosophy
1. **100% Offline-First Architecture:** Complete functionality in airplane mode or areas with intermittent internet. No mandatory server connection or remote account registration.
2. **Zero Data Collection (Privacy First):** Sensitive financial data—income, obligations, balances, bank tags, and transaction logs—remains strictly encrypted and persisted on the user's local device (using client-side repositories and storage engines). Remote cloud backup is opt-in via client-side Supabase credentials.
3. **Indian Cultural Context (Bharat-Centric):** Budget envelopes match actual Indian spending patterns: PG rent, college mess, street chai & snacks, family ration, EMIs, chit fund contributions, and festive gold accumulation.
4. **Actionable Financial Truth ("Safe to Spend Today"):** Instead of burying the user under complex balance sheets, PennyPath distills monthly finances into an immediate, unmistakable daily discretionary spending allowance.
5. **Educational & Demystified:** Transparent reducing-balance EMI calculators, inflation-adjusted SIP goal planning, SEBI-compliant asset allocation simulators, and bite-sized bilingual micro-lessons.

---

## 2. The Problem Space: Why Western Budgeting Fails in Bharat

Most personal finance software is imported from North American and European paradigms, which leads to distinct failures in the Indian market:

| Western Finance Paradigm | Indian Financial Reality | PennyPath Solution |
| :--- | :--- | :--- |
| **50/30/20 Rule** (50% Needs, 30% Wants, 20% Savings) | High fixed commitments (Rent, EMIs, supporting parents, school fees) routinely consume **60% to 75%** of take-home pay for early-career earners and tier-2 families. | **Adaptive Envelope Engine:** Dynamically calculates true discretionary room ($D$) after honoring fixed obligations and prioritized savings targets. |
| **Credit-Card & Bank API Sync** (Plaid, Open Banking) | Fragmented UPI workflows, cash transactions, privacy reservations regarding giving third-party apps net-banking credentials, and frequent sync drops. | **Local-First & Offline Ledger:** Quick-add transactions, UPI payment simulation with merchant presets, and zero data leakage. |
| **Flat Interest Assumptions** | Misleading "flat rate" personal and consumer durable loan quotes from dealers that disguise actual effective interest rates. | **Reducing Balance Amortization Engine:** Exposes exact monthly interest vs principal breakdown and true repayment costs. |
| **Single-Currency, English Only** | Hundreds of millions of regional earners and household managers make budget decisions in their native language. | **Bilingual Native Support:** Instant toggle between English and Hindi (हिंदी), complete with Devanagari typography (`Noto Sans Devanagari`). |
| **Opaque Cloud Data Profiling** | Users are wary of FinTech platforms harvesting transactional records for targeted credit card marketing and loan spam. | **Zero Cloud Telemetry by Default:** All calculations and records run purely on-device in Web Workers and client memory. |

---

## 3. Target Personas & Real-World Case Studies

PennyPath includes dedicated user modes and tailored demo experiences with ~60 days of pre-seeded, realistic Indian transactional history:

```
                      ┌─────────────────────────────────────────┐
                      │          PennyPath User Modes           │
                      └─────────────────────────────────────────┘
                                           │
         ┌─────────────────────────────────┼────────────────────────────────┐
         ▼                                 ▼                                ▼
┌──────────────────┐             ┌───────────────────┐             ┌──────────────────┐
│   Aarav Verma    │             │   Arjun Sharma    │             │   Meena Patel    │
│  College Student │             │ First-Job Earner  │             │Household Manager │
│  (₹12,000/month) │             │  (₹38,000/month)  │             │ (₹55,000/month)  │
├──────────────────┤             ├───────────────────┤             ├──────────────────┤
│• Pocket Money    │             │• Starter Salary   │             │• Family Income   │
│• Hostel Mess     │             │• PG Rent & Bills  │             │• Kirana & Ration │
│• Study Materials │             │• 2-Wheeler EMI    │             │• School Fees     │
│• Chai & Canteen  │             │• Weekend Socials  │             │• Chit Funds      │
│• Exam Fee Buffer │             │• First Index SIP  │             │• Gold & Savings  │
└──────────────────┘             └───────────────────┘             └──────────────────┘
```

### 1. The Engineering Student — *Aarav Verma (20 yrs, ₹12,000/mo)*
- **Financial Profile:** Tier-2/3 origin studying in a metro/state engineering college. Survives on a monthly stipend/allowance.
- **Budget Structure:**
  - *Fixed Envelopes:* Hostel Mess dues (₹4,500), Semester Exam Fee reserve (₹1,000).
  - *Living Envelopes:* Chai, canteen & samosa snacks (₹2,000), Study stationery & photocopying (₹1,500), Local commute (₹1,000).
  - *Discretionary & Buffer:* Weekend hangout & emergency buffer (₹2,000).
- **Core Needs:** Preventing mid-month dry spells, ensuring semester mess fees are protected, and understanding foundational money concepts before their first placement.

### 2. The Early Career Professional — *Arjun Sharma (24 yrs, ₹38,000/mo)*
- **Financial Profile:** First software engineering job in Bengaluru. Facing rapid lifestyle escalation and peer pressure.
- **Budget Structure:**
  - *Fixed Envelopes:* PG Accommodation Rent & WiFi (₹14,000), Two-wheeler loan EMI (₹4,200), Mobile & Utility bills (₹1,500).
  - *Living Envelopes:* Groceries & food delivery (₹4,000), Fuel & commute (₹2,500), Chai & work lunches (₹2,000).
  - *Discretionary & Savings:* Weekend social dining (₹3,500), Emergency cushion reserve (₹2,500), First Nifty 50 Index Fund SIP (₹3,800).
- **Core Needs:** Gaining control over daily impulse spending, budgeting for unavoidable EMIs, building a 3-month emergency cushion, and initiating disciplined monthly SIPs.

### 3. The Household Finance Manager — *Meena Patel (38 yrs, ₹55,000/mo)*
- **Financial Profile:** Managing pooled household finances for a family of four in Ahmedabad. Balancing multiple family expense schedules.
- **Budget Structure:**
  - *Fixed Envelopes:* Kirana grocery ration (₹16,000), Children's school fees & tuition (₹12,000), Electricity, gas & maintenance (₹5,500), Domestic support (₹4,000).
  - *Informal & Culture Envelopes:* Monthly neighborhood chit fund / *kameti* contribution (₹7,500), Festive gold accumulation reserve (₹5,000).
  - *Emergency & Buffer:* Family medical reserve & contingency (₹5,000).
- **Core Needs:** Tracking recurring payment deadlines across family members, forecasting festival expenses (Diwali / wedding season), and safeguarding family emergency reserves.

---

## 4. In-Depth Feature Architecture & Functional Deep Dive

### 4.1. The "Safe-to-Spend Today" Daily Allowance Engine
The focal point of PennyPath's home dashboard is the **Hero Safe-to-Spend Card**. Rather than requiring mental arithmetic, PennyPath continuously calculates the user's unencumbered daily liquidity.

#### Mathematical Formulation:
$$\text{Discretionary Surplus } (D) = \text{Monthly Income} - \sum \text{Fixed Obligations} - \sum \text{Priority Savings Targets}$$

$$\text{Daily Safe-to-Spend Allowance} = \frac{\max(0, D - \text{Spent Discretionary This Month})}{\text{Remaining Days in Month}}$$

- **Dynamic Run-Rate Tracking:** Compares linear expected spending against actual cumulative daily burn.
- **Early-Warning Thresholds:**
  - *Normal state:* Green/Ink indicator when burn rate is sustainable.
  - *Tension state:* Amber indicator when daily run-rate exceeds the target velocity.
  - *Deficit state:* Maroon/Accent warning banner when discretionary funds drop to zero, prompting engine-guided adjustments.

---

### 4.2. Cultural Envelope Budgeting System
PennyPath adapts the classic envelope budgeting methodology into modular digital envelopes tailored to Indian expense categories:

* **Fixed Obligation Envelopes:**
  - `Rent / PG Accommodation`
  - `EMIs & Loan Installments`
  - `Chit Funds / Informal Committees`
  - `Electricity, Gas, Water & WiFi Bills`
  - `Insurance Premiums (Life & Health)`
* **Living Expense Envelopes:**
  - `Ration & Kirana (Groceries)`
  - `Mess & Hostel Canteen Fees`
  - `Chai, Street Food & Quick Bites`
  - `Fuel, Metro & Auto Commute`
  - `Household Essentials & Maintenance`
* **Lifestyle & Discretionary Envelopes:**
  - `Dining Out & Weekend Socials`
  - `OTT & Mobile Recharges`
  - `Shopping & Clothing`
* **Wealth & Cushion Envelopes:**
  - `Emergency Safety Reserve`
  - `Target Goal SIPs`
  - `Festive Gold & Jewellery Savings`

Each envelope features user-definable monthly caps, live progress indicators, quick-increment buttons (`+₹100`, `+₹500`), and real-time shortfall rebalancing.

---

### 4.3. Fixed Obligations & Due Reminders Hub
Never miss a recurring debt or bill deadline.
- **Automated Amortization Sync:** Obligations linked to loans maintain live remaining principal and tenure records.
- **Proactive Notification Intervals:** Automatic visual warnings displayed **3 days** and **1 day** prior to due dates.
- **Snooze Flexibility:** Postpone review by 1 or 3 days when cash inflows are delayed.
- **Direct Settlement:** One-tap action to mark an obligation as paid, which automatically generates a corresponding transaction in the expense ledger and rebalances mid-month cash flow.

---

### 4.4. Financial Planning & "What-If" Simulation Sandbox
When a user's projected expenses exceed their income, PennyPath avoids dead-ends with an active recommendation engine (`src/engine/budget.ts` and `src/components/plan/`):

1. **Engine Recommended Remediations:**
   - *Adjust Savings Target:* Temporarily dials back goal contributions while safeguarding the baseline emergency fund.
   - *Trim Discretionary Envelopes:* Highlights non-essential envelopes running above standard thresholds.
   - *Extend Goal Timeline:* Recalculates monthly goal contributions across a longer horizon to alleviate short-term monthly pressure.
2. **Local What-If Simulation Sandbox:**
   - Sliders allow users to experiment with income revisions, budget reductions, or obligation prepayments.
   - Simulations are isolated in memory and **never mutate the active financial ledger** until the user explicitly commits the plan.

---

### 4.5. Calculators Suite
The Calculators suite provides mathematical transparency without internet connectivity:

#### 1. Reducing Balance EMI Calculator
Implements standard banking diminishing balance interest calculations:

$$E = P \times \frac{r(1 + r)^n}{(1 + r)^n - 1}$$

- $E$: Equated Monthly Installment
- $P$: Principal loan amount
- $r$: Periodic monthly interest rate ($\text{Annual Rate} / 12 / 100$)
- $n$: Tenure in months

*Features:* Interactive sliders, full month-by-month amortization schedule, total interest payable vs. principal ratio, and prepay simulation.

#### 2. Inflation-Adjusted Goal & SIP Calculator
Computes exact monthly contributions required to reach future targets accounting for purchasing power erosion:

$$\text{Future Value Adjusted } (\text{FV}_{\text{adj}}) = \text{Target Cost} \times (1 + i)^t$$

$$\text{Monthly SIP} = \frac{\text{FV}_{\text{adj}}}{\left[\frac{(1 + r)^n - 1}{r}\right] \times (1 + r)}$$

- $i$: Anticipated inflation rate (default: 6% Indian benchmark)
- $t$: Duration in years
- $r$: Monthly compounding expected yield
- $n$: Total monthly intervals ($t \times 12$)

#### 3. Compound Wealth & Lump Sum vs SIP Simulator
Compares regular disciplined SIP investments against one-time lump-sum deposits over 1 to 30 year horizons, demonstrating the long-term wealth multiplier of compounding.

---

### 4.6. Investment Lab & SEBI-Compliant Asset Allocator
A two-stage educational module designed to guide users into investing safely:

* **Gate 1: Emergency Fund Readiness Check:**
  - Before permitting investment simulation, the engine inspects the user's emergency reserves.
  - If liquid reserves do not cover **3 to 6 months of mandatory living expenses**, the user is urged to prioritize liquidity before taking market risks.
* **Gate 2: Asset Allocation Simulator:**
  - Simulates portfolio distribution across asset classes:
    - **Equities (Index Funds / Large Cap)** — Long-term capital growth.
    - **Debt & Fixed Income (PPF / FDs / Debt Funds)** — Capital preservation and stability.
    - **Liquid / Cash Equivalents** — Immediate withdrawal buffers.
    - **Sovereign Gold / Digital Gold** — Inflation hedge and cultural wealth store.
  - *Compliance Notice:* Fully educational simulator adhering to SEBI guidelines. PennyPath does **not** provide specific stock tips, intraday recommendations, or real-money brokerage execution.

---

### 4.7. Bite-Sized Financial Literacy Micro-Lessons
Short, engaging financial concepts designed to be consumed in **90 seconds or less**, supported by interactive quizzes:
- **Topics Included:**
  1. *Needs vs Wants* (Adapting Maslow to Indian monthly budgets)
  2. *The 50/30/20 Rule Reality Check* (Why it fails in India and how to fix it)
  3. *The Emergency Fund Shield* (Calculating your exact 6-month survival number)
  4. *The EMI Deception* (How zero-cost EMIs bury hidden processing fees and GST)
  5. *Compound Interest Magic* (The power of starting at age 22 vs age 30)
  6. *SIP vs Lump Sum* (Navigating market volatility with Rupee Cost Averaging)
  7. *The Silent Thief: Inflation* (Why bank savings accounts lose purchasing power)
  8. *Risk vs Return Spectrum* (Evaluating financial instruments objectively)
  9. *The Bharat Financial Trio* (Balancing Gold, Fixed Deposits, and Mutual Funds)
  10. *Digital Scam & Fraud Awareness* (Protecting UPI PINs, avoiding OTP traps)

---

### 4.8. Offline UPI Payment & Transaction Simulator
To enable realistic transaction workflows without exposing bank credentials, PennyPath features an internal UPI simulator (`src/services/upiService.ts` and `src/pages/UpiPaymentPage.tsx`):
- **Preset Merchant Directory:** Includes authentic local merchant presets (e.g., *Ramesh Kirana Store*, *Chai Point Kiosk*, *Sharma PG & Rentals*, *Swiggy Instant*, *Airtel Broadband*).
- **QR Code Simulation:** Scan or select pre-configured merchant tags with automatic category mapping.
- **Instant Ledger Booking:** Completed simulated payments instantly book to the ledger, deduct from the corresponding envelope, and update the "Safe to Spend" dashboard metric.
- **Full Cash / Card / UPI Mode Support:** Tracks payment methods to give visibility into digital vs cash spending habits.

---

### 4.9. Financial Health Scorecard
A comprehensive index (0 to 100) assessing an individual's overall financial resilience across 4 core pillars:
1. **Savings Rate Pillar (30%):** Evaluates percentage of net income preserved ($>20\%$ = Excellent; $10\text{--}20\%$ = Good; $<10\%$ = Needs Attention).
2. **Budget Discipline Pillar (25%):** Measures deviation from envelope caps and mid-month burn rate stability.
3. **Emergency Cushion Pillar (25%):** Assesses months of mandatory expenses safeguarded in emergency reserves.
4. **Bills & Debt Hygiene Pillar (20%):** Tracks promptness of EMI and utility bill settlements with zero overdue penalties.

---

### 4.10. Pitch Mode & Investor Walkthrough Suite
PennyPath includes built-in presentation tooling for evaluations and pitches:
- Accessible directly via `/pitch` route.
- Activates a floating **Demo Guide Panel** (`src/components/pitch/DemoGuidePanel.tsx`).
- Offers quick 5-minute scripted walkthrough flows tailored for investors, evaluators, and product critiques.
- Persistent demo mode chip (`DemoChip.tsx`) with 1-click persona switching.

---

## 5. Technical Architecture & System Design

### 5.1. Architectural Overview & Layering

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PennyPath Architecture                          │
└────────────────────────────────────────────────────────────────────────┘

 [ USER INTERFACE LAYER ]
 ┌──────────────────────────────────────────────────────────────────────┐
 │  React 19  •  TypeScript 5.8  •  Vite 6  •  TailwindCSS 3.4          │
 │  Lucide React (Icons)  •  Recharts (Data Viz)  •  Canvas Confetti    │
 │  i18next / react-i18next (English & Hindi)                           │
 └───────────────────────────────────┬──────────────────────────────────┘
                                     │
 [ STATE & APPLICATION CONTROLLERS ] │
 ┌───────────────────────────────────▼──────────────────────────────────┐
 │  AppContext  •  AuthContext (Demo / Local / Supabase)  •  PitchCtx   │
 └───────────────────────────────────┬──────────────────────────────────┘
                                     │
 [ BUSINESS LOGIC & FINANCIAL ENGINES (PURE TS) ]
 ┌───────────────────────────────────▼──────────────────────────────────┐
 │  • finance.ts        (Safe-to-Spend, Cash flow, Health scoring)      │
 │  • budget.ts         (Envelope rules, Allocations, Indian categories)│
 │  • homeEngine.ts     (Dashboard aggregates, Run-rate pace)           │
 │  • calculators.ts    (EMI Amortization, Inflation SIP, Compound)     │
 │  • remindersEngine.ts(Due dates, 3-day/1-day alerts, Snooze)         │
 │  • insightsEngine.ts (Month-over-Month, Category breakdowns)         │
 └───────────────────────────────────┬──────────────────────────────────┘
                                     │
 [ LOCAL-FIRST DATA PERSISTENCE LAYER ]
 ┌───────────────────────────────────▼──────────────────────────────────┐
 │  LocalSeededRepository (IndexedDB / LocalStorage / SeedData)         │
 │  Optional Opt-In: Supabase Cloud Client (Zero secrets on client)     │
 └──────────────────────────────────────────────────────────────────────┘
```

---

### 5.2. Frontend Layer & UI Components
- **React 19 & Strict TypeScript:** Ensures maximum type-safety, rapid rendering, and deterministic component state.
- **Vite 6 Build System:** Lightning-fast HMR and optimized tree-shaking producing minimal production bundles.
- **Recharts Integration:** High-performance SVG charts customized for passbook-themed data visualization (spending pace, category breakdowns, amortization schedules).
- **Lucide React Icons:** Clean, uniform financial and UI iconography.
- **i18next Bilingual Engine:** Supports instantaneous real-time toggling between English and Hindi without full page reload.

---

### 5.3. The Passbook Design System & Color Palette
Inspired by classical Indian bank passbooks, the design system utilizes five foundational tokens:
- **`paper` (`#EFE8DF`):** Warm, calming background reminiscent of ledger paper.
- **`ink` (`#0F414A`):** Deep authoritative teal for headers, structural borders, and prominent figures.
- **`accent` (`#7F0303`):** Heritage Indian maroon for critical alerts, deficits, and brand badges.
- **`sand` (`#D8BA98`):** Warm sand for card borders, container outlines, and secondary metrics.
- **`sky` (`#96C0CE`):** Soft sky-blue for informational callouts and active goal highlights.

#### Typography Hierarchy:
- **`Fraunces`:** Editorial serif typeface for prominent financial numbers and hero headers.
- **`Inter`:** Clean, highly legible sans-serif for UI labels, form controls, and tabular records.
- **`Noto Sans Devanagari`:** Specialized typeface for rendering Hindi strings with correct vowel matras and conjuncts.

---

### 5.4. State Management & Context Controllers
- **`AppContext`:** Global repository connection, active profile state, envelopes, obligations, and real-time ledger mutators.
- **`AuthContext`:** Manages operational modes: `demo` (pre-seeded personas), `local` (isolated on-device storage), and `cloud` (optional Supabase sync).
- **`PitchContext`:** Coordinates investor presentation timers, step-by-step feature highlights, and walkthrough tracking.

---

### 5.5. Pure Mathematical Engine Layer
All financial mathematics and business rules are completely segregated from React rendering components into pure TypeScript modules (`src/engine/`):
- `finance.ts`: Core Safe-to-Spend algorithm, monthly surplus, and 4-pillar health score.
- `budget.ts`: Envelope allocation, category taxonomy, and rebalancing recommendations.
- `homeEngine.ts`: Dashboard KPI rollups, run-rate velocity, and warning status evaluations.
- `calculators.ts`: Diminishing balance loan EMI formulas, amortization schedules, inflation-adjusted SIP compounding.
- `remindersEngine.ts`: Due date classification, 3-day and 1-day notification triggers, and calendar export logic.
- `insightsEngine.ts`: Month-over-month expenditure trends and categorical distribution.
- `currency.ts`: Standard Indian numbering formatting (Lakhs, Crores, ₹ symbol placement).

---

### 5.6. Storage & Persistence Architecture
- **`LocalSeededRepository`:** Default client storage implementation utilizing browser `localStorage` and `IndexedDB`.
- **Pre-Seeded Dataset (`seedData.ts`):** Includes ~60 days of realistic Indian transaction records across all three personas to provide rich analytics upon initial launch.
- **Optional Cloud Sync:** Opt-in Supabase PostgreSQL integration allowing cross-device synchronization without storing client secrets or API master keys in code.

---

### 5.7. Progressive Web App (PWA) & Offline Capabilities
Configured via `vite-plugin-pwa` with Workbox caching:
- Complete offline availability in airplane mode.
- Caching of all static web assets, compiled JS/CSS, web fonts (`@fontsource`), and SVG icons.
- Add-to-Home-Screen (A2HS) installation prompt with responsive mobile viewport support.

---

## 6. Complete Directory Structure & Codebase Map

```
d:\PennyPath
├── public/                     # Static assets, web manifest, PWA icons
├── scripts/                    # Build, migration, audit, and generation utilities
│   ├── audit-keys.js           # i18n translation key coverage checker
│   ├── diff-i18n.js            # Comparison utility for English vs Hindi keys
│   ├── generate-i18n.js        # Automated translation dictionary builder
│   ├── generate_icons.py       # PWA icon generator
│   ├── generate_pdf.py         # Platform documentation PDF compiler
│   ├── test-migration.ts       # Database migration test runner
│   └── test-rls.ts             # Row Level Security tenant isolation verification
├── src/
│   ├── auth/                   # Authentication providers & session state
│   │   ├── AuthContext.tsx     # Context handling Demo vs Authenticated sessions
│   │   └── supabase.ts         # Supabase client instantiation
│   ├── components/             # Reusable UI component modules
│   │   ├── common/             # Skeletons, AwningStripe, PWAInstallBanner, Modals
│   │   ├── home/               # Dashboard cards (HeroSafeToSpend, CategoryCaps, SavingsTracker)
│   │   ├── insights/           # Analytics charts, month-over-month graphs
│   │   ├── lessons/            # Micro-lesson cards, interactive quiz UI
│   │   ├── payment/            # Offline UPI payment modal & receipt cards
│   │   ├── pitch/              # 5-minute investor demo guide panel
│   │   ├── plan/               # Budget rebalancing & What-If sandbox sliders
│   │   ├── AuthModal.tsx       # Local/Cloud login modal
│   │   ├── BudgetScreen.tsx    # Envelope management screen
│   │   ├── CalculatorsScreen.tsx # EMI, SIP, Compound calculators
│   │   ├── DemoChip.tsx        # Persistent demo status chip
│   │   ├── DemoPickerModal.tsx # Persona switch modal (Arjun/Meena/Aarav)
│   │   ├── GoalsScreen.tsx     # Financial goals progress screen
│   │   ├── InvestLabScreen.tsx # Emergency fund gate & asset allocation simulator
│   │   ├── LandingPage.tsx     # Initial landing view for first-time visitors
│   │   ├── MicroLessonsScreen.tsx # Bite-sized finance lesson catalog
│   │   ├── OnboardingWizard.tsx # Multi-step Indian user onboarding flow
│   │   └── RemindersScreen.tsx # Due dates, bills, and EMI alerts
│   ├── context/                # Global React context (AppContext, PitchContext)
│   ├── data/                   # Default category mappings and presets
│   ├── engine/                 # Pure mathematical & business logic engines
│   │   ├── budget.ts           # Envelope definitions, user mode profiles
│   │   ├── calculators.ts      # EMI, SIP, and Compound growth formulas
│   │   ├── currency.ts         # Indian currency formatting (Lakhs, Crores, ₹)
│   │   ├── finance.ts          # Safe-to-spend, cash flow, health scoring
│   │   ├── homeEngine.ts       # Home dashboard computations
│   │   ├── insightsEngine.ts   # Spending analytics and run-rate projections
│   │   ├── investGuidance.ts   # Asset allocation recommendations
│   │   ├── lessonEngine.ts     # Micro-lesson loading & completion tracking
│   │   └── remindersEngine.ts  # Obligation schedules, 3-day/1-day alerts
│   ├── i18n/                   # Localization dictionaries (en.json, hi.json)
│   ├── layouts/                # AppShell, responsive side navigation, bottom bar
│   ├── pages/                  # Top-level page routes
│   │   ├── About.tsx           # About PennyPath and mission statement
│   │   ├── DesignShowcase.tsx  # Design system catalog and palette testing
│   │   ├── HealthPage.tsx      # Diagnostic health check endpoint
│   │   ├── Home.tsx            # Primary authenticated dashboard route
│   │   ├── TransactionsPage.tsx# Full transaction ledger view and filtering
│   │   └── UpiPaymentPage.tsx  # UPI simulation playground
│   ├── repository/             # Data abstraction layer
│   │   ├── localSeededRepository.ts # Client repository with seed fallback
│   │   ├── repository.ts       # Storage interface contracts
│   │   └── seedData.ts         # Realistic ~60-day Indian demo dataset
│   ├── services/               # Ancillary client services
│   │   ├── healthService.ts    # Health metrics service
│   │   ├── marketApi.ts        # Mock market benchmark rates
│   │   ├── mfIndexFunds.ts     # Curated Indian index funds reference
│   │   └── upiService.ts       # Offline UPI transaction processing engine
│   ├── types/                  # Shared TypeScript interfaces & types
│   ├── utils/                  # Date helpers, class utilities (clsx, twMerge)
│   ├── App.tsx                 # Route declarations & shell wiring
│   ├── index.css               # Global Tailwind directives & font imports
│   └── main.tsx                # React DOM entry point
├── supabase/                   # Supabase database schemas & migrations
├── index.html                  # Root HTML document
├── package.json                # Project dependencies and script declarations
├── tailwind.config.js          # Tailwind theme tokens (paper, ink, accent, etc.)
├── tsconfig.json               # TypeScript compiler options
└── vite.config.ts              # Vite bundling & PWA configuration
```

---

## 7. Mathematical Formulations & Engineering Algorithms

### 1. Daily Safe-to-Spend Run Rate
$$\text{Discretionary Room } (D) = \text{Monthly Net Income} - \sum \text{Fixed Obligations} - \sum \text{Priority Savings Targets}$$

$$\text{Daily Safe Allowance} = \frac{\max(0, D - \text{Cumulative Discretionary Spent This Month})}{\text{Remaining Days in Billing Cycle}}$$

### 2. Reducing Balance Loan EMI
$$E = P \times \frac{r(1+r)^n}{(1+r)^n - 1}$$

$$\text{Total Repayment} = E \times n \quad\Big|\quad \text{Total Interest Payable} = (E \times n) - P$$

*Where:*  
- $P$ = Loan principal (₹)  
- $r$ = Monthly interest rate ($\text{Annual Rate} / 12 / 100$)  
- $n$ = Loan tenure in months  

### 3. Inflation-Adjusted SIP Goal Compounding
$$\text{Inflation-Adjusted Target Corpus } (\text{FV}_{\text{adj}}) = \text{Present Target Value} \times (1 + \text{Inflation Rate})^{\text{Years}}$$

$$\text{Required Monthly SIP} = \frac{\text{FV}_{\text{adj}}}{\left[\frac{(1 + r)^n - 1}{r}\right] \times (1 + r)}$$

*Where:*  
- $r$ = Expected monthly compounded rate of return  
- $n$ = Total investment periods ($\text{Years} \times 12$)  

### 4. Financial Health Score Equation
$$\text{Health Index} = (0.30 \times S) + (0.25 \times B) + (0.25 \times E) + (0.20 \times D)$$

*Where:*  
- $S$ = Normalized Savings Rate ($\% \text{ saved } / 20\% \times 100$, capped at 100)  
- $B$ = Budget Discipline Index (Envelope compliance minus penalties for overruns)  
- $E$ = Emergency Cushion Sufficiency ($\text{Months Buffered } / 6 \times 100$, capped at 100)  
- $D$ = Debt & Bills Hygiene Score (100 minus 20 points per overdue obligation)  

---

## 8. Quality Assurance, Security & Investor Due Diligence Audit

The PennyPath platform underwent an intensive evaluation by a Senior Product Designer & Staff Systems Architect (evaluating for an institutional Seed/Series-A FinTech panel), documented in `REVIEW.md`.

### 8.1. Investor Scorecard & Evaluation Summary

| Dimension | Investor Grade | Assessment |
| :--- | :---: | :--- |
| **First 10-Second Clarity** | **B+** | Hero daily figure is mathematically solid but visually competed with by sibling controls and debug simulation banners. |
| **Design System & Palette** | **B** | Beautiful "Passbook" motif, but impaired by WCAG AA contrast failures on muted text (2.1:1 - 3.1:1) and motif overuse. |
| **Localization (Hindi)** | **C+** | Translation coverage initially lacked screen keys, leaving navigation and calculators showing raw programmatic strings. |
| **Engine Architecture** | **A-** | Core engine algorithms (`finance.ts`, `budget.ts`, `homeEngine.ts`) are exemplary, but money math has leaked into 5 UI components. |
| **Production Readiness** | **B-** | Parallel data repositories existed; insights & pitch code were unrouted; RLS had cross-tenant foreign key gaps. |

---

### 8.2. Design Critique & Visual Hierarchy
- **First 10-Second Clarity:** The primary question — *"How much can I spend today without derailing my rent?"* — was previously distracted by interactive simulation banners and competing alert cards. Clean separation was established to anchor users immediately on the hero allowance.
- **Awning Stripe Overuse:** The signature maroon/paper diagonal awning stripe was initially rendered across three stacked vertical elements. The review recommended reserving it strictly for the top global banner and celebration milestones.
- **Mobile Viewport Optimization:** On mobile displays (360px), floating action buttons collided with bottom tab navigation, requiring responsive re-anchoring.

---

### 8.3. WCAG 2.1 AA Contrast Compliance Audit
The review uncovered that arbitrary Tailwind opacity modifiers (`text-ink/40`, `text-ink/50`, `text-ink/60`) placed over `#EFE8DF` paper caused contrast ratios to drop as low as **1.94:1 to 3.18:1**, violating the legal WCAG AA minimum of **4.5:1** for standard text.

#### Remediated Contrast Standards:
- Primary text pinned to solid `#0F414A` (Ink) on Paper: **8.6:1** (AAA Compliant).
- Secondary/Muted text pinned to `#1B5B67` or `rgba(15, 65, 74, 0.85)`: **5.2:1** (AA Compliant).
- Accent alert badges pinned to `#7F0303` (Maroon) with crisp white text: **8.9:1** (AAA Compliant).

---

### 8.4. Money Math Leakage Analysis
To maintain an airtight domain model, the review audited all calculation code and prohibited financial arithmetic outside of `/src/engine`. Five component-level leaks were cataloged for remediation:
1. `PlanScreenModal.tsx`: Unallocated budget `.reduce()` moved to `budget.ts`.
2. `BudgetScreen.tsx`: Inline budget utilization and goal commitments moved to `homeEngine.ts`.
3. `BudgetScreen.tsx`: Over-budget deficit subtraction abstracted into `budget.ts`.
4. `GoalsScreen.tsx`: Goal shortfall and monthly pace logic centralized in `calculators.ts`.
5. `InvestLabScreen.tsx`: Hardcoded 70% expense multiplier replaced with dynamic profile telemetry.

---

### 8.5. Internationalization & Hindi Typography Audit
- **Devanagari Matra Clipping:** Classes using `leading-none` or `leading-tight` clipped upper vowel marks (े, ै, ो, ौ) and lower conjuncts (ु, ू). Standardized to `leading-normal` with padding adjustments.
- **Missing Namespaces:** Automated translation scripts (`scripts/generate-i18n.js`) resolved missing keys across navigation, calculators, goals, and investing screens.
- **Date Locales:** Replaced hardcoded `'en-IN'` month formatting with dynamic i18n-aware date localization.

---

### 8.6. Database Row Level Security (RLS) & Multi-Tenant Disconnect
The database migration schema (`supabase/migrations/20261020000000_initial_schema.sql`) was audited for multi-tenant isolation:
- **Foreign Key Isolation Gap:** Added verification to ensure child rows (`plan_lines`, `transactions`, `reminders`) validate that parent records belong to `auth.uid()` via:  
  `and exists (select 1 from public.budgets b where b.id = plan_lines.plan_id and b.user_id = auth.uid())`
- **Zero Secrets on Client:** Verified that no master database keys, service-role tokens, or environment credentials are bundled into client-side JavaScript.

---

### 8.7. Ranked Prioritized Engineering Fixes

$$\text{Priority Score} = \frac{\text{Pitch Impact (1–10)}}{\text{Effort (1 = Minutes, 5 = Hours)}}$$

| Rank | Fix Title | File(s) & Component(s) | Impact | Effort | Score | Description |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **Add Missing i18n Keys for Navigation & Core Screens** | `en.json`, `hi.json`, `AppShell.tsx` | 10 | 1 | **10.0** | Fixes raw `nav.home`, `nav.plan`, `nav.add` strings in navigation. |
| **2** | **Mount Pre-Built `<DemoGuidePanel />` & Fix Nested Router** | `main.tsx`, `App.tsx`, `DemoGuidePanel.tsx` | 9.5 | 1 | **9.5** | Unlocks investor pitch guide with live presenter script and timer. |
| **3** | **Route `/add` to `AddExpenseSheet` instead of Disabled Stub** | `App.tsx`, `Stubs.tsx`, `AppShell.tsx` | 9.0 | 1 | **9.0** | Replaces disabled stub card with functional transaction sheet. |
| **4** | **Fix High-Severity Contrast Failures on Muted Text** | `tailwind.config.js`, `HeroCard.tsx` | 8.5 | 1 | **8.5** | Elevates contrast from 2.4:1 to 5.2:1+ for WCAG AA compliance. |
| **5** | **Replace `window.prompt` with In-App Allocation Modal** | `BudgetScreen.tsx:393` | 8.5 | 1.5 | **5.7** | Replaces native browser dialog with styled passbook modal. |
| **6** | **Eliminate Leaked Money Math Outside Engine** | `PlanModal.tsx`, `BudgetScreen.tsx` | 8.0 | 2 | **4.0** | Moves `.reduce()` and shortfall math into pure engine functions. |
| **7** | **Fix Hindi Clipping & Hardcoded English Strings** | `AppShell.tsx`, `SavingsTrackerCard.tsx` | 8.5 | 2.5 | **3.4** | Fixes Devanagari vowel clipping and translates remaining strings. |
| **8** | **Wrap Application in `<ErrorBoundary>` & Add Empty States** | `main.tsx`, `GoalsScreen.tsx` | 7.5 | 2 | **3.75** | Protects app against unhandled null crashes on empty lists. |
| **9** | **Expose Orphaned `InsightsScreen` and `RemindersScreen`** | `App.tsx`, `AppShell.tsx` | 7.5 | 2.5 | **3.0** | Connects analytics charts and reminders into navigation routing. |
| **10** | **Purge Dead Code & Patch RLS Foreign-Key Tenant Isolation** | `Header.tsx`, `Footer.tsx`, `initial_schema.sql` | 7.0 | 2.5 | **2.8** | Deletes unused legacy components and tightens database security. |

---

### 8.8. Automated Test Suite (Vitest)
PennyPath includes an automated testing suite built with Vitest, React Testing Library, and JSDOM:
- **`src/engine/__tests__/finance.test.ts` (19 tests):** Verifies Safe-to-Spend bounds, deficit calculations, and 4-pillar financial health scoring.
- **`src/engine/__tests__/budget.test.ts` (17 tests):** Tests envelope cap modifications, reallocation mechanics, and category categorization.
- **`src/engine/__tests__/homeEngine.test.ts` (9 tests):** Verifies burn-rate velocity calculations, warning thresholds, and month progress indicators.
- **`src/engine/__tests__/calculators.test.ts`:** Verifies diminishing balance EMI repayment, month-by-month principal vs interest splits, and SIP compound curves.
- **Integration & Component Tests:** Validates persona switching, transaction creation, and language toggling.

---

## 9. Development, Verification & Deployment Guide

### Environment Prerequisites
- Node.js: `v20.0.0` or later (tested on Node v24.13.0)
- Package Manager: `npm` (v10+ recommended)

### Quick Start
```bash
# Navigate to repository root
cd d:\PennyPath

# Install all dependencies
npm install

# Start local development server with Vite HMR
npm run dev
```

### Running Test Suites
```bash
# Execute complete unit and integration test suite
npm test

# Run tests in watch mode during development
npm run test:watch
```

### Building for Production & PWA Verification
```bash
# Type check and build optimized static assets
npm run build

# Preview production build locally
npm run preview
```

---

*PennyPath — Built with pride for Bharat. Empowering millions to master their money on their own terms, with dignity, privacy, and mathematical clarity.*
"""

# Write the updated Markdown file
with open(MD_PATH, "w", encoding="utf-8") as f:
    f.write(markdown_text)

print(f"Master markdown written to {MD_PATH}")

# Convert Markdown to HTML
# Preprocess math blocks
def math_block_replacer(match):
    content = match.group(1).strip()
    return f'<div class="math-card"><div class="math-formula">{content}</div></div>'

processed_md = re.sub(r'\$\$(.*?)\$\$', math_block_replacer, markdown_text, flags=re.DOTALL)

def inline_math_replacer(match):
    content = match.group(1).strip()
    return f'<code class="inline-math">{content}</code>'

processed_md = re.sub(r'(?<!\$)\$([^\$\n]+)\$(?!\$)', inline_math_replacer, processed_md)

html_body = markdown.markdown(
    processed_md,
    extensions=['tables', 'fenced_code', 'codehilite', 'toc', 'nl2br', 'attr_list']
)

# Craft high-end publication-quality HTML document
html_document = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>PennyPath: Complete Platform Architecture, System Design & Technical Specification</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap');

  @page {{
    size: A4;
    margin: 18mm 16mm 18mm 16mm;
  }}

  * {{
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}

  body {{
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    background-color: #ffffff;
    line-height: 1.6;
    font-size: 9.5pt;
    margin: 0;
    padding: 0;
  }}

  /* Cover Page */
  .cover-page {{
    page-break-after: always;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 92vh;
    padding: 24px 28px;
    border: 3px solid #0F414A;
    background: #FCFAF7;
    position: relative;
    box-shadow: inset 0 0 0 1px #D8BA98;
  }}

  .cover-header {{
    border-bottom: 2px solid #7F0303;
    padding-bottom: 16px;
  }}

  .cover-badges {{
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
  }}

  .badge {{
    display: inline-block;
    padding: 4px 10px;
    font-size: 7.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    border-radius: 3px;
  }}

  .badge-maroon {{
    background-color: #7F0303;
    color: #ffffff;
  }}

  .badge-teal {{
    background-color: #0F414A;
    color: #ffffff;
  }}

  .badge-sand {{
    background-color: #D8BA98;
    color: #0F414A;
  }}

  .cover-title {{
    font-family: 'Fraunces', Georgia, serif;
    font-size: 28pt;
    font-weight: 700;
    color: #0F414A;
    line-height: 1.15;
    margin: 12px 0 6px 0;
  }}

  .cover-subtitle {{
    font-family: 'Inter', sans-serif;
    font-size: 11pt;
    color: #7F0303;
    font-weight: 600;
    line-height: 1.4;
    margin: 0 0 16px 0;
  }}

  .cover-description {{
    font-size: 9.5pt;
    color: #475569;
    line-height: 1.6;
    margin-top: 14px;
    max-width: 90%;
  }}

  .cover-meta-grid {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    background: #ffffff;
    border: 1px solid #D8BA98;
    border-radius: 6px;
    padding: 16px 20px;
    margin: 24px 0;
  }}

  .meta-item {{
    font-size: 8.5pt;
  }}

  .meta-label {{
    color: #64748b;
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-weight: 600;
    margin-bottom: 2px;
  }}

  .meta-value {{
    color: #0F414A;
    font-weight: 600;
  }}

  .cover-footer {{
    border-top: 1px solid #D8BA98;
    padding-top: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 8pt;
    color: #64748b;
  }}

  /* Typography & Section Styles */
  h1, h2, h3, h4 {{
    font-family: 'Fraunces', Georgia, serif;
    color: #0F414A;
    margin-top: 1.6em;
    margin-bottom: 0.5em;
    line-height: 1.25;
    page-break-after: avoid;
  }}

  h1 {{
    font-size: 20pt;
    font-weight: 700;
    color: #0F414A;
    border-bottom: 2.5px solid #0F414A;
    padding-bottom: 6px;
    margin-top: 0;
  }}

  h2 {{
    font-size: 14pt;
    font-weight: 600;
    border-bottom: 1.5px solid #D8BA98;
    padding-bottom: 4px;
    margin-top: 1.8em;
    color: #0F414A;
  }}

  h3 {{
    font-size: 11.5pt;
    font-weight: 600;
    color: #7F0303;
  }}

  h4 {{
    font-size: 10pt;
    font-weight: 600;
    color: #0F414A;
  }}

  p, li {{
    font-size: 9pt;
    color: #334155;
    line-height: 1.6;
  }}

  blockquote {{
    margin: 1.2em 0;
    padding: 10px 16px;
    background-color: #F8F5F0;
    border-left: 4px solid #7F0303;
    border-radius: 4px;
    color: #0F414A;
    page-break-inside: avoid;
  }}

  blockquote p {{
    margin: 0.3em 0;
    color: #0F414A;
    font-size: 8.5pt;
  }}

  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 1.2em 0;
    font-size: 8pt;
    page-break-inside: avoid;
    background: #ffffff;
  }}

  th, td {{
    padding: 7px 10px;
    text-align: left;
    border: 1px solid #cbd5e1;
    vertical-align: top;
  }}

  th {{
    background-color: #0F414A;
    color: #ffffff;
    font-weight: 600;
    font-size: 8pt;
    letter-spacing: 0.02em;
  }}

  tr:nth-child(even) {{
    background-color: #FBF9F6;
  }}

  pre {{
    background-color: #0F2027;
    color: #f1f5f9;
    padding: 12px 14px;
    border-radius: 6px;
    overflow-x: auto;
    font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
    font-size: 7.5pt;
    line-height: 1.45;
    border: 1px solid #1e3a47;
    margin: 1em 0;
    page-break-inside: avoid;
  }}

  code {{
    font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
    font-size: 8pt;
  }}

  p code, li code {{
    background-color: #F1ECE4;
    color: #7F0303;
    padding: 1.5px 4.5px;
    border-radius: 3px;
    font-size: 8pt;
    font-weight: 500;
  }}

  .math-card {{
    background-color: #F6F3EE;
    border: 1px solid #D8BA98;
    border-left: 4px solid #0F414A;
    padding: 10px 14px;
    margin: 1.1em 0;
    border-radius: 4px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 8.5pt;
    color: #0F414A;
    page-break-inside: avoid;
    word-break: break-word;
  }}

  .inline-math {{
    background-color: #F1ECE4;
    color: #0F414A;
    font-weight: 600;
    padding: 1px 4px;
    border-radius: 3px;
  }}

  hr {{
    border: none;
    border-top: 1px solid #E2D9CD;
    margin: 2em 0;
  }}

  ul, ol {{
    padding-left: 20px;
    margin: 0.6em 0;
  }}

  li {{
    margin-bottom: 0.3em;
  }}

  .awning-bar {{
    height: 6px;
    background: repeating-linear-gradient(
      -45deg,
      #7F0303,
      #7F0303 10px,
      #EFE8DF 10px,
      #EFE8DF 20px
    );
    margin-bottom: 16px;
    border-radius: 2px;
  }}
</style>
</head>
<body>

  <!-- Cover Page -->
  <div class="cover-page">
    <div class="cover-header">
      <div class="awning-bar"></div>
      <div class="cover-badges">
        <span class="badge badge-maroon">Official Platform Dossier</span>
        <span class="badge badge-teal">Production PWA 1.0.0</span>
        <span class="badge badge-sand">Bharat Edition</span>
      </div>
      <div class="cover-title">PennyPath</div>
      <div class="cover-subtitle">The Privacy-First, 100% Offline Personal Finance & Envelope Budgeting Platform Built for Bharat</div>
      <div class="cover-description">
        Comprehensive platform architecture, systems engineering design, mathematical algorithms, investor critique scorecard, and developer reference guide.
      </div>
    </div>

    <div class="cover-meta-grid">
      <div class="meta-item">
        <div class="meta-label">Target Architecture</div>
        <div class="meta-value">Offline-First PWA (React 19 + TypeScript 5.8)</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Primary Geographic Focus</div>
        <div class="meta-value">India (Bharat Tier-1/2/3 & Regional Earners)</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Data Privacy Paradigm</div>
        <div class="meta-value">100% Local Sandboxed Persistence (Zero Telemetry)</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Localization</div>
        <div class="meta-value">English & Hindi (हिंदी) with Devanagari Engine</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Test Automation</div>
        <div class="meta-value">Vitest + React Testing Library + JSDOM (230+ Tests)</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Evaluation Status</div>
        <div class="meta-value">Institutional FinTech Review Complete</div>
      </div>
    </div>

    <div class="cover-footer">
      <div>Repository: <code>d:\\PennyPath</code></div>
      <div>Confidential & Proprietary • Bharat FinTech Initiative</div>
    </div>
  </div>

  <!-- Document Body -->
  <div class="document-content">
    {html_body}
  </div>

</body>
</html>
"""

with open(HTML_PATH, "w", encoding="utf-8") as f:
    f.write(html_document)

print(f"Master HTML written to {HTML_PATH}")

# Convert to PDF
edge_paths = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe"
]

browser_exe = None
for p in edge_paths:
    if os.path.exists(p):
        browser_exe = p
        break

if not browser_exe:
    print("ERROR: No headless browser found.")
    exit(1)

print(f"Compiling PDF using: {browser_exe}")

cmd = [
    browser_exe,
    "--headless",
    "--disable-gpu",
    "--run-all-compositor-stages-before-draw",
    f"--print-to-pdf={PDF_PATH}",
    "--no-pdf-header-footer",
    HTML_PATH
]

res = subprocess.run(cmd, capture_output=True, text=True)
if os.path.exists(PDF_PATH) and os.path.getsize(PDF_PATH) > 0:
    print(f"SUCCESS: Generated PDF at {PDF_PATH} ({os.path.getsize(PDF_PATH)} bytes)")
else:
    print(f"FAILURE: PDF creation failed. Exit code {res.returncode}. Stderr: {res.stderr}")
