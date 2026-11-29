/**
 * Generates a professional HTML compliance report for PDF export.
 * Styled to resemble VCS / Gold Standard carbon credit documentation.
 */

function fmt(val, fallback = '—') {
  if (val === null || val === undefined || val === '') return fallback;
  return String(val);
}

function fmtDate(iso, fallback = '—') {
  if (!iso) return fallback;
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
  } catch { return fallback; }
}

function fmtDateTime(iso, fallback = '—') {
  if (!iso) return fallback;
  try {
    return new Date(iso).toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return fallback; }
}

function statusBadge(status) {
  const colors = {
    verified: '#1b6e3c', pending: '#b8790a', flagged: '#c0392b',
    rejected: '#666', sold: '#2a6f97', listed: '#6b21a8', issued: '#374151',
    under_review: '#b8790a',
  };
  const color = colors[status] || '#374151';
  return `<span style="display:inline-block;padding:2px 10px;border-radius:12px;font-size:11px;font-weight:700;background:${color}20;color:${color};border:1px solid ${color}40;text-transform:uppercase;letter-spacing:.5px">${fmt(status).replace(/_/g, ' ')}</span>`;
}

function eventIcon(event) {
  const icons = {
    PLOT_SUBMITTED: '📋', NDVI_CALCULATED: '🛰️', FLAGS_RAISED: '⚠️',
    PLOT_APPROVED: '✅', PLOT_REJECTED: '❌', CREDIT_ISSUED: '🌿',
    CREDIT_LISTED: '📢', CREDIT_SOLD: '💰', PAYOUT_COMPLETED: '🏦',
    STATUS_CHANGE: '🔄',
  };
  return icons[event] || '•';
}

