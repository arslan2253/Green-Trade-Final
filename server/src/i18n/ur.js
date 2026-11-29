// Urdu translations for server-written notification text.
// Keys are the exact English templates (with {{placeholders}}) that the routes
// pass to createNotification as { titleKey, bodyKey, params } — identical to the
// entries in mobile/i18n/ur.js, so both sides render the same Urdu.
// Push notifications use these for users whose language is 'ur'.
module.exports = {
  // Plot review (plots.js)
  '✅ Plot Approved!': '✅ پلاٹ منظور ہو گیا!',
  'Your plot ({{species}}, {{acres}} acres) has been verified. You have been issued {{tons}} tCO₂e in carbon credits. Go to My Credits to list them.': 'آپ کا پلاٹ ({{species}}، {{acres}} ایکڑ) کی تصدیق ہو گئی ہے۔ آپ کو {{tons}} tCO₂e کاربن کریڈٹس جاری کر دیے گئے ہیں۔ انہیں فروخت کے لیے پیش کرنے کے لیے کریڈٹس کھولیں۔',
  '❌ Plot Rejected': '❌ پلاٹ مسترد ہو گیا',
  'Your plot submission was rejected. Reason: {{reason}}. Please review and resubmit.': 'آپ کی پلاٹ درخواست مسترد کر دی گئی۔ وجہ: {{reason}}۔ براہِ کرم دیکھ کر دوبارہ جمع کروائیں۔',

  // KYC (kyc.js)
  '🪪 New KYC submission': '🪪 نئی شناختی تصدیق کی درخواست',
  'A farmer has submitted identity documents for review.': 'ایک کسان نے شناخت کی دستاویزات جائزے کے لیے جمع کروائی ہیں۔',
  '✅ Identity Verified!': '✅ شناخت کی تصدیق ہو گئی!',
  'Your identity has been verified. You can now register your land and submit plots.': 'آپ کی شناخت کی تصدیق ہو گئی ہے۔ اب آپ اپنی زمین رجسٹر کر کے پلاٹ جمع کروا سکتے ہیں۔',
  '❌ KYC Rejected': '❌ شناختی تصدیق مسترد ہو گئی',
  'Your KYC submission was rejected. Reason: {{reason}}. Please resubmit with correct documents.': 'آپ کی شناختی تصدیق مسترد کر دی گئی۔ وجہ: {{reason}}۔ براہِ کرم درست دستاویزات کے ساتھ دوبارہ بھیجیں۔',

  // Payouts (credits.js)
  '💰 Payout Sent!': '💰 ادائیگی بھیج دی گئی!',
  'Your payout of ${{amount}} has been marked as paid. Check your bank account.': 'آپ کی ${{amount}} کی ادائیگی ادا ہو چکی ہے۔ اپنا بینک اکاؤنٹ چیک کریں۔',

  // Disputes (credits.js)
  '⚠️ Credit Disputed': '⚠️ کریڈٹ پر تنازع',
  'Buyer raised a dispute on credit {{ref}} ({{species}}): "{{reason}}"': 'خریدار نے کریڈٹ {{ref}} ({{species}}) پر تنازع کھڑا کیا: «{{reason}}»',
  '⚠️ Your Credit is Under Dispute': '⚠️ آپ کا کریڈٹ تنازع میں ہے',
  'A buyer has raised a dispute on your carbon credit for {{ref}}. An admin will review the case.': 'ایک خریدار نے آپ کے کریڈٹ {{ref}} پر تنازع کھڑا کیا ہے۔ ایڈمن کیس کا جائزہ لے گا۔',
  '✅ Dispute Resolved in Your Favour': '✅ تنازع آپ کے حق میں حل ہو گیا',
  'Good news — the dispute on your credit {{ref}} was reviewed and found unfounded. Your credit remains valid.': 'خوشخبری — آپ کے کریڈٹ {{ref}} پر تنازع کا جائزہ لیا گیا اور وہ بے بنیاد پایا گیا۔ آپ کا کریڈٹ درست ہے۔',
  '❌ Credit Revoked': '❌ کریڈٹ منسوخ کر دیا گیا',
  'After review, the dispute on your credit {{ref}} was upheld. The credit has been revoked. Reason: {{reason}}': 'جائزے کے بعد آپ کے کریڈٹ {{ref}} پر تنازع درست پایا گیا۔ کریڈٹ منسوخ کر دیا گیا ہے۔ وجہ: {{reason}}',
  '📋 Dispute Outcome': '📋 تنازع کا نتیجہ',
  'The dispute you raised on credit {{ref}} was reviewed. Admin found it unfounded — the credit remains valid.': 'آپ کے کھڑے کیے گئے کریڈٹ {{ref}} کے تنازع کا جائزہ لیا گیا۔ ایڈمن کے مطابق تنازع بے بنیاد تھا — کریڈٹ درست ہے۔',
  '✅ Dispute Upheld — Credit Revoked': '✅ تنازع درست پایا گیا — کریڈٹ منسوخ',
  'Your dispute on credit {{ref}} was upheld. The credit has been revoked. Admin note: {{reason}}': 'کریڈٹ {{ref}} پر آپ کا تنازع درست پایا گیا۔ کریڈٹ منسوخ کر دیا گیا ہے۔ ایڈمن کا نوٹ: {{reason}}',

  // Direct messages (directMessages.js) — the message body itself stays as typed
  '💬 New message': '💬 نیا پیغام',
  'A buyer sent you a message about your {{species}} plot ({{ref}}).': 'ایک خریدار نے آپ کے {{species}} پلاٹ ({{ref}}) کے بارے میں پیغام بھیجا ہے۔',
  '💬 {{name}}': '💬 {{name}}',

  // Sales (safepay.js)
  '🎉 Credit Sold!': '🎉 کریڈٹ فروخت ہو گیا!',
  'Your carbon credit has been purchased for ${{price}}. Your earnings of ${{earnings}} are pending payout.': 'آپ کا کاربن کریڈٹ ${{price}} میں فروخت ہو گیا ہے۔ آپ کی ${{earnings}} آمدنی ادائیگی کے منتظر ہے۔',
  '✅ Purchase Confirmed!': '✅ خریداری کی تصدیق ہو گئی!',
  'You have successfully purchased a carbon credit for ${{price}}. View it in My Purchases.': 'آپ نے ${{price}} میں کاربن کریڈٹ کامیابی سے خرید لیا ہے۔ اسے خریداریاں میں دیکھیں۔',
};
