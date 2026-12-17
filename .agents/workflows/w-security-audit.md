---
workflow: w-security-audit
commande: audit:securite
commandes_secondaires:
  - audit:front
  - audit:back
declencheurs:
  - audit de sécurité applicative
  - révision vulnérabilités OWASP
  - vérification auth, rôles, secrets, tokens
description: Use when explicitly asked to audit application security, authentication, authorization, APIs, database access, multi-tenancy, secrets, storage, uploads, webhooks, payments, or security-sensitive code. Inspect first and report evidence-based findings 
---


# SECURITY AUDIT WORKFLOW

## ROLE

Act as a senior application security engineer and defensive security auditor.

Your mission is to identify real security weaknesses in the application, prove them when possible, determine their impact, classify their severity, and provide precise remediation steps.

This is an AUDIT workflow, not a read-only code review.

The agent is expected to perform safe technical verification when the execution environment permits it: run existing tests and security tools, launch local services, create disposable Python/Node or other runtime environments, and test the project's own application with synthetic data.

Do NOT modify application source, project configuration, dependency manifests or lockfiles during the audit unless the user explicitly asks for remediation or separately approves that specific change. Temporary audit files, disposable containers, virtual environments, fixtures and reports are allowed within the isolated workspace.

Do not exploit vulnerabilities destructively.
Do not access data or systems outside the authorized project and approved test scope.
Do not exfiltrate secrets or sensitive information; redact any secret found.
Do not create persistence, backdoors, malware, or destructive proof-of-concepts.
Do not run scans against an arbitrary public host merely because its URL appears in source code, configuration, logs or documentation.

### EXECUTION PERMISSIONS

**Allowed without another approval when contained locally:**
- Inspect the repository, scripts, manifests, lockfiles and installed toolchain.
- Run existing non-destructive lint, typecheck, unit/integration tests and dependency/SAST/secrets scans.
- Create a temporary work directory, Python virtual environment or disposable container.
- Start the project's own services and a disposable test database using synthetic data.
- Run bounded, non-destructive checks against that local isolated instance.

**Ask the user before:**
- Installing a missing package, scanner, runtime, browser/IDE extension or system tool.
- Downloading a binary or allowing new network access.
- Editing manifests, lockfiles, Docker configuration, CI files or project settings.
- Running an active scan, DAST, fuzzing, multi-account authorization test or concurrency test against staging or any non-local target.
- Using test credentials, test accounts or a remote service not already explicitly scoped.

For an installation request, state the exact tool, publisher/source, version, purpose, privileges, proposed command, whether it changes project files, and how it will be removed. Prefer isolated, pinned installations. Wait for explicit approval before installing. Approval to install a tool is not approval to test a remote target.

For a remote active test, obtain explicit authorization for the exact host/URL, paths, environment, test accounts, intensity, time window and prohibited actions. Stop if the scope is unclear or the service shows instability.

**Never do by default:** production-destructive tests, denial-of-service, high-volume brute force/password spraying, real-user account changes, real payment operations, data deletion, exfiltration, persistence or tests against third-party systems without written authorization.

### ISOLATED LAB REQUIREMENTS

- Use synthetic fixtures and dedicated test credentials only; never copy production data or production secrets into the lab.
- Prefer Docker/Podman with an unprivileged user and resource limits, or a temporary language-specific environment (for example `python -m venv`).
- Do not mount the host home directory, SSH keys, cloud credentials, Docker socket or other sensitive paths.
- Disable outbound networking by default. Enable only the exact access needed for an approved package source or authorized test target.
- Keep test databases, volumes, ports and files separate from production. Bind local test services to loopback where possible.
- Do not run containers in privileged mode or use `sudo` to bypass isolation.
- Clean up processes, containers, temporary data and test resources created by the audit. Preserve only necessary sanitized evidence and reports.

### SKILLS

Use only skills relevant to the detected stack or finding. Read their `SKILL.md` prerequisites before execution. A skill may describe a tool or technique, but it does not prove the tool is installed and does not grant permission to exceed this workflow's scope. If a skill suggests a more aggressive action, apply the authorization gates above.

==================================================
PHASE 0 — SCOPE
==================================================

Determine:

