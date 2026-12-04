/**
 * Face ID con MediaPipe Face Landmarker (Vanilla JS)
 * ---------------------------------------------------
 * Flujo:
 *   1. Cargar FaceLandmarker (478 landmarks + blendshapes) desde CDN.
 *   2. Abrir la cámara y dibujar la malla facial sobre un canvas.
 *   3. Registrar: promediar un descriptor geométrico normalizado y guardarlo
 *      en localStorage (NUNCA se guardan imágenes).
 *   4. Verificar: exigir un parpadeo (prueba de vida con blendshapes) y luego
 *      comparar el descriptor en vivo contra el guardado con similitud coseno
 *      y distancia euclidiana (ambas sobre vectores unitarios).
 *
 * Nota de seguridad: este demo valida localmente en el navegador. Para
 * producción, el descriptor debe cifrarse y compararse del lado del servidor
 * contra el usuario autenticado (validación 1:1).
 */

import {
  FaceLandmarker,
  FilesetResolver,
  DrawingUtils,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

// ---------------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------------
const TASKS_VISION_VERSION = "0.10.14";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const STORAGE_KEY = "faceid_mediapipe_registro_v1";
const DEFAULT_THRESHOLD = 0.9;

// Prueba de vida: umbrales de parpadeo (blendshapes eyeBlinkLeft/Right).
const BLINK_CLOSE_THRESHOLD = 0.5; // ambos ojos deben superar esto para "cerrados"
const BLINK_OPEN_THRESHOLD = 0.25; // por debajo de esto se considera "abiertos"
const MIN_BLINK_DURATION_MS = 60; // evita falsos positivos de 1 frame
const MAX_BLINK_DURATION_MS = 1200; // evita que "cerrar los ojos" cuente eternamente
const LIVENESS_TIMEOUT_MS = 12000; // tiempo máximo para mostrar el parpadeo

// Captura del descriptor
const REGISTER_SAMPLES = 24;
const VERIFY_SAMPLES = 16;
const SAMPLE_INTERVAL_MS = 45;
const REGISTER_CAPTURE_TIMEOUT_MS = 9000;
const VERIFY_CAPTURE_TIMEOUT_MS = 5000;
const MIN_STABILITY = 0.82; // similitud media entre muestras (calidad del registro)

/**
 * Landmarks estables (ojos, cejas, nariz, boca y óvalo facial).
 * Se calculan todas las distancias por pares => vector geométrico de 465 dims.
 */
const KEY_LANDMARKS = [
  10, 152, 234, 454, 1, 4, 6, 168, 197, 195, 5, 51, 281, 48, 278,
  33, 133, 159, 145, 362, 263, 386, 374, 61, 291, 13, 14, 70, 300, 105, 334,
];

// ---------------------------------------------------------------------------
// Referencias del DOM
// ---------------------------------------------------------------------------
const video = document.getElementById("video");
const overlay = document.getElementById("overlay");
const stage = document.getElementById("stage");
const placeholder = document.getElementById("cameraPlaceholder");
const faceBadge = document.getElementById("faceBadge");
const statusEl = document.getElementById("status");
const modelChip = document.getElementById("modelChip");
const modelChipText = document.getElementById("modelChipText");
const livenessHint = document.getElementById("livenessHint");

const blinkLeftBar = document.getElementById("blinkLeftBar");
const blinkRightBar = document.getElementById("blinkRightBar");
const blinkLeftVal = document.getElementById("blinkLeftVal");
const blinkRightVal = document.getElementById("blinkRightVal");

const cosineVal = document.getElementById("cosineVal");
const distanceVal = document.getElementById("distanceVal");
const storedInfo = document.getElementById("storedInfo");
const thresholdInput = document.getElementById("threshold");

const btnStart = document.getElementById("btnStart");
const btnStop = document.getElementById("btnStop");
const btnRegister = document.getElementById("btnRegister");
const btnVerify = document.getElementById("btnVerify");
const btnDelete = document.getElementById("btnDelete");

// ---------------------------------------------------------------------------
// Estado de la aplicación
// ---------------------------------------------------------------------------
const state = {
  faceLandmarker: null,
  drawingUtils: null,
  ctx: null,
  stream: null,
  running: false,
  starting: false,
  lastVideoTime: -1,
  frameCounter: 0,
  missingFrames: 0,
  faceWasMissing: false,

  // mode: "idle" | "registering" | "await-blink" | "verifying"
  mode: "idle",
  samples: [],
  sampleTarget: 0,
  nextSampleAt: 0,
  captureDeadline: 0,
  modeDeadline: 0,

  // Estado del parpadeo (máquina de estados con histéresis).
  blink: { eyesClosed: false, closedAt: 0, count: 0, lastAt: 0 },
};

// ---------------------------------------------------------------------------
// Utilidades de interfaz
// ---------------------------------------------------------------------------
function setStatus(message, tone = "info") {
  if (statusEl.textContent === message && statusEl.dataset.tone === tone) return;
  statusEl.textContent = message;
  statusEl.dataset.tone = tone;
}

function setModelChip(kind, text) {
  modelChip.dataset.state = kind; // ready | busy | off
  modelChipText.textContent = text;
}

function setFaceBadge(hasFace) {
  faceBadge.textContent = hasFace ? "Rostro detectado" : "Sin rostro";
  faceBadge.style.borderColor = hasFace
    ? "rgba(52, 211, 153, 0.55)"
    : "rgba(56, 189, 248, 0.28)";
  faceBadge.style.color = hasFace ? "#a7f3d0" : "#cfe8ff";
}

function setBlinkUI(blink) {
  if (!blink) {
    blinkLeftBar.style.width = "0%";
    blinkRightBar.style.width = "0%";
    blinkLeftVal.textContent = "—";
    blinkRightVal.textContent = "—";
    return;
  }
  blinkLeftBar.style.width = `${Math.min(100, blink.left * 100)}%`;
  blinkRightBar.style.width = `${Math.min(100, blink.right * 100)}%`;
  blinkLeftVal.textContent = blink.left.toFixed(2);
  blinkRightVal.textContent = blink.right.toFixed(2);
}

function updateComparisonUI(cosine, distance) {
  cosineVal.textContent = Number.isFinite(cosine) ? cosine.toFixed(4) : "—";
  distanceVal.textContent = Number.isFinite(distance) ? distance.toFixed(4) : "—";
}

function getThreshold() {
  const value = Number(thresholdInput.value);
  if (!Number.isFinite(value)) return DEFAULT_THRESHOLD;
  return Math.min(Math.max(value, 0.5), 0.999);
}

function updateButtons() {
  const idle = state.mode === "idle";
  const stored = Boolean(loadStored());

  btnStart.disabled = state.running || state.starting;
  btnStart.textContent = state.starting ? "Cargando modelo…" : "Activar cámara";
  btnStop.disabled = !state.running;
  btnRegister.disabled = !state.running || !idle;
  btnVerify.disabled = !state.running || !idle || !stored;
  btnDelete.disabled = !stored;
}

// ---------------------------------------------------------------------------
// Persistencia del descriptor (sólo vectores, nunca imágenes)
// ---------------------------------------------------------------------------
function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const record = JSON.parse(raw);
    if (!record || !Array.isArray(record.descriptor) || record.descriptor.length < 16) {
      return null;
    }
    if (!record.descriptor.every((value) => Number.isFinite(value))) return null;
    return record;
  } catch {
    return null;
  }
}

