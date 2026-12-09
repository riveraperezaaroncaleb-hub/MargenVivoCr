'use strict';

const { Op } = require('sequelize');
const { obtenerTipoCambioHoy } = require('./bccrService');
const {
  Empresa,
  ItemCatalogo,
  DetalleVenta,
  Venta,
  GastoOperativo,
  CategoriaOperativa,
} = require('../models');

const DIAS_PROMEDIO_CONSUMO = 30;
const UMBRAL_MARGEN_CRITICO = 5;
const RANGO_RIESGO = { OK: 0, ADVERTENCIA: 1, CRITICO: 2 };
const TIPOS_OPERACION = new Set(['COMPRA', 'VENTA', 'AJUSTE_PRECIO', 'GASTO']);

const RECOMENDACIONES = {
  COMPRA: {
    OK: 'La compra mantiene el margen y la cobertura dentro de los parámetros. Puede registrar la operación.',
    ADVERTENCIA:
      'Revise el precio de venta o negocie el costo de compra antes de confirmar; el margen se acerca al umbral.',
    CRITICO:
      'No confirme la compra sin ajustar el costo o el precio: el margen o la cobertura quedaría en zona crítica.',
  },
  VENTA: {
    OK: 'La venta mantiene el margen y la cobertura dentro de los parámetros. Puede registrar la operación.',
    ADVERTENCIA:
      'Reduzca el descuento o aumente el precio de venta antes de confirmar; el margen quedaría bajo el umbral.',
    CRITICO: 'No registre la venta en estas condiciones: el margen quedaría por debajo del mínimo aceptable.',
  },
  AJUSTE_PRECIO: {
    OK: 'El nuevo precio mantiene el margen dentro de los parámetros. Puede aplicar el ajuste.',
    ADVERTENCIA: 'El nuevo precio deja el margen bajo el umbral; ajuste el precio o revise el costo antes de aplicarlo.',
    CRITICO: 'El nuevo precio genera un margen crítico; no aplique el ajuste sin revisar el costo y la política de precios.',
  },
  GASTO: {
    OK: 'El gasto se mantiene dentro del presupuesto y del margen de desviación de la categoría.',
    ADVERTENCIA: 'El gasto supera el presupuesto mensual de la categoría; valore diferirlo o recategorizarlo.',
    CRITICO: 'El gasto excede el límite de desviación permitido; no lo confirme sin autorización.',
  },
};

function errorValidacion(mensaje, code = 'DATOS_INVALIDOS') {
  const error = new Error(mensaje);
  error.code = code;
  error.status = 400;
  return error;
}

function redondear(valor, decimales = 2) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return 0;
  const factor = 10 ** decimales;
  return Math.round((numero + Number.EPSILON) * factor) / factor;
}

function enteroPositivo(valor, campo) {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) {
    throw errorValidacion(`El campo ${campo} debe ser un entero mayor que cero.`);
  }
  return numero;
}

function numeroPositivo(valor, campo) {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) {
    throw errorValidacion(`El campo ${campo} debe ser un número mayor que cero.`);
  }
  return numero;
}

function porcentaje(valor, campo) {
  const numero = Number(valor ?? 0);
  if (!Number.isFinite(numero) || numero < 0 || numero > 100) {
    throw errorValidacion(`El campo ${campo} debe estar entre 0 y 100.`);
  }
  return numero;
}

function normalizarMoneda(valor) {
  const moneda = String(valor || 'CRC').trim().toUpperCase();
  if (moneda !== 'CRC' && moneda !== 'USD') {
    throw errorValidacion('La moneda debe ser CRC o USD.');
  }
  return moneda;
}

function normalizarTipoOperacion(valor) {
  const tipo = String(valor || '').trim().toUpperCase().replace(/\s+/g, '_');
  const normalizado =
    tipo === 'PRECIO' || tipo === 'AJUSTE_DE_PRECIO' ? 'AJUSTE_PRECIO' : tipo;
  if (!TIPOS_OPERACION.has(normalizado)) {
    throw errorValidacion(
      'El tipo_operacion debe ser COMPRA, VENTA, AJUSTE_PRECIO o GASTO.',
      'TIPO_OPERACION_INVALIDO'
    );
  }
  return normalizado;
}

