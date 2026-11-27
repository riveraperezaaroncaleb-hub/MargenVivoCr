'use strict';

const crypto = require('crypto');

const CSRF_COOKIE_NAME = 'csrf_token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function issueCsrfToken(req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  const isSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';

  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // El frontend debe leerlo para enviarlo en X-CSRF-Token
    secure: isSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 1000,
  });

  return res.status(200).json({ csrfToken: token });
}

function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  // Si el cliente usa Authorization: Bearer (API sin cookies), no aplica CSRF por cookie
  if (!req.cookies || (!req.cookies.access_token && req.headers.authorization)) {
    return next();
  }

  const cookieToken = req.cookies[CSRF_COOKIE_NAME];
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
