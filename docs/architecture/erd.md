# Lensora — Entity Relationship Diagram

Generated directly from `backend/prisma/schema.prisma`:

```mermaid
erDiagram
    User ||--o{ AuthAccount : "has OAuth accounts"
    User ||--o| StudioOwnerProfile : "has owner verification"
    User ||--o{ Studio : "owns studios"
    User ||--o{ Booking : "creates bookings"
    User ||--o{ Review : "writes reviews"
    User ||--o{ Favourite : "saves favourites"
    User ||--o{ Notification : "receives notifications"
    User ||--o{ AuditLog : "performs audited actions"

    Category ||--o{ Studio : "categorizes"
    Studio ||--o{ StudioRoom : "contains rooms"
    Studio ||--o{ StudioImage : "has gallery images"
    Studio ||--o{ StudioFacility : "offers"
    Facility ||--o{ StudioFacility : "linked to"
    Studio ||--o{ Equipment : "provides add-ons"
    Studio ||--o{ Review : "receives reviews"
    Studio ||--o{ Favourite : "favourited by"

    StudioRoom ||--o{ AvailabilityRule : "defines weekly hours"
    StudioRoom ||--o{ Slot : "has hourly slots"
    StudioRoom ||--o{ Booking : "booked via"

    Booking ||--o{ Slot : "currently holds"
    Booking ||--o{ BookingSlot : "snapshots slots"
    Slot ||--o{ BookingSlot : "recorded in"
    Booking ||--o{ BookingEquipment : "snapshots equipment"
    Equipment ||--o{ BookingEquipment : "reserved in"
    Booking ||--o{ Payment : "paid via attempts"
    Booking ||--o| Review : "reviewed once"

    User {
        uuid id PK
        string fullName
        string email UK
        string passwordHash
        UserRole role
        UserStatus status
    }

    StudioOwnerProfile {
        uuid id PK
        uuid userId UK
        string businessName
        VerificationStatus verificationStatus
    }

    Studio {
        uuid id PK
        uuid ownerId FK
        uuid categoryId FK
        string slug UK
        StudioStatus status
        boolean isFeatured
        boolean isActive
    }

    StudioRoom {
        uuid id PK
        uuid studioId FK
        int capacity
        int hourlyRate
        string currency
    }

    Slot {
        uuid id PK
        uuid roomId FK
        timestamptz startTime
        timestamptz endTime
        SlotStatus status
        timestamptz heldUntil
        uuid currentBookingId FK
    }

    Booking {
        uuid id PK
        string bookingReference UK
        uuid creatorId FK
        uuid roomId FK
        int totalAmount
        string currency
        BookingStatus status
        timestamptz expiresAt
    }

    Payment {
        uuid id PK
        uuid bookingId FK
        string paymentReference UK
        string providerSessionId UK
        int amount
        string currency
        PaymentStatus status
    }

    PaymentEvent {
        uuid id PK
        string provider
        string providerEventId
        string processingStatus
    }
```
