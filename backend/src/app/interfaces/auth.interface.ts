export type UserRole = 'CREATOR' | 'STUDIO_OWNER' | 'ADMIN';

export interface IAuthUser {
  userId: string;
  email: string;
  role: UserRole;
}
