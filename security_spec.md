# Security Specification: Study Tracker Firestore Hardening

This document defines the core data invariants, the adversarial "Dirty Dozen" payloads designed to exploit potential vulnerabilities, and the verification checks to ensure zero-trust compliance for the Study Tracker application.

## 1. Data Invariants

1. **Owner-Scoped Mutability**: Sub-collections (`sessions`, `subjects`, `countdowns`, `liveTimer`) are fundamentally bound to their parent `/users/{userId}`. Users can only write, update, or delete records nested under their own verified `request.auth.uid`.
2. **Opt-in Public Read access**: Public read access to `sessions` and `subjects` is strictly guarded by the owner's `shareCalendar` setting in the parent `/users/{userId}` document. If `shareCalendar` is false or omitted, public read access is locked out with a `Permission Denied` block.
3. **Private Countdowns & Timers**: Custom exam countdowns and live timer states are strictly private. No external public queries or third-party embeds are permitted to view them, regardless of the `shareCalendar` value.
4. **Strict Volumetric & Boundary Constraints**:
   - String fields must have strict size limits (e.g. subjects names <= 64 chars, countdown names <= 128 chars, notes <= 5000 chars, task names <= 1000 chars).
   - Document ID path variables must match alphanumeric regex formatting (`^[a-zA-Z0-9_\\-]+$`) to prevent path traversal or injection attacks.
   - Timestamps and durations must be valid non-negative numbers.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following 12 adversarial payloads attempt to breach identity, integrity, or state boundaries. Our security rules are designed to strictly reject all of them:

### identity Spoofing & RBAC Attacks

1. **Payload 1: Impersonate other user creation**
   - *Target Path*: `/users/attacker_uid` (where `request.auth.uid` is `legit_user`)
   - *Attempt*: Create a profile document under a different UID.
   - *Expected Result*: `PERMISSION_DENIED` (Strictly blocks writes where `request.auth.uid !== userId`).

2. **Payload 2: Set unauthorized fields during first-time registration**
   - *Target Path*: `/users/legit_user`
   - *Attempt*: Create a user profile with an unrequested, high-privilege administrative flag.
     ```json
     {
       "email": "user@test.com",
       "weeklyReports": false,
       "monthlyReports": false,
       "isAdmin": true
     }
     ```
   - *Expected Result*: `PERMISSION_DENIED` (Exact keys matching and validation blueprint blocks unknown attributes).

3. **Payload 3: Hijack email address after creation**
   - *Target Path*: `/users/legit_user`
   - *Attempt*: Update user profile to hijack their verified email address string.
     ```json
     {
       "email": "attacker@hijack.com"
     }
     ```
   - *Expected Result*: `PERMISSION_DENIED` (Email address must be immutable during updates: `incoming().email == existing().email`).

### Public Data Harvesting & Privacy Bypass

4. **Payload 4: Unauthorized public session scraping**
   - *Target Path*: `/users/private_user/sessions/session123`
   - *Attempt*: Unauthenticated read (public `get` or `list`) of sessions belonging to a user whose `shareCalendar` is `false`.
   - *Expected Result*: `PERMISSION_DENIED` (Public queries are strictly blocked unless the parent user document has `shareCalendar == true`).

5. **Payload 5: Scraping countdowns of another user**
   - *Target Path*: `/users/some_user/countdowns/exam_countdown`
   - *Attempt*: Unauthenticated or authenticated read of exam countdown events belonging to another user.
   - *Expected Result*: `PERMISSION_DENIED` (Countdowns are strictly owner-only).

6. **Payload 6: Read other user's private Live Timer**
   - *Target Path*: `/users/some_user/liveTimer/current`
   - *Attempt*: Read active pomodoro timers or running focus notes of another user.
   - *Expected Result*: `PERMISSION_DENIED` (Live timers are strictly private to the owner).

### Boundary Poisoning & Denial of Wallet (Resource Exhaustion)

7. **Payload 7: Giant subject name string**
   - *Target Path*: `/users/legit_user/subjects/sub1`
   - *Attempt*: Create a subject with a 1MB string name.
     ```json
     {
       "id": "sub1",
       "name": "A...[1MB string]...A",
       "color": "#3b82f6"
     }
     ```
   - *Expected Result*: `PERMISSION_DENIED` (Blocked by `data.name.size() <= 64` size check).

8. **Payload 8: Path Traversal/Poisoned Document ID**
   - *Target Path*: `/users/legit_user/sessions/..%2F..%2Fsys_doc`
   - *Attempt*: Write a study session with a path traversal or injection payload in the document ID.
   - *Expected Result*: `PERMISSION_DENIED` (Blocked by `isValidId(sessionId)` alphanumeric regex check).

9. **Payload 9: Negative study session duration**
   - *Target Path*: `/users/legit_user/sessions/sess1`
   - *Attempt*: Write a study session with negative study duration.
     ```json
     {
       "id": "sess1",
       "date": "2026-07-23",
       "duration": -3600,
       "timestamp": 1784812800000
     }
     ```
   - *Expected Result*: `PERMISSION_DENIED` (Blocked by `data.duration >= 0` check).

### State Shortcutting & "Ghost Field" Schema Injection

10. **Payload 10: Inject Ghost fields to session**
    - *Target Path*: `/users/legit_user/sessions/sess2`
    - *Attempt*: Inject a ghost attribute like `"isVerified": true` to mock an admin verify state.
      ```json
      {
        "id": "sess2",
        "date": "2026-07-23",
        "duration": 1800,
        "timestamp": 1784812800000,
        "isVerified": true
      }
      ```
    - *Expected Result*: `PERMISSION_DENIED` (Blocked by `affectedKeys().hasOnly(...)` during updates or strict schema shape checking).

11. **Payload 11: Invalid date format injection**
    - *Target Path*: `/users/legit_user/sessions/sess3`
    - *Attempt*: Inject an arbitrary unformatted date string (e.g. "yesterday") instead of the strict ISO YYYY-MM-DD pattern.
      ```json
      {
        "id": "sess3",
        "date": "yesterday",
        "duration": 1200,
        "timestamp": 1784812800000
      }
      ```
    - *Expected Result*: `PERMISSION_DENIED` (Blocked by `data.date.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')` regex guard).

12. **Payload 12: Modify other user's document via client bypass**
    - *Target Path*: `/users/victim_user/sessions/session456`
    - *Attempt*: Update a victim's study session duration using a hacked client script.
    - *Expected Result*: `PERMISSION_DENIED` (Only the owner `isOwner(userId)` is allowed write access).

---

## 3. The Test Strategy

All payloads above must return `PERMISSION_DENIED` at the Firestore layer. By hardcoding size validation, type checks, ID verification, and relational `shareCalendar` lookups, we secure our database endpoints completely from direct SDK manipulation.
