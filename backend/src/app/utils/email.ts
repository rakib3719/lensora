import nodemailer, { type Transporter } from 'nodemailer';

import config from '../config';
import {
  type BookingCardEmailParams,
  escapeEmailHtml,
  renderBookingSummaryCardHtml,
  renderLensoraEmailLayout
} from './emailTemplates';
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

export const sendRegistrationVerificationEmail = async (params: {
  to: string;
  fullName: string;
  verificationUrl: string;
}): Promise<EmailDeliveryResult> => {
  const safeUrl = escapeEmailHtml(params.verificationUrl);

  return sendEmail({
    to: params.to,
    subject: 'Welcome to Lensora — Verify your email address',
    text: [
      `Hi ${params.fullName},`,
      '',
      'Welcome to Lensora! Your account has been created.',
      'Verify your email address using this 24-hour link:',
      params.verificationUrl,
      '',
      'If you did not create this account, you can safely ignore this message.'
    ].join('\n'),
    html: renderLensoraEmailLayout({
      preheader: 'Verify your email address to complete your Lensora account setup.',
      eyebrow: 'Welcome & Verification',
      heading: 'Confirm your email address',
      greeting: `Hi ${params.fullName},`,
      bodyHtml:
        'Your Lensora account is ready. Please verify your email address within 24 hours so you receive booking confirmations, payment receipts, and security alerts.<br /><br />Fallback link:<br /><span style="color:#FF6B2C;word-break:break-all;">' +
        safeUrl +
        '</span>',
      cta: { label: 'Verify Email Address', url: params.verificationUrl },
      secondaryNote: 'This verification link expires in 24 hours.'
    })
  });
};