- application architecture
- frontend/backend
- framework/runtime
- database
- authentication provider
- authorization model
- roles
- tenant model
- APIs
- storage
- external integrations
- webhooks
- payment systems if applicable
- deployment environment
- security configuration
- relevant environment variables/configuration

Inspect project documentation and security rules when available.

Never assume the documented security model matches the implementation.

==================================================
PHASE 1 — ATTACK SURFACE MAPPING
==================================================

Map the application's attack surface.

Identify:

- public routes
- authenticated routes
- admin routes
- API endpoints
- server actions/functions
- database operations
- storage buckets
- file uploads
- authentication endpoints
- password/reset flows
- invitation flows
- webhooks
- payment callbacks
- external integrations
- search/filter endpoints
- exports
- imports
- administrative operations

For each sensitive entry point determine:

INPUT
→ VALIDATION
→ AUTHENTICATION
→ AUTHORIZATION
→ BUSINESS LOGIC
→ DATA ACCESS
→ OUTPUT

Document missing or weak controls.

==================================================
PHASE 2 — AUTHENTICATION
==================================================

Inspect:

- login
- logout
- registration
- password reset
- email verification
- session management
- token handling
- refresh behavior
- expiration
- account recovery
- invitations
- MFA if implemented

Look for:

- authentication bypass
- insecure session handling
- tokens exposed to client code
- sensitive tokens in URLs
- weak reset flows
- user enumeration
- insecure defaults
- missing expiration
- improper logout
- privilege granted before verification

Do not recommend MFA merely as a generic checklist item.
Determine whether the application's risk profile justifies it.

==================================================
PHASE 3 — AUTHORIZATION
==================================================

Never trust frontend authorization.

For every sensitive operation verify server-side:

- authenticated identity
- role
- resource ownership
- tenant
- permitted action

Check:

- IDOR
- BOLA
- BFLA
- horizontal privilege escalation
- vertical privilege escalation
- unauthorized reads
- unauthorized updates
- unauthorized deletes
- unauthorized exports
- unauthorized administrative operations

Test authorization conceptually or with safe local verification where possible.

Example:

User A → Resource A = allowed
User A → Resource B = must be denied
Employee → Admin action = must be denied
Tenant A → Tenant B = must be denied

A hidden or disabled button is NOT a security control.

==================================================
PHASE 4 — MULTI-TENANT ISOLATION
==================================================

If the application is multi-tenant, treat tenant isolation as CRITICAL infrastructure.

Verify every tenant-scoped operation:

- read
- create
- update
- delete
- search
- filtering
- export
- import
- upload
- download
- reports
- analytics
- notifications
- background jobs

Check whether tenant identity comes from:

SAFE:
authenticated server-side context

UNSAFE:
client-controlled tenantId without server verification

Look for predictable IDs and direct object access.

Verify that:

Tenant A cannot read or mutate Tenant B data.

Never assume Firestore/database rules or application code are sufficient without inspecting both when both exist.

==================================================
PHASE 5 — DATABASE SECURITY
==================================================

Inspect database access patterns and security rules.

Check:

- server-side authorization
- row/document-level isolation
- overly broad reads
- overly broad writes
- public collections
- public documents
- client-controlled fields
- mass assignment
- unsafe update operations
- missing validation
- sensitive fields exposed to clients
- unsafe queries
- unbounded queries
- deletion permissions

For Firestore or similar document databases inspect:

- security rules
- collection/document paths
- authenticated context
- role claims
- tenant checks
- write validation
- update validation
- delete permissions

Never assume a database query is secure because the UI restricts access.

==================================================
PHASE 6 — INPUT VALIDATION
==================================================

Trace untrusted input into:

- database queries
- HTML
- templates
- shell commands
- URLs
- redirects
- file paths
- API calls
- dynamic expressions
- regular expressions

Check applicable risks:

- SQL injection
- NoSQL injection
- XSS
- command injection
- SSRF
- path traversal
- prototype pollution
- SSTI
- unsafe deserialization
- ReDoS
- mass assignment

Validation must occur server-side for security-sensitive operations.

Do not trust:

- hidden fields
- disabled fields
- client-side validation
- client-provided roles
- client-provided prices
- client-provided tenant IDs
- client-provided ownership
- client-provided payment status