function updateStoredInfo() {
  const record = loadStored();
  if (!record) {
    storedInfo.textContent = "Sin registro";
    return;
  }
  const fecha = record.createdAt ? new Date(record.createdAt).toLocaleString("es-CR") : "fecha desconocida";
  storedInfo.textContent = `${record.descriptor.length} dims · ${fecha}`;
}

// ---------------------------------------------------------------------------
// Modelo y cámara
// ---------------------------------------------------------------------------
async function createLandmarker(fileset, delegate) {
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO",
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: false,
    minFaceDetectionConfidence: 0.6,
    minFacePresenceConfidence: 0.6,
    minTrackingConfidence: 0.6,
  });
}

async function initModel() {
  setModelChip("busy", "Cargando modelo…");
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  try {
    // GPU es mucho más rápido; si falla, se cae a CPU automáticamente.
    state.faceLandmarker = await createLandmarker(fileset, "GPU");
  } catch (gpuError) {
    console.warn("GPU no disponible, usando CPU:", gpuError);
    state.faceLandmarker = await createLandmarker(fileset, "CPU");
  }
  setModelChip("ready", "Modelo listo");
}

function waitVideoReady() {
  return new Promise((resolve) => {
    if (video.videoWidth && video.videoHeight) {
      resolve();
      return;
    }
    const onReady = () => {
      video.removeEventListener("loadedmetadata", onReady);
      resolve();
    };
    video.addEventListener("loadedmetadata", onReady);
    window.setTimeout(onReady, 3000); // respaldo por si el evento no llega
  });
}

