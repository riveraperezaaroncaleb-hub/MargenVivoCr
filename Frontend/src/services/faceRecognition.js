import * as faceapi from '@vladmandic/face-api';

export { faceapi };

export const MODEL_URL = '/models';
export const MATCH_THRESHOLD = 0.52;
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

export async function obtenerDescriptorUnico(video) {
  const resultado = await faceapi
    .detectSingleFace(video, DETECTOR_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();

  return resultado ? Array.from(resultado.descriptor) : null;
}
