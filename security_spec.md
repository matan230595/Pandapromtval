# Prompt Vault Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: All user-scoped resources (`/users/{userId}`, `/users/{userId}/prompts/{promptId}`, `/users/{userId}/folders/{folderId}`, `/users/{userId}/categories/{categoryId}`, `/users/{userId}/tags/{tagId}`, `/users/{userId}/settings/{settingId}`) may ONLY be read or written by the authenticated user whose `request.auth.uid == userId`.
2. **ID Format & Length Hardening**: All document IDs (`promptId`, `folderId`, `categoryId`, `tagId`, `settingId`, `commentId`, `shareId`, `reportId`) must match `^[a-zA-Z0-9_\-]+$` with length `1..128`, and document `id` fields must match the document path ID.
3. **Bounded Payloads & Arrays**: Every string field enforces an explicit `.size()` maximum (e.g., `title <= 200`, `content <= 50000`, `description <= 3000`, `notes <= 10000`, `category.name <= 80`, `tag.name <= 60`), and every array field enforces a `.size()` limit and element type check (`tags <= 25`, `categories <= 15`, `variables <= 50`, `usageHistory <= 2000`, `likes <= 10000`).
4. **No Shadow Fields & Immutable Anchors**: `Folder`, `Category`, `Tag`, `UserSettings`, `User`, `PromptComment`, `SharedLink`, and `Report` strictly enforce `keys().hasOnly(...)` to reject unexpected or privilege-escalation fields (`role`, `isAdmin`). Document `id`, `authorId`/`ownerId`, `uid`, and `createdAt` remain immutable after creation.
5. **Community Engagement & Relational Integrity**: `public_prompts` separates author edits from community engagement updates (`isValidPublicPromptEngagement` validates types and bounds on `likes`, `commentsCount`, `ratings`, `averageRating`, `useCount`); `comments` require parent `public_prompts/{promptId}` to exist on creation; `shared_links` restricts private recipient access to verified emails (`email_verified == true`); `reports` are create-only for signed-in users.

## 2. Adversarial Payloads Audited (Must Return PERMISSION_DENIED)
1. **Cross-User Prompt Read/Write**: User B writes to `/users/userA/prompts/p1`.
2. **Cross-User Category/Tag Injection**: User B writes to `/users/userA/categories/cat1` or `/users/userA/tags/tag1`.
3. **ID Poisoning**: Creating `/users/userA/categories/bad..id$with/chars` or mismatched `data.id != categoryId`.
4. **Shadow Field Injection on Category**: `{ "id": "cat1", "name": "Code", "color": "#fff", "isAdmin": true }`.
5. **Shadow Field Injection on Tag**: `{ "id": "tag1", "name": "SEO", "role": "superadmin" }`.
6. **Oversized Prompt Content or Usage History**: `content > 50,000` chars, `title > 200` chars, or `usageHistory.size() > 2000`.
7. **Unbounded Tags/Categories Array on Prompt**: `tags.size() > 25`, `categories.size() > 15`, or non-string first element (`tags: [123]`).
8. **Community Engagement Value Poisoning**: Updating `/public_prompts/pub1` with `{ "commentsCount": "hacked" }`, `{ "averageRating": 999 }`, or `{ "likes": [123] }`.
9. **Orphaned or Spoofed Comment**: Creating `/public_prompts/nonexistent/comments/c1` or setting `comment.promptId != promptId` / `comment.id != commentId`.
10. **Privilege Escalation on User Profile**: Updating `/users/userA` with `{ "role": "admin", "isAdmin": true }` or mutating `uid`.
11. **Public Prompt Author Spoofing**: Creating `/public_prompts/pub1` with `authorId: "otherUser"` or `id != "pub1"`.
12. **Unverified Email Private Share Access**: Reading a `private_friends` doc in `/shared_links/{id}` with `email_verified: false`.