export function buildReportHtml(report) {
  const { project, verification, farmer, land_record, credits, transactions, audit_trail, generated_at, report_id, standard_framework } = report;

  // ── Credits rows ──────────────────────────────────────────────
  const creditRows = credits.length
    ? credits.map(c => `
      <tr>
        <td>${fmt(c.id).substring(0, 8)}…</td>
        <td>${fmt(c.sequestration_estimate_tons)} tCO₂e</td>
        <td>${statusBadge(c.status)}</td>
        <td>${c.listed_price ? '$' + fmt(c.listed_price) : '—'}</td>
        <td>${c.buyer_name ? fmt(c.buyer_name) + (c.buyer_organization ? '<br><small>' + fmt(c.buyer_organization) + '</small>' : '') : '—'}</td>
        <td>${fmtDate(c.sold_at)}</td>
        <td>${c.farmer_amount ? '$' + fmt(c.farmer_amount) : '—'}</td>
      </tr>`).join('')
    : `<tr><td colspan="7" style="text-align:center;color:#888">No credits issued yet</td></tr>`;

  // ── Audit trail rows ──────────────────────────────────────────
  const auditRows = audit_trail.length
    ? audit_trail.map((e, i) => `
      <tr style="background:${i % 2 === 0 ? '#fff' : '#f9fafb'}">
        <td style="white-space:nowrap;color:#6b7280;font-size:11px">${fmtDateTime(e.timestamp)}</td>
        <td style="text-align:center">${eventIcon(e.event)}</td>
        <td><code style="font-size:11px;background:#f3f4f6;padding:2px 6px;border-radius:4px">${fmt(e.event)}</code></td>
        <td>${fmt(e.actor)}</td>
        <td style="color:#374151">${fmt(e.detail)}</td>
      </tr>`).join('')
    : `<tr><td colspan="5" style="text-align:center;color:#888">No audit events recorded</td></tr>`;

  // ── Flag reasons ──────────────────────────────────────────────
  const flagSection = verification.flag_reasons && verification.flag_reasons.length
    ? `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px;margin-top:8px">
        <strong style="color:#dc2626">⚠️ Flags raised during verification:</strong>
        <ul style="margin:8px 0 0 0;padding-left:20px">
          ${verification.flag_reasons.map(f => `<li style="color:#b91c1c;font-size:12px;margin-top:4px">${f}</li>`).join('')}
        </ul>
       </div>`
    : `<p style="color:#15803d;font-size:12px;margin-top:8px">✓ No flags raised during verification</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GreenTrade Compliance Report — ${fmt(project.record_ref)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: 13px; color: #1f2937;
    background: #fff; padding: 0;
  }

  /* Cover header */
  .cover {
    background: linear-gradient(135deg, #14532d 0%, #166534 60%, #15803d 100%);
    color: #fff; padding: 40px 40px 32px;
  }
  .cover-logo { display: flex; align-items: center; gap: 12px; margin-bottom: 28px; }
  .logo-mark {
    width: 48px; height: 48px; background: rgba(255,255,255,0.2);
    border-radius: 12px; display: flex; align-items: center;
    justify-content: center; font-size: 24px;
  }
  .cover-brand { font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
  .cover-sub { font-size: 12px; opacity: 0.75; margin-top: 2px; }
  .cover-title { font-size: 28px; font-weight: 700; letter-spacing: -0.8px; margin-bottom: 8px; }
  .cover-subtitle { font-size: 14px; opacity: 0.85; margin-bottom: 24px; }
  .cover-meta { display: flex; gap: 32px; flex-wrap: wrap; }
  .cover-meta-item { }
  .cover-meta-label { font-size: 10px; opacity: 0.65; text-transform: uppercase; letter-spacing: .8px; }
  .cover-meta-value { font-size: 13px; font-weight: 600; margin-top: 2px; }
  .cover-badge {
    display: inline-block; margin-top: 20px;
    background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.3);
    border-radius: 20px; padding: 4px 14px; font-size: 11px;
  }

  /* Body */
  .body { padding: 32px 40px; }

  /* Section */
  .section { margin-bottom: 32px; }
  .section-title {
    font-size: 11px; font-weight: 700; letter-spacing: 1px;
    text-transform: uppercase; color: #6b7280;
    border-bottom: 2px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 16px;
    display: flex; align-items: center; gap: 8px;
  }
  .section-title-icon { font-size: 14px; }

  /* Grid */
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }

  /* Info card */
  .info-card {
    background: #f9fafb; border: 1px solid #e5e7eb;
    border-radius: 10px; padding: 16px;
  }
  .info-card-title { font-size: 11px; color: #6b7280; font-weight: 600; margin-bottom: 12px; text-transform: uppercase; letter-spacing: .5px; }

  /* Field row */
  .field { margin-bottom: 10px; }
  .field-label { font-size: 10px; color: #9ca3af; font-weight: 600; text-transform: uppercase; letter-spacing: .5px; margin-bottom: 3px; }
  .field-value { font-size: 13px; color: #111827; font-weight: 500; }

  /* Stats row */
  .stat-card {
    background: linear-gradient(135deg, #f0fdf4, #dcfce7);
    border: 1px solid #bbf7d0; border-radius: 10px; padding: 14px;
    text-align: center;
  }
  .stat-value { font-size: 24px; font-weight: 700; color: #15803d; }
  .stat-label { font-size: 10px; color: #6b7280; margin-top: 4px; text-transform: uppercase; letter-spacing: .5px; }

  /* NDVI bar */
  .ndvi-bar-track { background: #e5e7eb; border-radius: 6px; height: 10px; margin-top: 6px; overflow: hidden; }
  .ndvi-bar-fill { height: 100%; border-radius: 6px; background: linear-gradient(90deg, #ef4444, #eab308, #22c55e); }

  /* Table */
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { background: #f3f4f6; color: #374151; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: .5px; padding: 10px 12px; text-align: left; border-bottom: 2px solid #e5e7eb; }
  td { padding: 10px 12px; border-bottom: 1px solid #f3f4f6; vertical-align: top; color: #374151; }
  tr:last-child td { border-bottom: none; }
  .table-wrap { border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; }

  /* Audit trail */
  .audit-wrap { border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; max-height: none; }

  /* Footer */
  .footer {
    background: #f9fafb; border-top: 2px solid #e5e7eb;
    padding: 20px 40px; font-size: 11px; color: #9ca3af;
    display: flex; justify-content: space-between; align-items: center;
  }
  .footer-left { }
  .footer-right { text-align: right; }

  /* Page break hint */
  .page-break { page-break-before: always; }

  /* Disclaimer */
  .disclaimer {
    background: #fffbeb; border: 1px solid #fde68a;
    border-radius: 8px; padding: 12px 16px; font-size: 11px; color: #92400e;
    margin-top: 24px;
  }
</style>
</head>
<body>

<!-- ═══ COVER ════════════════════════════════════════════════════ -->
<div class="cover">
  <div class="cover-logo">
    <div class="logo-mark">🌿</div>
    <div>
      <div class="cover-brand">GreenTrade</div>
      <div class="cover-sub">Carbon Credit Platform</div>
    </div>
  </div>
  <div class="cover-title">Carbon Credit Compliance Report</div>
  <div class="cover-subtitle">Voluntary Carbon Market — Project Verification & Audit Document</div>
  <div class="cover-meta">
    <div class="cover-meta-item">
      <div class="cover-meta-label">Report ID</div>
      <div class="cover-meta-value">${fmt(report_id)}</div>
    </div>
    <div class="cover-meta-item">
      <div class="cover-meta-label">Plot Reference</div>
      <div class="cover-meta-value">${fmt(project.record_ref)}</div>
    </div>
    <div class="cover-meta-item">
      <div class="cover-meta-label">Generated</div>
      <div class="cover-meta-value">${fmtDateTime(generated_at)}</div>
    </div>
    <div class="cover-meta-item">
      <div class="cover-meta-label">Project Status</div>
      <div class="cover-meta-value">${fmt(project.status).toUpperCase()}</div>
    </div>
  </div>
  <div class="cover-badge">📋 ${fmt(standard_framework)}</div>
</div>

<!-- ═══ BODY ════════════════════════════════════════════════════ -->
<div class="body">

  <!-- Summary stats -->
  <div class="section">
    <div class="section-title"><span class="section-title-icon">📊</span> Project Summary</div>
    <div class="grid-3">
      <div class="stat-card">
        <div class="stat-value">${fmt(transactions.total_sequestration_tons)}</div>
        <div class="stat-label">Total tCO₂e Sequestered</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${fmt(transactions.total_credits_issued)}</div>
        <div class="stat-label">Credits Issued</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">$${fmt(transactions.total_revenue_usd)}</div>
        <div class="stat-label">Total Revenue (USD)</div>
      </div>
    </div>
  </div>

  <!-- Project + Farmer details -->
  <div class="section">
    <div class="section-title"><span class="section-title-icon">🌱</span> Project Details</div>
    <div class="grid-2">
      <div class="info-card">
        <div class="info-card-title">Land Plot</div>
        <div class="field"><div class="field-label">Plot Reference</div><div class="field-value">${fmt(project.record_ref)}</div></div>
        <div class="field"><div class="field-label">Region</div><div class="field-value">${fmt(project.region)}</div></div>
        <div class="field"><div class="field-label">Claimed Area</div><div class="field-value">${fmt(project.claimed_area_acres)} acres</div></div>
        <div class="field"><div class="field-label">Calculated Area</div><div class="field-value">${fmt(project.calculated_area_acres, 'Not calculated')} acres</div></div>
        <div class="field"><div class="field-label">Bamboo Species</div><div class="field-value">${fmt(project.bamboo_species)}</div></div>
        <div class="field"><div class="field-label">Planting Density</div><div class="field-value">${project.density_per_acre ? fmt(project.density_per_acre) + ' plants/acre' : '—'}</div></div>
        <div class="field"><div class="field-label">Bamboo Age</div><div class="field-value">${project.age_years ? fmt(project.age_years) + ' years' : '—'}</div></div>
        <div class="field"><div class="field-label">Submission Date</div><div class="field-value">${fmtDate(project.submission_date)}</div></div>
        <div class="field"><div class="field-label">Verification Date</div><div class="field-value">${fmtDate(project.verification_date)}</div></div>
        <div class="field"><div class="field-label">Status</div><div class="field-value">${statusBadge(project.status)}</div></div>
      </div>

      <div>
        <div class="info-card" style="margin-bottom:16px">
          <div class="info-card-title">Registered Farmer</div>
          <div class="field"><div class="field-label">Name</div><div class="field-value">${fmt(farmer.name)}</div></div>
          <div class="field"><div class="field-label">Email</div><div class="field-value">${fmt(farmer.email)}</div></div>
          <div class="field"><div class="field-label">Phone</div><div class="field-value">${fmt(farmer.phone)}</div></div>
          <div class="field"><div class="field-label">CNIC</div><div class="field-value">${fmt(farmer.cnic)}</div></div>
          <div class="field"><div class="field-label">Receiving Account</div><div class="field-value">${fmt(farmer.receiving_account)}</div></div>
        </div>
        <div class="info-card">
          <div class="info-card-title">Land Record</div>
          <div class="field"><div class="field-label">Record Ref</div><div class="field-value">${fmt(land_record.record_ref)}</div></div>
          <div class="field"><div class="field-label">Owner on File</div><div class="field-value">${fmt(land_record.owner_on_file)}</div></div>
          <div class="field"><div class="field-label">CNIC on File</div><div class="field-value">${fmt(land_record.cnic_on_file)}</div></div>
          <div class="field"><div class="field-label">Registered Area</div><div class="field-value">${fmt(land_record.registered_area_acres)} acres</div></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Verification & NDVI -->
  <div class="section">
    <div class="section-title"><span class="section-title-icon">🛰️</span> Verification & Remote Sensing</div>
    <div class="grid-2">
      <div class="info-card">
        <div class="info-card-title">NDVI Analysis (Google Earth Engine)</div>
        <div class="field">
          <div class="field-label">NDVI Value</div>
          <div class="field-value">${fmt(verification.ndvi_value)}</div>
          ${verification.ndvi_value != null ? `
          <div class="ndvi-bar-track">
            <div class="ndvi-bar-fill" style="width:${Math.min(100, Math.max(0, verification.ndvi_value * 100))}%"></div>
          </div>
          <div style="font-size:10px;color:#6b7280;margin-top:4px">
            ${parseFloat(verification.ndvi_value) >= 0.6 ? '✓ Healthy bamboo vegetation detected' : parseFloat(verification.ndvi_value) >= 0.4 ? '⚠ Moderate vegetation detected' : '⚠ Low vegetation — requires review'}
          </div>` : ''}
        </div>
        <div class="field"><div class="field-label">Baseline NDVI</div><div class="field-value">${fmt(verification.ndvi_baseline)}</div></div>
        <div class="field"><div class="field-label">Confidence Score</div><div class="field-value">${fmt(verification.confidence_score)}/100</div></div>
        <div class="field"><div class="field-label">CNIC Match</div><div class="field-value">${verification.cnic_match ? '✓ Verified' : '✗ Mismatch detected'}</div></div>
      </div>
      <div class="info-card">
        <div class="info-card-title">Admin Review</div>
        <div class="field"><div class="field-label">Reviewed By</div><div class="field-value">${fmt(verification.verified_by)}</div></div>
        <div class="field"><div class="field-label">Reviewer Email</div><div class="field-value">${fmt(verification.verified_by_email)}</div></div>
        <div class="field"><div class="field-label">Review Comment</div><div class="field-value">${fmt(verification.review_comment)}</div></div>
        ${flagSection}
      </div>
    </div>
  </div>

  <!-- Credits table -->
  <div class="section page-break">
    <div class="section-title"><span class="section-title-icon">🌿</span> Carbon Credits Issued</div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Credit ID</th>
            <th>Sequestration</th>
            <th>Status</th>
            <th>Listed Price</th>
            <th>Buyer</th>
            <th>Sale Date</th>
            <th>Farmer Payout</th>
          </tr>
        </thead>
        <tbody>${creditRows}</tbody>
      </table>
    </div>

    <!-- Transactions summary -->
    <div style="margin-top:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:16px">
      <div style="font-size:11px;font-weight:700;color:#166534;margin-bottom:10px;text-transform:uppercase;letter-spacing:.5px">Financial Summary</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:12px">
        ${[
          ['Total Issued', transactions.total_credits_issued + ' credits'],
          ['Total Sold', transactions.total_credits_sold + ' credits'],
          ['Total Revenue', '$' + transactions.total_revenue_usd],
          ['Farmer Earnings', '$' + transactions.farmer_total_usd],
        ].map(([l, v]) => `
          <div>
            <div style="font-size:10px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">${l}</div>
            <div style="font-size:16px;font-weight:700;color:#15803d;margin-top:2px">${v}</div>
          </div>`).join('')}
      </div>
    </div>
  </div>

  <!-- Audit trail -->
  <div class="section">
    <div class="section-title"><span class="section-title-icon">📋</span> Full Audit Trail</div>
    <p style="font-size:11px;color:#6b7280;margin-bottom:12px">
      Complete chronological record of all verification steps, NDVI calculations, credit issuances, transactions, and status changes.
    </p>
    <div class="audit-wrap">
      <table>
        <thead>
          <tr>
            <th>Timestamp</th>
            <th style="text-align:center">Icon</th>
            <th>Event</th>
            <th>Actor</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>${auditRows}</tbody>
      </table>
    </div>
  </div>

  <!-- Disclaimer -->
  <div class="disclaimer">
    <strong>Disclaimer:</strong> This report is generated by GreenTrade platform and is intended for submission to voluntary carbon market regulators. 
    All NDVI data is sourced from Google Earth Engine (Sentinel-2 imagery). Credit issuances are based on verified sequestration estimates 
    calculated using species-specific carbon models. This report aligns with Voluntary Carbon Standard (VCS) and Gold Standard reporting frameworks.
    GreenTrade Report ID: <strong>${fmt(report_id)}</strong> | Generated: ${fmtDateTime(generated_at)}
  </div>

</div>

<!-- ═══ FOOTER ════════════════════════════════════════════════════ -->
<div class="footer">
  <div class="footer-left">
    <strong>GreenTrade Carbon Credit Platform</strong><br>
    Voluntary Carbon Market — Pakistan Bamboo Carbon Registry
  </div>
  <div class="footer-right">
    Report: ${fmt(report_id)}<br>
    Plot: ${fmt(project.record_ref)} | ${fmt(project.region)}<br>
    Generated: ${fmtDateTime(generated_at)}
  </div>
</div>

</body>
</html>`;
}
