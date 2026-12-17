import nodemailer from 'nodemailer';

// In-memory OTP storage: email -> { otp, expiresAt, attempts }
const otpStore = new Map();

export function isDeployedEnvironment() {
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(
      process.env.RAILWAY_ENVIRONMENT ||
        process.env.RAILWAY_PROJECT_ID ||
        process.env.VERCEL ||
        process.env.VERCEL_ENV ||
        process.env.RENDER
    )
  );
}

function extractEmailAddress(raw) {
  if (!raw) return '';
  const match = String(raw).match(/<([^>]+)>/);
  return (match ? match[1] : String(raw)).trim();
}

/**
 * Configure email transporter
 * Supports Gmail or any standard SMTP service with bounded timeouts so blocked ports fail fast.
 */
function getTransporter() {
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

  if (!user || !pass) {
    return null;
  }

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 465;
  const secure = port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 9000,
  });
}

async function sendViaBrevo({ to, subject, html, fromName }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = extractEmailAddress(
    process.env.BREVO_SENDER_EMAIL || process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER
  );
  if (!apiKey || !senderEmail) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: fromName, email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Brevo ${res.status}: ${errText.slice(0, 200)}`);
    }
    return { success: true, live: true, provider: 'brevo' };
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaResend({ to, subject, html, fromName }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;

  const explicitFrom = extractEmailAddress(process.env.RESEND_FROM);
  const fallbackFrom = extractEmailAddress(process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER);
  const isPublicFreeDomain = /@(gmail|googlemail|yahoo|outlook|hotmail|live)\.com$/i.test(fallbackFrom);
  const senderEmail = explicitFrom || (!isPublicFreeDomain && fallbackFrom ? fallbackFrom : 'onboarding@resend.dev');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `"${fromName}" <${senderEmail}>`,
        to: [to],
        subject,
        html,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend ${res.status}: ${errText.slice(0, 200)}`);
    }
    return { success: true, live: true, provider: 'resend' };
  } finally {
    clearTimeout(timer);
  }
}

async function deliverEmail({ to, subject, html, fromName = 'KavyStore' }) {
  const providers = [
    { name: 'Brevo', fn: () => sendViaBrevo({ to, subject, html, fromName }) },
    { name: 'Resend', fn: () => sendViaResend({ to, subject, html, fromName }) },
  ];

  for (const p of providers) {
    try {
      const res = await p.fn();
      if (res) return res;
    } catch (err) {
      console.error(`[Email Service] ${p.name} delivery failed:`, err.message);
    }
  }

  const transporter = getTransporter();
  if (transporter) {
    let smtpTimer;
    try {
      const fromEmail = extractEmailAddress(process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER);
      await Promise.race([
        transporter.sendMail({
          from: `"${fromName}" <${fromEmail}>`,
          to,
          subject,
          html,
        }),
        new Promise((_, reject) => {
          smtpTimer = setTimeout(() => reject(new Error('SMTP delivery timed out')), 10000);
        }),
      ]);
      return { success: true, live: true, provider: 'smtp' };
    } catch (err) {
      console.error('[Email Service] Failed to send live email via SMTP:', err.message);
    } finally {
      clearTimeout(smtpTimer);
      try {
        transporter.close();
      } catch {
        // ignore close error
      }
    }
  }

  return { success: false, live: false };
}

/**
 * Generate a secure 6-digit numeric OTP and store it with 10-min expiration
 */
export function generateAndStoreOtp(email) {
  const normalizedEmail = email.toLowerCase().trim();
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(normalizedEmail, {
    otp,
    expiresAt,
    attempts: 0,
  });

  return otp;
}

/**
 * Verify provided OTP against stored record
 */
export function verifyOtp(email, enteredOtp) {
  const normalizedEmail = email.toLowerCase().trim();
  const record = otpStore.get(normalizedEmail);

  if (!record) {
    return { valid: false, message: 'No OTP requested for this email or OTP expired.' };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(normalizedEmail);
    return { valid: false, message: 'OTP has expired. Please request a new one.' };
  }

  if (record.attempts >= 5) {
    otpStore.delete(normalizedEmail);
    return { valid: false, message: 'Too many incorrect attempts. Please request a new OTP.' };
  }

  if (record.otp !== enteredOtp.toString().trim()) {
    record.attempts += 1;
    return { valid: false, message: 'Invalid OTP code. Please enter the correct 6-digit code.' };
  }

  // OTP verified successfully -> clear it
  otpStore.delete(normalizedEmail);
  return { valid: true };
}

/**
 * Send OTP Email to user with Luxury KavyStore branded template
 */