function calcularMargen(precioVenta, cpp) {
  const precio = Number(precioVenta);
  const costo = Number(cpp);
  const margenUnitario = precio - costo;
  const margenPct = precio > 0 ? (margenUnitario / precio) * 100 : 0;
  return {
    margen_unitario: redondear(margenUnitario),
    margen_pct: redondear(margenPct),
  };
}

function calcularDiasCobertura(stock, consumoDiario) {
  if (!Number.isFinite(consumoDiario) || consumoDiario <= 0) return null;
  return Math.floor(Math.max(0, Number(stock)) / consumoDiario);
}

function peorNivel(niveles) {
  return niveles.reduce((peor, nivel) => (RANGO_RIESGO[nivel] > RANGO_RIESGO[peor] ? nivel : peor), 'OK');
}

function evaluarNivelRiesgo({ margenPct, diasCobertura, umbralMargen, diasMinimos }) {
  if (Number.isFinite(margenPct) && margenPct < UMBRAL_MARGEN_CRITICO) return 'CRITICO';
  if (diasCobertura !== null && diasCobertura <= 2) return 'CRITICO';
  if (Number.isFinite(margenPct) && margenPct < umbralMargen) return 'ADVERTENCIA';
  if (diasCobertura !== null && diasCobertura < diasMinimos) return 'ADVERTENCIA';
  return 'OK';
}

function evaluarAlertaMargen({ nombre, margenPct, umbralMargen, impacto }) {
  if (!Number.isFinite(margenPct) || margenPct >= umbralMargen) return null;
  return {
    tipo: 'MARGEN',
    severidad: margenPct < UMBRAL_MARGEN_CRITICO ? 'CRITICA' : 'ALTA',
    mensaje: `Margen simulado de ${margenPct.toFixed(2)}% en ${nombre}, por debajo del umbral de ${umbralMargen}%.`,
    impacto_economico_estimado: redondear(Math.max(0, Number(impacto) || 0)),
  };
}

function debeAlertarRunwayPreventivo(diasCobertura, tiempoEntregaDias) {
  const cobertura = Number(diasCobertura);
  const leadTime = Number(tiempoEntregaDias);
  if (!Number.isFinite(cobertura) || !Number.isFinite(leadTime) || leadTime <= 0) return false;
  return cobertura < leadTime;
}

function evaluarAlertaRunway({ nombre, diasCobertura, diasMinimos, tiempoEntregaDias = 0 }) {
  const umbral = Math.max(Number(diasMinimos) || 0, Number(tiempoEntregaDias) || 0);
  if (diasCobertura === null || diasCobertura >= umbral) return null;
  const porLeadTime = debeAlertarRunwayPreventivo(diasCobertura, tiempoEntregaDias);
  return {
    tipo: 'RUNWAY',
    severidad: diasCobertura <= 2 ? 'CRITICA' : 'ALTA',
    mensaje: porLeadTime
      ? `Cobertura simulada de ${diasCobertura} días para ${nombre}, menor que el tiempo de entrega del proveedor (${tiempoEntregaDias} días).`
      : `Cobertura simulada de ${diasCobertura} días para ${nombre}, por debajo del mínimo de ${diasMinimos} días.`,
    impacto_economico_estimado: 0,
  };
}

function construirComparacion({ item, actual, simulado, alertas }) {
  return {
    id_item: item.id_item,
    nombre: item.nombre,
    sku: item.sku,
    actual,
    simulado,
    delta: {
      stock: redondear(simulado.stock - actual.stock, 4),
      cpp: redondear(simulado.cpp - actual.cpp, 4),
      precio_venta: redondear(simulado.precio_venta - actual.precio_venta, 4),
      margen_unitario: redondear(simulado.margen_unitario - actual.margen_unitario),
      margen_pct: redondear(simulado.margen_pct - actual.margen_pct),
      dias_cobertura:
        actual.dias_cobertura === null || simulado.dias_cobertura === null
          ? null
          : simulado.dias_cobertura - actual.dias_cobertura,
    },
    alertas_potenciales: alertas,
  };
}

