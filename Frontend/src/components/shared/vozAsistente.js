export const PAUSA_FINALIZACION_MS = 1050;
export const PAUSA_INTERINA_MS = 2200;

export function seleccionarVozNatural(voces) {
  if (!Array.isArray(voces) || voces.length === 0) return null;
  const esVoces = voces.filter((v) => v.lang?.toLowerCase().startsWith('es'));
  if (esVoces.length === 0) return null;

  const puntuar = (voz) => {
    const nombre = (voz.name || '').toLowerCase();
    const lang = (voz.lang || '').toLowerCase();
    let score = 0;
    if (/natural|neural|online|wavenet|enhanced|premium|studio|siri/.test(nombre)) score += 70;
    if (/google/.test(nombre)) score += 45;
    if (/dalia|sabina|paulina|monica|mónica|helena|paloma|elena|camila|luisa|maria|maría|luciana|sofia|sofía|isabela|valeria|jimena/.test(nombre)) score += 20;
    if (lang === 'es-cr') score += 35;
    else if (lang === 'es-419' || lang === 'es-mx' || lang === 'es-us') score += 18;
    else if (/^es-(co|ar|cl|pe|ve|ec|gt|cr|pa|do|uy|py|bo|hn|sv|ni|cu|pr)$/.test(lang)) score += 12;
    else if (lang === 'es-es') score += 4;
    if (voz.localService === false) score += 15;
    if (/espeak|robot/.test(nombre)) score -= 50;
    return score;
  };

  return [...esVoces].sort((a, b) => puntuar(b) - puntuar(a))[0];
}

const REEMPLAZOS_VOZ = [
  [/\[([^\]]+)\]\([^)]+\)/g, '$1'],
  [/\bAG-?0?(\d)\b/gi, 'Agente $1'],
  [/\bCPP\b/g, 'costo promedio ponderado'],
  [/\bBCCR\b/g, 'Banco Central de Costa Rica'],
  [/\bRBAC\b/g, 'control de acceso por roles'],
  [/\bRAG\b/g, 'recuperación aumentada'],
  [/\bPII\b/g, 'datos personales'],
  [/\bIA\b/g, 'inteligencia artificial'],
  [/\bUSD\b/g, 'dólares'],
  [/\bCRC\b/g, 'colones'],
  [/%/g, ' por ciento'],
  [/&/g, ' y '],
];

export function limpiarTextoParaVoz(texto) {
  let limpio = String(texto || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\uFE0F/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\[\d+\]/g, '');
  for (const [patron, reemplazo] of REEMPLAZOS_VOZ) {
    limpio = limpio.replace(patron, reemplazo);
  }
  return limpio
    .replace(/[*_`#~|]+/g, ' ')
    .replace(/^\s*[-•]\s*/gm, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?…])/g, '$1')
    .trim();
}

export function dividirEnFrases(texto) {
  const limpio = limpiarTextoParaVoz(texto);
  if (!limpio) return [];
  const partes = limpio.match(/[^.!?…]+[.!?…]*/g) || [limpio];
  const resultado = [];
  for (const parte of partes) {
    const frase = parte.trim();
    if (!frase) continue;
    if (frase.length <= 170) {
      resultado.push(frase);
      continue;
    }
    const subpartes = frase.match(/[^,;:]+[,;:]?/g) || [frase];
    let actual = '';
    for (const sub of subpartes) {
      const candidato = `${actual} ${sub}`.trim();
      if (actual && candidato.length > 170) {
        resultado.push(actual.trim());
        actual = sub.trim();
      } else {
        actual = candidato;
      }
    }
    if (actual) resultado.push(actual.trim());
  }
  return resultado;
}

export function pausaTrasFrase(frase) {
  const fin = frase.trim().slice(-1);
  if (fin === '?') return 420;
  if (fin === '!') return 360;
  if (fin === '…') return 460;
  if (fin === '.' || fin === ';' || fin === ':') return 280;
  if (fin === ',') return 130;
  return 170;
}