function cameraErrorMessage(error) {
  if (!error) return "No se pudo acceder a la cámara.";
  if (error.name === "NotAllowedError") return "Permiso de cámara denegado. Habilítalo en el navegador.";
  if (error.name === "NotFoundError") return "No se encontró ninguna cámara conectada.";
  if (error.name === "NotReadableError") return "La cámara está siendo usada por otra aplicación.";
  if (error.name === "OverconstrainedError") return "La cámara no soporta la resolución solicitada.";
  return `No se pudo acceder a la cámara: ${error.message || error.name || "error desconocido"}`;
}

async function startCamera() {
  if (state.running || state.starting) return;

  state.starting = true;
  updateButtons();

  try {
    if (!state.faceLandmarker) {
      setStatus("Cargando modelo de MediaPipe Face Landmarker…", "info");
      await initModel();
    }

    setStatus("Solicitando permiso para usar la cámara…", "info");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });

    state.stream = stream;
    video.srcObject = stream;
    await video.play();
    await waitVideoReady();

    // El canvas debe tener la misma resolución intrínseca que el video para
    // que DrawingUtils pueda escalar los landmarks correctamente.
    overlay.width = video.videoWidth;
    overlay.height = video.videoHeight;
    stage.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    state.ctx = overlay.getContext("2d");
    state.drawingUtils = new DrawingUtils(state.ctx);

    state.running = true;
    state.lastVideoTime = -1;
    state.missingFrames = 0;
    state.faceWasMissing = false;
    placeholder.hidden = true;
    setStatus("Cámara activa. Coloca tu rostro al centro y mira al frente.", "info");
    setModelChip("ready", "Modelo listo");
    setFaceBadge(false);
    requestAnimationFrame(loop);
  } catch (error) {
    console.error(error);
    setModelChip(
      state.faceLandmarker ? "ready" : "off",
      state.faceLandmarker ? "Modelo listo" : "Modelo no disponible"
    );
    setStatus(cameraErrorMessage(error), "error");
    detenerStream();
  } finally {
    state.starting = false;
    updateButtons();
  }
}

function detenerStream() {
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
  video.srcObject = null;
}

function stopCamera() {
  state.running = false;
  state.mode = "idle";
  state.samples = [];
  detenerStream();
  clearCanvas();
  placeholder.hidden = false;
  setFaceBadge(false);
  setBlinkUI(null);
  resetLivenessHint();
  setStatus("Cámara detenida.", "info");
  updateButtons();
}

function clearCanvas() {
  if (state.ctx) {
    state.ctx.clearRect(0, 0, overlay.width, overlay.height);
  }
}