async function cargarEmpresa(idEmpresa) {
  const empresa = await Empresa.findByPk(idEmpresa);
  if (!empresa) throw errorValidacion('Empresa no encontrada.', 'EMPRESA_NO_ENCONTRADA');

  const umbral = Number(empresa.umbral_alerta_margen);
  const dias = Number(empresa.dias_cobertura_minima);
  return {
    umbralMargen: Number.isFinite(umbral) ? umbral : 15,
    diasMinimos: Number.isFinite(dias) ? dias : 15,
  };
}

async function buscarItem(idEmpresa, idItem) {
  const item = await ItemCatalogo.findOne({ where: { id_item: idItem, id_empresa: idEmpresa } });
  if (!item) {
    throw errorValidacion(`Ítem ${idItem} no encontrado en la empresa.`, 'ITEM_NO_ENCONTRADO');
  }
  return item;
}

async function resolverTipoCambio({ idEmpresa, moneda, tipoCambio, lado }) {
  if (moneda === 'CRC') {
    return { valor: 1, fuente: 'CRC', lado: 'n/a' };
  }
  if (tipoCambio !== undefined && tipoCambio !== null) {
    return { valor: numeroPositivo(tipoCambio, 'tipo_cambio'), fuente: 'MANUAL', lado };
  }

  const indicador = await obtenerTipoCambioHoy(idEmpresa);
  const campo = lado === 'compra' ? 'tipo_cambio_compra' : 'tipo_cambio_venta';
  const valor = Number(indicador?.[campo]);
  if (!Number.isFinite(valor) || valor <= 0) {
    throw errorValidacion(
      'No hay tipo de cambio BCCR disponible. Ingrese el tipo de cambio manualmente.',
      'TIPO_CAMBIO_NO_DISPONIBLE'
    );
  }
  return { valor, fuente: indicador.fuente || 'BCCR', lado };
}

async function obtenerConsumoDiarioPromedio(idEmpresa, idItem) {
  const desde = new Date(Date.now() - DIAS_PROMEDIO_CONSUMO * 24 * 60 * 60 * 1000);
  const total = await DetalleVenta.sum('cantidad', {
    where: { id_item: idItem },
    include: [
      {
        model: Venta,
        as: 'venta',
        attributes: [],
        required: true,
        where: { id_empresa: idEmpresa, fecha_venta: { [Op.gte]: desde } },
      },
    ],
  });
  const cantidad = Number(total);
  return Number.isFinite(cantidad) && cantidad > 0 ? cantidad / DIAS_PROMEDIO_CONSUMO : 0;
}

function resolverIdItem(linea) {
  return linea.id_item ?? linea.itemId;
}

function resolverIdCategoria(payload) {
  return payload.id_categoria ?? payload.categoriaId;
}

