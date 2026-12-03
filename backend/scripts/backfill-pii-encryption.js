'use strict';

require('dotenv').config();
const {
  sequelize,
  Usuario,
  Empresa,
  Tercero,
  SolicitudRegistroCuenta,
  PerfilFacial,
} = require('../models');

function reescribir(instancia, campos) {
  for (const campo of campos) {
    const valor = instancia[campo];
    if (valor === null || valor === undefined || valor === '') continue;
    instancia.set(campo, valor);
  }
}

async function main() {
  try {
    await sequelize.authenticate();

    const usuarios = await Usuario.findAll();
    for (const usuario of usuarios) {
      reescribir(usuario, ['nombre_completo', 'correo', 'identificacion', 'departamento_area']);
      await usuario.save();
    }
    console.log(`Usuarios cifrados: ${usuarios.length}`);

    const empresas = await Empresa.findAll();
    for (const empresa of empresas) {
      reescribir(empresa, ['cedula_juridica', 'razon_social', 'nombre_comercial', 'rubro_negocio']);
      await empresa.save();
    }
    console.log(`Empresas cifradas: ${empresas.length}`);

    const terceros = await Tercero.findAll();
    for (const tercero of terceros) {
      reescribir(tercero, [
        'identificacion',
        'nombre_legal',
        'actividad_hacienda',
        'estado_tributario',
        'correo',
        'telefono',
      ]);
      await tercero.save();
    }
    console.log(`Terceros cifrados: ${terceros.length}`);

    const solicitudes = await SolicitudRegistroCuenta.findAll();
    for (const solicitud of solicitudes) {
      reescribir(solicitud, [
        'nombre_completo',
        'correo',
        'identificacion',
        'departamento_area',
        'motivo_rechazo',
      ]);
      await solicitud.save();
    }
    console.log(`Solicitudes cifradas: ${solicitudes.length}`);

    const perfiles = await PerfilFacial.findAll();
    for (const perfil of perfiles) {
      reescribir(perfil, ['nombre', 'descriptor']);
      await perfil.save();
    }
    console.log(`Perfiles faciales cifrados: ${perfiles.length}`);

    console.log('Backfill de cifrado PII completado.');
  } finally {
    await sequelize.close();
  }
}

main().catch((err) => {
  console.error('Error en backfill de cifrado PII:', err.message);
  process.exit(1);
});
