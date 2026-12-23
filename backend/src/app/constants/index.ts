export const API_PREFIX = '/api/v1';

export const DEFAULT_TIMEZONE = 'Asia/Dhaka';
export const DEFAULT_CURRENCY = 'BDT';
export const DEFAULT_BOOKING_HOLD_MINUTES = 10;

export const JWT_ISSUER = 'lensora-api';
export const JWT_AUDIENCE = 'lensora-client';

export const AUTH_COOKIES = {
  REFRESH_TOKEN: 'lensora_refresh_token',
  SESSION_FLAG: 'lensora_logged_in',
  OAUTH_CONTEXT: 'lensora_oauth_ctx',
  PASSWORD_SETUP: 'lensora_pwd_setup'
} as const;

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const PASSWORD_RESET_TTL_SECONDS = 30 * 60; // 30 minutes
export const OAUTH_STATE_TTL_SECONDS = 10 * 60; // 10 minutes
export const PASSWORD_SETUP_CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const PASSWORD_SETUP_CHALLENGE_TTL_SECONDS = 10 * 60; // 10 minutes
export const PUBLIC_SIGNUP_ROLES = ['CREATOR', 'STUDIO_OWNER'] as const;

export interface StudioFacilitySeed {
  readonly name: string;
  readonly icon: string;
}

export const DEFAULT_STUDIO_FACILITIES: readonly StudioFacilitySeed[] = [
  { name: 'High-Speed Wi-Fi', icon: 'wifi' },
  { name: 'Air Conditioning', icon: 'snowflake' },
  { name: 'Makeup & Dressing Room', icon: 'sparkles' },
  { name: 'Dedicated Parking', icon: 'car' },
  { name: 'Generator / Power Backup', icon: 'zap' },
  { name: 'Acoustic Soundproofing', icon: 'volume-x' },
  { name: 'Freight / Gear Elevator', icon: 'arrow-up-down' },
  { name: 'Client Waiting Lounge', icon: 'sofa' },
  { name: 'Cyclorama Wall', icon: 'square' },
  { name: 'Green Screen Setup', icon: 'monitor' }
];

export interface StudioCategorySeed {
  readonly name: string;
  readonly slug: string;
  readonly description: string;
}

export const DEFAULT_STUDIO_CATEGORIES: readonly StudioCategorySeed[] = [
  {
    name: 'Photography Studio',
    slug: 'photography-studio',
    description: 'Cyclorama walls, portrait lighting setups, and commercial shoot spaces.'
  },
  {
    name: 'Podcast Studio',
    slug: 'podcast-studio',
    description: 'Acoustically treated rooms with multi-mic chains and video podcast rigs.'
  },
  {
    name: 'Music Recording Studio',
    slug: 'music-recording-studio',
    description: 'Vocal booths, tracking rooms, and treated control suites for music production.'
  },
  {
    name: 'Video Production Studio',
    slug: 'video-production-studio',
    description: 'Multi-camera sets, green screens, and cinema lighting grids.'
  },
  {
    name: 'Content Creation Studio',
    slug: 'content-creation-studio',
    description: 'Creator-friendly aesthetic sets for reels, YouTube, and brand campaigns.'
  },
  {
    name: 'Rehearsal Studio',
    slug: 'rehearsal-studio',
    description: 'Sound-isolated spaces equipped for bands, performers, and stage prep.'
  }
];