async function simularCompra(idEmpresa, payload) {
  const empresa = await cargarEmpresa(idEmpresa);
  const moneda = normalizarMoneda(payload.moneda);
  const lineas = Array.isArray(payload.lineas) ? payload.lineas : [];
  if (lineas.length === 0) {
    throw errorValidacion('La compra debe incluir al menos una línea.', 'SIN_LINEAS');
  }

  const tipoCambio = await resolverTipoCambio({
    idEmpresa,
    moneda,
    tipoCambio: payload.tipo_cambio,
    lado: 'venta',
  });

  const comparacion = [];
  const alertas = [];
  const niveles = [];

  for (const linea of lineas) {
    const idItem = enteroPositivo(resolverIdItem(linea), 'id_item');
    const cantidad = numeroPositivo(linea.cantidad, 'cantidad');
    const costoUnitario = numeroPositivo(
      linea.costo_unitario ?? linea.costo_unitario_compra,
      'costo_unitario'
    );
    const item = await buscarItem(idEmpresa, idItem);

    const stockActual = Number(item.stock_actual);
    const cppActual = Number(item.costo_promedio_ponderado);
    const precioVenta = Number(item.precio_venta_actual);
    const nuevoStock = stockActual + cantidad;
    const costoCrc = costoUnitario * tipoCambio.valor;
    const cppNuevo =
      nuevoStock > 0 ? (stockActual * cppActual + cantidad * costoCrc) / nuevoStock : costoCrc;

    const consumoDiario = await obtenerConsumoDiarioPromedio(idEmpresa, idItem);
    const runwayActual = calcularDiasCobertura(stockActual, consumoDiario);
    const runwaySimulado = calcularDiasCobertura(nuevoStock, consumoDiario);
    const margenActual = calcularMargen(precioVenta, cppActual);
    const margenSimulado = calcularMargen(precioVenta, cppNuevo);

    const alertasLinea = [];
    const alertaMargen = evaluarAlertaMargen({
      nombre: item.nombre,
      margenPct: margenSimulado.margen_pct,
      umbralMargen: empresa.umbralMargen,
      impacto: Math.max(0, (cppNuevo - precioVenta) * nuevoStock),
    });
    if (alertaMargen) alertasLinea.push(alertaMargen);

    const alertaRunway = evaluarAlertaRunway({
      nombre: item.nombre,
      diasCobertura: runwaySimulado,
      diasMinimos: empresa.diasMinimos,
    });
    if (alertaRunway) alertasLinea.push(alertaRunway);

    alertas.push(...alertasLinea.map((alerta) => ({ ...alerta, id_item: idItem, nombre: item.nombre })));
    niveles.push(
      evaluarNivelRiesgo({
        margenPct: margenSimulado.margen_pct,
        diasCobertura: runwaySimulado,
        umbralMargen: empresa.umbralMargen,
        diasMinimos: empresa.diasMinimos,
      })
    );

    comparacion.push(
      construirComparacion({
        item,
        actual: {
          stock: redondear(stockActual, 4),
          cpp: redondear(cppActual, 4),
          precio_venta: redondear(precioVenta, 4),
          margen_unitario: margenActual.margen_unitario,
          margen_pct: margenActual.margen_pct,
          dias_cobertura: runwayActual,
        },
        simulado: {
          stock: redondear(nuevoStock, 4),
          cpp: redondear(cppNuevo, 4),
          precio_venta: redondear(precioVenta, 4),
          margen_unitario: margenSimulado.margen_unitario,
          margen_pct: margenSimulado.margen_pct,
          dias_cobertura: runwaySimulado,
        },
        alertas: alertasLinea,
      })
    );
  }

  const nivelRiesgo = peorNivel(niveles);
  return {
    tipo_operacion: 'COMPRA',
    es_simulacion: true,
    moneda,
    tipo_cambio: tipoCambio,
    nivel_riesgo: nivelRiesgo,
    resumen: `Simulación de compra con ${lineas.length} línea(s). Riesgo ${nivelRiesgo}.`,
    recomendacion: RECOMENDACIONES.COMPRA[nivelRiesgo],
    comparacion,
    gasto_presupuesto: null,
    alertas_potenciales: alertas,
  };
}