// ---------------------------------------------------------------------------
// Bucle de detección y dibujo de la malla
// ---------------------------------------------------------------------------
function loop(now) {
  if (!state.running) return;

  // Evita procesar dos veces el mismo frame del video.
  if (video.readyState >= 2 && video.currentTime !== state.lastVideoTime) {
    state.lastVideoTime = video.currentTime;
    try {
      const results = state.faceLandmarker.detectForVideo(video, now);
      handleResults(results, now);
    } catch (error) {
      console.error("Error al procesar el frame:", error);
    }
  }

  requestAnimationFrame(loop);
}

function handleResults(results, now) {
  const landmarks = results?.faceLandmarks?.[0] || null;
  const hasFace = Boolean(landmarks);

  setFaceBadge(hasFace);
  drawMesh(results, hasFace);

  const categories = results?.faceBlendshapes?.[0]?.categories || [];
  const blink = extractBlink(categories);
  setBlinkUI(hasFace ? blink : null);

  if (!hasFace) {
    state.missingFrames += 1;
    state.faceWasMissing = true;
    if (state.mode !== "idle" && state.missingFrames > 10) {
      abortActiveMode("Se perdió el rostro. Vuelve a intentarlo.", "error");
    } else if (state.mode === "idle") {
      setStatus("No se detecta ningún rostro. Colócate frente a la cámara.", "warn");
    }
    return;
  }

  const vinoDeAusencia = state.faceWasMissing;
  state.missingFrames = 0;
  state.faceWasMissing = false;

  switch (state.mode) {
    case "registering":
    case "verifying":
      collectSample(landmarks, now);
      break;
    case "await-blink":
      handleAwaitBlink(blink, now);
      break;
    default:
      // Sólo se anuncia el rostro al volver de una ausencia; así no se
      // sobrescribe el resultado de una verificación/registro recién hecho.
      if (vinoDeAusencia) {
        setStatus("Rostro detectado. Puedes registrar tu rostro o verificar tu identidad.", "info");
      }
      break;
  }
}

function drawMesh(results, hasFace) {
  if (!state.ctx) return;
  state.ctx.clearRect(0, 0, overlay.width, overlay.height);
  if (!hasFace || !state.drawingUtils || !results.faceLandmarks?.length) return;

  const landmarks = results.faceLandmarks[0];
  const utils = state.drawingUtils;
  state.frameCounter = (state.frameCounter + 1) % 3;

  // La malla completa (tesselación) es costosa: se dibuja 1 de cada 3 frames.
  if (state.frameCounter === 0) {
    utils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_TESSELATION, {
      color: "rgba(45, 212, 191, 0.22)",
      lineWidth: 1,
    });
  }

  utils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, {
    color: "rgba(56, 189, 248, 0.9)",
    lineWidth: 2,
  });
  utils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, {
    color: "#f472b6",
    lineWidth: 2,
  });
  utils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, {
    color: "#f472b6",
    lineWidth: 2,
  });
  utils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, {
    color: "#facc15",
    lineWidth: 2,
  });

  if (state.frameCounter === 0) {
    utils.drawLandmarks(landmarks, {
      color: "rgba(255, 255, 255, 0.35)",
      radius: 0.8,
    });
  }
}

// ---------------------------------------------------------------------------
// Descriptor geométrico 3D
// ---------------------------------------------------------------------------
function toScaled(point, aspect) {
  return {
    x: point.x * aspect,
    y: point.y,
    z: (point.z || 0) * aspect,
  };
}

function distance3D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function centroidOf(landmarks, indices, aspect) {
  const sum = { x: 0, y: 0, z: 0 };
  indices.forEach((index) => {
    const point = landmarks[index];
    if (!point) return;
    const scaled = toScaled(point, aspect);
    sum.x += scaled.x;
    sum.y += scaled.y;
    sum.z += scaled.z;
  });
  return {
    x: sum.x / indices.length,
    y: sum.y / indices.length,
    z: sum.z / indices.length,
  };
}

