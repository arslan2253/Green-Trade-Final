// Server-written message keys, listed here so `node scripts/check-i18n.js` can
// verify each one has an Urdu translation in i18n/ur.js. The server stores these
// exact English templates (with {{placeholders}}) in notifications.title_key /
// body_key and land_plots.flag_codes / warning_codes — see server/src/routes/
// notifications.js and server/src/services/verification.js.
// Free text people write (admin notes, dispute reasons, chat messages) has no
// key on purpose: it is shown exactly as written.
import { k } from '../services/i18n';

export default [
  // ── Notifications (server/src/routes: plots, kyc, credits, directMessages, safepay)
  k('✅ Plot Approved!'),
  k('Your plot ({{species}}, {{acres}} acres) has been verified. You have been issued {{tons}} tCO₂e in carbon credits. Go to My Credits to list them.'),
  k('❌ Plot Rejected'),
  k('Your plot submission was rejected. Reason: {{reason}}. Please review and resubmit.'),
  k('🪪 New KYC submission'),
  k('A farmer has submitted identity documents for review.'),
  k('✅ Identity Verified!'),
  k('Your identity has been verified. You can now register your land and submit plots.'),
  k('❌ KYC Rejected'),
  k('Your KYC submission was rejected. Reason: {{reason}}. Please resubmit with correct documents.'),
  k('💰 Payout Sent!'),
  k('Your payout of ${{amount}} has been marked as paid. Check your bank account.'),
  k('⚠️ Credit Disputed'),
  k('Buyer raised a dispute on credit {{ref}} ({{species}}): "{{reason}}"'),
  k('⚠️ Your Credit is Under Dispute'),
  k('A buyer has raised a dispute on your carbon credit for {{ref}}. An admin will review the case.'),
  k('✅ Dispute Resolved in Your Favour'),
  k('Good news — the dispute on your credit {{ref}} was reviewed and found unfounded. Your credit remains valid.'),
  k('❌ Credit Revoked'),
  k('After review, the dispute on your credit {{ref}} was upheld. The credit has been revoked. Reason: {{reason}}'),
  k('📋 Dispute Outcome'),
  k('The dispute you raised on credit {{ref}} was reviewed. Admin found it unfounded — the credit remains valid.'),
  k('✅ Dispute Upheld — Credit Revoked'),
  k('Your dispute on credit {{ref}} was upheld. The credit has been revoked. Admin note: {{reason}}'),
  k('💬 New message'),
  k('A buyer sent you a message about your {{species}} plot ({{ref}}).'),
  k('💬 {{name}}'),
  k('🎉 Credit Sold!'),
  k('Your carbon credit has been purchased for ${{price}}. Your earnings of ${{earnings}} are pending payout.'),
  k('✅ Purchase Confirmed!'),
  k('You have successfully purchased a carbon credit for ${{price}}. View it in My Purchases.'),

  // ── Verification flags (server/src/services/verification.js → flag_codes)
  k('CNIC mismatch: this land is on file under a different CNIC than the one submitted.'),
  k('Boundary violation: one or more points of your drawn polygon fall outside the registered land boundary. You can only register bamboo within your own land parcel.'),
  k('Area note: the drawn area ({{drawn}} acres) is larger than the registered land area ({{registered}} acres) by {{diff}}%. Please confirm the boundary is correct.'),
  k('Area note: farmer is registering {{drawn}} acres of bamboo out of {{registered}} registered acres — the rest of the land may not have bamboo yet.'),
  k('Low vegetation detected: NDVI reading is {{ndvi}} (healthy bamboo typically reads 0.6–0.9). No significant bamboo cover was detected in this area.'),
  k('Borderline vegetation: NDVI reading is {{ndvi}}, which is lower than expected for healthy bamboo. Admin should verify on-ground.'),
  k('Duplicate claim: this land already has an active registration under a different farmer account.'),
  k('Seasonal vegetation pattern detected: NDVI shows dramatic swings (max change {{swing}} between readings) with {{drops}} drop(s) to near-bare ground. This pattern is characteristic of annual crops (wheat, rice) harvested and replanted, NOT perennial bamboo which maintains stable high NDVI year-round. The claimed land may not actually contain bamboo.'),
  k('Vegetation detected before claimed planting date: NDVI averaged {{avg}} in the period before the claimed {{age}}-year bamboo age. The vegetation on this plot may be older than the farmer reported, or it may be pre-existing non-bamboo cover. Admin should verify the actual planting date with the farmer.'),
  k('Bamboo age inconsistency: satellite data shows vegetation first appeared ~{{months}} months ago, but the farmer claims {{age}} years ({{claimedMonths}} months). The bamboo appears to be {{discrepancy}} year(s) younger than claimed. This would inflate the carbon sequestration estimate. Admin should confirm the actual planting date before approving.'),
  k('No vegetation history: NDVI readings have consistently been below {{threshold}} across all {{count}} historical readings. This plot appears to have been bare ground throughout the entire period, contradicting the claim of established bamboo.'),

  // ── Verification warnings (→ warning_codes)
  k('Limited satellite history: only {{count}} readings available for this area. Bamboo age verification could not be completed — admin should verify planting date manually.'),
];