async function simularVenta(idEmpresa, payload) {
  const empresa = await cargarEmpresa(idEmpresa);
  const moneda = normalizarMoneda(payload.moneda);
  const descuento = porcentaje(payload.descuento_pct, 'descuento_pct');
  const lineas = Array.isArray(payload.lineas) ? payload.lineas : [];
  if (lineas.length === 0) {
    throw errorValidacion('La venta debe incluir al menos una línea.', 'SIN_LINEAS');
  }

  const tipoCambio = await resolverTipoCambio({
    idEmpresa,
    moneda,
    tipoCambio: payload.tipo_cambio,
    lado: 'compra',
  });

  const factorDescuento = 1 - descuento / 100;
  const comparacion = [];
  const alertas = [];
  const niveles = [];

  for (const linea of lineas) {
    const idItem = enteroPositivo(resolverIdItem(linea), 'id_item');
    const cantidad = numeroPositivo(linea.cantidad, 'cantidad');
    const precioUnitario = numeroPositivo(linea.precio_unitario, 'precio_unitario');
    const item = await buscarItem(idEmpresa, idItem);

    const stockActual = Number(item.stock_actual);
    const cppActual = Number(item.costo_promedio_ponderado);
    const precioCatalogo = Number(item.precio_venta_actual);
    const esServicio = item.tipo_item === 'SERVICIO';

    if (!esServicio && stockActual < cantidad) {
      throw errorValidacion(
        `Stock insuficiente para ${item.nombre} (disponible: ${stockActual}).`,
        'STOCK_INSUFICIENTE'
      );
    }

    const precioUnitarioCrc = precioUnitario * tipoCambio.valor * factorDescuento;
    const nuevoStock = esServicio ? stockActual : stockActual - cantidad;
    const subtotal = cantidad * precioUnitarioCrc;
    const costo = cantidad * cppActual;

    const consumoDiario = await obtenerConsumoDiarioPromedio(idEmpresa, idItem);
    const runwayActual = esServicio ? null : calcularDiasCobertura(stockActual, consumoDiario);
    const runwaySimulado = esServicio ? null : calcularDiasCobertura(nuevoStock, consumoDiario);
    const margenActual = calcularMargen(precioCatalogo, cppActual);
    const margenSimulado = calcularMargen(precioUnitarioCrc, cppActual);

    const alertasLinea = [];
    const alertaMargen = evaluarAlertaMargen({
      nombre: item.nombre,
      margenPct: margenSimulado.margen_pct,
      umbralMargen: empresa.umbralMargen,
      impacto: ((empresa.umbralMargen - margenSimulado.margen_pct) * subtotal) / 100,
    });
    if (alertaMargen) alertasLinea.push(alertaMargen);

    const alertaRunway = evaluarAlertaRunway({
      nombre: item.nombre,
      diasCobertura: runwaySimulado,
      diasMinimos: empresa.diasMinimos,
    });
    if (alertaRunway) alertasLinea.push(alertaRunway);

    alertas.push(...alertasLinea.map((alerta) => ({ ...alerta, id_item: idItem, nombre: item.nombre })));
    niveles.push(
      evaluarNivelRiesgo({
        margenPct: margenSimulado.margen_pct,
        diasCobertura: runwaySimulado,
        umbralMargen: empresa.umbralMargen,
        diasMinimos: empresa.diasMinimos,
      })
    );

    comparacion.push(
      construirComparacion({
        item,
        actual: {
          stock: redondear(stockActual, 4),
          cpp: redondear(cppActual, 4),
          precio_venta: redondear(precioCatalogo, 4),
          margen_unitario: margenActual.margen_unitario,
          margen_pct: margenActual.margen_pct,
          dias_cobertura: runwayActual,
        },
        simulado: {
          stock: redondear(nuevoStock, 4),
          cpp: redondear(cppActual, 4),
          precio_venta: redondear(precioUnitarioCrc, 4),
          margen_unitario: margenSimulado.margen_unitario,
          margen_pct: margenSimulado.margen_pct,
          dias_cobertura: runwaySimulado,
        },
        alertas: alertasLinea,
      })
    );
  }

  const nivelRiesgo = peorNivel(niveles);
  return {
    tipo_operacion: 'VENTA',
    es_simulacion: true,
    moneda,
    tipo_cambio: tipoCambio,
    nivel_riesgo: nivelRiesgo,
    resumen: `Simulación de venta con ${lineas.length} línea(s). Riesgo ${nivelRiesgo}.`,
    recomendacion: RECOMENDACIONES.VENTA[nivelRiesgo],
    comparacion,
    gasto_presupuesto: null,
    alertas_potenciales: alertas,
  };
}

