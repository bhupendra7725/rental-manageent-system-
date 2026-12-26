import PDFDocument from 'pdfkit';

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatDate(date) {
  if (!date) return '—';
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10);
}

function drawKeyValueRow(doc, label, value, y) {
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor('#64748B')
    .text(label, 52, y, { width: 170 });
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#0F172A')
    .text(String(value ?? '—'), 228, y, { width: 315 });
  return y + 18;
}

export function streamLeasePdf(res, lease) {
  const doc = new PDFDocument({ size: 'A4', margin: 52 });
  const refCode = `LEASE-${String(lease._id).slice(-8).toUpperCase()}`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${refCode}.pdf"`);
  doc.pipe(res);

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0F172A').text('LedgerRent');
  doc.font('Helvetica').fontSize(9.5).fillColor('#475569').text('Residential Lease Agreement');
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#64748B')
    .text(`Reference: ${refCode}`, 360, 56, { align: 'right', width: 183 });
  doc.text(`Issued: ${formatDate(new Date())}`, 360, 70, { align: 'right', width: 183 });

  doc.moveTo(52, 98).lineTo(543, 98).strokeColor('#CBD5E1').lineWidth(1).stroke();

  let y = 118;
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text('Property & Parties', 52, y);
  y += 22;

  const addr = lease.property?.address
    ? `${lease.property.address.street}, ${lease.property.address.city} ${lease.property.address.postalCode || ''}`.trim()
    : '—';

  y = drawKeyValueRow(doc, 'Property Title', lease.property?.title || '—', y);
  y = drawKeyValueRow(doc, 'Street Address', addr, y);
  y = drawKeyValueRow(doc, 'Landlord', `${lease.landlord?.name || '—'} (${lease.landlord?.email || '—'})`, y);
  y = drawKeyValueRow(doc, 'Tenant', `${lease.tenant?.name || '—'} (${lease.tenant?.email || '—'})`, y);

  y += 14;
  doc.moveTo(52, y).lineTo(543, y).strokeColor('#E2E8F0').lineWidth(1).stroke();
  y += 20;

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text('Financial & Term Schedule', 52, y);
  y += 22;

  y = drawKeyValueRow(doc, 'Lease Status', String(lease.status || '').toUpperCase(), y);
  y = drawKeyValueRow(doc, 'Term Start Date', formatDate(lease.startDate), y);
  y = drawKeyValueRow(doc, 'Term End Date', formatDate(lease.endDate), y);
  y = drawKeyValueRow(doc, 'Monthly Rent', formatCurrency(lease.monthlyRent), y);
  y = drawKeyValueRow(doc, 'Security Deposit', formatCurrency(lease.securityDeposit), y);
  y = drawKeyValueRow(doc, 'Rent Due Day', `Day ${lease.dueDay || 1} of each calendar month`, y);

  y += 14;
  doc.moveTo(52, y).lineTo(543, y).strokeColor('#E2E8F0').lineWidth(1).stroke();
  y += 20;

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text('Agreement Terms', 52, y);
  y += 18;
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor('#334155')
    .text(lease.terms || 'Standard residential lease agreement terms apply.', 52, y, {
      width: 491,
      lineGap: 4,
    });

  const sigY = Math.max(doc.y + 54, 620);
  doc.moveTo(52, sigY).lineTo(252, sigY).strokeColor('#94A3B8').lineWidth(0.75).stroke();
  doc.moveTo(343, sigY).lineTo(543, sigY).strokeColor('#94A3B8').lineWidth(0.75).stroke();

  doc.font('Helvetica').fontSize(8.5).fillColor('#64748B');
  doc.text('Landlord Signature & Date', 52, sigY + 8, { width: 200 });
  doc.text('Tenant Signature & Date', 343, sigY + 8, { width: 200 });

  doc.end();
}

export function streamReceiptPdf(res, payment) {
  const doc = new PDFDocument({ size: 'A4', margin: 52 });
  const receiptNo = payment.receiptNumber || `RCT-${String(payment._id).slice(-8).toUpperCase()}`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${receiptNo}.pdf"`);
  doc.pipe(res);

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0F172A').text('LedgerRent');
  doc.font('Helvetica').fontSize(9.5).fillColor('#475569').text('Official Rent Payment Receipt');
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#64748B')
    .text(`Receipt No: ${receiptNo}`, 350, 56, { align: 'right', width: 193 });
  doc.text(`Generated: ${formatDate(new Date())}`, 350, 70, { align: 'right', width: 193 });

  doc.moveTo(52, 98).lineTo(543, 98).strokeColor('#CBD5E1').lineWidth(1).stroke();

  doc
    .rect(52, 118, 491, 64)
    .fillAndStroke('#F8FAFC', '#E2E8F0');
  doc.font('Helvetica').fontSize(9).fillColor('#64748B').text('AMOUNT PAID', 68, 132);
  doc.font('Helvetica-Bold').fontSize(22).fillColor('#0F172A').text(formatCurrency(payment.amount), 68, 146);
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(payment.status === 'paid' ? '#15803D' : '#B45309')
    .text(String(payment.status || '').toUpperCase(), 380, 142, { align: 'right', width: 145 });

  let y = 210;
  y = drawKeyValueRow(doc, 'Billing Period', payment.forMonth || '—', y);
  y = drawKeyValueRow(doc, 'Property', payment.property?.title || '—', y);
  y = drawKeyValueRow(doc, 'Tenant', `${payment.tenant?.name || '—'} (${payment.tenant?.email || '—'})`, y);
  y = drawKeyValueRow(doc, 'Landlord', `${payment.landlord?.name || '—'} (${payment.landlord?.email || '—'})`, y);
  y = drawKeyValueRow(doc, 'Due Date', formatDate(payment.dueDate), y);
  y = drawKeyValueRow(doc, 'Paid Date', formatDate(payment.paidAt), y);
  y = drawKeyValueRow(doc, 'Payment Method', String(payment.method || '').replace('_', ' '), y);
  y = drawKeyValueRow(doc, 'Transaction Reference', payment.reference || '—', y);

  if (payment.notes) {
    y += 14;
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0F172A').text('Notes', 52, y);
    y += 16;
    doc.font('Helvetica').fontSize(9.5).fillColor('#334155').text(payment.notes, 52, y, { width: 491 });
  }

  doc.moveTo(52, 740).lineTo(543, 740).strokeColor('#E2E8F0').lineWidth(1).stroke();
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#64748B')
    .text('Computer-generated receipt issued by LedgerRent. Retain for your accounting records.', 52, 750, {
      align: 'center',
      width: 491,
    });

  doc.end();
}
