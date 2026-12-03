'use strict';

const assert = require('node:assert/strict');
const {
  listarAgentes,
  ejecutarAgente,
  normalizarTexto,
  tokenizarConsulta,
  puntuarChunksDocumento,
} = require('../services/agenteIaService');
const { enmascararIban, eliminarContactoPii } = require('../utils/piiSanitizer');

test('el catálogo expone los 8 agentes numerados AG-01 a AG-08', () => {
  const agentes = listarAgentes();
  assert.equal(agentes.length, 8);
  assert.deepEqual(
    agentes.map((agente) => agente.numero),
    [1, 2, 3, 4, 5, 6, 7, 8]
  );
  assert.ok(
    agentes.every(
      (agente) =>
        agente.codigo &&
        agente.nombre &&
        agente.proposito &&
        Array.isArray(agente.roles_permitidos) &&
        agente.roles_permitidos.length > 0
    )
  );
});

test('ejecutarAgente bloquea roles no autorizados con ROL_NO_AUTORIZADO', async () => {
  await assert.rejects(
    () =>
      ejecutarAgente({
        numero: 3,
        id_empresa: 1,
        id_usuario: 1,
        roles: ['Cliente'],
      }),
    (err) => err.code === 'ROL_NO_AUTORIZADO'
  );
});

test('piiSanitizer enmascara IBAN y elimina teléfonos/correos', () => {
  const iban = enmascararIban('Cuenta CR05015202001026284066');
  assert.equal(iban.includes('015202001026284066'), false);
  assert.equal(iban.includes('[IBAN_ENMASCARADO]'), true);

  const pii = eliminarContactoPii('Correo: ana@empresa.cr Tel: 8888-1234 Cédula 1-1234-5678');
  assert.equal(pii.includes('ana@empresa.cr'), false);
  assert.equal(pii.includes('8888-1234'), false);
  assert.equal(pii.includes('1-1234-5678'), false);
});

test('RAG tokeniza sin tildes ni stopwords y puntúa el chunk más relevante', () => {
  assert.equal(normalizarTexto('Gestión Económica'), 'gestion economica');
  const tokens = tokenizarConsulta('Cuál es la política de márgenes para importación');
  assert.ok(tokens.includes('politica'));
  assert.ok(tokens.includes('margenes'));
  assert.ok(tokens.includes('importacion'));
  assert.equal(tokens.includes('para'), false);

  const doc = {
    titulo: 'Política de Márgenes y CABYS',
    categoria_doc: 'Finanzas',
    contenido_texto:
      'Sección 1: Horarios generales de bodega.\n\nSección 2: Toda importación debe mantener un margen mínimo de 18% según política vigente.',
  };
  const { score, fragmento } = puntuarChunksDocumento(doc, tokens);
  assert.ok(score > 0);
  assert.ok(fragmento.includes('margen mínimo de 18%'));
});