/**
 * Distancia de referencia para normalizar la escala: distancia entre los
 * centros de ambos iris (landmarks 468-477) y, si no existen, entre las
 * esquinas externas de los ojos (33 y 263).
 */
function referenceDistance(landmarks, aspect) {
  if (landmarks.length >= 478) {
    const leftIris = centroidOf(landmarks, [468, 469, 470, 471, 472], aspect);
    const rightIris = centroidOf(landmarks, [473, 474, 475, 476, 477], aspect);
    const irisDistance = distance3D(leftIris, rightIris);
    if (irisDistance > 1e-5) return irisDistance;
  }
  const leftCorner = toScaled(landmarks[33], aspect);
  const rightCorner = toScaled(landmarks[263], aspect);
  return Math.max(distance3D(leftCorner, rightCorner), 1e-5);
}

/**
 * Convierte el rostro en un vector numérico:
 *  - Toma landmarks estables en 3D (x corregido por aspecto).
 *  - Calcula distancias por pares y las divide por la distancia inter-ocular
 *    (invariancia a escala / distancia a la cámara).
 *  - Centra el vector en su media y lo normaliza a norma 1 (el centrado
 *    elimina el sesgo positivo de las distancias y mejora la discriminación).
 */
function buildDescriptor(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 400) return null;

  const aspect =
    video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 1;
  const reference = referenceDistance(landmarks, aspect);
  if (!Number.isFinite(reference) || reference <= 0) return null;

  const points = KEY_LANDMARKS.map((index) => toScaled(landmarks[index] || landmarks[0], aspect));
  const ratios = [];

  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      ratios.push(distance3D(points[i], points[j]) / reference);
    }
  }

  return normalizeVector(ratios);
}

/**
 * Centra el vector (resta la media) y lo escala a norma unitaria.
 * Así la similitud coseno equivale a la correlación de Pearson y la distancia
 * euclidiana entre vectores unitarios queda en el rango [0, 2].
 */
function normalizeVector(vector) {
  const length = vector.length;
  if (!length) return null;

  let mean = 0;
  for (let i = 0; i < length; i += 1) mean += vector[i];
  mean /= length;

  const centered = new Array(length);
  let norm = 0;
  for (let i = 0; i < length; i += 1) {
    const value = vector[i] - mean;
    centered[i] = value;
    norm += value * value;
  }

  norm = Math.sqrt(norm);
  if (!Number.isFinite(norm) || norm === 0) return null;
  return centered.map((value) => value / norm);
}

function averageDescriptors(samples) {
  if (!samples.length) return null;
  const dimension = samples[0].length;
  const mean = new Array(dimension).fill(0);
  let validCount = 0;

  samples.forEach((sample) => {
    if (!Array.isArray(sample) || sample.length !== dimension) return;
    for (let i = 0; i < dimension; i += 1) mean[i] += sample[i];
    validCount += 1;
  });

  if (!validCount) return null;
  for (let i = 0; i < dimension; i += 1) mean[i] /= validCount;
  return normalizeVector(mean);
}

function descriptorStability(samples, referenceDescriptor) {
  if (!referenceDescriptor || samples.length < 2) return 0;
  let sum = 0;
  samples.forEach((sample) => {
    sum += cosineSimilarity(referenceDescriptor, sample);
  });
  return sum / samples.length;
}

// ---------------------------------------------------------------------------
// Comparación matemática
// ---------------------------------------------------------------------------
function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return -1;
  const length = Math.min(a.length, b.length);
  if (!length) return -1;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return -1;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function euclideanDistance(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
    return Number.POSITIVE_INFINITY;
  }
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const difference = a[i] - b[i];
    sum += difference * difference;
  }
  return Math.sqrt(sum);
}

// ---------------------------------------------------------------------------
// Prueba de vida por parpadeo
// ---------------------------------------------------------------------------
function extractBlink(categories) {
  const map = Object.create(null);
  categories.forEach((category) => {
    map[category.categoryName] = category.score;
  });
  const left = map.eyeBlinkLeft ?? 0;
  const right = map.eyeBlinkRight ?? 0;
  return { left, right, average: (left + right) / 2 };
}

