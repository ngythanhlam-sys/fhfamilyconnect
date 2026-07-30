/**
 * Message delivery.
 *
 * Two modes, chosen automatically:
 *
 * 1. HANDOFF (default, and the design we actually argue for)
 *    The server builds a deep link and the patient's own WhatsApp, Messages or
 *    mail app opens with the message and secure link already composed. They
 *    press send. The relative receives it from someone they know, not from an
 *    unknown government number — which is the single biggest factor in whether
 *    a cascade message gets opened. It also means no genetic-adjacent content
 *    ever passes through a third-party gateway, which keeps the PDPA position
 *    simple.
 *
 * 2. SERVER-SENT (optional)
 *    If credentials are configured, the server dispatches directly:
 *      RESEND_API_KEY                        -> email via Resend
 *      TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM
 *                                            -> SMS and WhatsApp via Twilio
 *    Nothing else in the application changes; sendMessage() reports which mode
 *    was used and the invitation records it.
 */

/** Singapore numbers: strip spaces and add +65 when the country code is absent. */
export function normalisePhone(raw) {
  if (!raw) return null;
  let d = String(raw).replace(/[^\d+]/g, '');
  if (d.startsWith('+')) return d.slice(1);
  if (d.startsWith('65') && d.length === 10) return d;
  if (d.length === 8) return `65${d}`;
  return d;
}

export function buildDeepLink({ channel, phone, email, body, url, senderName }) {
  const full = url ? `${body}\n\n${url}` : body;
  const enc = encodeURIComponent(full);

  if (channel === 'whatsapp') {
    const p = normalisePhone(phone);
    // wa.me works on phone and desktop; without a number it opens the chooser.
    return p ? `https://wa.me/${p}?text=${enc}` : `https://wa.me/?text=${enc}`;
  }

  if (channel === 'sms') {
    const p = phone ? normalisePhone(phone) : '';
    // iOS wants &body=, Android wants ?body= — "?&body=" satisfies both.
    return `sms:${p ? `+${p}` : ''}?&body=${enc}`;
  }

  const subject = encodeURIComponent(
    senderName ? `${senderName} has shared important health information with you`
               : 'Important family health information');
  return `mailto:${email || ''}?subject=${subject}&body=${enc}`;
}

/* ------------------------------------------------------------ providers -- */

async function sendEmailViaResend({ to, subject, text }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || 'FH Family Connect <onboarding@resend.dev>',
      to: [to], subject, text,
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return { provider: 'resend', id: data.id };
}

async function sendViaTwilio({ to, body, whatsapp }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const from = process.env.TWILIO_FROM;
  const prefix = whatsapp ? 'whatsapp:' : '';
  const form = new URLSearchParams({
    To: `${prefix}+${normalisePhone(to)}`,
    From: `${prefix}${from}`,
    Body: body,
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form,
  });
  if (!res.ok) throw new Error(`Twilio responded ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return { provider: 'twilio', id: data.sid };
}

export function providerStatus() {
  return {
    email: !!process.env.RESEND_API_KEY,
    sms: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM),
    whatsapp: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM),
  };
}

/**
 * Dispatch if credentials exist, otherwise return a deep link for the patient
 * to send from their own app. Never throws — a delivery failure must not lose
 * the invitation record.
 */
export async function sendMessage({ channel, phone, email, body, url, senderName }) {
  const deepLink = buildDeepLink({ channel, phone, email, body, url, senderName });
  const available = providerStatus();
  const text = url ? `${body}\n\n${url}` : body;

  if (!available[channel]) {
    return { mode: 'handoff', deep_link: deepLink, sent: false };
  }

  try {
    const result = channel === 'email'
      ? await sendEmailViaResend({
          to: email,
          subject: senderName
            ? `${senderName} has shared important health information with you`
            : 'Important family health information',
          text,
        })
      : await sendViaTwilio({ to: phone, body: text, whatsapp: channel === 'whatsapp' });

    return { mode: 'server', sent: true, deep_link: deepLink, ...result };
  } catch (err) {
    console.error('[delivery]', channel, err.message);
    return { mode: 'handoff', deep_link: deepLink, sent: false, error: err.message };
  }
}