export const sendGoogleWelcomeEmail = async (params: {
  to: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  return sendEmail({
    to: params.to,
    subject: 'Welcome to Lensora Dhaka',
    text: `Hi ${params.fullName},\n\nYour Lensora account was created via Google Sign-In and your email is verified.\n\nExplore studios: ${config.app.clientUrl}/explore`,
    html: renderLensoraEmailLayout({
      preheader: 'Your Lensora creative studio account is verified and ready.',
      eyebrow: 'Account Created',
      heading: 'Welcome to Lensora',
      greeting: `Hi ${params.fullName},`,
      bodyHtml:
        'Your Lensora account has been created with Google Sign-In and your email address is automatically verified. You can browse verified Dhaka photo, podcast, recording, and production rooms immediately.',
      cta: { label: 'Explore Dhaka Studios', url: `${config.app.clientUrl}/explore` }
    })
  });
};

export const sendPasswordResetEmail = async (params: {
  to: string;
  fullName: string;
  resetUrl: string;
}): Promise<EmailDeliveryResult> => {
  const safeUrl = escapeEmailHtml(params.resetUrl);

  return sendEmail({
    to: params.to,
    subject: 'Reset your Lensora password',
    text: [
      `Hi ${params.fullName},`,
      '',
      'We received a request to reset your Lensora password.',
      'Use this one-time link within 30 minutes:',
      params.resetUrl,
      '',
      'If you did not request a reset, ignore this email.'
    ].join('\n'),
    html: renderLensoraEmailLayout({
      preheader: 'Reset your Lensora password using this 30-minute single-use link.',
      eyebrow: 'Account Recovery',
      heading: 'Reset your password',
      greeting: `Hi ${params.fullName},`,
      bodyHtml:
        'We received a request to reset your Lensora password. Once updated, all other active sessions will be signed out.<br /><br />Fallback link:<br /><span style="color:#FF6B2C;word-break:break-all;">' +
        safeUrl +
        '</span>',
      cta: { label: 'Choose New Password', url: params.resetUrl },
      secondaryNote: 'Expires in 30 minutes and can only be used once.'
    })
  });
};

export const sendPasswordChangedNotificationEmail = async (params: {
  to: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  return sendEmail({
    to: params.to,
    subject: 'Security alert: Your Lensora password was changed',
    text: `Hi ${params.fullName},\n\nYour Lensora account password was updated and all other active sessions were signed out.\n\nReview security: ${config.app.clientUrl}/dashboard/profile?tab=security`,
    html: renderLensoraEmailLayout({
      preheader: 'Your Lensora password was updated and other sessions were signed out.',
      eyebrow: 'Security Notification',
      heading: 'Your password was updated',
      greeting: `Hi ${params.fullName},`,
      bodyHtml:
        'Your Lensora account password was changed successfully. For your protection, all other active sessions across browsers and devices have been signed out.',
      cta: {
        label: 'Review Security Settings',
        url: `${config.app.clientUrl}/dashboard/profile?tab=security`
      },
      secondaryNote:
        'If you did not authorize this update, reset your password immediately and contact support.'
    })
  });
};

export const sendPasswordSetupVerificationEmail = async (params: {
  to: string;
  fullName: string;
  code: string;
}): Promise<EmailDeliveryResult> => {
  const safeCode = escapeEmailHtml(params.code);

  return sendEmail({
    to: params.to,
    subject: 'Lensora security verification code',
    text: [
      `Hi ${params.fullName},`,
      '',
      'Use this one-time verification code to authorize setting an account password on Lensora:',
      params.code,
      '',
      'This code expires in 10 minutes and can only be used once.'
    ].join('\n'),
    html: renderLensoraEmailLayout({
      preheader: 'Use this single-use 6-digit code to verify your identity on Lensora.',
      eyebrow: 'Identity Verification',
      heading: 'Your one-time security code',
      greeting: `Hi ${params.fullName},`,
      bodyHtml: `Enter the single-use code below on your Security Settings page to finish setting an email password:<div style="margin:20px 0;padding:18px 20px;border-radius:12px;background-color:#0D0D0D;border:1px solid #292929;text-align:center;font-size:30px;font-weight:800;letter-spacing:0.24em;color:#FF6B2C;">${safeCode}</div>`,
      secondaryNote: 'This code expires in 10 minutes and can only be used once.'
    })
  });
};

export const sendPasswordSetConfirmationEmail = async (params: {
  to: string;
  fullName: string;
}): Promise<EmailDeliveryResult> => {
  return sendEmail({
    to: params.to,
    subject: 'Email & password sign-in enabled on Lensora',
    text: `Hi ${params.fullName},\n\nA password was configured on your Lensora account. You can now sign in with either Google or email and password.\n\nSecurity settings: ${config.app.clientUrl}/dashboard/profile?tab=security`,
    html: renderLensoraEmailLayout({
      preheader: 'Email and password login has been enabled on your Lensora account.',
      eyebrow: 'Security Update',
      heading: 'Password sign-in enabled',
      greeting: `Hi ${params.fullName},`,
      bodyHtml:
        'A password has been added to your Lensora account. Your Google connection stays active, so you can now sign in with either Google or your email and password. Other active sessions were signed out.',
      cta: {
        label: 'Manage Connected Accounts',
        url: `${config.app.clientUrl}/dashboard/profile?tab=security`
      }
    })
  });
};

export const sendOwnerVerificationStatusEmail = async (params: {
  to: string;
  fullName: string;
  businessName: string;
  status: 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
}): Promise<EmailDeliveryResult> => {
  const approved = params.status === 'APPROVED';
  const safeBiz = escapeEmailHtml(params.businessName);
  const safeReason = params.rejectionReason ? escapeEmailHtml(params.rejectionReason) : '';

  return sendEmail({
    to: params.to,
    subject: approved
      ? `Studio Owner approved — ${params.businessName}`
      : `Studio Owner review update — ${params.businessName}`,
    text: approved
      ? `Hi ${params.fullName},\n\nYour Studio Owner profile (${params.businessName}) is now APPROVED. You can create studios, rooms, and manage bookable dates at ${config.app.clientUrl}/dashboard/studios.`
      : `Hi ${params.fullName},\n\nYour Studio Owner verification (${params.businessName}) requires updates before approval. Reason: ${params.rejectionReason || 'Verification details incomplete.'}`,
    html: renderLensoraEmailLayout({
      preheader: approved
        ? 'Your Lensora Studio Owner profile has been approved.'
        : 'Your Studio Owner application requires an update.',
      eyebrow: 'Partner Governance',
      heading: approved ? 'Your Studio Owner profile is approved' : 'Application requires updates',
      greeting: `Hi ${params.fullName},`,
      bodyHtml: approved
        ? `Congratulations! Your studio business profile <strong>${safeBiz}</strong> has been approved by the Lensora admin team. You can now publish studio listings, set hourly pricing in BDT, and manage open booking dates.`
        : `Your studio owner verification for <strong>${safeBiz}</strong> was not approved yet.<br /><br /><strong>Review Note:</strong> ${safeReason || 'Please complete your studio profile details and contact support.'}`,
      cta: {
        label: approved ? 'Manage My Studios' : 'Open Studio Profile',
        url: `${config.app.clientUrl}${approved ? '/dashboard/studios' : '/dashboard/profile'}`
      }
    })
  });
};

export const sendStudioStatusEmail = async (params: {
  to: string;
  fullName: string;
  studioName: string;
  status: 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  reason?: string | null;
}): Promise<EmailDeliveryResult> => {
  const safeStudio = escapeEmailHtml(params.studioName);
  const safeReason = params.reason ? escapeEmailHtml(params.reason) : '';
  const approved = params.status === 'APPROVED';

  return sendEmail({
    to: params.to,
    subject: approved
      ? `Studio published — ${params.studioName}`
      : `Studio status update (${params.status}) — ${params.studioName}`,
    text: approved
      ? `Hi ${params.fullName},\n\nYour studio "${params.studioName}" is now live on Lensora Explore: ${config.app.clientUrl}/explore`
      : `Hi ${params.fullName},\n\nYour studio "${params.studioName}" status changed to ${params.status}.${params.reason ? ` Note: ${params.reason}` : ''}`,
    html: renderLensoraEmailLayout({
      preheader: approved
        ? `${params.studioName} is now live for creators to book.`
        : `${params.studioName} moderation status updated to ${params.status}.`,
      eyebrow: 'Studio Moderation',
      heading: approved ? 'Your studio listing is live' : `Studio marked ${params.status}`,
      greeting: `Hi ${params.fullName},`,
      bodyHtml: approved
        ? `Your studio <strong>${safeStudio}</strong> has passed review and is now visible to creators searching Lensora across Dhaka.`
        : `Your studio <strong>${safeStudio}</strong> was updated to <strong>${params.status}</strong>.${safeReason ? `<br /><br /><strong>Note:</strong> ${safeReason}` : ''}`,
      cta: {
        label: 'View My Studios',
        url: `${config.app.clientUrl}/dashboard/studios`
      }
    })
  });
};

export const sendBookingConfirmedCreatorEmail = async (
  params: BookingCardEmailParams & {
    to: string;
    creatorName: string;
    paymentReference: string;
    bookingId: string;
  }
): Promise<EmailDeliveryResult> => {
  const card = renderBookingSummaryCardHtml(params);
  const dashboardUrl = `${config.app.clientUrl}/dashboard/bookings`;

  return sendEmail({
    to: params.to,
    subject: `Booking confirmed & receipt (${params.bookingReference}) — ${params.roomName}`,
    text: [
      `Hi ${params.creatorName},`,
      '',
      `Your studio booking ${params.bookingReference} is confirmed and paid.`,
      `Studio: ${params.studioName} — ${params.roomName}`,
      `Location: ${params.location}`,
      `Schedule: ${params.date} | ${params.timeRange} (${params.durationLabel})`,
      `Equipment: ${params.equipmentSummary}`,
      `Total Paid: ${params.totalAmountFormatted}`,
      `Payment Ref: ${params.paymentReference}`,
      '',
      `View booking & download PDF receipt: ${dashboardUrl}`
    ].join('\n'),
    html: renderLensoraEmailLayout({
      preheader: `Confirmed: ${params.roomName} on ${params.date} (${params.timeRange}).`,
      eyebrow: 'Booking Confirmed & Receipt',
      heading: 'Your studio session is locked in',
      greeting: `Hi ${params.creatorName},`,
      bodyHtml:
        `Payment reference <strong>${escapeEmailHtml(params.paymentReference)}</strong> succeeded and your booking is confirmed.` +
        card,
      cta: { label: 'View Booking & Receipt', url: dashboardUrl },
      secondaryNote:
        'You can download your official PDF payment receipt directly from your Bookings dashboard.'
    })
  });
};

export const sendBookingNewOwnerEmail = async (
  params: BookingCardEmailParams & {
    to: string;
    ownerName: string;
    creatorName: string;
  }
): Promise<EmailDeliveryResult> => {
  const card = renderBookingSummaryCardHtml(params);
  const dashboardUrl = `${config.app.clientUrl}/dashboard/bookings`;

  return sendEmail({
    to: params.to,
    subject: `New confirmed booking (${params.bookingReference}) — ${params.roomName}`,
    text: [
      `Hi ${params.ownerName},`,
      '',
      `${params.creatorName} booked ${params.roomName} at ${params.studioName}.`,
      `Reference: ${params.bookingReference}`,
      `Date: ${params.date} | ${params.timeRange} (${params.durationLabel})`,
      `Equipment: ${params.equipmentSummary}`,
      `Total: ${params.totalAmountFormatted}`,
      '',
      `Manage bookings: ${dashboardUrl}`
    ].join('\n'),
    html: renderLensoraEmailLayout({
      preheader: `New paid booking ${params.bookingReference} from ${params.creatorName}.`,
      eyebrow: 'New Reservation',
      heading: 'You received a confirmed booking',
      greeting: `Hi ${params.ownerName},`,
      bodyHtml:
        `<strong>${escapeEmailHtml(params.creatorName)}</strong> has completed checkout for your studio room.` +
        card,
      cta: { label: 'Open Studio Bookings', url: dashboardUrl }
    })
  });
};

export const sendBookingCancelledEmail = async (
  params: BookingCardEmailParams & {
    to: string;
    recipientName: string;
    reason: string;
    refunded: boolean;
  }
): Promise<EmailDeliveryResult> => {
  const card = renderBookingSummaryCardHtml(params);
  const dashboardUrl = `${config.app.clientUrl}/dashboard/bookings`;

  return sendEmail({
    to: params.to,
    subject: `Booking cancelled (${params.bookingReference}) — ${params.roomName}`,
    text: [
      `Hi ${params.recipientName},`,
      '',
      `Booking ${params.bookingReference} (${params.studioName} — ${params.roomName}) on ${params.date} ${params.timeRange} has been cancelled.`,
      `Reason: ${params.reason}`,
      params.refunded ? 'Refund status: Initiated via Stripe sandbox.' : '',
      '',
      `Bookings dashboard: ${dashboardUrl}`
    ]
      .filter(Boolean)
      .join('\n'),
    html: renderLensoraEmailLayout({
      preheader: `Booking ${params.bookingReference} has been cancelled and slots released.`,
      eyebrow: 'Booking Cancelled',
      heading: 'Session cancelled',
      greeting: `Hi ${params.recipientName},`,
      bodyHtml:
        `Your booking <strong>${escapeEmailHtml(params.bookingReference)}</strong> has been cancelled and the reserved slots have been released.<br /><br /><strong>Reason:</strong> ${escapeEmailHtml(params.reason)}${params.refunded ? '<br /><strong>Refund:</strong> Initiated via Stripe.' : ''}` +
        card,
      cta: { label: 'View Booking History', url: dashboardUrl }
    })
  });
};
