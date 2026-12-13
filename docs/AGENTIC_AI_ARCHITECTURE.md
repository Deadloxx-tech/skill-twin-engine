# Agentic AI Engineering Architecture (Anthropic Patterns)

Skill-Twin's AI architecture is modeled directly on Anthropic's engineering guide **Building Effective Agents** and modern production AI workflow design.

---

## 1. Core Philosophy: Workflows vs. Autonomous Agents

Professional AI engineering teams distinguish between:
- **Workflows:** Systems where LLMs and tools are orchestrated through **predictable, typed code paths** with deterministic validation gates.
- **Autonomous Agents:** Systems where an LLM dynamically decides which tools and sub-steps to call at runtime.

> **Why Skill-Twin combines both:** Blindly looping an autonomous agent over open-ended tools increases latency, cost, and hallucination risk. Instead, Skill-Twin routes user goals into **composable TypeScript workflow topologies** backed by atomic read-scoped tools and a mandatory **Evaluator-Optimizer quality gate**.

---

## 2. How Skill-Twin's `agenticEngine.ts` Executes Each Request

```mermaid
flowchart TD
  Goal["User Goal / Automation Prompt"] --> Router["Step 1: Intent Router & Pattern Selector"]
  Router --> W1["Worker 1: Twin Profile & Gap Auditor\n(MongoDB User + Latest Analysis)"]
  Router --> W2["Worker 2: Live Market Researcher\n(Upstash Redis ZSET + MarketJob)"]
  Router --> W3["Worker 3: Arena Drill & Blueprint Planner\n(Challenge Matcher + Automation Spec)"]
  W1 & W2 & W3 --> Synth["Step 3: Grounded Synthesizer\n(Gemini 2.0 Flash / Deterministic Fallback)"]
  Synth --> Eval["Step 4: Evaluator-Optimizer Gate\nSpecificity · Grounding · Actionability · Conciseness"]
  Eval -->|Score < 82| Refine["Refinement Pass + Action Links"]
  Eval -->|Score >= 82| Persist["Persist AgentWorkflowRun + Return Trace"]
  Refine --> Persist
```

### Pattern Breakdown

1. **Routing (`classifyIntent`)**
   - Classifies incoming objectives into `career_audit`, `market_intel`, `skill_sprint`, `work_automation`, or `interview_prep`.
   - Assigns an execution pattern: `orchestrator-workers`, `evaluator-optimizer`, `prompt-chaining`, or `tool-augmented-router`.

2. **Orchestrator-Workers (`Promise.all` Parallel Tool Fan-Out)**
   - **Worker 1 (`inspect_user_twin_profile`):** Reads verified skills, missing gaps, readiness score, weekly study hours, and Arena points.
   - **Worker 2 (`search_live_market_jobs`):** Queries Upstash Redis top skill demand counts and recent `MarketJob` postings matching the user's target role.
   - **Worker 3 (`recommend_arena_drills`):** Matches unsolved Practice Arena challenges directly against the user's missing competencies.

3. **Agent-Computer Interface (ACI) Tool Safety**
   - Every tool is **atomic**, **read-scoped**, and **strictly typed**.
   - Inputs are sanitized via Zod schemas (`.strict()`).
   - Execution is bounded by Upstash rate limits (`aiLimiter`) and free/pro quota guards (`PlatformSetting.freeAgentRunsLimit`).

4. **Evaluator-Optimizer Loop (`evaluateDraft`)**
   - Grades every synthesized response on a 4-part rubric (`0–100`):
     - **Specificity:** Concrete gaps, role names, structured deliverables
     - **Grounding:** References actual retrieved live jobs & Arena drills
     - **Actionability:** Direct next steps mapped to workspace routes
     - **Conciseness:** Scannable executive length without filler
   - Automatically triggers a refinement injection when `overallScore < 82`.

---

## 3. How Professionals Build Reliable Work Automations

When designing production AI automations for engineering, research, or operations teams:
1. **Start simple:** Single augmented LLM + typed tools beats heavy multi-agent abstractions.
2. **Ground every claim in live state:** Never let the model guess metrics—retrieve from MongoDB/Redis first and pass facts into the synthesis prompt.
3. **Always log execution traces:** Store step durations, tool previews, and evaluation scores (`AgentWorkflowRun`) so engineers can debug failures quickly.
4. **Enforce Human-in-the-Loop checkpoints:** Require explicit confirmation before mutating billing, user roles, or external APIs.
5. **Design graceful fallbacks:** If an external LLM provider times out or returns 429, fall back to a deterministic synthesizer built over the exact same retrieved facts.
