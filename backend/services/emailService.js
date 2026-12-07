'use strict';

const axios = require('axios');

const RESEND_URL = 'https://api.resend.com/emails';
const EMAIL_TIMEOUT_MS = 10000;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function construirMensaje({ nombre, resetUrl, expiresMinutes }) {
  const nombreSeguro = escapeHtml(nombre || 'usuario');
  const urlSeguro = escapeHtml(resetUrl);

  const texto = [
    `Hola ${nombre || 'usuario'},`,
    '',
    'Recibimos una solicitud para restablecer la contraseña de tu cuenta en MargenVivo.',
    `Abre este enlace para crear una nueva contraseña (vence en ${expiresMinutes} minutos):`,
    resetUrl,
    '',
    'Si no solicitaste este cambio, ignora este mensaje. Tu contraseña actual seguirá funcionando.',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F172A">
      <h1 style="font-size:20px;margin:0 0 12px">Restablece tu contraseña</h1>
      <p>Hola ${nombreSeguro},</p>
      <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en <strong>MargenVivo</strong>.</p>
      <p style="margin:24px 0">
        <a href="${urlSeguro}" style="background:#1D4ED8;color:#FFFFFF;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">
          Crear nueva contraseña
        </a>
      </p>
      <p style="font-size:13px;color:#475569">El enlace vence en ${expiresMinutes} minutos y solo puede usarse una vez.</p>
      <p style="font-size:13px;color:#475569">Si no solicitaste este cambio, ignora este mensaje. Tu contraseña actual seguirá funcionando.</p>
      <p style="font-size:12px;color:#94A3B8">MargenVivo · Costa Rica · Ley N.º 8968</p>
    </div>
  `;

  return { texto, html };
}

async function sendPasswordResetEmail({ to, nombre, resetUrl, expiresMinutes }) {
  const { texto, html } = construirMensaje({ nombre, resetUrl, expiresMinutes });
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[email:dev] Enlace de recuperación para ${to}: ${resetUrl}`);
      return { proveedor: 'consola-dev' };
    }
    const err = new Error('Proveedor de correo no configurado');
    err.code = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  try {
    await axios.post(
      RESEND_URL,
      {
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: [to],
        subject: 'Restablece tu contraseña de MargenVivo',
        html,
        text: texto,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: EMAIL_TIMEOUT_MS,
      }
    );
    return { proveedor: 'resend' };
  } catch (error) {
    const err = new Error('No se pudo enviar el correo de recuperación');
    err.code = 'EMAIL_SEND_FAILED';
    err.status = error.response?.status;
    throw err;
  }
}

async function sendFacturaBorradorEmail({ to, numeroFactura, emisor, total, idBorrador }) {
  const apiKey = process.env.RESEND_API_KEY;
  const numeroSeguro = escapeHtml(numeroFactura || 'sin número');
  const emisorSeguro = escapeHtml(emisor || 'emisor por confirmar');
  const totalSeguro = escapeHtml(String(total ?? 0));

  const texto = [
    'Se creó un borrador de compra/gasto a partir de una factura recibida por correo.',
    `Factura: ${numeroFactura || 'sin número'}`,
    `Emisor: ${emisor || 'emisor por confirmar'}`,
    `Total: ${total ?? 0}`,
    `Borrador ID: ${idBorrador}`,
    'Revise y confirme el registro en MargenVivo antes de contabilizarlo.',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F172A">
      <h1 style="font-size:20px;margin:0 0 12px">Factura pendiente de revisión</h1>
      <p>Se creó un borrador de compra/gasto con la información extraída automáticamente.</p>
      <p><strong>Factura:</strong> ${numeroSeguro}<br><strong>Emisor:</strong> ${emisorSeguro}<br><strong>Total:</strong> ${totalSeguro}</p>
      <p>Revise y confirme el registro en MargenVivo antes de contabilizarlo.</p>
      <p style="font-size:12px;color:#94A3B8">MargenVivo · Costa Rica · Ley N.º 8968</p>
    </div>
  `;

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[email:dev] Borrador de factura ${idBorrador} notificado a ${to}`);
      return { proveedor: 'consola-dev' };
    }
    const err = new Error('Proveedor de correo no configurado');
    err.code = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  try {
    await axios.post(
      RESEND_URL,
      {
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: [to],
        subject: `MargenVivo - factura ${numeroFactura || 'pendiente'} requiere revisión`,
        html,
        text: texto,
      },
      {
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        timeout: EMAIL_TIMEOUT_MS,
      }
    );
    return { proveedor: 'resend' };
  } catch (error) {
    const err = new Error('No se pudo enviar la notificación de factura');
    err.code = 'EMAIL_SEND_FAILED';
    err.status = error.response?.status;
    throw err;
  }
}

