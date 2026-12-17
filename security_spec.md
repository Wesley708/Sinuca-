# Security Specification — Sinuca Royale 3D

## 1. Data Invariants
1. **Identity Integrity**: A `PlayerProfile` (`players/{playerId}`) can only be created or updated by an authenticated, email-verified user whose `request.auth.uid == playerId` and `data.uid == request.auth.uid`.
2. **PII Isolation**: Email addresses and audio preferences live exclusively in `users_private/{userId}` with `allow list: if false` and `allow get/create/update: if isOwner(userId)`. Public `players` documents contain zero PII.
3. **Master Gate on Subcollections**: `tournaments/{tournamentId}/entries/{entryId}` requires `exists(/databases/$(database)/documents/tournaments/$(tournamentId))` and `entryId == request.auth.uid`.
4. **Immutable Match History**: `matches/{matchId}` cannot be updated or deleted once created; `ownerId` must equal `request.auth.uid` on both creation and reads/lists.
5. **Temporal Integrity**: All `createdAt`, `joinedAt`, and `updatedAt` timestamps must strictly equal `request.time`.
6. **Bounded Arrays & Strings**: Every string enforces explicit `.size()` bounds; every array (`unlockedCueIds`, `unlockedTableIds`, `unlockedAchievementIds`) is bounded `<= 30` and checked for `is string` on index 0 when non-empty.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on `players`**: `{ ...validPlayer, isAdmin: true }` -> Rejected by `hasOnly(...)`.
2. **Identity Spoofing on `players`**: `{ ...validPlayer, uid: "victim_uid" }` -> Rejected by `data.uid == request.auth.uid`.
3. **Unverified Email Write**: Creating `players/{uid}` with `email_verified: false` -> Rejected by `isVerified()`.
4. **Oversized ID Poisoning**: Reading/writing `players/aaaa...(200 chars)` -> Rejected by `isValidId()`.
5. **PII Blanket Read**: Non-owner calling `get` on `users_private/{otherUid}` -> Rejected by `isOwner()`.
6. **Private Collection Listing**: Any user calling `list` on `users_private` -> Rejected by `allow list: if false`.
7. **Timestamp Forgery**: Creating `players/{uid}` with `createdAt: "2020-01-01"` -> Rejected by `data.createdAt == request.time`.
8. **Immutable Field Mutation**: Updating `players/{uid}` with modified `createdAt` or `uid` -> Rejected by `affectedKeys().hasOnly(...)` and immutability checks.
9. **Out-of-Range ELO Poisoning**: Updating `players/{uid}` with `elo: 999999` -> Rejected by `data.elo >= 0 && data.elo <= 5000`.
10. **Orphan Tournament Entry**: Creating `tournaments/nonexistent/entries/{uid}` -> Rejected by Master Gate `exists(...)`.
11. **Tournament Entry Impersonation**: Creating `tournaments/{id}/entries/otherUid` -> Rejected by `entryId == request.auth.uid`.
12. **Match History Tampering**: Updating or deleting `matches/{matchId}` -> Rejected by `allow update, delete: if false`.
