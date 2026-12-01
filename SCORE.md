# PennyPath Financial Health Score Specification (Phase 2)

> **Document Status:** Active Specification  
> **Module Source:** `src/engine/finance.ts`  
> **UI Presentation:** `src/components/insights/HealthScoreDetailPage.tsx` and `src/components/home/HomeDashboard.tsx`  
> **Unit Test Suite:** `src/engine/__tests__/finance.phase2.test.ts`

---

## 1. Overview & Architectural Principles

Most financial applications embarrassment-test themselves by presenting opaque, uncalibrated, or black-box "credit/financial health scores" that fluctuate arbitrarily without clear mathematical explanations. 

In **PennyPath**, the Financial Health Score is:
1. **100% Deterministic & Pure:** Evaluated in a single pure module (`src/engine/finance.ts`) with no network requests, DOM dependencies, or state mutations.
2. **Transparent:** Every user sees the exact formula, their score on each pillar (0–100), the weight of each pillar, and actionable steps to improve.
3. **Calibrated to Indian Household Reality:** Tailored to early-career professionals, students, and middle-income families navigating UPI transactions, EMIs, and essential living buffers.

---

## 2. The Four Pillars & Weight Distribution

The composite score spans **0 to 100 points**. It is computed from four independent factors, each normalized onto a **0–100 scale**, multiplied by its documented weight, and summed:

$$\text{Financial Health Score} = \sum (\text{Factor Score}_i \times \text{Weight}_i)$$

| Factor # | Pillar Name | Engine Key | Weight (%) | Weight (Decimal) | Max Points |
| :---: | :--- | :--- | :---: | :---: | :---: |
| **1** | **Savings & Investment Rate** | `savingsRate` | **30%** | `0.30` | 30 |
| **2** | **Budget Discipline & Caps** | `budgetDiscipline` | **25%** | `0.25` | 25 |
| **3** | **Emergency Cushion Buffer** | `emergencyCushion` | **25%** | `0.25` | 25 |
| **4** | **Bills & Dues Punctuality** | `billsPunctuality` | **20%** | `0.20` | 20 |
| **Total** | | | **100%** | **1.00** | **100** |

---

## 3. Pillar Formulations & Benchmarks

### Pillar 1: Savings & Investment Rate (`savingsRate`)
* **Weight:** 30% (`0.30`)
* **Benchmark:** Retaining $\ge 20\%$ of gross monthly income towards savings goals, SIPs, or emergency buffers.
* **Input:** `savingsRate` as a decimal ($0.20$) or percentage ($20$).
* **Formula:**
  $$\text{Savings Score} = \min\left(100, \max\left(0, \text{round}\left(\frac{\text{normSavingsRate}}{0.20} \times 100\right)\right)\right)$$
* **Scoring Rules:**
  - $\ge 20\%$ savings rate achieves full **100 points** ($\to 30.0$ weighted points).
  - $10\%$ savings rate achieves **50 points** ($\to 15.0$ weighted points).
  - $0\%$ savings rate achieves **0 points** ($\to 0.0$ weighted points).

---

### Pillar 2: Budget Discipline & Envelope Caps (`budgetDiscipline`)
* **Weight:** 25% (`0.25`)
* **Benchmark:** Keeping variable expenses within allocated envelope boundaries ($\le 100\%$ budget utilization).
* **Input:** `budgetDiscipline` (or `budgetAdherence`) as a ratio ($\le 1.0$) or percentage ($100$).
* **Formula:**
  $$\text{Discipline Score} = \min\left(100, \max\left(0, \text{round}(\text{adherenceRatio} \times 100)\right)\right)$$
* **Overspending Penalty:**
  - Total spending $\le 100\%$ of allocated variable budget: **100 points** ($\to 25.0$ weighted points).
  - Adherence is the share of the allocation still respected: $\text{adherence} = 1 - \frac{\text{spent} - \text{allocated}}{\text{allocated}}$ when overspent.
  - Spending at $125\%$ → adherence $75\%$ → **75 points** ($\to 18.75$ weighted points).
  - Spending at $150\%$ → adherence $50\%$ → **50 points** ($\to 12.5$ weighted points).
  - Spending at $200\%$ → adherence $0\%$ → **0 points**.
  - A net refund that pushes spending below the allocation is credited at **100 points**, never above.

---

### Pillar 3: Emergency Cushion Buffer (`emergencyCushion`)
* **Weight:** 25% (`0.25`)
* **Benchmark:** Maintaining 6 months of essential living expenses in liquid or ultra-safe reserves (FD, liquid funds, savings account).
* **Input:** `emergencyMonths` (saved balance / essential monthly burn).
* **Formula:**
  $$\text{Cushion Score} = \min\left(100, \max\left(0, \text{round}\left(\frac{\text{emergencyMonths}}{6} \times 100\right)\right)\right)$$
