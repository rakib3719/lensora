import { z } from 'zod';

import { PUBLIC_SIGNUP_ROLES } from '../../constants';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be at most 128 characters long.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

export const registerSchema = z.object({
  body: z.object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must be at most 100 characters.'),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address.'),
    password: passwordSchema,
    role: z.enum(PUBLIC_SIGNUP_ROLES).default('CREATOR'),
    phone: z.string().trim().min(6).max(20).optional(),
    businessName: z.string().trim().min(2).max(120).optional(),
    businessAddress: z.string().trim().min(4).max(240).optional()
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please provide a valid email address.'),
    password: z.string().min(1, 'Password is required.')
  })
});

export const verifyEmailBodySchema = z.object({
  body: z.object({
    token: z.string().trim().min(32, 'Invalid verification token.')
  })
});

export const verifyEmailQuerySchema = z.object({
  query: z.object({
    token: z.string().trim().min(32, 'Invalid verification token.')
  })
});

export const googleStartQuerySchema = z.object({
  query: z.object({
    role: z.enum(PUBLIC_SIGNUP_ROLES).default('CREATOR'),
    redirect: z.string().optional()
  })
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required.'),
      newPassword: passwordSchema,
      confirmPassword: z.string().optional()
    })
    .strict()
    .refine(
      (data) => data.confirmPassword === undefined || data.newPassword === data.confirmPassword,
      {
        message: 'Password confirmation does not match.',
        path: ['confirmPassword']
      }
    )
});

export const verifyPasswordIdentitySchema = z.object({
  body: z.discriminatedUnion('method', [
    z
      .object({
        method: z.literal('GOOGLE')
      })
      .strict(),
    z
      .object({
        method: z.literal('EMAIL_REQUEST')
      })
      .strict(),
    z
      .object({
        method: z.literal('EMAIL_VERIFY'),
        code: z
          .string()
          .trim()
          .regex(/^\d{6}$/, 'Verification code must be a 6-digit number.')
      })
      .strict()
  ])
});

export const setPasswordSchema = z.object({
  body: z
    .object({
      newPassword: passwordSchema,
      confirmPassword: z.string().optional(),
      verificationToken: z.string().trim().min(16).optional()
    })
    .strict()
    .refine(
      (data) => data.confirmPassword === undefined || data.newPassword === data.confirmPassword,
      {
        message: 'Password confirmation does not match.',
        path: ['confirmPassword']
      }
    )
});

export const forgotPasswordSchema = z.object({
  body: z
    .object({
      email: z.string().trim().toLowerCase().email('Please provide a valid email address.')
    })
    .strict()
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      token: z.string().trim().min(16, 'Invalid password reset token.'),
      newPassword: passwordSchema
    })
    .strict()
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type GoogleStartQuery = z.infer<typeof googleStartQuerySchema>['query'];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
export type VerifyPasswordIdentityInput = z.infer<typeof verifyPasswordIdentitySchema>['body'];
export type SetPasswordInput = z.infer<typeof setPasswordSchema>['body'];
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];
