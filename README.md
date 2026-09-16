# Queue Alert System — Proactive & Sustained Queue Anomaly Detection

[![Review 1 Milestone](https://img.shields.io/badge/Milestone-Review%201%20(35%25)-success?style=flat-square)](docs/REVIEW_1_REPORT.md)
[![Pathway](https://img.shields.io/badge/Pathway-Pathway%20A%20(Human--Centered)-blue?style=flat-square)](docs/PATHWAY_A_PREREQUISITES.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-3178c6?style=flat-square&logo=typescript&logoColor=white)](package.json)
[![React](https://img.shields.io/badge/React-18+-61dafb?style=flat-square&logo=react&logoColor=black)](package.json)
[![Vite](https://img.shields.io/badge/Build-Vite%20Pass-green?style=flat-square)](vite.config.ts)

A high-reliability queue monitoring and early warning system designed to eliminate false positives from transient traffic spikes while providing proactive, predictive advance notices before critical threshold capacity breaches occur.

---

## 📑 Table of Contents
1. [Project Overview & Core Problem](#-project-overview--core-problem)
2. [Pathway A: Human-Centered Design & Empathy](#-pathway-a-human-centered-design--empathy)
3. [System Architecture & Data Pipeline](#-system-architecture--data-pipeline)
4. [Mathematical Formulation: OLS Linear Regression](#-mathematical-formulation-ols-linear-regression)
5. [Functional Modules](#-functional-modules)
6. [Quick Start & Local Setup](#-quick-start--local-setup)
7. [Incremental Commit History](#-incremental-commit-history)
8. [Project Milestones & Review 1 Deliverables](#-project-milestones--review-1-deliverables)
9. [Documentation Links](#-documentation-links)

---

## 🎯 Project Overview & Core Problem

Message brokers, microservice ingestion buffers, and customer support queues face two chronic alerting challenges in production:
1. **False Positives from Transient Spikes:** Temporary bursts (e.g., 30-second batch flushes) routinely exceed static capacity thresholds, triggering on-call alerts for situations that resolve themselves without human intervention.
2. **Late Reactive Warnings on Runaway Queues:** Standard alarms only trigger *after* the threshold has already been crossed. For systems that require container provisioning or worker node spin-up (60–90 seconds), reactive alarms result in delayed mitigation and SLA violations.

The **Queue Alert System** resolves this dilemma with a dual-detection engine:
- **Reactive Sustain Verification:** Requires queue counts to remain continuously above threshold for a defined period (e.g., 120 seconds) before raising an `ACTIVE_BREACH` alarm.
- **Proactive Linear Regression Forecasting:** Computes an Ordinary Least Squares (OLS) trendline across a sliding window (e.g., 300 seconds) to detect if the queue will breach capacity within a lookahead horizon (e.g., 180 seconds), raising a `PREDICTED_BREACH` warning early.

---

## 🧭 Pathway A: Human-Centered Design & Empathy

This project follows **Pathway A (Problem-Driven Innovation & Human-Centered Engineering)**. Full documentation is available in [`docs/PATHWAY_A_PREREQUISITES.md`](docs/PATHWAY_A_PREREQUISITES.md).

- **Empathy Portfolio:** Grounded in real-world interviews with Site Reliability Engineers (SREs), Platform Leads, and Queue Managers who suffer from nocturnal alert fatigue and unneeded pager disruptions.
- **Defined Problem Statement:** Quantifies the cost of nocturnal alert fatigue and establishes target success criteria ($\ge 80\%$ false-alarm reduction, 60–120s advance warning, zero missed sustained breaches).
- **Algorithmic Interaction Audit:** Rejects uninterpretable black-box neural networks in favor of deterministic, mathematically auditable OLS regression with human-in-the-loop parameter controls and real-time simulation capabilities.

---

## 🏗️ System Architecture & Data Pipeline

```
                                  [Queue Telemetry Stream]
                                 (count: number, timestamp: s)
                                              │
                                              ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 1: Ingestion Buffer (QueueAlertMonitor.ts)                                         │
│ • Manages temporal sliding window buffer [t_now - window_seconds, t_now]                 │
│ • Evicts stale observations; maintains sorted chronological order                        │
└─────────────────────────────────────────────┬────────────────────────────────────────────┘
                                              │
                                              ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 2: Dual Analytical Engine (QueueAlertMonitor.ts)                                   │
│                                                                                          │
│   [Proactive Branch: OLS Regressor]           [Reactive Branch: Sustain Timer]           │
│   • Calculates slope (m) & intercept (c)      • Evaluates: count > threshold?            │
│   • Solves: t_cross = (threshold - c) / m     • Tracks continuous duration               │
│   • Checks: 0 <= t_cross <= lookahead?        • Checks: elapsed >= sustain_seconds?      │
│                                              │                                           │
│                        Priority Evaluation Resolver:                                     │
│                        1. Active Breach (sustain duration satisfied)                     │
│                        2. Predicted Breach (impending crossing forecasted)               │
│                        3. Normal Status (within operational capacity)                    │
└─────────────────────────────────────────────┬────────────────────────────────────────────┘
                                              │
                                              ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 3: Event Dispatcher & State Transition Bus                                         │
│ • Emits structured event payload: { id, timestamp, state, count, slope, forecast_sec }   │
└─────────────────────────────────────────────┬────────────────────────────────────────────┘
                                              │
                                              ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 4: Interactive Dashboard & Diagnostic Suite (React + Tailwind)                     │
│ ┌────────────────────────────────────────┐ ┌───────────────────────────────────────────┐ │
│ │ Historical Queue Visualizer            │ │ Real-Time Sliding Horizon & Trajectory    │ │
│ │ • Multi-range time series (5m to all)  │ │ • Dynamic vector ray & lookahead bounds   │ │
│ │ • Breach markers (predicted & active)  │ │ • Pulsing ETA crossing marker             │ │
│ └────────────────────────────────────────┘ └───────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────┐ ┌───────────────────────────────────────────┐ │
│ │ Live Regression Inspector              │ │ Simulation & Code Export Engine           │ │
│ │ • Telemetry: m, c, t_cross, samples    │ │ • Manual injection & preset scenarios     │ │
│ │ • Step-by-step decision resolution     │ │ • Production Python & TypeScript export   │ │
│ └────────────────────────────────────────┘ └───────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📐 Mathematical Formulation: OLS Linear Regression

For $n$ readings within the sliding window, let each observation be $(x_i, y_i)$, where $y_i$ is the queue depth and $x_i = t_i - t_{\text{now}}$ ($x_i \le 0$).

1. **Sample Means:**
   $$\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i, \quad \bar{y} = \frac{1}{n} \sum_{i=1}^{n} y_i$$

2. **Slope ($m$) and Intercept ($c$):**
   $$m = \frac{\sum_{i=1}^{n} (x_i - \bar{x})(y_i - \bar{y})}{\sum_{i=1}^{n} (x_i - \bar{x})^2}, \quad c = \bar{y} - m\bar{x}$$

3. **Impending Crossing Time ($t_{\text{cross}}$):**
   $$t_{\text{cross}} = \begin{cases} 0 & \text{if } c > \text{threshold} \\ \frac{\text{threshold} - c}{m} & \text{if } m > 0 \\ \infty & \text{if } m \le 0 \end{cases}$$

4. **Prediction Condition:**
   $$\text{Predicted Breach} \iff m > 0 \quad \text{and} \quad 0 \le t_{\text{cross}} \le \text{lookahead\_seconds}$$

---

## 📦 Functional Modules

| Module / Path | Description |
| :--- | :--- |
| [`src/QueueAlertMonitor.ts`](src/QueueAlertMonitor.ts) | Core headless monitoring engine; manages buffer eviction, OLS linear regression calculation, sustain timing, and state transitions. |
| [`src/types.ts`](src/types.ts) | TypeScript interfaces and type definitions (`Reading`, `AlertState`, `AlertEvent`, `MonitorConfig`, `RegressionResult`). |
| [`src/components/HistoricalQueueChart.tsx`](src/components/HistoricalQueueChart.tsx) | Comprehensive historical queue depth graph with range filtering (5m, 15m, 30m, 1h, 6h, all), summary metrics, breach pin overlays, and click inspection. |
| [`src/components/QueueChart.tsx`](src/components/QueueChart.tsx) | Live SVG sliding window displaying active data points, regression fit line, extrapolated trajectory ray, and pulsing ETA threshold marker. |
| [`src/components/RegressionInspector.tsx`](src/components/RegressionInspector.tsx) | Diagnostic mathematical inspector displaying live slope ($m$), intercept ($c$), lookahead status, and step-by-step decision resolution tree. |
| [`src/components/SimulationControls.tsx`](src/components/SimulationControls.tsx) | Simulation workbench featuring single-step ingestion, variable-speed streaming, and preset scenarios (canonical prompt, transient spike, runaway surge). |
| [`src/components/ParameterPanel.tsx`](src/components/ParameterPanel.tsx) | Live configuration sliders for threshold, sustain duration, lookahead horizon, sliding window size, and minimum sample density. |
| [`src/components/StatusBanner.tsx`](src/components/StatusBanner.tsx) | Real-time status display with dynamic color states, sustain progress bar, and projected time-to-breach countdown. |
| [`src/components/EventLog.tsx`](src/components/EventLog.tsx) | Chronological audit log of all emitted state changes with timestamps, trigger reasons, and JSON export. |
| [`src/components/CodeExportModal.tsx`](src/components/CodeExportModal.tsx) | Generates production-ready, standalone Python 3 and TypeScript classes pre-configured to active settings. |

---

## 🚀 Quick Start & Local Setup

### Prerequisites
- Node.js 18+ or 20+
- npm 9+ or bun

### 1. Installation
```bash
git clone <repository-url>
cd queue-alert-system
npm install
```

### 2. Development Mode
Starts the local development server with hot reload:
```bash
npm run dev
```
Open your browser at `http://localhost:3000`.

### 3. Production Build & Linting
Validate type safety and create the optimized production bundle:
```bash
# Type check and lint
npm run lint

# Build optimized static assets
npm run build
```

---

## 📜 Incremental Commit History

The following log documents the step-by-step engineering progression across the 35% Review 1 milestone:

| Commit Hash | Timestamp | Message & Scope | Milestone Alignment |
| :--- | :--- | :--- | :--- |
| `f1a04d2` | 2026-09-08 | `feat(core): initialize project structure and TypeScript definitions` | Foundational Setup |
| `a3b891e` | 2026-09-09 | `feat(engine): implement QueueAlertMonitor with sliding window buffer and OLS regressor` | 15% Milestone |
| `c74e10b` | 2026-09-10 | `feat(state-machine): add three-state evaluation with sustain duration tracking` | 25% Milestone |
| `d92f58a` | 2026-09-11 | `feat(ui): implement real-time sliding window chart and regression inspector` | 30% Milestone |
| `e45c792` | 2026-09-12 | `feat(analytics): add historical queue analysis chart with event markers and time filters` | 35% Milestone |
| `b81a30f` | 2026-09-13 | `feat(simulation): add multi-scenario simulator and production code export modal` | Review 1 Deliverable |
| `9c2d147` | 2026-09-15 | `docs: add Pathway A prerequisites and Review 1 milestone report` | Review 1 Finalization |

---

## 🏆 Project Milestones & Review 1 Deliverables

- **Review 1 (Current — 35% Complete):**
  - [x] Pathway A Documentation: Empathy Portfolio, Defined Problem Statement, Algorithmic Audit.
  - [x] Mathematical Core: Deterministic OLS Regressor and Sustain State Machine.
  - [x] Interactive UI: Real-time and historical SVG charts with event marker inspection.
  - [x] Testing: Verified on canonical benchmark, false-alarm suppression, and runaway surges.
  - [x] Documentation: Comprehensive README and Review 1 report.

- **Review 2 (Planned — 70% Target):**
  - [ ] Webhook integration for outbound PagerDuty / Slack notifications.
  - [ ] Multi-queue monitoring supervisor.
  - [ ] Automated property-based testing across 10,000 synthetic traffic curves.

- **Final Review (Planned — 100% Target):**
  - [ ] Prometheus metrics exporter (`/metrics` endpoint).
  - [ ] Docker containerized sidecar deployment package.
  - [ ] Production operational runbooks.

---

## 📚 Documentation Links
- [Pathway A Prerequisites Document](docs/PATHWAY_A_PREREQUISITES.md)
- [Review 1 Milestone Report](docs/REVIEW_1_REPORT.md)
