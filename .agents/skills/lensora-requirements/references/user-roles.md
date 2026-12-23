# Lensora — User Roles

Lensora has **exactly three primary roles** in MVP: `CREATOR`, `STUDIO_OWNER`, and `ADMIN`. Public registration permits `CREATOR` or pending `STUDIO_OWNER` only; `ADMIN` accounts are provisioned via controlled seed/CLI tooling.

## 1. CREATOR

**Purpose:** Discover studios, reserve consecutive hourly slots, pay safely, manage bookings, and leave verified reviews.

**Capabilities:**
- **Auth & Profile:** Email/password registration & login, Google OAuth, logout, profile & password management, profile avatar upload.
- **Discovery:** Browse approved active studios, search, filter (category, location, price, capacity, equipment, available date & time), sort (price, rating), server-side pagination, view details/gallery/facilities/availability, save favourites.
- **Booking & Payments:** Pick date & consecutive hourly slots, select optional equipment, review server-calculated pricing, hold slots for 10 minutes, complete Stripe sandbox payment, receive email confirmation, download PDF receipt, view history, cancel eligible bookings, submit 1 review per completed booking.
- **Dashboard Routes:** Overview, My Bookings, Favourite Studios, Payment History, My Reviews, Notifications, Profile & Settings.

## 2. STUDIO_OWNER

**Purpose:** List studios, manage rooms/pricing/equipment/slots, track bookings and check-ins, and review earnings.

**Capabilities:**
- **Onboarding:** Register as Studio Owner and submit `StudioOwnerProfile` (`businessName`, `businessAddress`) for Admin verification.
- **Studio Management:** Create multiple studios, update own studios, archive/delete unreferenced studios, upload cover images & ordered galleries, manage categories, location, hourly pricing, capacity, facilities, and equipment (`PER_HOUR` or `PER_SESSION`).
- **Availability & Calendar:** Create/update/delete eligible slots, bulk-generate hourly slots, manage weekly `AvailabilityRule` schedules, block maintenance periods, view booking calendar.
- **Operations & Analytics:** View bookings for owned studios, view necessary customer details, manage check-in (`CHECKED_IN`) and completion (`COMPLETED`), view studio revenue, occupancy stats, payment history, and customer reviews.
- **Dashboard Routes:** Overview, My Studios, Add Studio, Availability & Slots, Booking Calendar, Bookings, Equipment, Earnings, Reviews, Notifications, Profile & Settings.

## 3. ADMIN

**Purpose:** Moderate marketplace trust, approvals, disputes, refunds, catalog metadata, and platform analytics.

**Capabilities:**
- **User & Owner Governance:** View all users, change user roles (preventing removal of last active admin), block/unblock users, approve/reject `StudioOwnerProfile` submissions.
- **Catalog & Listing Moderation:** Approve/reject studio listings, suspend inappropriate studios, toggle `isFeatured`, manage categories and facilities.
- **Monitoring & Moderation:** Monitor all bookings & payments, review cancellation requests, manage eligible refunds, moderate reviews, view platform analytics (user growth, transaction volume, booking stats), log privileged actions in `AuditLog`.
- **Dashboard Routes:** Overview, Users, Studio Owners, Studios, Pending Approvals, Categories, Bookings, Payments, Reviews, Reports & Analytics, Settings.