async function sendReporteEjecutivoEmail({ to, fecha, tipoCambio, diagnostico }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fechaSegura = escapeHtml(fecha || '');
  const compraSegura = escapeHtml(String(tipoCambio?.tipo_cambio_compra ?? 'N/D'));
  const ventaSegura = escapeHtml(String(tipoCambio?.tipo_cambio_venta ?? 'N/D'));
  const diagnosticoSeguro = escapeHtml(diagnostico || 'Sin diagnóstico disponible');

  const texto = [
    `Resumen ejecutivo MargenVivo - ${fecha}`,
    `Tipo de cambio BCCR: compra ${tipoCambio?.tipo_cambio_compra ?? 'N/D'} / venta ${tipoCambio?.tipo_cambio_venta ?? 'N/D'} (${tipoCambio?.fuente || 'N/D'})`,
    '',
    diagnostico || 'Sin diagnóstico disponible',
    '',
    'Generado automáticamente por WF-02.',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;color:#0F172A">
      <h1 style="font-size:20px;margin:0 0 12px">Resumen ejecutivo MargenVivo</h1>
      <p>Fecha: ${fechaSegura}</p>
      <p><strong>Tipo de cambio BCCR:</strong> compra ${compraSegura} / venta ${ventaSegura} (${escapeHtml(tipoCambio?.fuente || 'N/D')})</p>
      <pre style="white-space:pre-wrap;font-family:inherit;background:#F8FAFC;padding:16px;border-radius:8px">${diagnosticoSeguro}</pre>
      <p style="font-size:12px;color:#94A3B8">Generado automáticamente por WF-02 · Ley N.º 8968</p>
    </div>
  `;

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[email:dev] Resumen ejecutivo ${fecha} enviado a ${to}`);
      return { proveedor: 'consola-dev' };
    }
    const err = new Error('Proveedor de correo no configurado');
    err.code = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  try {
    await axios.post(
      RESEND_URL,
      {
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: [to],
        subject: `MargenVivo - resumen ejecutivo ${fecha}`,
        html,
        text: texto,
      },
      {
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        timeout: EMAIL_TIMEOUT_MS,
      }
    );
    return { proveedor: 'resend' };
  } catch (error) {
    const err = new Error('No se pudo enviar el resumen ejecutivo');
    err.code = 'EMAIL_SEND_FAILED';
    err.status = error.response?.status;
    throw err;
  }
}

async function sendConstanciaGobernanzaEmail({ to, tipo, idReferencia, fecha }) {
  const apiKey = process.env.RESEND_API_KEY;
  const esBaja = tipo === 'BAJA';
  const titulo = esBaja ? 'Constancia de anonimización de datos' : 'Constancia de consentimiento informado';
  const detalle = esBaja
    ? 'Sus datos personales fueron anonimizados conforme a la Ley N.º 8968. Se conservan únicamente los registros contables y fiscales exigidos por ley.'
    : 'Su aceptación de términos y política de privacidad quedó registrada con evidencia hash SHA-256 conforme a la Ley N.º 8968.';

  const texto = [
    titulo,
    '',
    detalle,
    `Referencia: ${idReferencia}`,
    `Fecha: ${fecha}`,
    '',
    'MargenVivo · Costa Rica',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F172A">
      <h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(titulo)}</h1>
      <p>${escapeHtml(detalle)}</p>
      <p><strong>Referencia:</strong> ${escapeHtml(String(idReferencia))}<br><strong>Fecha:</strong> ${escapeHtml(String(fecha))}</p>
      <p style="font-size:12px;color:#94A3B8">MargenVivo · Costa Rica · Ley N.º 8968</p>
    </div>
  `;

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[email:dev] Constancia ${tipo} ${idReferencia} enviada a ${to}`);
      return { proveedor: 'consola-dev' };
    }
    const err = new Error('Proveedor de correo no configurado');
    err.code = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  try {
    await axios.post(
      RESEND_URL,
      {
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: [to],
        subject: `MargenVivo - ${titulo}`,
        html,
        text: texto,
      },
      {
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        timeout: EMAIL_TIMEOUT_MS,
      }
    );
    return { proveedor: 'resend' };
  } catch (error) {
    const err = new Error('No se pudo enviar la constancia de gobernanza');
    err.code = 'EMAIL_SEND_FAILED';
    err.status = error.response?.status;
    throw err;
  }
}

module.exports = {
  sendPasswordResetEmail,
  sendFacturaBorradorEmail,
  sendReporteEjecutivoEmail,
  sendConstanciaGobernanzaEmail,
};
