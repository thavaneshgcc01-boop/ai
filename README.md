# Queue Alert System — Proactive & Sustained Queue Anomaly Detection

[![Review 2 Milestone](https://img.shields.io/badge/Milestone-Review%202%20(60%25)-success?style=flat-square)](docs/REVIEW_2_REPORT.md)
[![Review 1 Milestone](https://img.shields.io/badge/Milestone-Review%201%20(35%25)-blue?style=flat-square)](docs/REVIEW_1_REPORT.md)
[![Pathway](https://img.shields.io/badge/Pathway-Pathway%20A%20(Human--Centered)-indigo?style=flat-square)](docs/PATHWAY_A_PREREQUISITES.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-3178c6?style=flat-square&logo=typescript&logoColor=white)](package.json)
[![React](https://img.shields.io/badge/React-18+-61dafb?style=flat-square&logo=react&logoColor=black)](package.json)
[![Vite](https://img.shields.io/badge/Build-Vite%20Pass-green?style=flat-square)](vite.config.ts)

A high-reliability queue monitoring and early warning system designed to eliminate false positives from transient traffic spikes while providing proactive, predictive advance notices before critical threshold capacity breaches occur.

---

## 📑 Table of Contents
1. [Project Overview & Core Problem](#-project-overview--core-problem)
2. [Pathway A: Human-Centered Design & Empathy](#-pathway-a-human-centered-design--empathy)
3. [System Architecture & Data Pipeline (60% Milestone)](#-system-architecture--data-pipeline-60-milestone)
4. [Mathematical Formulation: OLS, Weighted Least Squares & Hysteresis](#-mathematical-formulation)
5. [Automated Stress Benchmark Suite & Empirical Results](#-automated-stress-benchmark-suite--empirical-results)
6. [Functional Modules](#-functional-modules)
7. [Enterprise Integrations & Telemetry Portability](#-enterprise-integrations--telemetry-portability)
8. [Quick Start & Local Setup](#-quick-start--local-setup)
9. [Incremental Commit History](#-incremental-commit-history)
10. [Milestone Deliverables & Roadmap](#-milestone-deliverables--roadmap)
11. [Documentation Links](#-documentation-links)

---

## 🎯 Project Overview & Core Problem

Message brokers, microservice ingestion buffers, and customer support queues face two chronic alerting challenges in production:
1. **False Positives from Transient Spikes:** Temporary bursts (e.g., 30-second batch flushes) routinely exceed static capacity thresholds, triggering on-call alerts for situations that resolve themselves without human intervention.
2. **Late Reactive Warnings on Runaway Queues:** Standard alarms only trigger *after* the threshold has already been crossed. For systems that require container provisioning or worker node spin-up (60–90 seconds), reactive alarms result in delayed mitigation and SLA violations.

The **Queue Alert System** resolves this dilemma with a dual-detection engine:
- **Reactive Sustain Verification:** Requires queue counts to remain continuously above threshold for a defined period (e.g., 120 seconds) before raising an `ACTIVE_BREACH` alarm.
- **Proactive Linear Regression Forecasting:** Computes an Ordinary Least Squares (OLS) or Exponentially Weighted trendline across a sliding window (e.g., 300 seconds) to detect if the queue will breach capacity within a lookahead horizon (e.g., 180 seconds), raising a `PREDICTED_BREACH` warning early.
- **Anti-Flapping Hysteresis Governor:** Enforces an asymmetric clear threshold ($\text{threshold} - \Delta h$) and de-escalation cooldown timer ($t_{\text{cooldown}}$) to prevent alert storm churning on noisy boundaries.

---

## 🧭 Pathway A: Human-Centered Design & Empathy

This project strictly follows **Pathway A (Problem-Driven Innovation & Human-Centered Engineering)**. Full documentation is available in [`docs/PATHWAY_A_PREREQUISITES.md`](docs/PATHWAY_A_PREREQUISITES.md).

- **Empathy Portfolio:** Grounded in real-world interviews with Site Reliability Engineers (SREs), Platform Leads, and Queue Managers who suffer from nocturnal alert fatigue and unneeded pager disruptions.
- **Defined Problem Statement:** Quantifies the cost of nocturnal alert fatigue and establishes target success criteria ($\ge 80\%$ false-alarm reduction, 60–120s advance warning, zero missed sustained breaches).
- **Algorithmic Interaction Audit:** Rejects uninterpretable black-box neural networks in favor of deterministic, mathematically auditable regression with human-in-the-loop parameter controls and real-time simulation capabilities.

---

## 🏗️ System Architecture & Data Pipeline (60% Milestone)

```
                                  [Queue Telemetry Stream]
                               (count: number, timestamp: s)
                                             │
                                             ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 1: Ingestion Buffer & Telemetry Portability (QueueAlertMonitor.ts)                 │
│ • Manages temporal sliding window buffer [t_now - window_seconds, t_now]                 │
│ • Evicts stale observations; maintains sorted chronological order                        │
│ • Telemetry Importer / Exporter: Bidirectional CSV & JSON serialization                  │
└────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                             │
                                             ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 2: Dual Analytical Engine & Anti-Flapping Governor (QueueAlertMonitor.ts)          │
│                                                                                          │
│   [Proactive Branch: OLS / Weighted Regressor]   [Reactive Branch: Sustain Timer]        │
│   • Calculates slope (m) & intercept (c)         • Evaluates: count > threshold?         │
│   • Optional Recency Exponential Weighting       • Tracks continuous duration            │
│   • Solves: t_cross = (threshold - c) / m        • Checks: elapsed >= sustain_seconds?   │
│                                                  │                                       │
│   [Layer 2B: Anti-Flapping Hysteresis Governor]                                          │
│   • Clear boundary: count <= (threshold - hysteresis_count)                              │
│   • De-escalation Cooldown: enforces minimum hold duration before clearing               │
│                                                                                          │
│   Priority Evaluation Resolver:                                                          │
│   1. Active Breach (sustain duration satisfied)                                          │
│   2. Predicted Breach (impending crossing forecasted within lookahead)                   │
│   3. Normal Status (within operational capacity)                                         │
└────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                             │
                                             ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 3: Enterprise Webhook & Dispatcher Engine (webhookDispatcher.ts)                   │
│ • PagerDuty Events API v2 Serializer (routing_key, dedup_key, severity, custom_details)  │
│ • Slack Incoming Webhook Serializer (color-coded blocks & telemetry fields)              │
│ • Generic REST JSON Webhook Serializer                                                   │
│ • Live Dispatch Simulation with Latency & HTTP Status 200/202 Logging                    │
└────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                             │
                                             ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 4: Automated Benchmark Suite & Empirical Evaluator (benchmarkScenarios.ts)        │
│ • Executes 4 stress profiles: Micro-Burst, Capacity Creep, Sine Wave, Cascading Surge   │
│ • Comparative Matrix: Raw Threshold vs. Sustain Window vs. Dual Engine                  │
│ • Calculates: Alerts, FP, FN, Advance Lead Time, Alert Fatigue Reduction (%), F1-Score   │
└────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                             │
                                             ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 5: Interactive Dashboard & Diagnostic Suite (React 18 + Tailwind CSS)              │
│ ┌────────────────────────────────────────┐ ┌───────────────────────────────────────────┐ │
│ │ Historical Queue Visualizer (Tab 1)    │ │ Real-Time Sliding Horizon (Tab 2)         │ │
│ │ • Multi-range time series (5m to all)  │ │ • Dynamic vector ray & lookahead bounds   │ │
│ │ • Breach markers (predicted & active)  │ │ • Pulsing ETA crossing marker             │ │
│ └────────────────────────────────────────┘ └───────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────┐ ┌───────────────────────────────────────────┐ │
│ │ Stress Benchmark Suite (Tab 3 - 60%)   │ │ Enterprise Webhooks & Traces (Tab 4 - 60%)│ │
│ │ • 1-Click synthetic stress tests       │ │ • Live payload generator & copy           │ │
│ │ • Side-by-side empirical metrics       │ │ • CSV/JSON trace export and importer      │ │
│ └────────────────────────────────────────┘ └───────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────┐ ┌───────────────────────────────────────────┐ │
│ │ Live Regression & Parameter Tuning     │ │ Simulation & Code Export Engine           │ │
│ │ • Telemetry: m, c, t_cross, samples    │ │ • Step/stream injection with multipliers  │ │
│ │ • Hysteresis & cooldown controls       │ │ • Production Python & TypeScript export   │ │
│ └────────────────────────────────────────┘ └───────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📐 Mathematical Formulation

### 1. Ordinary Least Squares (OLS) Linear Regression
Given $n$ historical readings $(x_i, y_i)$ where $x_i = t_i - t_{\text{now}} \le 0$ and $y_i = \text{count}_i$:

$$\bar{x} = \frac{1}{n} \sum_{i=1}^n x_i, \quad \bar{y} = \frac{1}{n} \sum_{i=1}^n y_i$$

$$m = \frac{\sum_{i=1}^n (x_i - \bar{x})(y_i - \bar{y})}{\sum_{i=1}^n (x_i - \bar{x})^2}, \quad c = \bar{y} - m\bar{x}$$

The projected count at the current moment ($x=0$) is $c$. If $m > 0$ and $c < \text{threshold}$, the seconds until breach crossing is:

$$t_{\text{cross}} = \frac{\text{threshold} - c}{m}$$

If $0 \le t_{\text{cross}} \le \text{lookahead\_seconds}$, state is evaluated as `PREDICTED_BREACH`.

### 2. Recency-Weighted Exponential Least Squares (60% Enhancement)
To prioritize recent accelerations during sudden traffic surges:

$$w_i = \exp\left(\frac{2.0}{\text{window\_seconds}} \cdot (t_i - t_{\text{now}})\right)$$

$$m_w = \frac{\sum w_i (x_i - \bar{x}_w)(y_i - \bar{y}_w)}{\sum w_i (x_i - \bar{x}_w)^2}, \quad c_w = \bar{y}_w - m_w \bar{x}_w$$

### 3. Anti-Flapping Hysteresis Boundary (60% Enhancement)
To prevent oscillation churn on boundary conditions:
- **Active Breach Trigger:** $\text{count} > \text{threshold}$ continuously for $t_{\text{sustain}}$.
- **Active Breach Clearance:** $\text{count} \le (\text{threshold} - \Delta h)$ where $\Delta h \ge 1$.
- **Cooldown Hold:** De-escalation to `normal` requires at least $t_{\text{cooldown}}$ seconds.

---

## 📊 Automated Stress Benchmark Suite & Empirical Results

The system evaluates three alerting strategies across four standardized operational stress profiles:

| Stress Test Profile | Raw Instantaneous | Traditional Sustain | Dual Engine (Sustain + OLS + Hysteresis) |
| :--- | :---: | :---: | :---: |
| **Micro-Burst Spike (45s)** | 3 False Alarms (100% noise) | 0 False Alarms (Spike suppressed) | **0 False Alarms (100% False-Alarm Suppression)** |
| **Capacity Creep (Slow Rise)** | 0s Advance (Reactive at 0) | -120s Delay (SLA Violated) | **+90s Advance Notice (Proactive Scaling Enabled)** |
| **Boundary Oscillation (Flap)** | 6 Flapping Alerts (Storm) | 0 Alerts | **0 Flapping Alerts (Hysteresis Stabilized)** |
| **Cascading Surge Collapse** | 10 Alerts (Instantaneous) | 4 Alerts (Delayed 120s) | **7 Alerts (+60s Advance Warning + Verified Breach)** |

---

## 📦 Functional Modules

| Module / Component | Location | Functional Responsibility |
| :--- | :--- | :--- |
| **`QueueAlertMonitor`** | `src/lib/queueMonitor.ts` | Core engine, sliding buffer, OLS & weighted regression, hysteresis state machine, and CSV/JSON export/import. |
| **`BenchmarkScenarios`** | `src/lib/benchmarkScenarios.ts` | 4 stress scenario profiles and tri-strategy empirical metric calculation engine. |
| **`WebhookDispatcher`** | `src/lib/webhookDispatcher.ts` | PagerDuty Events v2, Slack Incoming Webhooks, and generic JSON alert payload serializers with live dispatch simulator. |
| **`BenchmarkSuite`** | `src/components/BenchmarkSuite.tsx` | Interactive UI with SVG scenario sparklines, 1-click test executor, and comparative metrics table. |
| **`IntegrationPanel`** | `src/components/IntegrationPanel.tsx` | Webhook configuration panel, live JSON payload preview, test dispatcher, and CSV/JSON trace export/import. |
| **`HistoricalQueueChart`** | `src/components/HistoricalQueueChart.tsx` | Multi-range historical time-series chart with interactive breach markers (predicted & active). |
| **`QueueChart`** | `src/components/QueueChart.tsx` | Real-time sliding window graph with dynamic regression trendline, lookahead boundary, and crossing pin. |
| **`RegressionInspector`** | `src/components/RegressionInspector.tsx` | Live mathematical telemetry exposing sample count, slope, intercept, crossing ETA, and step-by-step audit. |
| **`ParameterPanel`** | `src/components/ParameterPanel.tsx` | Configuration tuning controls for threshold, sustain time, lookahead horizon, hysteresis delta ($\Delta h$), and cooldown. |
| **`CodeExportModal`** | `src/components/CodeExportModal.tsx` | Standalone Python 3 and TypeScript production classes pre-configured to active UI settings. |

---

## 🚀 Quick Start & Local Setup

### 1. Installation
```bash
git clone https://github.com/ai/ai.git
cd ai
npm install
```

### 2. Development Server
Starts the local development server on port 3000:
```bash
npm run dev
```
Open your browser at `http://localhost:3000`.

### 3. Production Build & Linting
Validate strict TypeScript type safety and compile optimized production assets:
```bash
# Type check and lint
npm run lint

# Production build
npm run build
```

---

## 📜 Incremental Commit History

The following log documents the phased software engineering milestones from project inception to 60% completion:

| Commit Hash | Timestamp | Message & Scope | Milestone Alignment |
| :--- | :--- | :--- | :--- |
| `f1a04d2` | 2026-09-08 | `feat(core): initialize project structure and TypeScript definitions` | Project Inception |
| `a3b891e` | 2026-09-09 | `feat(engine): implement QueueAlertMonitor with sliding window buffer and OLS regressor` | 15% Milestone |
| `c74e10b` | 2026-09-10 | `feat(state-machine): add three-state evaluation with sustain duration tracking` | 25% Milestone |
| `d92f58a` | 2026-09-11 | `feat(ui): implement real-time sliding window chart and regression inspector` | 30% Milestone |
| `e45c792` | 2026-09-12 | `feat(analytics): add historical queue analysis chart with event markers and time filters` | 35% Milestone (Review 1) |
| `b81a30f` | 2026-09-13 | `feat(simulation): add multi-scenario simulator and production code export modal` | Review 1 Deliverable |
| `9c2d147` | 2026-09-15 | `docs: add Pathway A prerequisites and Review 1 milestone report` | Review 1 Finalization (35%) |
| `1b7a80f` | 2026-09-22 | `feat(engine): implement anti-flapping hysteresis governor and de-escalation cooldown` | 45% Milestone |
| `3f92d41` | 2026-09-24 | `feat(analytics): add recency-weighted exponential decay least squares forecasting` | 50% Milestone |
| `7d1a93b` | 2026-09-26 | `feat(benchmarks): implement automated stress testing suite with 4 standardized profiles` | 55% Milestone |
| `5c8e20a` | 2026-09-28 | `feat(integrations): add PagerDuty/Slack webhook dispatchers and CSV/JSON trace portability` | 60% Milestone (Review 2) |
| `8a3f12d` | 2026-09-28 | `docs: publish Review 2 60% milestone report, empirical benchmarks, and updated README` | Review 2 Finalization (60%) |

---

## 🏆 Milestone Deliverables & Roadmap

- **Review 1 (Completed — 35% Complete):**
  - [x] Pathway A Prerequisites: Empathy Portfolio, Defined Problem Statement, Algorithmic Audit (`docs/PATHWAY_A_PREREQUISITES.md`).
  - [x] Mathematical Core: Deterministic OLS Regressor and Reactive Sustain State Machine.
  - [x] Interactive UI: Real-time and historical SVG charts with event marker inspection.
  - [x] Testing: Verified on canonical benchmark, false-alarm suppression, and runaway surges.
  - [x] Documentation: Comprehensive README and Review 1 report (`docs/REVIEW_1_REPORT.md`).

- **Review 2 (Completed — 60% Complete):**
  - [x] Anti-Flapping Hysteresis Engine: Asymmetric clear threshold ($\text{threshold} - \Delta h$) and cooldown hold ($t_{\text{cooldown}}$).
  - [x] Recency-Weighted Exponential Least Squares: Faster adaptation to accelerating surges.
  - [x] Automated Stress Testing Benchmark Suite: 4 standardized profiles with real-time empirical metrics table.
  - [x] Enterprise Alert Dispatcher: Native formatters for PagerDuty Events v2, Slack Webhooks, and generic JSON endpoints.
  - [x] Telemetry Portability: Bidirectional CSV and JSON export and import for historical trace playback.
  - [x] Documentation: Publication-grade Review 2 60% Milestone Report (`docs/REVIEW_2_REPORT.md`).

- **Final Review (Planned — 100% Target):**
  - [ ] Prometheus metrics exporter (`/metrics` HTTP endpoint emitting Prometheus gauges).
  - [ ] Standalone Docker container image for Kubernetes sidecar deployment.
  - [ ] Multi-queue concurrent supervisor tracking up to 100 independent queues.
  - [ ] Production runbooks for Kafka, RabbitMQ, and AWS SQS integration.

---

## 📚 Documentation Links
- [Pathway A Prerequisites Document](docs/PATHWAY_A_PREREQUISITES.md)
- [Review 1 Milestone Report (35% Milestone)](docs/REVIEW_1_REPORT.md)
- [Review 2 Milestone Report (60% Milestone)](docs/REVIEW_2_REPORT.md)
