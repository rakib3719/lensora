import nodemailer, { type Transporter } from 'nodemailer';

import config from '../config';
import { logger } from './logger';

let cachedTransporter: Transporter | null = null;

export interface SendEmailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailDeliveryResult {
  sent: boolean;
  skipped?: boolean;
  reason?: string;
}

export const isEmailConfigured = (): boolean => {
  const { smtpHost, smtpUser, smtpPass, from } = config.email;
  return Boolean(smtpHost && smtpUser && smtpPass && from);
};

const getTransporter = (): Transporter | null => {
  if (!isEmailConfigured()) {
    return null;
  }

  if (!cachedTransporter) {
    const port = config.email.smtpPort;
    cachedTransporter = nodemailer.createTransport({
      host: config.email.smtpHost,
      port,
      secure: port === 465,
      auth: {
        user: config.email.smtpUser,
        pass: config.email.smtpPass
      }
    });
  }

  return cachedTransporter;
};

export const resetEmailTransporter = (): void => {
  cachedTransporter = null;
};

export const sendEmail = async (payload: SendEmailPayload): Promise<EmailDeliveryResult> => {
  const transporter = getTransporter();
  if (!transporter) {
    logger.warn(
      `Email delivery skipped (${payload.subject}): SMTP credentials are not configured in backend/.env.`
    );
    return {
      sent: false,
      skipped: true,
      reason: 'SMTP_NOT_CONFIGURED'
    };
  }

  try {
    await transporter.sendMail({
      from: config.email.from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html
    });
    return { sent: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown SMTP error';
    logger.error(`Failed to send email (${payload.subject}): ${message}`);
    return {
      sent: false,
      reason: 'SMTP_SEND_ERROR'
    };
  }
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const sendRegistrationVerificationEmail = async (params: {
  to: string;
  fullName: string;
  verificationUrl: string;
}): Promise<EmailDeliveryResult> => {
  const safeName = escapeHtml(params.fullName);
  const safeUrl = escapeHtml(params.verificationUrl);

  return sendEmail({
    to: params.to,
    subject: 'Welcome to Lensora — Verify your email address',
    text: [
      `Hi ${params.fullName},`,
      '',
      'Your Lensora account has been created successfully.',
      'You can start using Lensora right away, and verify your email address using the link below (valid for 24 hours):',
      params.verificationUrl,
      '',
      'If you did not create this account, you can safely ignore this email.'
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <h2 style="margin-bottom: 12px;">Welcome to Lensora, ${safeName}!</h2>
        <p style="line-height: 1.6;">
          Your account has been registered successfully. You can sign in and explore studios immediately.
          Please verify your email address to complete your profile verification.
        </p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background-color: #111827; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Verify Email Address
          </a>
        </p>
        <p style="font-size: 13px; color: #6b7280; line-height: 1.5;">
          This verification link expires in 24 hours. If the button does not work, copy and paste this URL into your browser:<br />
          <span>${safeUrl}</span>
        </p>
      </div>
    `
  });
};

export const sendGoogleWelcomeEmail = async (params: {
  to: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  const safeName = escapeHtml(params.fullName);

  return sendEmail({
    to: params.to,
    subject: 'Welcome to Lensora',
    text: `Hi ${params.fullName},\n\nYour Lensora account was created via Google Sign-In and your email is verified.\n\nHappy creating!`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <h2>Welcome to Lensora, ${safeName}!</h2>
        <p style="line-height: 1.6;">
          Your Lensora account has been created with Google Sign-In and your email address is already verified.
        </p>
      </div>
    `
  });
};

export const sendPasswordResetEmail = async (params: {
  to: string;
  fullName: string;
  resetUrl: string;
}): Promise<EmailDeliveryResult> => {
  const safeName = escapeHtml(params.fullName);
  const safeUrl = escapeHtml(params.resetUrl);

  return sendEmail({
    to: params.to,
    subject: 'Reset your Lensora password',
    text: [
      `Hi ${params.fullName},`,
      '',
      'We received a request to reset your Lensora account password.',
      'Use the link below within 30 minutes to choose a new password:',
      params.resetUrl,
      '',
      'If you did not request a password reset, you can safely ignore this email.'
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <h2 style="margin-bottom: 12px;">Password Reset Request</h2>
        <p style="line-height: 1.6;">
          Hi ${safeName}, we received a request to reset your Lensora password.
        </p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background-color: #FF6B2C; color: #0D0D0D; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 700;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #6b7280; line-height: 1.5;">
          This link expires in 30 minutes and can only be used once. If the button does not work, copy and paste this URL:<br />
          <span>${safeUrl}</span>
        </p>
      </div>
    `
  });
};

export const sendPasswordChangedNotificationEmail = async (params: {
  to: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  const safeName = escapeHtml(params.fullName);

  return sendEmail({
    to: params.to,
    subject: 'Your Lensora password was changed',
    text: `Hi ${params.fullName},\n\nYour Lensora account password was recently updated and all other active sessions were signed out.\n\nIf you did not make this change, please reset your password immediately.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <h2>Password Updated</h2>
        <p style="line-height: 1.6;">
          Hi ${safeName}, your Lensora password was updated and all other active sessions were revoked for your security.
        </p>
      </div>
    `
  });
};

export const sendPasswordSetupVerificationEmail = async (params: {
  to: string;
  fullName: string;
  code: string;
}): Promise<EmailDeliveryResult> => {
  const safeName = escapeHtml(params.fullName);
  const safeCode = escapeHtml(params.code);

  return sendEmail({
    to: params.to,
    subject: 'Lensora security verification code',
    text: [
      `Hi ${params.fullName},`,
      '',
      'Use this one-time verification code to authorize setting an account password on Lensora:',
      params.code,
      '',
      'This code expires in 10 minutes and can only be used once. If you did not request this, secure your account immediately.'
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <h2>Security Verification Code</h2>
        <p style="line-height: 1.6;">
          Hi ${safeName}, use this single-use verification code to authorize setting an email password for your Lensora account:
        </p>
        <p style="margin: 24px 0; font-size: 28px; font-weight: 700; letter-spacing: 0.2em; color: #111827;">
          ${safeCode}
        </p>
        <p style="font-size: 13px; color: #6b7280; line-height: 1.5;">
          This code expires in 10 minutes and can only be used once.
        </p>
      </div>
    `
  });
};

export const sendPasswordSetConfirmationEmail = async (params: {
  to: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  const safeName = escapeHtml(params.fullName);

  return sendEmail({
    to: params.to,
    subject: 'Email & password sign-in enabled on Lensora',
    text: `Hi ${params.fullName},\n\nA password was recently configured on your Lensora account. You can now sign in with either Google or your email and password. All other active sessions were signed out for your security.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827;">
        <h2>Password Login Enabled</h2>
        <p style="line-height: 1.6;">
          Hi ${safeName}, a password was configured for your Lensora account. Your existing Google connection remains active, and all other sessions were signed out for your security.
        </p>
      </div>
    `
  });
};
