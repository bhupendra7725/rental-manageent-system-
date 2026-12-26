import type { LeaseDoc, PaymentDoc } from '../api/types';

function escapePdfText(text: string): string {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildSimplePdfBlob(lines: Array<{ text: string; size?: number; bold?: boolean; gap?: number }>): Blob {
  let y = 780;
  const commands: string[] = ['BT'];

  for (const line of lines) {
    const size = line.size ?? 10;
    const font = line.bold ? '/F2' : '/F1';
    commands.push(`${font} ${size} Tf`);
    commands.push(`1 0 0 1 52 ${y} Tm`);
    commands.push(`(${escapePdfText(line.text)}) Tj`);
    y -= line.gap ?? size + 7;
    if (y < 60) break;
  }
  commands.push('ET');
  const stream = commands.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

function formatMoney(v: number): string {
  return `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateLeasePdfBlob(lease: LeaseDoc): Blob {
  const prop = typeof lease.property === 'object' ? lease.property : null;
  const landlord = typeof lease.landlord === 'object' ? lease.landlord : null;
  const tenant = typeof lease.tenant === 'object' ? lease.tenant : null;
  const ref = `LEASE-${lease._id.slice(-8).toUpperCase()}`;

  return buildSimplePdfBlob([
    { text: 'LedgerRent', size: 20, bold: true, gap: 24 },
    { text: `Residential Lease Agreement  |  Reference: ${ref}`, size: 10, gap: 24 },
    { text: '-----------------------------------------------------------------------------------', size: 9, gap: 18 },
    { text: 'PROPERTY & PARTIES', size: 11, bold: true, gap: 18 },
    { text: `Property: ${prop?.title ?? lease.property}`, size: 10, gap: 15 },
    { text: `Address: ${prop?.address ? `${prop.address.street}, ${prop.address.city}` : '-'}`, size: 10, gap: 15 },
    { text: `Landlord: ${landlord ? `${landlord.name} (${landlord.email})` : lease.landlord}`, size: 10, gap: 15 },
    { text: `Tenant: ${tenant ? `${tenant.name} (${tenant.email})` : lease.tenant}`, size: 10, gap: 22 },
    { text: 'FINANCIAL SCHEDULE', size: 11, bold: true, gap: 18 },
    { text: `Status: ${lease.status.toUpperCase()}`, size: 10, gap: 15 },
    { text: `Term: ${lease.startDate.slice(0, 10)} to ${lease.endDate.slice(0, 10)}`, size: 10, gap: 15 },
    { text: `Monthly Rent: ${formatMoney(lease.monthlyRent)}`, size: 10, gap: 15 },
    { text: `Security Deposit: ${formatMoney(lease.securityDeposit)}`, size: 10, gap: 15 },
    { text: `Due Day: Day ${lease.dueDay} of each month`, size: 10, gap: 22 },
    { text: 'AGREEMENT TERMS', size: 11, bold: true, gap: 18 },
    { text: lease.terms.slice(0, 95), size: 9.5, gap: 14 },
    { text: lease.terms.slice(95, 190), size: 9.5, gap: 42 },
    { text: 'Landlord Signature: _______________________    Tenant Signature: _______________________', size: 9.5, gap: 18 },
    { text: `Generated on ${new Date().toISOString().slice(0, 10)} by LedgerRent`, size: 8.5, gap: 12 },
  ]);
}

export function generateReceiptPdfBlob(payment: PaymentDoc): Blob {
  const prop = typeof payment.property === 'object' ? payment.property : null;
  const landlord = typeof payment.landlord === 'object' ? payment.landlord : null;
  const tenant = typeof payment.tenant === 'object' ? payment.tenant : null;
  const ref = payment.receiptNumber || `RCT-${payment._id.slice(-8).toUpperCase()}`;

  return buildSimplePdfBlob([
    { text: 'LedgerRent', size: 20, bold: true, gap: 24 },
    { text: `Official Rent Payment Receipt  |  ${ref}`, size: 10, gap: 24 },
    { text: '-----------------------------------------------------------------------------------', size: 9, gap: 18 },
    { text: `AMOUNT: ${formatMoney(payment.amount)}   [${payment.status.toUpperCase()}]`, size: 14, bold: true, gap: 26 },
    { text: `Billing Period: ${payment.forMonth}`, size: 10, gap: 15 },
    { text: `Property: ${prop?.title ?? payment.property}`, size: 10, gap: 15 },
    { text: `Tenant: ${tenant ? `${tenant.name} (${tenant.email})` : payment.tenant}`, size: 10, gap: 15 },
    { text: `Landlord: ${landlord ? `${landlord.name} (${landlord.email})` : payment.landlord}`, size: 10, gap: 15 },
    { text: `Due Date: ${payment.dueDate.slice(0, 10)}`, size: 10, gap: 15 },
    { text: `Paid Date: ${payment.paidAt ? payment.paidAt.slice(0, 10) : '-'}`, size: 10, gap: 15 },
    { text: `Method: ${payment.method.replace('_', ' ')}`, size: 10, gap: 15 },
    { text: `Reference: ${payment.reference || '-'}`, size: 10, gap: 24 },
    { text: 'Computer-generated receipt issued by LedgerRent. Retain for accounting records.', size: 8.5, gap: 12 },
  ]);
}
