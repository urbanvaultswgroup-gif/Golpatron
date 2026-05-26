# Security Specification & Threat Model (Payload-First TDD)

## 1. Data Invariants

- **Rooms Collection**: `/rooms/{roomId}`
  - Documents are read-only for general users or updated only by system administrators.
  - Incrementing/updating room stats (such as `energy` or `onlineCount`) must follow strict limits.

- **Messages Collection**: `/messages/{messageId}`
  - Standard user-sent message.
  - `userId` in the payload must strictly match the authenticated user's `uid` (or mock-auth identifier if guest/simulated auth).
  - All text strings must be smaller than 1000 characters to prevent wallet-drain/Spam.
  - Message must map to a room that has a valid ID structure.
  - `reactions` must be a valid map structure holding ONLY positive counts (`golaso`, `tarjeta`, `tactico`). Under normal circumstances, incrementing reactions is the only permissible update actions for standard users.

---

## 2. The "Dirty Dozen" Payloads (Adversarial Targets)

Here are the twelve invalid JSON payloads that must always be blocked and return `PERMISSION_DENIED`.

### Case 1: Identity Spoofing (Attempting to write a message under another user's UID)
```json
{
  "room_id": "global",
  "userId": "victim_user_uid_123",
  "userName": "CalamityJane",
  "userClubId": "america",
  "userClubName": "AME",
  "text": "I hacked this account!",
  "badge": "Supporter",
  "tacticalRank": "DT de Grada",
  "avatarId": "america"
}
```

### Case 2: PII Leak Attempt (Injecting phone numbers or private email arrays inside room meta)
```json
{
  "id": "global",
  "name": "Leaked Emails Support",
  "category": "leak",
  "onlineCount": 1,
  "energy": 50,
  "type": "global",
  "emails": ["victim@gmail.com", "target@corp.com"],
  "phones": ["+521234567890"]
}
```

### Case 3: Character Flood Attack (Denial-of-Wallet through multi-megabyte payloads)
```json
{
  "room_id": "ligamx",
  "userId": "attacker_uid",
  "text": "[REPEATED AAAAA... (100,000 characters to bloat database storage)]",
  "timestamp": "2026-05-22T01:50:00Z"
}
```

### Case 4: Self-Appointed Moderator Privilege Escalation
```json
{
  "room_id": "america",
  "userId": "attacker_uid",
  "text": "Now I am a mod!",
  "isModerator": true,
  "badge": "Capitán"
}
```

### Case 5: Out of Order Or Spoofed Timestamps
```json
{
  "room_id": "america",
  "userId": "attacker_uid",
  "createdAt": "2001-01-01T00:00:00Z",
  "updatedAt": "2100-12-31T23:59:59Z"
}
```

### Case 6: Negative/Manipulated Reactions (Updating counter downward to troll users)
```json
{
  "reactions": {
    "golaso": -150,
    "tarjeta": -2,
    "tactico": -10
  }
}
```

### Case 7: Mutating Immutable Header Fields
```json
{
  "room_id": "global",
  "userId": "different_uid_afterwards",
  "text": "Attempt to change the owner profile"
}
```

### Case 8: Illegal Document ID Injection (Resource poisoning)
```json
// Attempting to create a document with a massive garbage space string path
"/messages/malicious_id_$#$&*($*&@#%(*&$(#_1203981230981"
```

### Case 9: Global Read Request on Forbidden Private Areas
```json
// Attempting a query-scraping of all muted/banned users lists without credentials
"/mutedUsers/*"
```

### Case 10: State Bypass (Advancing Match rooms to FT artificially from client)
```json
{
  "id": "match-m1",
  "status": "FT",
  "homeScore": 99,
  "awayScore": 0
}
```

### Case 11: Shadow Field Injection
```json
{
  "room_id": "global",
  "userId": "attacker_uid",
  "text": "Hello",
  "unapprovedAdminTrigger": true,
  "ghostField": "inject"
}
```

### Case 12: Invalid Enum Badges
```json
{
  "room_id": "global",
  "userId": "attacker_uid",
  "badge": "ULTRA_ADMIN_SUPREME_LORD"
}
```

---

## 3. Security Rules Tests (`firestore.rules.test.ts`)

```typescript
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "valid-cubist-26tp2",
    firestore: {
      rules: `
        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            // Fortress security rules deployed here
          }
        }
      `
    }
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("GolPatrón Security Sandbox", () => {
  it("should prevent identity spoofing (Case 1)", async () => {
    const context = testEnv.authenticatedContext("user_alice");
    const db = context.firestore();
    const maliciousDoc = doc(db, "messages/msg123");
    
    await assertFails(setDoc(maliciousDoc, {
      id: "msg123",
      room_id: "global",
      userId: "user_bob", // bob is different!
      userName: "Alice pretending to be Bob",
      userClubId: "america",
      userClubName: "AME",
      text: "Unauth message",
      timestamp: "23:55:00",
      badge: "Supporter",
      tacticalRank: "DT",
      avatarId: "america"
    }));
  });
});
