'use strict';

const helmet = require('helmet');
const cors = require('cors');
const hpp = require('hpp');
const rateLimit = require('express-rate-limit');

const allowedOrigins = Array.from(
  new Set(
    [
      process.env.CORS_ORIGINS,
      process.env.CORS_ORIGIN,
      process.env.FRONTEND_URL,
      process.env.API_BASE_URL,
      process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : null,
      ...(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || process.env.FRONTEND_URL
        ? []
        : ['http://localhost:5173']),
    ]
      .filter(Boolean)
      .flatMap((valor) => valor.split(','))
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean)
  )
);

const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: [
        "'self'",
        'https://translate.googleapis.com',
        'https://api.mymemory.translated.net',
        ...allowedOrigins,
      ],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'same-origin' },
  frameguard: { action: 'deny' },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  referrerPolicy: { policy: 'no-referrer' },
});

const corsMiddleware = cors({
  origin(origin, callback) {
    // Permitir herramientas server-to-server sin Origin solo en desarrollo o orígenes en allowlist
    if (!origin) {
      return callback(null, process.env.NODE_ENV !== 'production');
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origen no permitido por política CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-N8N-Signature'],
});

const hppMiddleware = hpp();

function enteroPositivo(nombre, defecto) {
  const valor = Number(process.env[nombre]);
  return Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) : defecto;
}

const ventanaRateLimitMs = enteroPositivo('RATE_LIMIT_WINDOW_MIN', 15) * 60 * 1000;
const maximoGlobal = enteroPositivo('GLOBAL_RATE_LIMIT_MAX', 500);
const maximoAuth = enteroPositivo('AUTH_RATE_LIMIT_MAX', 20);

const globalRateLimiter = rateLimit({
  windowMs: ventanaRateLimitMs,
  max: maximoGlobal,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Intente nuevamente más tarde.' },
});

const authRateLimiter = rateLimit({
  windowMs: ventanaRateLimitMs,
  max: maximoAuth,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de autenticación fallidos. Espere unos minutos.' },
});

const haciendaRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas consultas fiscales. Intente nuevamente más tarde.' },
});

module.exports = {
  helmetMiddleware,
  corsMiddleware,
  hppMiddleware,
  globalRateLimiter,
  authRateLimiter,
  haciendaRateLimiter,
};
