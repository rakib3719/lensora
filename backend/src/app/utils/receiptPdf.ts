/**
 * Generates a valid single-page PDF 1.4 receipt document in pure Node.js
 * from stored booking and payment snapshot data.
 */

export interface BookingReceiptPdfData {
  bookingReference: string;
  paymentReference: string;
  creatorName: string;
  creatorEmail: string;
  studioName: string;
  roomName: string;
  location: string;
  dhakaDate: string;
  dhakaTimeRange: string;
  durationHours: number;
  hourlyRateMinor: number;
  subtotalMinor: number;
  equipmentTotalMinor: number;
  totalAmountMinor: number;
  currency: string;
  equipmentLines: Array<{
    name: string;
    quantity: number;
    pricingType: 'PER_HOUR' | 'PER_SESSION';
    totalMinor: number;
  }>;
  statusLabel: string;
  issuedAtDhaka: string;
}

const escapePdfText = (input: string): string =>
  input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const formatMoney = (minor: number, currency: string): string => {
  const major = (minor / 100).toLocaleString('en-US', {
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `${currency.toUpperCase()} ${major}`;
};

export const generateBookingReceiptPdf = (data: BookingReceiptPdfData): Buffer => {
  const commands: string[] = [];
  const pushText = (x: number, y: number, font: 'F1' | 'F2', size: number, text: string) => {
    commands.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };

  // Header band
  commands.push('0.05 0.05 0.05 rg 0 730 595 112 re f');
  commands.push('1 0.42 0.17 rg 42 748 511 3 re f');

  commands.push('1 0.42 0.17 rg');
  pushText(42, 792, 'F2', 20, 'LENSORA');
  commands.push('0.98 0.98 0.98 rg');
  pushText(42, 768, 'F1', 10, 'Studio Booking & Payment Receipt (Asia/Dhaka)');
  pushText(400, 792, 'F2', 11, `REF: ${data.bookingReference}`);
  commands.push('0.75 0.75 0.75 rg');
  pushText(400, 774, 'F1', 9, `Status: ${data.statusLabel}`);
  pushText(400, 760, 'F1', 9, `Issued: ${data.issuedAtDhaka}`);

  // Reset text fill to dark charcoal on white page
  commands.push('0.10 0.10 0.10 rg');
  let y = 698;
  pushText(42, y, 'F2', 13, 'Studio & Session Details');
  y -= 20;
  pushText(42, y, 'F1', 10, `Studio: ${data.studioName}`);
  y -= 16;
  pushText(42, y, 'F1', 10, `Room: ${data.roomName}`);
  y -= 16;
  pushText(42, y, 'F1', 10, `Location: ${data.location}`);
  y -= 16;
  pushText(42, y, 'F1', 10, `Session Date: ${data.dhakaDate} (Asia/Dhaka)`);
  y -= 16;
  pushText(
    42,
    y,
    'F1',
    10,
    `Time Window: ${data.dhakaTimeRange} (${data.durationHours} hr${data.durationHours === 1 ? '' : 's'})`
  );

  y -= 28;
  pushText(42, y, 'F2', 13, 'Billed To');
  y -= 20;
  pushText(42, y, 'F1', 10, `Creator: ${data.creatorName}`);
  y -= 16;
  pushText(42, y, 'F1', 10, `Email: ${data.creatorEmail}`);
  y -= 16;
  pushText(42, y, 'F1', 10, `Payment Reference: ${data.paymentReference}`);

  y -= 30;
  commands.push('0.88 0.88 0.88 rg 42 ' + (y - 6) + ' 511 1 re f');
  commands.push('0.10 0.10 0.10 rg');
  pushText(42, y, 'F2', 12, 'Line Items');
  pushText(455, y, 'F2', 12, 'Amount');

  y -= 24;
  pushText(
    42,
    y,
    'F1',
    10,
    `Studio Room (${data.durationHours} hr x ${formatMoney(data.hourlyRateMinor, data.currency)}/hr)`
  );
  pushText(455, y, 'F1', 10, formatMoney(data.subtotalMinor, data.currency));

  for (const eq of data.equipmentLines.slice(0, 10)) {
    y -= 18;
    const rateNote = eq.pricingType === 'PER_HOUR' ? 'per hr' : 'per session';
    pushText(42, y, 'F1', 10, `${eq.name} x${eq.quantity} (${rateNote})`);
    pushText(455, y, 'F1', 10, formatMoney(eq.totalMinor, data.currency));
  }

  y -= 22;
  commands.push('0.88 0.88 0.88 rg 42 ' + (y + 8) + ' 511 1 re f');
  commands.push('0.10 0.10 0.10 rg');
  pushText(42, y - 8, 'F2', 12, 'Total Paid');
  commands.push('0.85 0.30 0.05 rg');
  pushText(455, y - 8, 'F2', 13, formatMoney(data.totalAmountMinor, data.currency));

  commands.push('0.45 0.45 0.45 rg');
  pushText(
    42,
    56,
    'F1',
    9,
    'Lensora Creative Studio Marketplace - Dhaka, Bangladesh. Support: support@lensora.studio'
  );

  const streamContent = commands.join('\n');
  const streamLength = Buffer.byteLength(streamContent, 'utf8');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
};