export async function sendOtpEmail({ to, otp, type = 'login' }) {
  const normalizedEmail = to.toLowerCase().trim();

  const title = type === 'register' ? 'Verify Your Account' : 'Your Login Security Code';
  const subtitle =
    type === 'register'
      ? 'Welcome to KavyStore. Please verify your Gmail address to complete your registration.'
      : 'Use the one-time verification code below to securely sign in to your KavyStore account.';

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; padding: 40px 15px;">
        <tr>
          <td align="center">
            <table width="100%" max-width="520" cellpadding="0" cellspacing="0" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
              
              <!-- Header -->
              <tr>
                <td align="center" style="background-color: #000000; padding: 32px 24px; border-bottom: 3px solid #f97316;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 26px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase;">
                    KAVYSTORE
                  </h1>
                  <p style="margin: 6px 0 0; color: #94a3b8; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase;">
                    Official Security Verification
                  </p>
                </td>
              </tr>

              <!-- Body -->
              <tr>
                <td style="padding: 36px 32px 28px;">
                  <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 20px; font-weight: 700; text-align: center;">
                    ${title}
                  </h2>
                  <p style="margin: 0 0 24px; color: #64748b; font-size: 14px; line-height: 1.6; text-align: center;">
                    ${subtitle}
                  </p>

                  <!-- OTP Box -->
                  <div style="background: linear-gradient(135deg, #0f172a, #1e293b); border-radius: 12px; padding: 22px; text-align: center; margin: 28px 0; border: 1px solid #334155;">
                    <span style="display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #94a3b8; margin-bottom: 8px;">
                      Your One-Time Password
                    </span>
                    <span style="display: inline-block; font-size: 36px; font-weight: 800; letter-spacing: 0.3em; color: #ffffff; font-family: 'Courier New', monospace; padding-left: 0.3em;">
                      ${otp}
                    </span>
                  </div>

                  <!-- Validity Notice -->
                  <div style="background-color: #fff7ed; border-left: 3px solid #f97316; border-radius: 6px; padding: 12px 16px; margin-bottom: 24px;">
                    <p style="margin: 0; font-size: 12.5px; color: #9a3412; line-height: 1.5;">
                      ⏰ <strong>Valid for 10 minutes.</strong> Never share this OTP with anyone, including KavyStore representatives.
                    </p>
                  </div>

                  <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 1.5; text-align: center;">
                    If you did not request this verification code, you can safely ignore this email. Someone may have typed your email address by mistake.
                  </p>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background-color: #f8fafc; padding: 20px 24px; border-top: 1px solid #f1f5f9; text-align: center;">
                  <p style="margin: 0 0 4px; color: #64748b; font-size: 11.5px; font-weight: 600;">
                    KavyStore — Luxury Fashion from Surat
                  </p>
                  <p style="margin: 0; color: #94a3b8; font-size: 11px;">
                    Textile Hub, Surat, Gujarat, India - 395006
                  </p>
                </td>
              </tr>

            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const delivery = await deliverEmail({
    to: normalizedEmail,
    subject: `[${otp}] Your KavyStore Verification Code`,
    html: htmlContent,
    fromName: 'KavyStore Security',
  });

  if (delivery.live) {
    console.log(`[Email Service] Live OTP email sent via ${delivery.provider} to ${normalizedEmail}`);
    return { success: true, live: true };
  }

  // Never generate or expose simulated OTPs on deployed environments (Railway, Vercel, Render, or production)
  if (!isDeployedEnvironment()) {
    console.log('\n════════════════════════════════════════════════════════════');
    console.log(`🔐 [KAVYSTORE OTP VERIFICATION]`);
    console.log(`📧 Target Gmail / Email : ${normalizedEmail}`);
    console.log(`🔑 6-Digit OTP Code     : ${otp}`);
    console.log(`⏳ Expiration           : 10 minutes`);
    console.log('════════════════════════════════════════════════════════════\n');
    return { success: true, live: false, simulatedOtp: otp };
  }

  return { success: false, live: false };
}

/**
 * Generic HTML email sender with graceful console fallback
 */
export async function sendEmail({ to, subject, html, logTitle = 'KAVYSTORE EMAIL' }) {
  const normalizedEmail = String(to || '').toLowerCase().trim();
  if (!normalizedEmail) return { success: false, live: false };

  const delivery = await deliverEmail({
    to: normalizedEmail,
    subject,
    html,
    fromName: 'KavyStore',
  });
  if (delivery.live) {
    return { success: true, live: true };
  }

  console.log(`\n📧 [${logTitle}] To: ${normalizedEmail} | Subject: ${subject}`);
  return { success: true, live: false };
}