* **Scoring Rules:**
  - $\ge 6.0$ months of essential living expenses: **100 points** ($\to 25.0$ weighted points).
  - $3.0$ months of essential expenses: **50 points** ($\to 12.5$ weighted points).
  - $1.0$ month of essential expenses: **17 points** ($\to 4.25$ weighted points).
  - $< 1.0$ month: triggers critical warning alert.

---

### Pillar 4: Bills & Dues Punctuality (`billsPunctuality`)
* **Weight:** 20% (`0.20`)
* **Benchmark:** 100% on-time bill and EMI clearance, zero overdue debts, and Debt-to-Income (DTI) ratio $\le 20\%$.
* **Input:** `billsPunctuality` percentage or `debtToIncome` ratio.
* **Formula (when evaluating DTI):**
  - $\text{normDTI} \le 0.20 \implies \text{Score} = 100$
  - $\text{normDTI} \ge 0.50 \implies \text{Score} = 0$
  - Linear interpolation between $0.20$ and $0.50$:
  $$\text{Punctuality Score} = \text{round}\left(100 \times \left(1 - \frac{\text{normDTI} - 0.20}{0.30}\right)\right)$$
* **Formula (when evaluating payment adherence directly):**
  $$\text{Punctuality Score} = \min(100, \max(0, \text{round}(\text{punctualityPercent})))$$

---

### 3.1 Formula parity with the in-app breakdown

There is exactly one scoring implementation. The Home dashboard does **not**
re-implement the rubric; `calculateFinancialHealth()` in
`src/engine/homeEngine.ts` only derives the four factor inputs from stored data
and then calls `financialHealthScore()` in `src/engine/finance.ts`:

| In-app input | Derivation | Engine field |
| :--- | :--- | :--- |
| Savings rate | `(income − non-goal spend) / income × 100` | `savingsRate` |
| Emergency cushion | `savings / monthly living expenses` (months) | `emergencyMonths` |
| Bills punctuality | `100 − 25 × overdue bills` (floor 20), else the DTI curve | `billsPunctuality` |
| Budget discipline | `1 − (spent − allocated) / allocated`, as a percentage | `budgetAdherence` |

The breakdown card displays the same four 0–100 factor scores and the same
weights shown in §2; changing a weight in `DEFAULT_HEALTH_SCORE_WEIGHTS`
changes both the score and the displayed weight together.

All amounts used by these formulas are integer paise at the engine boundary.
Persisted rupee amounts are validated and quantized through integer paise at
the repository write boundary (`normalizeMoneyAmount`), so a stored value is
always an exact multiple of ₹0.01 and never drifts (`0.1 + 0.2` is stored as
`0.30`, not `0.30000000000000004`).

---

## 4. Overall Health Classification

| Composite Score | Status Band | Brand Theme | Guidance & UX Tone |
| :---: | :---: | :---: | :--- |
| **75 – 100** | `excellent` | Ink (`#0F414A`) | **Excellent trajectory:** SIPs are compounding, emergency buffer is sound, dues are clear. |
| **50 – 74** | `fair` | Sand Dark (`#C29D74`) | **Stable foundation:** Focus on weakest factor (e.g., expanding emergency runway or paying down high-cost dues). |
| **0 – 49** | `at_risk` | Accent Maroon (`#7F0303`) | **At Risk:** Urgent cashflow attention required; trim discretionary wants, halt unnecessary borrowing. |

---

## 5. Diagnostic Engine: "How to Add 10 Points"

The in-app health breakdown (`HealthScoreDetailPage.tsx`) ranks potential actions by impact, translating abstract points into concrete Rupee steps:
1. **Trim Wants:** "Cutting weekend dining out by 15% frees ₹1,200/mo, restoring budget discipline by +5 to +8 points."
2. **First Emergency Milestone:** "Saving ₹5,000 towards your emergency fund moves cushion from 0.5 to 1.0 months, adding +8 points."
3. **Consolidate Debt:** "Paying off a ₹3,200 two-wheeler loan reduces DTI from 38% to 22%, adding +10 points."

---

## 6. Edge Cases & Invariants

1. **Zero Income:**
   - Score resolves safely to `0` with status `'at_risk'` without throwing exceptions or division-by-zero errors.
2. **Zero Budget / Variable Allocation:**
   - Adherence defaults to `100` if zero expenses were incurred, or `0` if overspent.
3. **Refunds Exceeding Spending:**
   - Net spending becomes negative; budget discipline is credited at 100 without overflow.
4. **Huge Numbers (₹1,00,00,000+):**
   - Ratios normalize cleanly without 64-bit integer overflow; scores are strictly clamped in $[0, 100]$.
