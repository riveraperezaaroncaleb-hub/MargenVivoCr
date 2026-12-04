import * as faceapi from '@vladmandic/face-api';

export { faceapi };

export const MODEL_URL = '/models';
export const MATCH_THRESHOLD = 0.48;
export const LIVENESS_FRAMES = 6;
export const LIVENESS_INTERVAL_MS = 140;
export const LIVENESS_THRESHOLDS = Object.freeze({
  minFrames: 5,
  minDurationMs: 400,
  minEarDelta: 0.025,
  minPoseDelta: 0.015,
  minDepthDelta: 0.012,
  minDescriptorVariance: 0.008,
  maxDescriptorVariance: 0.45,
  minCompositeScore: 0.015,
});

export const DETECTOR_OPTIONS = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });

let modelosPromise = null;

export function cargarModelosFaciales() {
  if (!modelosPromise) {
    modelosPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]).catch((err) => {
      modelosPromise = null;
      throw err;
    });
  }
  return modelosPromise;
}

export function mensajeErrorCamara(err) {
  if (!err) return 'No se pudo iniciar la cámara';
  if (err.name === 'NotAllowedError') return 'Permiso de cámara denegado. Habilítalo en el navegador.';
  if (err.name === 'NotFoundError') return 'No se encontró ninguna cámara conectada.';
  if (err.name === 'NotReadableError') return 'La cámara está siendo usada por otra aplicación.';
  return 'No se pudo acceder a la cámara.';
}

function distanciaPuntos(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function calcularEarOjo(ojo) {
  const v1 = distanciaPuntos(ojo[1], ojo[5]);
  const v2 = distanciaPuntos(ojo[2], ojo[4]);
  const h = Math.max(distanciaPuntos(ojo[0], ojo[3]), 1e-6);
  return (v1 + v2) / (2 * h);
}

function extraerMetricasFrame(resultado) {
  const landmarks = resultado.landmarks;
  const ojoIzq = landmarks.getLeftEye();
  const ojoDer = landmarks.getRightEye();
  const nariz = landmarks.getNose();
  const boca = landmarks.getMouth();

  const ear = (calcularEarOjo(ojoIzq) + calcularEarOjo(ojoDer)) / 2;
  const centroIzq = {
    x: (ojoIzq[0].x + ojoIzq[3].x) / 2,
    y: (ojoIzq[0].y + ojoIzq[3].y) / 2,
  };
  const centroDer = {
    x: (ojoDer[0].x + ojoDer[3].x) / 2,
    y: (ojoDer[0].y + ojoDer[3].y) / 2,
  };
  const interOcular = Math.max(distanciaPuntos(centroIzq, centroDer), 1);
  const centroOjosX = (centroIzq.x + centroDer.x) / 2;
  const centroOjosY = (centroIzq.y + centroDer.y) / 2;
  const puntaNariz = nariz[3] || nariz[0];
  const centroBocaY = (boca[0].y + boca[6].y) / 2;

  return {
    ear,
    yawRatio: (puntaNariz.x - centroOjosX) / interOcular,
    pitchRatio: (puntaNariz.y - centroOjosY) / Math.max(centroBocaY - centroOjosY, 1),
    interOcular,
    descriptor: Array.from(resultado.descriptor),
  };
}

function promediarYNormalizarDescriptor(descriptores) {
  const len = descriptores[0].length;
  const promedio = new Array(len).fill(0);
  for (const desc of descriptores) {
    for (let i = 0; i < len; i += 1) {
      promedio[i] += desc[i] / descriptores.length;
    }
  }
  const norma = Math.sqrt(promedio.reduce((acc, v) => acc + v * v, 0)) || 1;
  return promedio.map((v) => Number((v / norma).toFixed(6)));
}

/**
 * Captura múltiples frames consecutivos de la cámara en vivo para verificar
 * micro-movimientos faciales (parpadeo, rotación de cabeza, profundidad) y
 * rechazar fotografías estáticas o pantallas frente a la cámara.
 */
export async function capturarBiometriaConPruebaDeVida(
  video,
  { onProgreso, framesObjetivo = LIVENESS_FRAMES, intervaloMs = LIVENESS_INTERVAL_MS } = {}
) {
  const inicio = performance.now();
  const muestras = [];

  for (let i = 0; i < framesObjetivo; i += 1) {
    if (!video || !video.videoWidth || !video.videoHeight) {
      throw new Error('La cámara no está transmitiendo video válido.');
    }

    const detecciones = await faceapi
      .detectAllFaces(video, DETECTOR_OPTIONS)
      .withFaceLandmarks()
      .withFaceDescriptors();

    if (detecciones.length === 0) {
      throw new Error('No se detectó un rostro claro. Mantente frente a la cámara.');
    }
    if (detecciones.length > 1) {
      throw new Error('Se detectaron múltiples rostros. Solo debe aparecer una persona.');
    }

    muestras.push(extraerMetricasFrame(detecciones[0]));
    if (onProgreso) onProgreso(i + 1, framesObjetivo);

    if (i < framesObjetivo - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, intervaloMs));
    }
  }

  const duracionMs = Math.round(performance.now() - inicio);
  const ears = muestras.map((m) => m.ear);
  const yaws = muestras.map((m) => m.yawRatio);
  const pitches = muestras.map((m) => m.pitchRatio);
  const escalas = muestras.map((m) => m.interOcular);
  const escalaBase = Math.max(Math.min(...escalas), 1);

  const earDelta = Math.max(...ears) - Math.min(...ears);
  const yawDelta = Math.max(...yaws) - Math.min(...yaws);
  const pitchDelta = Math.max(...pitches) - Math.min(...pitches);
  const poseDelta = Math.max(yawDelta, pitchDelta);
  const depthDelta = (Math.max(...escalas) - Math.min(...escalas)) / escalaBase;

  let sumaVarDesc = 0;
  for (let i = 1; i < muestras.length; i += 1) {
    sumaVarDesc += faceapi.euclideanDistance(muestras[i - 1].descriptor, muestras[i].descriptor);
  }
  const varianzaDescriptor = Number((sumaVarDesc / Math.max(muestras.length - 1, 1)).toFixed(5));

  const parpadeoDetectado = earDelta >= LIVENESS_THRESHOLDS.minEarDelta;
  const movimientoCabeza = poseDelta >= LIVENESS_THRESHOLDS.minPoseDelta;
  const variacionProfundidad = depthDelta >= LIVENESS_THRESHOLDS.minDepthDelta;
  const scoreMovimiento = Number((earDelta + poseDelta + depthDelta).toFixed(4));

  const vivo =
    muestras.length >= LIVENESS_THRESHOLDS.minFrames &&
    duracionMs >= LIVENESS_THRESHOLDS.minDurationMs &&
    varianzaDescriptor >= LIVENESS_THRESHOLDS.minDescriptorVariance &&
    varianzaDescriptor <= LIVENESS_THRESHOLDS.maxDescriptorVariance &&
    scoreMovimiento >= LIVENESS_THRESHOLDS.minCompositeScore &&
    (parpadeoDetectado || movimientoCabeza || variacionProfundidad);

  if (!vivo) {
    throw new Error(
      'Prueba de vida fallida: no se detectaron micro-movimientos reales (posible foto estática). Parpadea o mueve levemente la cabeza.'
    );
  }

  return {
    descriptor: promediarYNormalizarDescriptor(muestras.map((m) => m.descriptor)),
    liveness: {
      framesAnalizados: muestras.length,
      duracionMs,
      parpadeoDetectado,
      movimientoCabeza,
      variacionProfundidad,
      varianzaDescriptor,
      scoreMovimiento,
    },
  };
}
