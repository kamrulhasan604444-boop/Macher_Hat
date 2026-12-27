# Macher Haat Security Specification

## Data Invariants
1. Public users can read catalog collections (`categories`, `products`, `settings/shop`), never write them.
2. Only verified admins (`kamrulhasan604444@gmail.com` or UID present in `/admins/{uid}`) may create, update, or delete products, categories, and settings.
3. Orders contain PII (`phone`, `address`); only the owning user (`userId == request.auth.uid`) or an admin may read them.
4. Customers may only create orders with `status == 'pending'`, `userId == request.auth.uid`, and `createdAt == request.time`.
5. Only admins may advance order status (`pending` -> `confirmed` -> `delivered`). Once `delivered`, non-admin edits are blocked.
6. Users may only read/write their own `/users/{userId}` document containing bounded `wishlistIds` (`<= 50` entries).
7. `/admins/{adminUid}` is strictly non-writable from client SDKs to prevent privilege escalation.

## Dirty Dozen Test Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated write to `/products/fake`: blocked by `isAdmin()`.
2. Non-admin verified user updating `/settings/shop`: blocked by `isAdmin()`.
3. Admin creating `/products/bad` with extra ghost field `isVerified: true`: blocked by `keys().hasOnly(...)`.
4. Customer creating `/orders/o1` with spoofed `userId: "someone_else"`: blocked by `data.userId == request.auth.uid`.
5. Customer creating `/orders/o2` with `status: "delivered"` (state shortcutting): blocked by `incoming().status == 'pending'`.
6. Customer creating `/orders/o3` with forged client `createdAt`: blocked by `incoming().createdAt == request.time`.
7. Non-admin reading another user's `/orders/o4`: blocked by `resource.data.userId == request.auth.uid`.
8. Non-admin listing all `/orders`: blocked by `allow list` checking `resource.data.userId == request.auth.uid`.
9. Unverified email matching admin email attempting product write: blocked by `email_verified == true`.
10. Document ID poisoning (`/products/invalid!@#id`): blocked by `isValidId(productId)`.
11. User writing `/users/uid/wishlistIds` with 51+ entries: blocked by `.size() <= 50`.
12. User attempting to write `/admins/{uid}` to self-assign admin role: blocked by `allow write: if false`.
