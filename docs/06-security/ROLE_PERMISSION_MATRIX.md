# Role Permission Matrix

| | |
|---|---|
| **Status** | ✅ As-built (roles: `principal` · `vice_principal` (AD-18) · `teacher`) |
| **Audience** | Reviewers, developers |
| **Depends on** | [RLS_POLICIES.md](../02-database/RLS_POLICIES.md), [RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md) |
| **Feeds** | [THREAT_MODEL.md](THREAT_MODEL.md) |

## Capability matrix (enforced layer in brackets)

| Capability | Teacher | Vice Principal | Principal |
|---|---|---|---|
| Read school data (members-scoped tables) | ✅ [RLS] | ✅ [RLS] | ✅ [RLS] |
| Read billing status / invoices | ✅ [RLS] | ✅ [RLS] | ✅ [RLS] |
| Submit student attendance (assigned classes, mobile) | ✅ [RPC] | ❌ | ❌ |
| Submit teacher attendance (web) | ❌ | ✅ [RPC] | ✅ [RPC] |
| Correct attendance records | ❌ | ❌ | ✅ [RPC] |
| Manage classes / students / enrollments | ❌ | ❌ | ✅ [RLS] |
| Invite staff / revoke invitations | ❌ | ❌ | ✅ [RPC + column grant] |
| Assign teachers to classes / end assignments | ❌ | ❌ | ✅ [RPC + column grant] |
| Select / change the billing plan | ❌ | ❌ | ✅ [RPC] |
| Mark invoices paid / cancel subscriptions | ❌ | ❌ | ❌ (operator-side only — D13) |
| Edit School name / timezone | ❌ | ❌ | ✅ [RLS] |
| Edit own display name / password | ✅ [RLS/auth] | ✅ | ✅ |
| Create a School (becomes its Principal) | any authenticated account [RPC] | — | — |
| Accept an invitation | holder of the invited email [RPC] | — | — |

## Web vs mobile surfaces (F16/AD-02)

| Screen | Teacher | Vice Principal | Principal |
|---|---|---|---|
| Web nav | Dashboard, Classes, Attendance, Settings | + Students, Teachers, Reports | + Students, Teachers, Reports |
| Web write actions | none (read-only banner) | teacher-attendance submission | all management + corrections + billing |
| Mobile tabs | Dashboard, Classes, Attendance (submission) | Dashboard, Classes, Attendance | same tabs; submission shows `not_assigned` unless assigned |

Nav hiding is convenience only — every ✅/❌ above is enforced by RLS or the RPC regardless of what the UI renders (see [ROLE escalation tests, `ip5` §4](../07-testing/RLS_TEST_CASES.md)).

## Role derivation

Role is a column of the Membership row for (account, School) — resolved per request from the URL's schoolId (web server layout) or from RLS-scoped reads (mobile). It is never client-asserted, and the workspace selection (Zustand) is not an authorization fact.
