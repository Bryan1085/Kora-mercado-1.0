# Security Specification & Threat Model — Kora Mercado

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`cart`, `wishlist`, `private/info`, `orders`, `rewardsLedger`, `notifications`, `stockAlerts`) must bind `userId` / `customerId` strictly to `request.auth.uid` on creation and keep it immutable on update.
2. **PII Isolation**: Email addresses, phone numbers, and physical shipping addresses reside exclusively in `/users/{userId}/private/info` and `/orders/{orderId}`—readable only by the resource owner, the fulfilling seller (for orders), or verified platform admins (`bryanregistros1@gmail.com` with `email_verified == true`).
3. **Store & Product Ownership**: Only verified sellers who own `/stores/{storeId}` (`ownerId == request.auth.uid`) or admins can create, edit, duplicate, archive, or delete products, videos, coupons, and inventory movements belonging to that store.
4. **No Self-Assigned Privileges**: Users can never create or update an `admin` role on `/users/{userId}` or write to `/admins/{uid}` unless they are already an authorized developer OR hold a valid developer-created invitation in `/developerInvites/{inviteId}` matching their verified Google email (`email_verified == true` and `role == 'developer'`). The primary developer (`bryanregistros1@gmail.com`) can never be removed.
5. **Terminal Order & Rewards Integrity**: Cancelled or returned orders (`cancelado`, `devuelto`) cannot be transitioned back to active fulfillment by customers, and rewards ledger entries require valid authenticated ownership or admin authority.
6. **Temporal Integrity & Anti-Poisoning**: All `createdAt` and `updatedAt` timestamps must match `request.time`, all document IDs must pass `^[a-zA-Z0-9_\\-]+$` with `<= 128` chars, and every string/array field enforces strict `.size()` bounds.
7. **Paid Advertising Revenue & Moderation Integrity**: Only authorized developers can edit `/adSettings/global`, confirm ad payments, or set `/storeAds/{adId}` to `active`/`confirmed` with `startsAtMs`/`endsAtMs`. Sellers (for stores they own) and verified external advertisers (`storeId: 'app-promo'`) can only create campaigns with `status: 'pending_approval'` and `impressionsCount == 0`, and cannot self-approve or extend campaign durations.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating `/products/p1` with `request.auth == null`.
2. **Identity Spoofing**: User A creating `/orders/o1` with `customerId: "userB"`.
3. **Shadow Field Injection**: Updating `/users/userA` with `{ "displayName": "Hacker", "isAdmin": true }`.
4. **PII Scraping**: User A reading `/users/userB/private/info`.
5. **Unverified Admin Email Spoof**: Request with `request.auth.token.email == "bryanregistros1@gmail.com"` and `email_verified == false`.
6. **ID Poisoning**: Creating `/products/` with a 500-character document ID containing `$` or `/`.
7. **Unauthorized Seller Product Edit**: Seller A modifying `/products/p2` owned by Seller B (`sellerId == "sellerB"`).
8. **Blanket Query Scraping**: Listing `/orders` without a `customerId == uid` or `sellerId == uid` filter as a non-admin.
9. **Client Timestamp Forgery**: Creating `/orders/o2` with backdated `createdAt` != `request.time`.
10. **Array Exhaustion**: Creating `/products/p3` with 500 tags or 50 images exceeding schema bounds.
11. **Cart Price/Owner Tampering**: User A writing to `/users/userB/cart/item1`.
12. **Terminal State Reversal & Ad Self-Approval**: Customer updating an order from `cancelado` back to `pago_confirmado`, or a seller creating/updating a `/storeAds/{adId}` campaign directly with `status: "active"` and `paymentStatus: "confirmed"`.