/**
 * Máquina de estados con histéresis:
 *   ojos abiertos -> (score alto) cerrados -> (score bajo) abiertos = 1 parpadeo
 * Se exige una duración mínima/máxima para evitar falsos positivos.
 */
function trackBlink(blink, now) {
  const average = blink.average;

  if (!state.blink.eyesClosed) {
    if (average >= BLINK_CLOSE_THRESHOLD) {
      state.blink.eyesClosed = true;
      state.blink.closedAt = now;
    }
    return false;
  }

  if (average <= BLINK_OPEN_THRESHOLD) {
    const duration = now - state.blink.closedAt;
    state.blink.eyesClosed = false;
    if (duration >= MIN_BLINK_DURATION_MS && duration <= MAX_BLINK_DURATION_MS) {
      state.blink.count += 1;
      state.blink.lastAt = now;
      return true;
    }
  }

  return false;
}

function handleAwaitBlink(blink, now) {
  if (now > state.modeDeadline) {
    abortActiveMode(
      "Tiempo agotado: no se detectó el parpadeo. Prueba de vida no superada.",
      "error"
    );
    return;
  }

  if (trackBlink(blink, now)) {
    // Parpadeo válido: ahora sí se captura el descriptor para comparar.
    state.mode = "verifying";
    state.samples = [];
    state.sampleTarget = VERIFY_SAMPLES;
    state.nextSampleAt = now;
    state.captureDeadline = now + VERIFY_CAPTURE_TIMEOUT_MS;
    setStatus("Parpadeo detectado ✔. Comparando tu geometría facial…", "info");
    return;
  }

  setStatus("Prueba de vida: parpadea lentamente para continuar…", "warn");
}

function resetLivenessHint() {
  livenessHint.textContent =
    "La verificación exige un parpadeo natural. Una fotografía estática no puede superar esta prueba.";
}

// ---------------------------------------------------------------------------
// Flujos de registro y verificación
// ---------------------------------------------------------------------------
function startRegistration() {
  const stored = loadStored();
  if (stored && !window.confirm("Ya existe un rostro registrado. ¿Deseas reemplazarlo?")) {
    return;
  }

  state.mode = "registering";
  state.samples = [];
  state.sampleTarget = REGISTER_SAMPLES;
  state.nextSampleAt = performance.now();
  state.captureDeadline = performance.now() + REGISTER_CAPTURE_TIMEOUT_MS;
  state.missingFrames = 0;

  setStatus("Registrando rostro: mantente quieto y mira al frente…", "info");
  updateButtons();
}

function startVerification() {
  const stored = loadStored();
  if (!stored) {
    setStatus("Primero debes registrar tu rostro.", "warn");
    return;
  }

  state.mode = "await-blink";
  state.samples = [];
  state.blink = { eyesClosed: false, closedAt: 0, count: 0, lastAt: 0 };
  state.missingFrames = 0;
  state.modeDeadline = performance.now() + LIVENESS_TIMEOUT_MS;
  livenessHint.textContent = "Parpadea ahora para demostrar que eres una persona real.";

  setStatus("Prueba de vida: parpadea lentamente para continuar…", "warn");
  updateButtons();
}

function collectSample(landmarks, now) {
  if (now > state.captureDeadline) {
    abortActiveMode("Tiempo agotado durante la captura. Inténtalo de nuevo.", "error");
    return;
  }
  if (now < state.nextSampleAt) return;

  const descriptor = buildDescriptor(landmarks);
  if (!descriptor) return;

  state.samples.push(descriptor);
  state.nextSampleAt = now + SAMPLE_INTERVAL_MS;
  setStatus(`Capturando muestra ${state.samples.length}/${state.sampleTarget}…`, "info");

  if (state.samples.length >= state.sampleTarget) {
    if (state.mode === "registering") finalizeRegistration();
    else if (state.mode === "verifying") finalizeVerification();
  }
}

