export type UserRole = 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN';
export type PublicSignupRole = 'CREATOR' | 'STUDIO_OWNER';
export type UserStatus = 'ACTIVE' | 'BLOCKED';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AuthProvider = 'EMAIL' | 'GOOGLE';

export interface ApiResponse<T, TMeta = Record<string, unknown>> {
  success: boolean;
  message: string;
  meta?: TMeta;
  data: T;
}

export interface ApiErrorSource {
  path: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errorSources?: ApiErrorSource[];
}

export interface OwnerProfileSummary {
  id: string;
  businessName: string;
  businessAddress: string;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
}

export interface AuthUser {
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
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  ownerProfile: OwnerProfileSummary | null;
}

export interface AuthSessionData {
  accessToken: string;
  expiresIn: string;
  user: AuthUser;
  verificationEmailSent?: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: PublicSignupRole;
  phone?: string;
  businessName?: string;
  businessAddress?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface VerifyEmailPayload {
  token: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword?: string;
}

export type VerifyPasswordIdentityPayload =
  | { method: 'GOOGLE' }
  | { method: 'EMAIL_REQUEST' }
  | { method: 'EMAIL_VERIFY'; code: string };

export type VerifyPasswordIdentityResponse =
  | { method: 'GOOGLE'; authorizationUrl: string }
  | { method: 'EMAIL_REQUEST'; sent: true; expiresInSeconds: number }
  | { method: 'EMAIL_VERIFY'; verified: true; verificationToken: string; expiresAt: string };

export interface PasswordSetupChallengeStatus {
  verified: boolean;
  expiresAt: string | null;
}

export interface SetPasswordPayload {
  newPassword: string;
  confirmPassword: string;
  verificationToken?: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface ResendVerificationData {
  alreadyVerified: boolean;
  verificationEmailSent: boolean;
}

export interface GoogleAuthOptions {
  role?: PublicSignupRole;
  redirect?: string;
}

export interface AdminUsersStats {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  activeAdmins: number;
  verifiedUsers: number;
  unverifiedUsers: number;
  pendingOwners: number;
  approvedOwners: number;
  byRole: Record<UserRole, number>;
}

export interface AdminUsersListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface AdminUsersListData {
  users: AuthUser[];
  stats: AdminUsersStats;
}

export type AdminUserSortField = 'createdAt' | 'fullName' | 'email' | 'role' | 'status';

export interface AdminUsersQueryParams {
  searchTerm?: string;
  role?: UserRole;
  status?: UserStatus;
  emailVerified?: 'true' | 'false';
  ownerVerificationStatus?: VerificationStatus;
  sortBy?: AdminUserSortField;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface UpdateMyProfilePayload {
  fullName?: string;
  phone?: string | null;
  businessName?: string;
  businessAddress?: string;
}

export interface AvatarUploadResult {
  user: AuthUser;
  storageKey: string;
  previousRemoved: boolean;
}

export interface AvatarDeleteResult {
  user: AuthUser;
  deletedFromStorage: boolean;
}