async function simularAjustePrecio(idEmpresa, payload) {
  const empresa = await cargarEmpresa(idEmpresa);
  const moneda = normalizarMoneda(payload.moneda);
  const idItem = enteroPositivo(resolverIdItem(payload), 'id_item');
  const item = await buscarItem(idEmpresa, idItem);
  const tipoCambio = await resolverTipoCambio({
    idEmpresa,
    moneda,
    tipoCambio: payload.tipo_cambio,
    lado: 'venta',
  });

  let precioNuevo;
  if (payload.precio_nuevo !== undefined && payload.precio_nuevo !== null) {
    precioNuevo = numeroPositivo(payload.precio_nuevo, 'precio_nuevo') * tipoCambio.valor;
  } else if (payload.variacion_pct !== undefined && payload.variacion_pct !== null) {
    const variacion = Number(payload.variacion_pct);
    if (!Number.isFinite(variacion) || variacion <= -100) {
      throw errorValidacion('El campo variacion_pct debe ser un número mayor que -100.');
    }
    precioNuevo = Number(item.precio_venta_actual) * (1 + variacion / 100);
  } else {
    throw errorValidacion('Debe indicar precio_nuevo o variacion_pct.', 'PRECIO_REQUERIDO');
  }

  const stock = Number(item.stock_actual);
  const cpp = Number(item.costo_promedio_ponderado);
  const precioActual = Number(item.precio_venta_actual);
  const consumoDiario = await obtenerConsumoDiarioPromedio(idEmpresa, idItem);
  const runway = calcularDiasCobertura(stock, consumoDiario);
  const margenActual = calcularMargen(precioActual, cpp);
  const margenSimulado = calcularMargen(precioNuevo, cpp);

  const alertas = [];
  const alertaMargen = evaluarAlertaMargen({
    nombre: item.nombre,
    margenPct: margenSimulado.margen_pct,
    umbralMargen: empresa.umbralMargen,
    impacto: ((empresa.umbralMargen - margenSimulado.margen_pct) * precioNuevo * stock) / 100,
  });
  if (alertaMargen) alertas.push({ ...alertaMargen, id_item: idItem, nombre: item.nombre });

  const nivelRiesgo = evaluarNivelRiesgo({
    margenPct: margenSimulado.margen_pct,
    diasCobertura: runway,
    umbralMargen: empresa.umbralMargen,
    diasMinimos: empresa.diasMinimos,
  });

  const comparacion = [
    construirComparacion({
      item,
      actual: {
        stock: redondear(stock, 4),
        cpp: redondear(cpp, 4),
        precio_venta: redondear(precioActual, 4),
        margen_unitario: margenActual.margen_unitario,
        margen_pct: margenActual.margen_pct,
        dias_cobertura: runway,
      },
      simulado: {
        stock: redondear(stock, 4),
        cpp: redondear(cpp, 4),
        precio_venta: redondear(precioNuevo, 4),
        margen_unitario: margenSimulado.margen_unitario,
        margen_pct: margenSimulado.margen_pct,
        dias_cobertura: runway,
      },
      alertas,
    }),
  ];

  return {
    tipo_operacion: 'AJUSTE_PRECIO',
    es_simulacion: true,
    moneda,
    tipo_cambio: tipoCambio,
    nivel_riesgo: nivelRiesgo,
    resumen: `Simulación de ajuste de precio para ${item.nombre}. Riesgo ${nivelRiesgo}.`,
    recomendacion: RECOMENDACIONES.AJUSTE_PRECIO[nivelRiesgo],
    comparacion,
    gasto_presupuesto: null,
    alertas_potenciales: alertas,
  };
}

