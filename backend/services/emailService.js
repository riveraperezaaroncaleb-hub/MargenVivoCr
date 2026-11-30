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

module.exports = { sendPasswordResetEmail };