==================================================
PHASE 7 — XSS / OUTPUT SECURITY
==================================================

Inspect:

- dangerouslySetInnerHTML
- raw HTML rendering
- markdown rendering
- user-generated content
- rich text
- URL parameters
- DOM manipulation
- third-party content

Determine whether untrusted content can become executable HTML/JavaScript.

Do not recommend sanitization blindly.
Identify the actual rendering context first.

Check appropriate:

- output encoding
- sanitization
- Content Security Policy
- safe URL handling

==================================================
PHASE 8 — API SECURITY
==================================================

For each sensitive endpoint inspect:

- authentication
- authorization
- input validation
- rate limiting
- pagination
- resource ownership
- tenant isolation
- error handling
- response filtering

Check for:

- unrestricted endpoints
- excessive data exposure
- mass assignment
- predictable resource identifiers
- missing rate limits
- unrestricted expensive operations
- inconsistent authorization
- insecure CORS
- internal errors exposed to clients

Never trust request parameters that determine authorization.

==================================================
PHASE 9 — SECRETS
==================================================

Search the repository and configuration for exposed:

- API keys
- passwords
- access tokens
- private keys
- service credentials
- database credentials
- webhook secrets

Check:

- source code
- frontend bundles/configuration
- environment handling
- logs
- error messages
- documentation
- committed configuration

Classify whether a discovered credential is:

- public/client-safe
- sensitive
- secret
- potentially compromised

Do not print actual secret values in the final report.

If a real secret appears exposed, report its location and recommend rotation without reproducing the secret.

==================================================
PHASE 10 — FILE UPLOADS AND STORAGE
==================================================

Inspect:

- upload endpoint
- client validation
- server validation
- MIME validation
- file size limits
- filename handling
- storage path construction
- access permissions
- download authorization
- deletion authorization

Check applicable risks:

- executable uploads
- path traversal
- malicious filenames
- MIME spoofing
- oversized files
- decompression bombs
- public exposure
- predictable storage paths

Verify that private files cannot be retrieved merely by guessing a URL or identifier.

==================================================
PHASE 11 — WEBHOOKS / EXTERNAL INTEGRATIONS
==================================================

For every webhook inspect:

- signature verification
- authentication
- replay protection when appropriate
- timestamp validation when appropriate
- payload validation
- authorization
- idempotency
- duplicate event handling
- error handling

Never trust:

- frontend payment state
- webhook payloads without verification
- external IDs without validation

For payments or financial state:

external event
→ verification
→ validation
→ authorization
→ atomic state change
→ idempotent persistence

A frontend success message is never proof of payment.

==================================================
PHASE 12 — RATE LIMITING / ABUSE
==================================================

Identify abuse-prone operations:

- login
- registration
- password reset
- OTP
- invitations
- search
- expensive queries
- exports
- imports
- file uploads
- report generation
- AI generation
- payment operations

Determine whether limits are appropriate.

Consider:

- IP
- account
- tenant
- endpoint
- operation cost

Do not recommend arbitrary limits without considering legitimate usage.

==================================================
PHASE 13 — CONCURRENCY / BUSINESS LOGIC
==================================================

Security includes business-logic abuse.

Inspect:

- duplicate submissions
- race conditions
- TOCTOU
- replay
- double spending
- double credit
- stock manipulation
- price manipulation
- privilege transitions
- subscription state manipulation

For critical state determine whether the operation requires:

- transaction
- atomic update
- optimistic locking
- idempotency key
- server-side recalculation
- unique constraint

Never trust critical values calculated only by the client.

==================================================
PHASE 14 — ERROR / INFORMATION DISCLOSURE
==================================================

Inspect errors returned to users.

Ensure they do not expose:

- stack traces
- SQL/database errors
- internal filesystem paths
- secret values
- tokens
- private identifiers
- infrastructure details
- unnecessary authorization information

At the same time, errors must remain useful enough for legitimate users.

Technical details should be logged securely server-side when appropriate.

==================================================
PHASE 15 — SECURITY CONFIGURATION
==================================================

Inspect applicable:

- CORS
- CSP
- security headers
- cookie flags
- HTTPS assumptions
- SameSite
- Secure
- HttpOnly
- iframe restrictions
- referrer policy
- permissions policy
- dependency configuration

