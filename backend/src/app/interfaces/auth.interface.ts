export type UserRole = 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN';
export type PublicSignupRole = 'CREATOR' | 'STUDIO_OWNER';
export type UserStatus = 'ACTIVE' | 'BLOCKED';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AuthProvider = 'EMAIL' | 'GOOGLE';

export interface IAuthUser {
  userId: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
}

export interface IOwnerProfileSummary {
  id: string;
  businessName: string;
  businessAddress: string;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedAt: Date | null;
}

export interface IPublicUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  hasPassword: boolean;
  providers: AuthProvider[];
  isEmailVerified: boolean;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  ownerProfile: IOwnerProfileSummary | null;
}
