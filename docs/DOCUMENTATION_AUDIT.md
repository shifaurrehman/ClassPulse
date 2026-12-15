# Documentation Audit

| | |
|---|---|
| **Status** | ✅ Phase 8 — completed 2026-12-15 |
| **Audience** | Developers, maintainers |
| **Depends on** | the whole `docs/` set |
| **Feeds** | [README.md](README.md) index statuses |

Final pass of the docs-first program: the set is complete (00–09 + this audit, 59 files), every doc claims as-built accurately, and the registry documents agree with the code. Method and findings below; the two drifts found were fixed in this pass.

## Method

1. **Coverage** — every document planned in the README index exists and is marked ✅ (see the one intentional collapse under Findings).
2. **Registry parity (mechanical)** — canonical names re-derived from the codebase and compared against GLOSSARY:
   - tables: `grep create table supabase/migrations/*.sql` → **15** = GLOSSARY's count;
   - RPCs: functions in migrations → **10 canonical** (`create_school`, `create_school_invitation`, `accept_school_invitation`, `assign_teacher_to_class`, `class_day_summary`, `correct_attendance`, `submit_attendance`, `submit_teacher_attendance`, `select_school_plan`, `school_billing_status`) + 8 internal helpers/helpers-guarded (`handle_new_user`, `touch_updated_at`, `has_school_role`, `is_school_member`, `guard_school_invitations_status`, `guard_teacher_assignments_ended_at`, `school_is_blocked` mirrors, `school_billing_status` rollover internals) = matches the registry's 15/10;
   - routes: `webRoutes` / `mobileRoutes` builders in `packages/shared/src/routes.ts` (incl. the AD-26 `report-*` drill-downs) = §Routes tables in GLOSSARY and ROUTING_AND_NAVIGATION.
3. **Cross-links** — dependency pointers in document headers spot-checked; no dead internal links.
4. **Drift review** — docs vs shipped reality, feature by feature (F01–F20), AD register AD-01–AD-26 read against the code paths they name.

## Findings (fixed in this pass)

| # | Finding | Resolution |
|---|---|---|
| 1 | **D11 drift (→ TD-11):** MVP_SCOPE's deferred-analytics row still said "no trends, exports or dashboards" although F13/F14 and the F18/AD-26 report suite shipped them. | Row now defers only *advanced* analytics; registered as TD-11 in TECHNICAL_DEBT.md. |
| 2 | **DEPLOYMENT_GUIDE.md planned but redundant:** the README's Phase-7 row listed `DEPLOYMENT_GUIDE.md` alongside `ENVIRONMENT_VARIABLES.md` / `RELEASE_CHECKLIST.md`; DEPLOYMENT.md already covers the guide's ground as-built (endpoints, pipeline, runbook, secrets, billing ops, EAS). | Collapsed: DEPLOYMENT.md is the single guide; the README index row now lists only the two new docs. No content lost. |

## Standing conclusions

- The docs set is **complete**: 00-foundation ×6 · 01-architecture ×6 · 02-database ×7 · 03-backend ×5 · 04-frontend ×7 · 05-features ×8 · 06-security ×5 · 07-testing ×5 · 08-delivery ×6 · 09-future ×2 · README + this audit at the root — **59 files**.
- **Register discipline held end-to-end:** every underspecified product decision has an AD entry (AD-01…AD-26); the OQ register is empty — nothing was left genuinely undecided.
- **As-built discipline:** every ✅ doc describes shipped, verified behavior; the two drifts found were doc-side, not code-side.
- Maintenance rule going forward (unchanged): a merged change that contradicts a doc is a bug in one of them — fix the doc in the same PR, or file it. Known accepted workarounds live in [TECHNICAL_DEBT.md](09-future/TECHNICAL_DEBT.md) as TD-nn.
