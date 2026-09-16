# Pathway A Prerequisites: Problem-First & Human-Centered Engineering

**Project Title:** Queue Alert System — Proactive & Sustained Queue Anomaly Detection  
**Pathway Selection:** Pathway A (Human-Centered / Problem-Driven Engineering & Alert Reliability)  
**Author / Engineering Lead:** AI Systems Team  
**Date:** September 2026  

---

## 1. Explicit Pathway Declaration: Pathway A

We explicitly select **Pathway A (Problem-Driven Innovation & Human-Centered Engineering)**. 

### Rationale for Pathway Selection
In production operations, alerting systems fail not because mathematical or statistical methods do not exist, but because they are designed without empathy for the operational reality of on-call engineers, site reliability teams, and incident managers. A technology-centric approach (Pathway B) often introduces opaque black-box machine learning models that generate uninterpretable confidence scores, resulting in distrust, cognitive overload, and eventual alert muting. 

Conversely, **Pathway A** anchors the engineering process directly in user empathy:
1. **Understanding Alert Fatigue:** Empathizing with the psychological strain and operational friction caused by nocturnal false-positive pages.
2. **Prioritizing Interpretable Forecasting:** Designing an algorithmic model (Ordinary Least Squares regression) whose variables ($\text{slope } m$, $\text{intercept } c$, $\text{lookahead } \tau$) are physically meaningful and transparent to human operators.
3. **Closing the Control Loop:** Providing interactive simulation tools and dynamic parameter controls so operators can validate alerting thresholds against real historical traces before trusting automated actions.

---

## 2. Empathy Portfolio

### 2.1 User Personas

#### Persona 1: Sarah Chen — Senior Site Reliability Engineer (SRE)
- **Role:** On-call primary for microservices and Kafka/RabbitMQ ingestion pipelines.
- **Goals:** Maintain 99.95% queue processing availability, prevent message dead-lettering, and minimize nocturnal disruptions.
- **Frustrations:** "We receive 15–20 alerts per week from brief 30-second spikes caused by batch uploads. Every alert triggers PagerDuty, wakes someone up, and resolves itself 60 seconds later. Over time, engineers start ignoring alerts or creating broad snooze rules that mask real outages."
- **Core Need:** A reliable buffer mechanism that verifies a breach is sustained before paging, paired with early warnings during gradual, runaway backlogs.

#### Persona 2: Marcus Vance — Platform Infrastructure & Autoscaling Lead
- **Role:** Manages Kubernetes Horizontal Pod Autoscaler (HPA) and worker node provisioning.
- **Goals:** Dynamically scale worker pools to match load without incurring runaway cloud computing costs.
- **Frustrations:** "Standard autoscalers react after the queue has already breached 100% capacity. By the time new container pods initialize and pass health checks (60–90 seconds), consumers are throttled, timeouts occur, and user latencies spike."
- **Core Need:** A proactive forecast indicator with a 2- to 3-minute lookahead window to trigger container warm-up before queue thresholds are breached.

#### Persona 3: Elena Rostova — Customer Support & Queue Operations Manager
- **Role:** Monitors real-time inbound ticket queues, chat backlogs, and operational service levels.
- **Goals:** Ensure customer inquiries meet first-response SLA targets and balance staffing shifts.
- **Frustrations:** "Dashboards show the current count, but don't tell us if we are spiraling out of control until SLAs are broken. I need visual trend indicators that explain *when* we will breach if staffing remains unchanged."
- **Core Need:** Visual, non-technical trajectory cues and historical event markers showing predicted vs. active backlog spikes.

---

### 2.2 Empathy Mapping

| Quadrant | Observations & User Feedback |
| :--- | :--- |
| **Says** | • "Why did this alert fire when it cleared 20 seconds later?"<br>• "If I had known 3 minutes earlier, I could have spun up standby workers before customers noticed."<br>• "I don't trust complex ML alert scores if I can't see the underlying math." |
| **Thinks** | • "Is this page worth getting out of bed for, or is it another false alarm?"<br>• "Management complains when autoscaling costs spike, but yells louder when SLAs fail."<br>• "I wish I could test our alert thresholds against realistic scenarios before deploying." |
| **Does** | • Creates ad-hoc Slack mute rules for noisy monitors.<br>• Manually calculates rate of change on Grafana dashboards during incidents.<br>• Adds arbitrary sleep intervals or arbitrary high thresholds to silence false alarms. |
| **Feels** | • Anxious during on-call rotations.<br>• Skeptical of opaque anomaly detection algorithms.<br>• Helpless when sudden surges overwhelm systems before worker nodes can boot. |

---

### 2.3 User Journey: Current vs. Proposed Future State

