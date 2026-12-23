export const escapeEmailHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export interface LensoraEmailLayoutParams {
  preheader: string;
  eyebrow: string;
  heading: string;
  greeting?: string;
  bodyHtml: string;
  cta?: { label: string; url: string };
  secondaryNote?: string;
}

export const renderLensoraEmailLayout = (params: LensoraEmailLayoutParams): string => {
  const safePreheader = escapeEmailHtml(params.preheader);
  const safeEyebrow = escapeEmailHtml(params.eyebrow);
  const safeHeading = escapeEmailHtml(params.heading);
  const safeGreeting = params.greeting ? escapeEmailHtml(params.greeting) : '';
  const safeSecondary = params.secondaryNote ? escapeEmailHtml(params.secondaryNote) : '';

  const ctaHtml = params.cta
    ? `
      <tr>
        <td style="padding: 8px 0 22px 0;">
          <a href="${escapeEmailHtml(params.cta.url)}" target="_blank" style="display: inline-block; background-color: #FF6B2C; color: #0D0D0D; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size: 14px; font-weight: 700; text-decoration: none; padding: 13px 24px; border-radius: 10px;">
            ${escapeEmailHtml(params.cta.label)} &rarr;
          </a>
        </td>
      </tr>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeading}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0D0D0D; color: #FAFAFA; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${safePreheader}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color: #0D0D0D; padding: 28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width: 600px; width: 100%; background-color: #171717; border: 1px solid #292929; border-radius: 18px; overflow: hidden;">
          <!-- Brand Header -->
          <tr>
            <td style="background-color: #0D0D0D; padding: 22px 28px; border-bottom: 1px solid #292929;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="vertical-align: middle;">
                    <span style="display: inline-block; width: 28px; height: 28px; border-radius: 50%; background-color: #FF6B2C; color: #0D0D0D; font-weight: 800; font-size: 15px; line-height: 28px; text-align: center; vertical-align: middle; margin-right: 10px;">L</span>
                    <span style="font-size: 18px; font-weight: 700; letter-spacing: -0.02em; color: #FAFAFA; vertical-align: middle;">Lensora</span>
                  </td>
                  <td align="right" style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #A3A3A3;">
                    Dhaka Studio Marketplace
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Accent Hairline -->
          <tr>
            <td style="height: 3px; background-color: #FF6B2C; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 30px 28px 10px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #FF6B2C; padding-bottom: 8px;">
                    ${safeEyebrow}
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 24px; font-weight: 700; line-height: 1.25; letter-spacing: -0.02em; color: #FAFAFA; padding-bottom: 16px;">
                    ${safeHeading}
                  </td>
                </tr>
                ${
                  safeGreeting
                    ? `<tr><td style="font-size: 15px; line-height: 1.6; color: #FAFAFA; padding-bottom: 12px;">${safeGreeting}</td></tr>`
                    : ''
                }
                <tr>
                  <td style="font-size: 14px; line-height: 1.65; color: #C3BDB7; padding-bottom: 20px;">
                    ${params.bodyHtml}
                  </td>
                </tr>
                ${ctaHtml}
                ${
                  safeSecondary
                    ? `<tr><td style="font-size: 12px; line-height: 1.55; color: #A3A3A3; border-top: 1px solid #292929; padding-top: 16px; padding-bottom: 16px;">${safeSecondary}</td></tr>`
                    : ''
                }
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0D0D0D; padding: 18px 28px; border-top: 1px solid #292929;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #A3A3A3;">
                Lensora • Verified Hourly Creative Studios in Dhaka (Asia/Dhaka • BDT)
              </p>
              <p style="margin: 0; font-size: 11px; color: #737373;">
                Need assistance? Contact <a href="mailto:support@lensora.studio" style="color: #FF6B2C; text-decoration: none;">support@lensora.studio</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

export interface BookingCardEmailParams {
  roomImageUrl?: string | null;
  studioName: string;
  roomName: string;
  location: string;
  bookingReference: string;
  date: string;
  timeRange: string;
  durationLabel: string;
  equipmentSummary: string;
  totalAmountFormatted: string;
}

export const renderBookingSummaryCardHtml = (b: BookingCardEmailParams): string => {
  const imgBlock = b.roomImageUrl
    ? `
      <tr>
        <td style="padding: 0;">
          <img src="${escapeEmailHtml(b.roomImageUrl)}" alt="${escapeEmailHtml(b.roomName)}" width="544" style="display: block; width: 100%; max-height: 210px; object-fit: cover; border-bottom: 1px solid #292929;" />
        </td>
      </tr>
    `
    : '';

  return `
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin: 16px 0; background-color: #0D0D0D; border: 1px solid #292929; border-radius: 14px; overflow: hidden;">
    ${imgBlock}
    <tr>
      <td style="padding: 18px 20px;">
        <p style="margin: 0 0 4px 0; font-size: 16px; font-weight: 700; color: #FAFAFA;">${escapeEmailHtml(b.roomName)}</p>
        <p style="margin: 0 0 14px 0; font-size: 13px; color: #A3A3A3;">${escapeEmailHtml(b.studioName)} • ${escapeEmailHtml(b.location)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px; color: #D4D4D4; border-top: 1px solid #292929;">
          <tr>
            <td style="padding: 10px 0 6px 0; color: #A3A3A3;">Booking Reference</td>
            <td align="right" style="padding: 10px 0 6px 0; font-weight: 700; color: #FF6B2C;">${escapeEmailHtml(b.bookingReference)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #A3A3A3;">Date (Asia/Dhaka)</td>
            <td align="right" style="padding: 6px 0; color: #FAFAFA;">${escapeEmailHtml(b.date)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #A3A3A3;">Time &amp; Duration</td>
            <td align="right" style="padding: 6px 0; color: #FAFAFA;">${escapeEmailHtml(b.timeRange)} (${escapeEmailHtml(b.durationLabel)})</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #A3A3A3;">Equipment</td>
            <td align="right" style="padding: 6px 0; color: #FAFAFA;">${escapeEmailHtml(b.equipmentSummary)}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0 0 0; border-top: 1px solid #292929; font-weight: 700; color: #FAFAFA;">Total Amount</td>
            <td align="right" style="padding: 10px 0 0 0; border-top: 1px solid #292929; font-size: 15px; font-weight: 700; color: #FF6B2C;">${escapeEmailHtml(b.totalAmountFormatted)}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;
};