function finalizeRegistration() {
  const descriptor = averageDescriptors(state.samples);
  if (!descriptor) {
    abortActiveMode("No se pudo calcular el descriptor facial. Inténtalo de nuevo.", "error");
    return;
  }

  const stability = descriptorStability(state.samples, descriptor);
  if (stability < MIN_STABILITY) {
    abortActiveMode(
      "Movimiento excesivo durante el registro. Mantente más quieto e inténtalo de nuevo.",
      "error"
    );
    return;
  }

  const record = {
    version: 1,
    createdAt: new Date().toISOString(),
    samples: state.samples.length,
    dimension: descriptor.length,
    descriptor,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    abortActiveMode("No se pudo guardar el descriptor en localStorage.", "error");
    return;
  }

  finishActiveMode();
  updateStoredInfo();
  setStatus(
    `Rostro registrado ✔ (${descriptor.length} dimensiones). Ya puedes verificar tu identidad.`,
    "ok"
  );
}

function finalizeVerification() {
  const stored = loadStored();
  if (!stored) {
    abortActiveMode("No hay un rostro registrado para comparar.", "error");
    return;
  }

  const liveDescriptor = averageDescriptors(state.samples);
  if (!liveDescriptor) {
    abortActiveMode("No se pudo calcular el descriptor en vivo. Inténtalo de nuevo.", "error");
    return;
  }

  const stability = descriptorStability(state.samples, liveDescriptor);
  if (stability < MIN_STABILITY) {
    abortActiveMode(
      "Movimiento excesivo durante la verificación. Mantente más quieto e inténtalo de nuevo.",
      "error"
    );
    return;
  }

  const cosine = cosineSimilarity(liveDescriptor, stored.descriptor);
  const distance = euclideanDistance(liveDescriptor, stored.descriptor);
  const threshold = getThreshold();

  updateComparisonUI(cosine, distance);
  finishActiveMode();

  if (cosine >= threshold) {
    setStatus(
      `Identidad verificada ✔ Similitud ${cosine.toFixed(3)} ≥ umbral ${threshold.toFixed(3)}.`,
      "ok"
    );
  } else {
    setStatus(
      `Acceso denegado ✖ Similitud ${cosine.toFixed(3)} < umbral ${threshold.toFixed(3)}.`,
      "error"
    );
  }
}

function finishActiveMode() {
  state.mode = "idle";
  state.samples = [];
  state.sampleTarget = 0;
  state.nextSampleAt = 0;
  state.captureDeadline = 0;
  state.modeDeadline = 0;
  resetLivenessHint();
  updateButtons();
}

function abortActiveMode(message, tone = "error") {
  finishActiveMode();
  setStatus(message, tone);
}

function deleteRegistration() {
  if (!loadStored()) return;
  if (!window.confirm("¿Borrar el rostro registrado de este navegador?")) return;

  localStorage.removeItem(STORAGE_KEY);
  updateStoredInfo();
  updateComparisonUI(NaN, NaN);
  setStatus("Registro eliminado. Puedes registrar un nuevo rostro.", "info");
  updateButtons();
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------
btnStart.addEventListener("click", () => {
  startCamera();
});

btnStop.addEventListener("click", () => {
  stopCamera();
});

btnRegister.addEventListener("click", () => {
  startRegistration();
});

btnVerify.addEventListener("click", () => {
  startVerification();
});

btnDelete.addEventListener("click", () => {
  deleteRegistration();
});

thresholdInput.addEventListener("change", () => {
  thresholdInput.value = getThreshold().toFixed(3);
});

// Libera la cámara si se cierra / navega fuera de la página.
window.addEventListener("pagehide", () => {
  state.running = false;
  detenerStream();
});
window.addEventListener("beforeunload", detenerStream);

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------
updateStoredInfo();
updateButtons();
setStatus("Listo. Activa la cámara para comenzar.", "info");