```
[Current Reactive Journey]
Queue Rises (t=0) ──> Sudden Spike (t=30s) ──> Instant Page Sent ──> Engineer Woken ──> Spike Already Cleared ──> Frustration & Alert Fatigue
                                           OR
                      Gradual Runaway (t=0..3m) ──> Breach Occurs ──> Page Sent ──> Workers Boot (90s lag) ──> SLA Violated & Customers Impacted

[Proposed Pathway A Journey with Queue Alert System]
Queue Rises (t=0) ──> Brief Spike (t=30s) ──> Sustain Timer Evaluates ──> Drops at t=60s ──> No False Alarm
                                           OR
                      Gradual Runaway (t=0) ──> OLS Trend Forecasts Breach at t+90s ──> PREDICTED BREACH Triggered ──> HPA Pre-warms Nodes ──> Queue Handled Smoothly
```

---

## 3. Defined Problem Statement

### 3.1 Problem Definition
Production queuing systems lack a unified, interpretable monitoring mechanism that can simultaneously:
1. Filter out transient, high-amplitude spikes that resolve themselves without intervention.
2. Predict impending capacity breaches early enough to allow proactive automated scaling or human triage before SLA degradation occurs.

### 3.2 Impact Analysis
- **Operational Cost:** On-call burnout and high SRE turnover stemming from chronic alert fatigue.
- **Financial Cost:** Unnecessary cloud infrastructure spending driven by hyper-reactive autoscalers responding to momentary blips.
- **Business Cost:** Severe customer attrition and contract penalties when genuine runaway surges overwhelm backend processing pipelines due to delayed reactive alerting.

### 3.3 Target Quantitative Success Metrics
1. **False-Alarm Reduction:** Achieve $\ge 80\%$ reduction in non-actionable alerts for spikes lasting under 120 seconds.
2. **Mean Time to Alert (MTTA) Advance:** Provide an advance warning horizon of at least 60 to 120 seconds prior to critical threshold crossing for trending queues.
3. **Zero False Negatives on Sustained Breaches:** $100\%$ detection rate for backlogs that exceed capacity for $\ge$ the configured sustain duration.
4. **Computational Overhead:** Maintain an execution cost of $O(n)$ where $n \le 50$, with sub-millisecond per-sample processing latency suitable for high-frequency telemetry loops.

---

## 4. AI & Algorithmic Interaction Audit

To ensure safety, transparency, and ethical operational boundaries, the system's predictive and analytical behaviors were subjected to a structured interaction audit:

### 4.1 Algorithmic Paradigm & Model Transparency
- **Selected Method:** Deterministic Ordinary Least Squares (OLS) Linear Regression across a sliding temporal window combined with finite state machine (FSM) evaluation.
- **Audit Decision:** Black-box neural networks (LSTM, Transformers) were evaluated and rejected for the core detection engine. OLS was chosen because its parameters—rate of change ($m$), current level ($c$), and projected crossing point ($t_{\text{cross}}$)—can be independently verified by any human operator using elementary algebra.

### 4.2 Explainability & Observability
- **Audit Requirement:** The system must never emit an alert state without providing the complete mathematical justification.
- **Implementation:** Every emitted `AlertEvent` contains:
  - Exact trigger timestamp.
  - State before and after transition (`normal`, `predicted_breach`, `active_breach`).
  - Observed queue count at evaluation time.
  - Active threshold and sustain duration.
  - Calculated growth rate ($\text{slope } m$) in items/second and items/minute.
  - Projected crossing time ($t_{\text{cross}}$) and estimated time remaining in seconds.

### 4.3 Human-in-the-Loop Controls
- **Audit Requirement:** Human operators must retain full authority over alert sensitivity, predictive lookahead horizons, and validation workflows.
- **Implementation:**
  - Real-time parameter sliders allowing immediate adjustments to threshold, sustain window, lookahead horizon, and sample buffer size.
  - Interactive scenario injectors allowing engineers to test synthetic traffic profiles (e.g., transient spike, steady rise, gradual recovery) to visualize how parameters respond before deploying them to production.
  - Comprehensive historical review capabilities with time-range filtering and individual alert pin inspection.

### 4.4 Failure Modes and Edge Case Guardrails
- **Zero Variance / Division by Zero:** If all samples have identical timestamps, the OLS denominator ($\sum (x_i - \bar{x})^2$) evaluates to zero. Guardrail: The regressor detects zero variance and gracefully aborts without throwing exceptions.
- **Negative or Flat Slopes ($m \le 0$):** If the queue is draining or stagnant, the projection mathematically points to infinity or the past. Guardrail: Forecasting is automatically bypassed when $m \le 0$.
- **Insufficient Sample Density ($n < \text{min\_samples}$):** If fewer than 4 readings exist in the window, regression projections are suppressed to prevent noisy fits on sparse data.
- **Current Reading Already Exceeds Threshold:** If $c > \text{threshold}$, the projected crossing time is bounded to 0s, and the engine defers to the sustain timer to prevent redundant predictive flapping.