/**
 * Send Password Reset Email
 */
export async function sendPasswordResetEmail({ to, resetUrl }) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #000; color: #fff; padding: 24px; text-align: center;">
        <h1 style="margin: 0; letter-spacing: 0.14em; font-size: 22px;">KAVYSTORE</h1>
      </div>
      <div style="padding: 28px 24px; color: #1e293b;">
        <h2 style="margin-top: 0;">Reset Your Password</h2>
        <p style="font-size: 14px; line-height: 1.6; color: #475569;">
          We received a request to reset the password for your KavyStore account. Click the button below to choose a new password. This link expires in 30 minutes.
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #000; color: #fff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Reset Password
          </a>
        </div>
        <p style="font-size: 12px; color: #64748b; word-break: break-all;">
          If the button doesn't work, copy and paste this link: ${resetUrl}
        </p>
      </div>
    </div>
  `;

  const res = await sendEmail({
    to,
    subject: 'Reset your KavyStore password',
    html,
    logTitle: 'PASSWORD RESET',
  });
  if (!res.live) {
    console.log(`🔗 Reset Link: ${resetUrl}\n`);
  }
  return { ...res, resetUrl };
}

/**
 * Send Order Confirmation Email
 */
export async function sendOrderConfirmationEmail({ to, orderNumber, customerName, total, items = [], paymentMethod = 'cod', codAdvance = null }) {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;">${i.title}${i.variant_info ? ` (${i.variant_info})` : ''} × ${i.quantity}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">₹${Number(i.total || i.price * i.quantity).toLocaleString('en-IN')}</td></tr>`
    )
    .join('');

  const codAdvanceHtml = codAdvance
    ? `
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 14px; margin: 14px 0; font-size: 13px; color: #166534;">
        <div><strong>COD Advance Paid (UPI):</strong> ₹${Number(codAdvance.advanceAmount || 0).toLocaleString('en-IN')} (UTR: ${codAdvance.utr || '—'})</div>
        <div style="margin-top: 4px;"><strong>Balance Payable on Delivery (Cash):</strong> ₹${Number(codAdvance.remainingCodAmount || 0).toLocaleString('en-IN')}</div>
      </div>
    `
    : '';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #000; color: #fff; padding: 24px; text-align: center;">
        <h1 style="margin: 0; letter-spacing: 0.14em; font-size: 22px;">KAVYSTORE</h1>
      </div>
      <div style="padding: 28px 24px; color: #1e293b;">
        <h2 style="margin-top: 0;">Order Confirmed — #${orderNumber}</h2>
        <p style="font-size: 14px; color: #475569;">Hi ${customerName || 'Customer'}, thank you for shopping with KavyStore!</p>
        <table style="width:100%; border-collapse:collapse; margin: 18px 0; font-size: 14px;">
          ${rows}
          <tr>
            <td style="padding: 12px 0; font-weight: 700;">Total (${String(paymentMethod).toUpperCase()})</td>
            <td style="padding: 12px 0; font-weight: 700; text-align: right;">₹${Number(total || 0).toLocaleString('en-IN')}</td>
          </tr>
        </table>
        ${codAdvanceHtml}
        <p style="font-size: 13px; color: #64748b;">We will notify you once your order is packed and dispatched.</p>
      </div>
    </div>
  `;

  return sendEmail({
    to,
    subject: `Order Confirmed #${orderNumber} — KavyStore`,
    html,
    logTitle: 'ORDER CONFIRMATION',
  });
}

/**
 * Send Order Status / Shipping Update Email
 */
export async function sendOrderStatusEmail({ to, orderNumber, status, trackingNumber }) {
  const statusLabel = String(status || '').replace(/_/g, ' ').toUpperCase();
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #000; color: #fff; padding: 24px; text-align: center;">
        <h1 style="margin: 0; letter-spacing: 0.14em; font-size: 22px;">KAVYSTORE</h1>
      </div>
      <div style="padding: 28px 24px; color: #1e293b;">
        <h2 style="margin-top: 0;">Order #${orderNumber} Update</h2>
        <p style="font-size: 14px; color: #475569;">
          Your order status has been updated to: <strong>${statusLabel}</strong>.
        </p>
        ${trackingNumber ? `<p style="font-size: 14px; background: #f8fafc; padding: 12px; border-radius: 8px;">AWB / Courier Tracking: <strong>${trackingNumber}</strong></p>` : ''}
      </div>
    </div>
  `;

  return sendEmail({
    to,
    subject: `Order #${orderNumber} is ${statusLabel} — KavyStore`,
    html,
    logTitle: 'ORDER UPDATE',
  });
}