async function simularGasto(idEmpresa, payload) {
  await cargarEmpresa(idEmpresa);
  const moneda = normalizarMoneda(payload.moneda);
  const idCategoria = enteroPositivo(resolverIdCategoria(payload), 'id_categoria');
  const monto = numeroPositivo(payload.monto, 'monto');
  const tipoCambio = await resolverTipoCambio({
    idEmpresa,
    moneda,
    tipoCambio: payload.tipo_cambio,
    lado: 'venta',
  });

  const categoria = await CategoriaOperativa.findOne({
    where: { id_categoria: idCategoria, id_empresa: idEmpresa },
  });
  if (!categoria) {
    throw errorValidacion('Categoría operativa no encontrada.', 'CATEGORIA_NO_ENCONTRADA');
  }

  const fecha = payload.fecha_gasto ? new Date(payload.fecha_gasto) : new Date();
  if (Number.isNaN(fecha.getTime())) {
    throw errorValidacion('La fecha_gasto no es válida.');
  }

  const inicio = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10);
  const fin = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 0))
    .toISOString()
    .slice(0, 10);

  const acumulado =
    Number(
      await GastoOperativo.sum('monto', {
        where: {
          id_empresa: idEmpresa,
          id_categoria: idCategoria,
          fecha_gasto: { [Op.between]: [inicio, fin] },
        },
      })
    ) || 0;

  const montoCrc = monto * tipoCambio.valor;
  const nuevoAcumulado = acumulado + montoCrc;
  const presupuesto = Number(categoria.presupuesto_mensual);
  const umbralDesviacion = Number(categoria.umbral_desviacion_pct);
  const limite = presupuesto * (1 + umbralDesviacion / 100);
  const porcentajeActual = presupuesto > 0 ? (acumulado / presupuesto) * 100 : 0;
  const porcentajeNuevo = presupuesto > 0 ? (nuevoAcumulado / presupuesto) * 100 : 0;

  const alertas = [];
  let nivelRiesgo = 'OK';

  if (presupuesto > 0) {
    if (nuevoAcumulado > limite) {
      nivelRiesgo = 'CRITICO';
      alertas.push({
        tipo: 'FUGA',
        severidad: 'CRITICA',
        mensaje: `El gasto simulado acumula ₡${redondear(nuevoAcumulado)} en ${categoria.nombre} y supera el límite de ₡${redondear(limite)}.`,
        impacto_economico_estimado: redondear(Math.max(0, nuevoAcumulado - presupuesto)),
      });
    } else if (nuevoAcumulado > presupuesto) {
      nivelRiesgo = 'ADVERTENCIA';
      alertas.push({
        tipo: 'FUGA',
        severidad: 'ALTA',
        mensaje: `El gasto simulado acumula ₡${redondear(nuevoAcumulado)} en ${categoria.nombre} y supera el presupuesto de ₡${redondear(presupuesto)}.`,
        impacto_economico_estimado: redondear(nuevoAcumulado - presupuesto),
      });
    }
  }

  const gastoPresupuesto = {
    id_categoria: idCategoria,
    nombre_categoria: categoria.nombre,
    actual: {
      acumulado: redondear(acumulado),
      presupuesto: redondear(presupuesto),
      limite: redondear(limite),
      porcentaje_uso: redondear(porcentajeActual),
    },
    simulado: {
      acumulado: redondear(nuevoAcumulado),
      porcentaje_uso: redondear(porcentajeNuevo),
      excede_presupuesto: nuevoAcumulado > presupuesto,
      excede_limite: nuevoAcumulado > limite,
    },
    delta: {
      acumulado: redondear(montoCrc),
      porcentaje_uso: redondear(porcentajeNuevo - porcentajeActual),
    },
    alertas_potenciales: alertas,
  };

  return {
    tipo_operacion: 'GASTO',
    es_simulacion: true,
    moneda,
    tipo_cambio: tipoCambio,
    nivel_riesgo: nivelRiesgo,
    resumen: `Gasto simulado de ₡${redondear(montoCrc)} en ${categoria.nombre}. Riesgo ${nivelRiesgo}.`,
    recomendacion: RECOMENDACIONES.GASTO[nivelRiesgo],
    comparacion: [],
    gasto_presupuesto: gastoPresupuesto,
    alertas_potenciales: alertas,
  };
}

async function simularImpacto({ id_empresa, organizacion_id, tipo_operacion, datos, ...resto } = {}) {
  const idEmpresa = enteroPositivo(id_empresa ?? organizacion_id, 'id_empresa');
  const tipo = normalizarTipoOperacion(tipo_operacion);
  const payload = datos && typeof datos === 'object' ? datos : resto;

  switch (tipo) {
    case 'COMPRA':
      return simularCompra(idEmpresa, payload);
    case 'VENTA':
      return simularVenta(idEmpresa, payload);
    case 'AJUSTE_PRECIO':
      return simularAjustePrecio(idEmpresa, payload);
    case 'GASTO':
      return simularGasto(idEmpresa, payload);
    default:
      throw errorValidacion('Tipo de operación no soportado.', 'TIPO_OPERACION_INVALIDO');
  }
}

module.exports = {
  simularImpacto,
  simularCompra,
  simularVenta,
  simularAjustePrecio,
  simularGasto,
  calcularMargen,
  calcularDiasCobertura,
  redondear,
};
