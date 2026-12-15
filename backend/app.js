'use strict';

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const sequelize = require('./config/database');
const { validarEntornoProduccion } = require('./config/validarEntorno');
const {
  helmetMiddleware,
  corsMiddleware,
  hppMiddleware,
  globalRateLimiter,
} = require('./middlewares/securityMiddleware');
const { verifyCsrfToken } = require('./middlewares/csrfMiddleware');
const { getJwtSecret } = require('./middlewares/authMiddleware');

getJwtSecret();

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY || false);

app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(globalRateLimiter);
app.use(cookieParser());
app.use('/api/agentes-ia/ag01', express.json({ limit: '5mb' }));
app.use(
  express.json({
    limit: '100kb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(hppMiddleware);
app.use(verifyCsrfToken);
// Respuestas de la API (datos financieros, PII y sesión) nunca se cachean en navegador ni proxies.
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Landing pública modular (Frontend/public/landing) disponible en /landing
const landingDir = path.join(__dirname, '..', 'Frontend', 'public', 'landing');
app.use(
  '/landing',
  (_req, res, next) => {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
    res.removeHeader('Cross-Origin-Embedder-Policy');
    next();
  },
  express.static(landingDir, {
    extensions: ['html'],
    maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  })
);

// Lote 1: Auth, RBAC, Gobernanza Ley N.º 8968 y BCCR
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/publico', require('./routes/publico.routes'));
app.use('/api/gobernanza', require('./routes/gobernanza.routes'));
app.use('/api/integraciones', require('./routes/integracion.routes'));

// Lote 2: Catálogo, Terceros, Compras, Ventas, Gastos y Alertas
app.use('/api/catalogo', require('./routes/catalogo.routes'));
app.use('/api/terceros', require('./routes/tercero.routes'));
app.use('/api/compras', require('./routes/compra.routes'));
app.use('/api/ventas', require('./routes/venta.routes'));
app.use('/api/gastos', require('./routes/gasto.routes'));
app.use('/api/alertas', require('./routes/alerta.routes'));

// Lote 3 Empresarial: Sucursales, Turnos, Composición, Overrides, RAG y n8n
app.use('/api/sucursales', require('./routes/sucursal.routes'));
app.use('/api/turnos-caja', require('./routes/turnoCaja.routes'));
app.use('/api/composicion-items', require('./routes/composicionItem.routes'));
app.use('/api/overrides-cambiarios', require('./routes/overrideCambiario.routes'));
app.use('/api/documentos-rag', require('./routes/documentoRag.routes'));
app.use('/api/ejecuciones-n8n', require('./routes/ejecucionN8n.routes'));
app.use('/api/webhooks/n8n', require('./routes/n8nWebhook.routes'));
app.use('/api/agentes-ia/ag01', require('./routes/ag01Factura.routes'));
app.use('/api/agentes-ia/ag07', require('./routes/ag07Margenes.routes'));
app.use('/api/agentes-ia', require('./routes/agenteIa.routes'));
app.use('/api/reconocimiento-facial', require('./routes/reconocimientoFacial.routes'));

app.use('/api/usuarios', require('./routes/usuarioRoutes'));
app.use('/api/roles', require('./routes/rolRoutes'));
app.use('/api/usuarios-roles', require('./routes/usuarioRolRoutes'));
app.use('/api/empresas', require('./routes/empresaRoutes'));
app.use('/api/consentimientos', require('./routes/consentimientoLegalRoutes'));
app.use('/api/solicitudes-eliminacion', require('./routes/solicitudEliminacionDatosRoutes'));
app.use('/api/perfil', require('./routes/perfil.routes'));
app.use('/api/solicitudes-registro', require('./routes/solicitudRegistro.routes'));
app.use('/api/bitacora-accesos', require('./routes/bitacoraAuditoriaAccesoRoutes'));
app.use('/api/indicadores-economicos', require('./routes/indicadorEconomicoRoutes'));
app.use('/api/politicas-margen', require('./routes/politicaMargenCabysRoutes'));

app.use('/api/health', require('./routes/health.routes'));
app.use('/api/dashboard', require('./routes/dashboard.routes'));
app.use('/api/reportes', require('./routes/reporte.routes'));
app.use('/api/portal-cliente', require('./routes/portalCliente.routes'));
app.use('/api/publico', require('./routes/publico.routes'));

const frontendDistDir = path.join(__dirname, '..', 'Frontend', 'dist');
const tieneFrontendDist = fs.existsSync(path.join(frontendDistDir, 'index.html'));

if (tieneFrontendDist) {
  app.use(express.static(frontendDistDir));
  app.get(/^(?!\/api(?:\/|$)|\/landing(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).json({ message: 'MargenVivo API segura funcionando correctamente' });
  });
}

app.use((_req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado' });
});

app.use((err, _req, res, _next) => {
  if (err && err.message && err.message.includes('CORS')) {
    return res.status(403).json({ error: 'Origen no permitido' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'JSON malformado' });
  }
  return res.status(500).json({ error: 'Error interno del servidor' });
});

if (require.main === module) {
  try {
    validarEntornoProduccion();
  } catch (err) {
    console.warn(
      `${err.message} El servidor iniciará en modo degradado; las funciones que envían correo responderán 503.`
    );
  }

  sequelize
    .authenticate()
    .then(() => {
      console.log('Conexión a MySQL establecida correctamente.');
      if (process.env.REPORTE_EMPRESAS_AUTO === 'true' || process.env.PROCESOS_AUTOMATICOS_IA === 'true') {
        const { iniciarSchedulerReporteEmpresas } = require('./services/reporteEmpresasScheduler');
        iniciarSchedulerReporteEmpresas();
      }
      const { iniciarSchedulerAnalistaAutonomo } = require('./services/analistaAutonomoScheduler');
      iniciarSchedulerAnalistaAutonomo();
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Servidor seguro corriendo en http://0.0.0.0:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('No se pudo conectar a la base de datos:', err.message);
      process.exit(1);
    });
}

module.exports = app;
