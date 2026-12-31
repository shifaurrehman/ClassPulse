# ClassPulse — Documentation

Implementation-ready documentation for **ClassPulse**, a multi-tenant School Management SaaS MVP.

One account can belong to many Schools, with a different role in each. Principals run their school from the web app; Principals and Teachers use the mobile app, where Teachers submit daily attendance.

- **Product decision record:** everything in `00-foundation` is authoritative for scope and terminology.
- **Naming is canonical:** table names, RPC names, roles, routes and enums are defined once in [GLOSSARY.md](00-foundation/GLOSSARY.md) and reused everywhere. If a document disagrees with the glossary, the glossary wins — then file a fix.
- **Status legend:** ✅ written · 🕘 planned (phase number in parentheses)

## Index

### 00 — Foundation (read first)

| Document | Status | Answers |
|---|---|---|
| [PROJECT_OVERVIEW.md](00-foundation/PROJECT_OVERVIEW.md) | ✅ | What is ClassPulse and why? |
| [PRODUCT_REQUIREMENTS.md](00-foundation/PRODUCT_REQUIREMENTS.md) | ✅ | What must the system do? (FR/NFR register) |
| [MVP_SCOPE.md](00-foundation/MVP_SCOPE.md) | ✅ | What is in and out of the 48-hour MVP? |
| [ASSUMPTIONS_AND_CONSTRAINTS.md](00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) | ✅ | What are we assuming? Which underspecified points got an adopted default? |
| [GLOSSARY.md](00-foundation/GLOSSARY.md) | ✅ | Canonical terms and the naming registry |
| [PRICING_STRATEGY.md](00-foundation/PRICING_STRATEGY.md) | ✅ | Launch pricing model (post-MVP GTM policy; billing still D01) |
| [PRICING_STRATEGY.md](00-foundation/PRICING_STRATEGY.md) | ✅ | What launch pricing is recommended, and what did competitors publish? |
| [DPA_TEMPLATE.md](00-foundation/DPA_TEMPLATE.md) | ✅ | One-page data processing agreement for schools that ask (issue #46) |

### 01 — Architecture

| Document | Status |
|---|---|
| [HLD.md](01-architecture/HLD.md) · [SYSTEM_ARCHITECTURE.md](01-architecture/SYSTEM_ARCHITECTURE.md) · [MULTI_TENANCY.md](01-architecture/MULTI_TENANCY.md) · [AUTHENTICATION_AND_AUTHORIZATION.md](01-architecture/AUTHENTICATION_AND_AUTHORIZATION.md) · [TECHNOLOGY_STACK.md](01-architecture/TECHNOLOGY_STACK.md) · [ARCHITECTURE_DECISIONS.md](01-architecture/ARCHITECTURE_DECISIONS.md) | ✅ (as-built) |

### 02 — Database

| Document | Status |
|---|---|
| [DATABASE_DESIGN.md](02-database/DATABASE_DESIGN.md) · [ERD.md](02-database/ERD.md) · [TABLES_AND_RELATIONSHIPS.md](02-database/TABLES_AND_RELATIONSHIPS.md) · [DATABASE_CONSTRAINTS.md](02-database/DATABASE_CONSTRAINTS.md) · [RLS_POLICIES.md](02-database/RLS_POLICIES.md) · [RPC_FUNCTIONS.md](02-database/RPC_FUNCTIONS.md) · [MIGRATION_STRATEGY.md](02-database/MIGRATION_STRATEGY.md) | ✅ |

### 03 — Backend

| Document | Status |
|---|---|
| [BACKEND_DESIGN.md](03-backend/BACKEND_DESIGN.md) · [API_CONTRACTS.md](03-backend/API_CONTRACTS.md) · [EDGE_FUNCTIONS.md](03-backend/EDGE_FUNCTIONS.md) · [ATTENDANCE_WORKFLOW.md](03-backend/ATTENDANCE_WORKFLOW.md) · [INVITATION_WORKFLOW.md](03-backend/INVITATION_WORKFLOW.md) | ✅ |

### 04 — Frontend

| Document | Status |
|---|---|
| [FRONTEND_ARCHITECTURE.md](04-frontend/FRONTEND_ARCHITECTURE.md) · [WEB_APPLICATION.md](04-frontend/WEB_APPLICATION.md) · [MOBILE_APPLICATION.md](04-frontend/MOBILE_APPLICATION.md) · [ROUTING_AND_NAVIGATION.md](04-frontend/ROUTING_AND_NAVIGATION.md) · [STATE_MANAGEMENT.md](04-frontend/STATE_MANAGEMENT.md) · [SHARED_PACKAGE.md](04-frontend/SHARED_PACKAGE.md) · [UI_COMPONENTS.md](04-frontend/UI_COMPONENTS.md) | ✅ (as-built) |

### 05 — Features

| Document | Status |
|---|---|
| [AUTHENTICATION.md](05-features/AUTHENTICATION.md) · [SCHOOL_CREATION_AND_SWITCHING.md](05-features/SCHOOL_CREATION_AND_SWITCHING.md) · [CLASS_MANAGEMENT.md](05-features/CLASS_MANAGEMENT.md) · [STUDENT_MANAGEMENT.md](05-features/STUDENT_MANAGEMENT.md) · [TEACHER_MANAGEMENT.md](05-features/TEACHER_MANAGEMENT.md) · [TEACHER_ASSIGNMENTS.md](05-features/TEACHER_ASSIGNMENTS.md) · [ATTENDANCE.md](05-features/ATTENDANCE.md) · [DASHBOARDS_AND_REPORTING.md](05-features/DASHBOARDS_AND_REPORTING.md) | ✅ (as-built) |
| [FEES.md](05-features/FEES.md) | 🕘 Spec (F21, issue #56, AD-28) — school-side fees; build in the 90-day window |

### 06 — Security

| Document | Status |
|---|---|
| [SECURITY_MODEL.md](06-security/SECURITY_MODEL.md) · [TENANT_ISOLATION.md](06-security/TENANT_ISOLATION.md) · [ROLE_PERMISSION_MATRIX.md](06-security/ROLE_PERMISSION_MATRIX.md) · [THREAT_MODEL.md](06-security/THREAT_MODEL.md) · [SECURITY_CHECKLIST.md](06-security/SECURITY_CHECKLIST.md) | ✅ (as-built) |

### 07 — Testing

| Document | Status |
|---|---|
| [TEST_STRATEGY.md](07-testing/TEST_STRATEGY.md) · [DATABASE_TESTS.md](07-testing/DATABASE_TESTS.md) · [RLS_TEST_CASES.md](07-testing/RLS_TEST_CASES.md) · [INTEGRATION_TESTS.md](07-testing/INTEGRATION_TESTS.md) · [ACCEPTANCE_CRITERIA.md](07-testing/ACCEPTANCE_CRITERIA.md) | ✅ (as-built) |

### 08 — Delivery

| Document | Status |
|---|---|
| [IMPLEMENTATION_PHASES.md](08-delivery/IMPLEMENTATION_PHASES.md) · [TWO_DAY_EXECUTION_PLAN.md](08-delivery/TWO_DAY_EXECUTION_PLAN.md) | ✅ (pulled forward) |
| [DEPLOYMENT.md](08-delivery/DEPLOYMENT.md) · [PILOT_CHECKLIST.md](08-delivery/PILOT_CHECKLIST.md) | ✅ (as-built) |
| [ENVIRONMENT_VARIABLES.md](08-delivery/ENVIRONMENT_VARIABLES.md) · [RELEASE_CHECKLIST.md](08-delivery/RELEASE_CHECKLIST.md) | ✅ (as-built; the planned DEPLOYMENT_GUIDE.md collapsed into DEPLOYMENT.md — see DOCUMENTATION_AUDIT.md) |
| [PLAY_STORE_LISTING.md](08-delivery/PLAY_STORE_LISTING.md) | 🕘 draft (copy + data-safety answers ready to paste; submission gated on #48's closed-testing clock — issue #52) |

### 09 — Future

| Document | Status |
|---|---|
| [POST_MVP_ROADMAP.md](09-future/POST_MVP_ROADMAP.md) · [TECHNICAL_DEBT.md](09-future/TECHNICAL_DEBT.md) | ✅ (living documents) |
| [PRE_LAUNCH_AUDIT.md](09-future/PRE_LAUNCH_AUDIT.md) | ✅ (2026-12-16 — point-in-time; competitor data as-of that date) |

### Audit

| Document | Status |
|---|---|
| [DOCUMENTATION_AUDIT.md](DOCUMENTATION_AUDIT.md) | ✅ (Phase 8, completed 2026-12-15) |

## Reading paths

- **"I'm about to implement the database"** → GLOSSARY → MVP_SCOPE → `02-database/*` → `03-backend/*`
- **"I'm building the web app"** → MVP_SCOPE → `04-frontend/*` → `05-features/*`
- **"I'm building the mobile app"** → MVP_SCOPE → MOBILE_APPLICATION → ATTENDANCE feature spec
- **"I'm reviewing security"** → `06-security/*` → `02-database/RLS_POLICIES.md` → `07-testing/RLS_TEST_CASES.md`
- **"I have 48 hours"** → `08-delivery/TWO_DAY_EXECUTION_PLAN.md`

## Conventions

- Document header table carries status, audience and dependencies.
- ✅ MVP · 🔜 Post-MVP markers appear in scope-sensitive tables and sections.
- Adopted defaults for underspecified decisions are registered as **AD-xx** in [ASSUMPTIONS_AND_CONSTRAINTS.md](00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md); genuinely undecided items are flagged inline as ⚠️ **Open question (OQ-xx)**.
- Requirement IDs: `FR-<AREA>-nn` (functional), `NFR-<AREA>-nn` (non-functional), `Fnn` (MVP features), `Dnn` (deferred), `AD-nn` (adopted defaults), `ADR-nn` (architecture decisions, Phase 2), `TC-<AREA>-nnn` (test cases, Phase 6).
