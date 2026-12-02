import crypto from 'crypto';

// Whitelist estrita: Purchase JAMAIS pode ser disparado por rota pública (apenas via api/pedidos.js autenticado pós-pagamento)
const ALLOWED_EVENTS = new Set([
  'PageView',
  'ViewContent',
  'AddToCart',
  'InitiateCheckout',
  'Contact'
]);

function sanitizeToken(val, maxLen = 180) {
  if (!val || typeof val !== 'string') return null;
  const cleaned = val.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || null;
}

function sanitizeSourceUrl(rawUrl) {
  const fallback = 'https://www.domduarteatelier.com.br/';
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.hostname === 'www.domduarteatelier.com.br' ||
      parsed.hostname === 'domduarteatelier.com.br'
    ) {
      return parsed.toString().slice(0, 500);
    }
  } catch (e) {}
  return fallback;
}

function sanitizeCustomData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  if (raw.currency && typeof raw.currency === 'string') {
    out.currency = raw.currency.trim().toUpperCase().slice(0, 3);
  }
  if (raw.value !== undefined && raw.value !== null && !isNaN(Number(raw.value))) {
    const num = Number(raw.value);
    if (num >= 0 && num < 100000) out.value = Number(num.toFixed(2));
  }
  if (raw.content_name && typeof raw.content_name === 'string') {
    out.content_name = raw.content_name.trim().slice(0, 120);
  }
  if (raw.content_category && typeof raw.content_category === 'string') {
    out.content_category = raw.content_category.trim().slice(0, 80);
  }
  if (raw.num_items !== undefined && !isNaN(parseInt(raw.num_items, 10))) {
    out.num_items = Math.max(1, parseInt(raw.num_items, 10));
  }
  if (raw.order_id && typeof raw.order_id === 'string') {
    out.order_id = raw.order_id.trim().slice(0, 60);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Access-Control-Allow-Origin', 'https://www.domduarteatelier.com.br');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  }

  const metaToken = process.env.META_CONVERSIONS_TOKEN || process.env.FB_ACCESS_TOKEN;
  const pixelId = process.env.META_PIXEL_ID || '1182655650987753';
  const testEventCode = process.env.META_TEST_EVENT_CODE;

  if (!metaToken) {
    return res.status(200).json({ success: false, skipped: true, reason: 'META_CONVERSIONS_TOKEN ausente' });
  }

  // Suporta tanto JSON padrão quanto text/plain enviado por navigator.sendBeacon
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      return res.status(400).json({ success: false, error: 'JSON inválido.' });
    }
  }
  body = body || {};

  const eventName = sanitizeToken(body.event_name, 40);
  if (!eventName || !ALLOWED_EVENTS.has(eventName)) {
    return res.status(403).json({
      success: false,
      error: 'Evento não permitido nesta rota.'
    });
  }

  const eventId = sanitizeToken(body.event_id, 120) ||
    `srv_${eventName.toLowerCase()}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  const clientIp = getClientIp(req);
  const clientUa = sanitizeToken(req.headers['user-agent'], 300);
  const fbp = sanitizeToken(body.fbp, 120);
  const fbc = sanitizeToken(body.fbc, 220);

  const userData = {
    country: [crypto.createHash('sha256').update('br').digest('hex')]
  };
  if (clientIp) userData.client_ip_address = clientIp;
  if (clientUa) userData.client_user_agent = clientUa;
  if (fbp && fbp.startsWith('fb.')) userData.fbp = fbp;
  if (fbc && fbc.startsWith('fb.')) userData.fbc = fbc;

  const customData = sanitizeCustomData(body.custom_data);

  const eventData = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: 'website',
    event_source_url: sanitizeSourceUrl(body.event_source_url || req.headers.referer),
    user_data: userData,
    ...(customData ? { custom_data: customData } : {})
  };

  const payload = { data: [eventData] };
  if (testEventCode) payload.test_event_code = testEventCode;

  try {
    const metaUrl = `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${metaToken}`;
    const metaRes = await fetch(metaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const metaJson = await metaRes.json();

    if (metaRes.ok && metaJson.events_received > 0) {
      return res.status(200).json({
        success: true,
        event_name: eventName,
        event_id: eventId,
        events_received: metaJson.events_received
      });
    }

    return res.status(502).json({
      success: false,
      event_name: eventName,
      error: metaJson?.error?.message || 'Erro retornado pela Meta Graph API'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
}
