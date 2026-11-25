import crypto from 'crypto';

// Sessões temporárias em memória com TTL de 4 horas
// No ambiente serverless, tokens assinados via HMAC garantem validação sem estado caso instâncias reiniciem
const SECRET_SALT = process.env.SESSION_SECRET || 'domduarte-atelier-session-salt-2026';
const EXPECTED_ADMIN_PASSWORD = process.env.ADMIN_TOKEN || 'domduarte2026';

export function generateSessionToken() {
  const timestamp = Date.now();
  const payload = `admin:${timestamp}`;
  const hmac = crypto.createHmac('sha256', SECRET_SALT).update(payload).digest('hex');
  return Buffer.from(`${payload}:${hmac}`).toString('base64');
}

export function verifySessionToken(token) {
  if (!token) return false;
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf8');
    const parts = decoded.split(':');
    if (parts.length !== 3) return false;
    const [user, timestampStr, signature] = parts;
    const timestamp = parseInt(timestampStr, 10);

    // Valida expiração (4 horas = 14.400.000 ms)
    const MAX_AGE_MS = 4 * 60 * 60 * 1000;
    if (Date.now() - timestamp > MAX_AGE_MS) {
      return false;
    }

    const expectedPayload = `${user}:${timestampStr}`;
    const expectedSig = crypto.createHmac('sha256', SECRET_SALT).update(expectedPayload).digest('hex');
    
    // Comparação de tempo constante contra timing attacks
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
  } catch (err) {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Session-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    // Validação de sessão existente
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim() || req.headers['x-session-token'] || '';
    const isValid = verifySessionToken(token);
    return res.status(200).json({ authenticated: isValid });
  }

  if (req.method === 'POST') {
    const { password, action } = req.body || {};

    if (action === 'logout') {
      return res.status(200).json({ success: true, message: 'Sessão encerrada com sucesso.' });
    }

    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Senha administrativa obrigatória.' });
    }

    if (password.trim() !== EXPECTED_ADMIN_PASSWORD) {
      return res.status(401).json({ error: 'Senha administrativa incorreta.' });
    }

    const sessionToken = generateSessionToken();
    return res.status(200).json({
      success: true,
      token: sessionToken,
      expiresIn: 14400 // 4 horas
    });
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
