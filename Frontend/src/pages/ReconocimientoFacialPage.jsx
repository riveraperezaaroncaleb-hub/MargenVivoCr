import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Link2,
  LoaderCircle,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';
import {
  capturarBiometriaConPruebaDeVida,
  cargarModelosFaciales,
  DETECTOR_OPTIONS,
  faceapi,
  MATCH_THRESHOLD,
  mensajeErrorCamara,
} from '../services/faceRecognition';

export default function ReconocimientoFacialPage() {
  const { user } = useAuth();
  const [perfiles, setPerfiles] = useState([]);
  const [rostros, setRostros] = useState([]);
  const [modelosListos, setModelosListos] = useState(false);
  const [cargandoModelos, setCargandoModelos] = useState(true);
  const [camaraActiva, setCamaraActiva] = useState(false);
  const [iniciandoCamara, setIniciandoCamara] = useState(false);
  const [errorCamara, setErrorCamara] = useState('');
  const [modoAprendizaje, setModoAprendizaje] = useState(false);
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [consentimiento, setConsentimiento] = useState(false);
  const [vincularCuenta, setVincularCuenta] = useState(false);
  const [estado, setEstado] = useState('Inicia la cámara para comenzar.');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const detectandoRef = useRef(false);
  const guardandoRef = useRef(false);
  const perfilesRef = useRef([]);
  const aprendizajeRef = useRef({ activo: false, nombre: '', consentimiento: false, vincularCuenta: false });
  const ultimoRegistroRef = useRef(0);
  const montadoRef = useRef(true);

  const puedeUsar = user?.rol === 'Administrador' || user?.rol === 'Colaborador';
  const userId = user?.id ?? user?.id_usuario;

  const cargarPerfiles = useCallback(async () => {
    try {
      const { data } = await axiosClient.get('/reconocimiento-facial/perfiles');
      setPerfiles(Array.isArray(data) ? data : []);
    } catch {
      toast.error('No se pudieron cargar los perfiles faciales');
    }
  }, []);

  const limpiarCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const detenerCamara = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    limpiarCanvas();
    setRostros([]);
    setCamaraActiva(false);
    setEstado('Cámara detenida.');
  }, [limpiarCanvas]);

  useEffect(() => {
    perfilesRef.current = perfiles;
  }, [perfiles]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  useEffect(() => {
    aprendizajeRef.current = {
      activo: modoAprendizaje,
      nombre: nombreNuevo,
      consentimiento,
      vincularCuenta,
    };
  }, [modoAprendizaje, nombreNuevo, consentimiento, vincularCuenta]);

  useEffect(() => {
    if (!puedeUsar) return;
    Promise.resolve().then(cargarPerfiles);
  }, [cargarPerfiles, puedeUsar]);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        await cargarModelosFaciales();
        if (activo) {
          setModelosListos(true);
          setEstado('Modelos listos. Inicia la cámara.');
        }
      } catch {
        if (activo) setErrorCamara('No se pudieron cargar los modelos de reconocimiento facial.');
      } finally {
        if (activo) setCargandoModelos(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) detenerCamara();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      detenerCamara();
    };
  }, [detenerCamara]);

  useEffect(() => {
    if (!camaraActiva || !modelosListos) return undefined;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return undefined;

    const detectar = async () => {
      if (detectandoRef.current || !video.videoWidth || !video.videoHeight) return;
      detectandoRef.current = true;
      try {
        const resultados = await faceapi
          .detectAllFaces(video, DETECTOR_OPTIONS)
          .withFaceLandmarks()
          .withFaceDescriptors();

        const dimensiones = { width: video.videoWidth, height: video.videoHeight };
        faceapi.matchDimensions(canvas, dimensiones);
        const redimensionados = faceapi.resizeResults(resultados, dimensiones);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const analizados = redimensionados.map((resultado) => {
          const descriptor = Array.from(resultado.descriptor);
          const candidatos = perfilesRef.current
            .filter((perfil) => Array.isArray(perfil.descriptor) && perfil.descriptor.length === descriptor.length)
            .map((perfil) => ({
              perfil,
              distancia: faceapi.euclideanDistance(descriptor, perfil.descriptor),
            }))
            .sort((a, b) => a.distancia - b.distancia);

          const mejor = candidatos[0];
          const conocido = mejor && mejor.distancia <= MATCH_THRESHOLD ? mejor : null;
          return { resultado, descriptor, conocido };
        });

        analizados.forEach(({ resultado, conocido }) => {
          const caja = resultado.detection.box;
          const color = conocido ? '#10B981' : '#F59E0B';
          const etiqueta = conocido
            ? `${conocido.perfil.nombre} (${conocido.distancia.toFixed(2)})`
            : 'Desconocido';

          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.strokeRect(caja.x, caja.y, caja.width, caja.height);

          ctx.font = '600 14px Inter, system-ui, sans-serif';
          const ancho = ctx.measureText(etiqueta).width;
          const etiquetaY = Math.max(0, caja.y - 28);
          ctx.fillStyle = 'rgba(15, 41, 74, 0.92)';
          ctx.fillRect(caja.x, etiquetaY, ancho + 14, 24);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(etiqueta, caja.x + 7, etiquetaY + 17);
        });

        setRostros(
          analizados.map(({ conocido }) => ({
            nombre: conocido ? conocido.perfil.nombre : 'Desconocido',
            distancia: conocido ? conocido.distancia : null,
          }))
        );

        if (analizados.length === 0) {
          setEstado('No se detecta ningún rostro. Colócate frente a la cámara.');
        } else if (analizados.some((item) => item.conocido)) {
          setEstado('Rostro reconocido.');
        } else {
          setEstado('Rostro desconocido. Activa el modo aprendizaje para registrarlo.');
        }

        const config = aprendizajeRef.current;
        if (
          config.activo &&
          config.consentimiento &&
          config.nombre.trim().length >= 2 &&
          analizados.length === 1 &&
          !analizados[0].conocido &&
          !guardandoRef.current &&
          Date.now() - ultimoRegistroRef.current > 4000
        ) {
          ultimoRegistroRef.current = Date.now();
          guardandoRef.current = true;
          try {
            setEstado('Verificando prueba de vida para registro biométrico...');
            const biometria = await capturarBiometriaConPruebaDeVida(video);
            await axiosClient.post('/reconocimiento-facial/perfiles', {
              nombre: config.nombre.trim(),
              descriptor: biometria.descriptor,
              liveness: biometria.liveness,
              consentimiento_biometrico: true,
              version_consentimiento: 'v1.0',
              id_usuario: config.vincularCuenta ? userId : undefined,
            });
            toast.success(
              config.vincularCuenta
                ? `Rostro registrado y vinculado a tu cuenta: ${config.nombre.trim()}`
                : `Rostro registrado: ${config.nombre.trim()}`
            );
            setEstado(
              config.vincularCuenta
                ? `Rostro aprendido y listo para login facial: ${config.nombre.trim()}`
                : `Rostro aprendido: ${config.nombre.trim()}`
            );
            await cargarPerfiles();
          } catch (err) {
            toast.error(err.response?.data?.error || err.message || 'No se pudo registrar el rostro');
          } finally {
            guardandoRef.current = false;
          }
        }
      } catch {
        setEstado('No se pudo procesar la imagen de la cámara.');
      } finally {
        detectandoRef.current = false;
      }
    };

    detectar();
    intervalRef.current = window.setInterval(detectar, 900);
    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [camaraActiva, modelosListos, cargarPerfiles, userId]);

  const iniciarCamara = async () => {
    setIniciandoCamara(true);
    setErrorCamara('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamaraActiva(true);
      setEstado('Cámara activa. Acerca tu rostro al centro.');
    } catch (err) {
      setErrorCamara(mensajeErrorCamara(err));
    } finally {
      setIniciandoCamara(false);
    }
  };

  const vincularPerfil = async (perfil) => {
    try {
      await axiosClient.patch(`/reconocimiento-facial/perfiles/${perfil.id_perfil_facial}/vincular`, {
        id_usuario: userId,
      });
      toast.success('Rostro vinculado a tu cuenta para login facial');
      await cargarPerfiles();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo vincular el rostro');
    }
  };

  const eliminarPerfil = async (perfil) => {
    if (!window.confirm(`¿Eliminar el rostro registrado de ${perfil.nombre}?`)) return;
    try {
      await axiosClient.delete(`/reconocimiento-facial/perfiles/${perfil.id_perfil_facial}`);
      setPerfiles((actuales) => actuales.filter((item) => item.id_perfil_facial !== perfil.id_perfil_facial));
      toast.success('Perfil facial eliminado');
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo eliminar el perfil');
    }
  };

  if (!puedeUsar) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600">
        Esta sección está disponible para usuarios con rol <strong>Administrador</strong> o{' '}
        <strong>Colaborador</strong>.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-slate-200 flex items-center gap-2">
          <ScanFace className="w-6 h-6 text-[#0284C7] dark:text-[#38BDF8]" />
          Reconocimiento Facial
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Registra rostros y reconoce personas en tiempo real. Solo se guarda el descriptor biométrico,
          nunca la imagen de la cámara.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.5fr)] gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs">
          <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wide">Cámara en vivo</h2>
            <span className="text-[11px] text-slate-200">
              {cargandoModelos ? 'Cargando modelos...' : modelosListos ? 'Modelos listos' : 'Modelos no disponibles'}
            </span>
          </div>

          <div className="p-5 space-y-4">
            <div className="relative rounded-xl overflow-hidden bg-slate-950">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="block w-full h-auto min-h-[280px] object-contain"
              />
              <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
              {!camaraActiva && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-slate-300">
                  <ScanFace className="w-12 h-12 mb-3 text-[#38BDF8]" />
                  <p className="text-sm font-semibold">La cámara está apagada</p>
                  <p className="text-xs text-slate-400 mt-1">Inicia la cámara para detectar y registrar rostros.</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!camaraActiva ? (
                <button
                  type="button"
                  onClick={iniciarCamara}
                  disabled={!modelosListos || iniciandoCamara}
                  className="btn btn-primary"
                >
                  {iniciandoCamara ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                  {iniciandoCamara ? 'Iniciando...' : 'Iniciar cámara'}
                </button>
              ) : (
                <button type="button" onClick={detenerCamara} className="btn btn-danger">
                  <CameraOff className="w-4 h-4" />
                  Detener cámara
                </button>
              )}
              <span className="text-xs text-slate-600 dark:text-slate-300">{estado}</span>
            </div>

            {errorCamara && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {errorCamara}
              </p>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-4 space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modoAprendizaje}
                  onChange={(e) => setModoAprendizaje(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0284C7]"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Modo aprendizaje automático
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Cuando aparezca un rostro desconocido, se registrará automáticamente con el nombre indicado.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Nombre de la persona
                  </label>
                  <input
                    type="text"
                    value={nombreNuevo}
                    onChange={(e) => setNombreNuevo(e.target.value)}
                    disabled={!modoAprendizaje}
                    placeholder="Ej. María Pérez"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm dark:bg-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 md:pt-6 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentimiento}
                    onChange={(e) => setConsentimiento(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>
                    La persona autoriza el uso de su descriptor facial para reconocimiento (Ley 8968).
                  </span>
                </label>
              </div>

              {userId && (
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vincularCuenta}
                    onChange={(e) => setVincularCuenta(e.target.checked)}
                    disabled={!modoAprendizaje}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0284C7] disabled:opacity-60"
                  />
                  <span>
                    Vincular este rostro a mi cuenta ({user?.nombre ?? user?.nombre_completo}) para iniciar sesión con el rostro.
                  </span>
                </label>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                Se almacena un vector numérico de 128 valores, no fotografías. Puedes eliminar cualquier perfil
                desde esta misma pantalla.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs">
            <div className="bg-[#0F172A] text-white px-5 py-3">
              <h2 className="text-sm font-bold uppercase tracking-wide">Rostros detectados</h2>
            </div>
            <div className="p-5">
              {rostros.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">Todavía no hay rostros en pantalla.</p>
              ) : (
                <div className="space-y-2">
                  {rostros.map((rostro, indice) => (
                    <div
                      key={`${rostro.nombre}-${indice}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 px-3 py-2"
                    >
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {rostro.nombre}
                      </span>
                      <span
                        className={`badge ${rostro.nombre === 'Desconocido' ? 'badge-warn' : 'badge-ok'}`}
                      >
                        {rostro.distancia === null ? 'Sin coincidencia' : `Distancia ${rostro.distancia.toFixed(2)}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs">
            <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wide">Perfiles registrados ({perfiles.length})</h2>
              <button
                type="button"
                onClick={cargarPerfiles}
                className="text-slate-200 hover:text-white transition-colors cursor-pointer"
                title="Recargar perfiles"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              {perfiles.length === 0 ? (
                <div className="text-center py-6">
                  <UserPlus className="w-8 h-8 mx-auto text-[#38BDF8] mb-2" />
                  <p className="text-sm text-slate-500 dark:text-slate-400">Aún no hay rostros registrados.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {perfiles.map((perfil) => (
                    <div
                      key={perfil.id_perfil_facial}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {perfil.nombre}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {perfil.creado_en ? new Date(perfil.creado_en).toLocaleString('es-CR') : 'Sin fecha'}
                          {perfil.id_usuario ? (
                            <span className="badge badge-ok ml-2">
                              {Number(perfil.id_usuario) === Number(userId)
                                ? 'Mi rostro (login habilitado)'
                                : 'Cuenta vinculada'}
                            </span>
                          ) : (
                            <span className="badge badge-warn ml-2">Sin cuenta</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {!perfil.id_usuario && (
                          <button
                            type="button"
                            onClick={() => vincularPerfil(perfil)}
                            className="p-2 rounded-lg text-[#0284C7] hover:bg-slate-100 dark:hover:bg-[#0F172A]/90 transition-colors cursor-pointer"
                            title="Vincular este rostro a mi cuenta para login facial"
                          >
                            <Link2 className="w-4 h-4" />
                          </button>
                        )}
                        {user?.rol === 'Administrador' && (
                          <button
                            type="button"
                            onClick={() => eliminarPerfil(perfil)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title={`Eliminar rostro de ${perfil.nombre}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
