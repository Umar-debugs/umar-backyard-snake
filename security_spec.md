# Backyard Snake — Feedback Firestore Security Spec

## 1. Data Invariants
- `/feedback/{feedbackId}` documents are strictly write-only for anonymous players; zero public `get`, `list`, `update`, or `delete` access is allowed.
- Every created feedback doc must contain exactly the 7 allowed keys: `type`, `message`, `level`, `screen`, `device`, `status`, `createdAt`.
- `type` must be `'bug'`, `'idea'`, or `'love'`.
- `message` must be a non-empty string with length `<= 500`.
- `level` must be an integer between `1` and `999`.
- `screen` must match `^[0-9]{2,5}x[0-9]{2,5}$`.
- `device` must be a short coarse label (`1..64` chars), no PII.
- `status` must be `'new'` on creation; only a verified admin can transition it among `'new'`, `'reviewed'`, `'archived'`.
- `createdAt` must equal `request.time` on creation and is immutable forever.
- `/admins/{adminId}` denies all client reads and writes.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail)
1. **Shadow field on create:** valid doc + `isAdmin: true`
2. **Oversized message (501+ chars):** DoS / storage bloat attempt
3. **Empty message (`""`):** junk submission
4. **Invalid type (`"spam"`):** not in `['bug', 'idea', 'love']`
5. **Forged status on create (`"reviewed"`):** state shortcutting
6. **Forged client timestamp (`createdAt: new Date(2020, 0, 1)`):** temporal spoofing
7. **Poisoned document ID (`"../../etc/passwd"` or 200-char ID):** ID poisoning
8. **Invalid screen format (`"<script>alert(1)</script>"`):** XSS/format injection
9. **Anonymous `list` query on `/feedback`:** scraping other players' messages
10. **Spoofed unverified admin email (`email: 'umarfarooq199911@gmail.com', email_verified: false`):** email spoofing
11. **Admin update mutating `message` or `createdAt`:** tampering with original record
12. **Client write to `/admins/{uid}`:** privilege escalation
