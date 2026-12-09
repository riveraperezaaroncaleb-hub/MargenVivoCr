import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, LoaderCircle, ScanFace, ShieldCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';
import {
  capturarBiometriaConPruebaDeVida,
  cargarModelosFaciales,
  mensajeErrorCamara,
} from '../../services/faceRecognition';

export default function FacialLoginModal({ open, onClose, onAuthenticated }) {
  const { loginFacial } = useAuth();
  const [modelosListos, setModelosListos] = useState(false);
  const [cargandoModelos, setCargandoModelos] = useState(false);
  const [camaraActiva, setCamaraActiva] = useState(false);
  const [iniciandoCamara, setIniciandoCamara] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState('');
  const [estado, setEstado] = useState('Activa la cámara para reconocer tu rostro.');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const openRef = useRef(open);

  const detenerCamara = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamaraActiva(false);
  }, []);

  useEffect(() => {
    openRef.current = open;
    if (!open) return undefined;

    let activo = true;
    const iniciar = async () => {
      setError('');
      setEstado('Cargando modelos de reconocimiento facial...');
      setCargandoModelos(true);
      try {
        await cargarModelosFaciales();
        if (!activo) return;
        setModelosListos(true);
        setEstado('Modelos listos. Activa la cámara.');
      } catch {
        if (!activo) return;
        setError('No se pudieron cargar los modelos de reconocimiento facial.');
      } finally {
        if (activo) setCargandoModelos(false);
      }
    };

    const timeoutId = window.setTimeout(iniciar, 0);

    const onVisibility = () => {
      if (document.hidden) detenerCamara();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      activo = false;
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibility);
      detenerCamara();
    };
  }, [open, detenerCamara]);

  const iniciarCamara = async () => {
    setIniciandoCamara(true);
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      if (!openRef.current || !videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCamaraActiva(true);
      setEstado('Cámara activa. Coloca tu rostro al centro y presiona Continuar.');
    } catch (err) {
      setError(mensajeErrorCamara(err));
    } finally {
      setIniciandoCamara(false);
    }
  };

  const reconocer = async () => {
    if (!videoRef.current) return;
    const correoLimpio = correo.trim();
    if (!correoLimpio || !password) {
      setError('Ingresa el correo y la contraseña de tu cuenta para verificar tu rostro.');
      return;
    }
    setProcesando(true);
    setError('');
    setEstado('Verificando prueba de vida... Parpadea o mueve levemente la cabeza.');
    try {
      const { descriptor, liveness } = await capturarBiometriaConPruebaDeVida(videoRef.current, {
        onProgreso: (actual, total) =>
          setEstado(`Verificando prueba de vida (${actual}/${total})... Parpadea o mueve levemente la cabeza.`),
      });

      setEstado('Comparando vector biométrico...');
      await loginFacial({ descriptor, correo: correoLimpio, password, liveness });
      setPassword('');
      toast.success('Bienvenido a MargenVivo');
      detenerCamara();
      if (onAuthenticated) onAuthenticated();
      if (onClose) onClose();
    } catch (err) {
      if (err?.message && !err.response && !err.request) {
        setError(err.message);
      } else if (!err.response || err.response.status >= 500) {
        setError('Backend no disponible (verifica conexión a MySQL y puerto 3000).');
      } else if (err.response.status === 429) {
        setError(err.response.data?.error || 'Demasiados intentos. Espera unos minutos.');
      } else {
        setError(err.response.data?.error || 'Rostro no reconocido o cuenta sin acceso.');
      }
      setEstado('No se pudo iniciar sesión con el rostro.');
    } finally {
      setProcesando(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="facial-login-title"
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 bg-[#0F172A] px-5 py-4 text-[#F8FAFC] border-b border-slate-800">
          <div className="flex items-center gap-2">
            <ScanFace className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
            <h2 id="facial-login-title" className="text-sm font-bold uppercase tracking-wide">
              Iniciar sesión con rostro
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={procesando}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="relative rounded-xl overflow-hidden bg-slate-950">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="block w-full h-auto min-h-[260px] object-contain"
            />
            {!camaraActiva && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-slate-200">
                <ScanFace className="w-12 h-12 mb-3 text-[#38BDF8]" />
                <p className="text-sm font-semibold">La cámara está apagada</p>
                <p className="text-xs text-slate-300 mt-1">
                  {cargandoModelos ? 'Cargando modelos...' : 'Activa la cámara para reconocer tu rostro.'}
                </p>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-900">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="facial-login-correo" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Correo de tu cuenta
            </label>
            <input
              id="facial-login-correo"
              type="email"
              autoComplete="username"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              disabled={procesando}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="facial-login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Contraseña
            </label>
            <input
              id="facial-login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={procesando}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300">{estado}</p>

          <div className="flex flex-wrap items-center gap-3">
            {!camaraActiva ? (
              <button
                type="button"
                onClick={iniciarCamara}
                disabled={!modelosListos || iniciandoCamara || procesando}
                className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
              >
                {iniciandoCamara ? (
                  <LoaderCircle className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                {iniciandoCamara ? 'Iniciando...' : 'Activar cámara'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={reconocer}
                  disabled={procesando}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                >
                  {procesando ? (
                    <LoaderCircle className="w-4 h-4 animate-spin" />
                  ) : (
                    <ScanFace className="w-4 h-4" />
                  )}
                  {procesando ? 'Reconociendo...' : 'Continuar'}
                </button>
                <button
                  type="button"
                  onClick={detenerCamara}
                  disabled={procesando}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <CameraOff className="w-4 h-4" />
                  Detener
                </button>
              </>
            )}
          </div>

          <p className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
            El descriptor facial se procesa en tu navegador y se envía al servidor para compararlo con los
            rostros vinculados a cuentas activas. No se almacenan fotografías.
          </p>
        </div>
      </div>
    </div>
  );
}