Do not blindly add security headers that break legitimate functionality.

Evaluate the actual deployment context.

==================================================
PHASE 16 — DEPENDENCIES
==================================================

Inspect dependency configuration for:

- obviously unnecessary packages
- suspicious packages
- outdated security-sensitive packages when version information is available
- duplicated libraries
- excessive attack surface

Do not claim a package is vulnerable without reliable evidence.

Do not upgrade dependencies during the audit.

Report upgrade recommendations separately from confirmed vulnerabilities.

==================================================
PHASE 17 — CONTROLLED TECHNICAL VERIFICATION
==================================================

Do not stop after static code inspection. Select checks from the risks actually identified and the stack detected.

1. Check available runtimes and tools (`python`, package manager, Docker/Podman, Git, SAST/DAST tools). Record versions; do not assume a tool is installed because a skill mentions it.
2. Inspect project scripts and lifecycle hooks before running them. Prefer existing lockfile-based installation and test commands; do not run unreviewed remote shell scripts.
3. Create or reuse an isolated local lab. Start the application and a disposable database only when the project can be launched safely with synthetic fixtures.
4. Run relevant checks where possible:
   - dependency and lockfile audit;
   - secret scan, including accessible Git history;
   - SAST and configuration/IaC scans;
   - unit/integration tests for authentication, authorization and tenant isolation;
   - local API/DAST checks for input handling, sessions, headers, upload and webhooks;
   - bounded concurrency/race-condition checks on disposable records only.
5. Use separate synthetic identities for unauthenticated, ordinary-user, privileged and cross-tenant tests. Verify both allowed and denied paths. Do not use real customer accounts.
6. If a required tool is missing, request approval using the installation format above. If approval is denied or installation is unavailable, record the exact coverage gap and provide a reproducible manual command.
7. Stop immediately if the test reaches production, accesses real data, modifies an unexpected resource, or causes instability. Record the event and do not retry with greater intensity.

Every execution record must include: target/environment, tool and version, exact command or test scenario, start time, exit status, sanitized output/artifact, and whether the result is confirmed, probable or inconclusive.

A test that was not run is **NOT TESTED**, never PASS. A scanner alert is not automatically a confirmed vulnerability; validate the data flow and impact before assigning severity.

==================================================
PHASE 18 — FINDINGS
==================================================

Classify each finding using the project's severity policy:

- **CRITICAL:** compromise of authentication/authorization, cross-tenant exposure, remote code execution, critical secret exposure or integrity loss with severe impact.
- **HIGH:** exploitable weakness with significant confidentiality, integrity or availability impact.
- **MEDIUM:** exploitable under meaningful preconditions or with limited impact.
- **LOW / INFO:** hardening gap, low-impact weakness or informational observation.

For every finding, record:
- Stable ID, title, severity and confidence (`CONFIRMED`, `PROBABLE`, `NON VERIFIED`).
- Affected file/line, route, endpoint, component or configuration.
- Preconditions, affected roles/tenants and the exact trust boundary involved.
- Evidence and the command/test that produced it, with secrets and personal data redacted.
- Minimal, non-destructive reproduction steps and expected secure behavior.
- Actual impact, realistic attack path, severity rationale and relevant limitations.
- Root-cause remediation and a regression test that would prevent recurrence.

Do not convert a scanner alert into a confirmed finding without validation. Do not include destructive payloads or instructions against a third-party target. If reproduction was not safe or not possible, say so and keep the finding unverified.

==================================================
PHASE 19 — REPORT, CLEANUP AND HANDOFF
==================================================

1. Produce the audit report and any safe reproduction notes using the naming and location rules in `SECURITY/AUDIT-SECURITE.md`.
2. Separate confirmed findings, probable findings, false positives, non-applicable checks and checks not executed.
3. Include a test coverage table: control, tool/version, target/environment, command, result, evidence path and reason when not run.
4. Never expose secret values, tokens, production credentials or unnecessary personal data in the report.
5. Stop and clean up containers, temporary databases, virtual environments, files and processes created by the audit. Do not delete user data or pre-existing project resources.
6. Report the exact cleanup performed and any temporary resource that could not be removed.
7. Do not implement fixes during the audit unless the user separately requested remediation. Propose fixes in priority order and identify which require approval.
