import crypto from 'crypto';

// Sessões temporárias assinadas via HMAC (TTL de 4 horas)
// Fail-closed: exige ADMIN_TOKEN e SESSION_SECRET configurados nas Environment Variables da Vercel
function getSecretSalt() {
  return (process.env.SESSION_SECRET || '').trim();
}

function getExpectedAdminPassword() {
  return (process.env.ADMIN_TOKEN || '').trim();
}

function isAuthConfigured() {
  return Boolean(getSecretSalt() && getExpectedAdminPassword());
}

// Origens autorizadas (CORS restrito ao domínio oficial + desenvolvimento local)
const ALLOWED_ORIGINS = new Set([
  'https://www.domduarteatelier.com.br',
  'https://domduarteatelier.com.br',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
]);

export function applySecureCors(req, res, methods = 'GET, POST, OPTIONS') {
  const origin = req.headers?.origin || '';
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://www.domduarteatelier.com.br');
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Session-Token');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
}

export function extractSessionToken(req) {
  const authHeader = req.headers?.['authorization'] || '';
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
  const headerToken = req.headers?.['x-session-token'] || '';
  return (bearer || headerToken || '').toString().trim();
}

function safeCompareStrings(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Rate limit leve em memória por instância contra força bruta (8 falhas / 15 min)
const LOGIN_ATTEMPTS = new Map();
const MAX_FAILED_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const entry = LOGIN_ATTEMPTS.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    LOGIN_ATTEMPTS.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function registerFailedAttempt(ip) {
  const now = Date.now();
  const entry = LOGIN_ATTEMPTS.get(ip);
  if (!entry || now > entry.resetAt) {
    LOGIN_ATTEMPTS.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function generateSessionToken() {
  const secretSalt = getSecretSalt();
  if (!secretSalt) {
    throw new Error('SESSION_SECRET não configurado no servidor.');
  }
  const timestamp = Date.now();
  const payload = `admin:${timestamp}`;
  const hmac = crypto.createHmac('sha256', secretSalt).update(payload).digest('hex');
  return Buffer.from(`${payload}:${hmac}`).toString('base64');
}

export function verifySessionToken(token) {
  const secretSalt = getSecretSalt();
  if (!secretSalt || !token || typeof token !== 'string') return false;
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf8');
    // Rejeita tokens com caracteres extras/adulterados ignorados pelo decoder base64
    if (Buffer.from(decoded, 'utf8').toString('base64') !== token) return false;
    const parts = decoded.split(':');
    if (parts.length !== 3) return false;
    const [user, timestampStr, signature] = parts;
    if (user !== 'admin') return false;
    const timestamp = parseInt(timestampStr, 10);
    if (!Number.isFinite(timestamp) || String(timestamp) !== timestampStr) return false;

    // Valida expiração (4 horas = 14.400.000 ms)
    const MAX_AGE_MS = 4 * 60 * 60 * 1000;
    if (Date.now() - timestamp > MAX_AGE_MS || timestamp > Date.now() + 60000) {
      return false;
    }

    const expectedPayload = `${user}:${timestampStr}`;
    const expectedSig = crypto.createHmac('sha256', secretSalt).update(expectedPayload).digest('hex');
    if (signature.length !== expectedSig.length) return false;

    // Comparação de tempo constante contra timing attacks
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
  } catch (err) {
    return false;
  }
}

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    // Validação de sessão existente
    const token = extractSessionToken(req);
    const isValid = verifySessionToken(token);
    return res.status(200).json({
      authenticated: isValid
    });
  }

  if (req.method === 'POST') {
    const { password, action } = req.body || {};

    if (action === 'logout') {
      return res.status(200).json({ success: true, message: 'Sessão encerrada com sucesso.' });
    }

    if (!isAuthConfigured()) {
      return res.status(503).json({
        error: 'Autenticação administrativa não configurada no servidor (defina ADMIN_TOKEN e SESSION_SECRET na Vercel).'
      });
    }

    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      return res.status(429).json({ error: 'Muitas tentativas incorretas. Aguarde alguns minutos e tente novamente.' });
    }

    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Senha administrativa obrigatória.' });
    }

    if (!safeCompareStrings(password.trim(), getExpectedAdminPassword())) {
      registerFailedAttempt(clientIp);
      await new Promise(resolve => setTimeout(resolve, 350));
      return res.status(401).json({ error: 'Senha administrativa incorreta.' });
    }

    LOGIN_ATTEMPTS.delete(clientIp);
    const sessionToken = generateSessionToken();
    return res.status(200).json({
      success: true,
      token: sessionToken,
      expiresIn: 14400 // 4 horas
    });
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
