'use strict';

const crypto = require('crypto');

const CSRF_COOKIE_NAME = 'csrf_token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function issueCsrfToken(req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  const isSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';

  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 1000,
  });

  return res.status(200).json({ csrfToken: token });
}

function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.path.startsWith('/api/webhooks/n8n/')) return next();
  if (req.path === '/api/publico/chat') return next();

  const cookieToken = req.cookies && req.cookies[CSRF_COOKIE_NAME];
  const headerToken = req.get('X-CSRF-Token');

  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return res.status(403).json({ error: 'Token CSRF inválido o ausente' });
  }

  const match = crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken));
  if (!match) {
    return res.status(403).json({ error: 'Token CSRF inválido' });
  }

  return next();
}

module.exports = { issueCsrfToken, verifyCsrfToken };
