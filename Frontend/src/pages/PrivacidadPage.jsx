import DocumentoLegal from '../components/legal/DocumentoLegal';

const SECCIONES = [
  {
    id: 'responsables',
    titulo: '1. Quién trata sus datos',
    parrafos: [
      'MargenVivo es una plataforma multiempresa. Para los datos de cada empresa, esa empresa es la responsable del tratamiento: decide qué información registra sobre sus colaboradores, clientes y proveedores. MargenVivo actúa como encargado de ese tratamiento, según la Ley N.º 8968 de Costa Rica.',
      'Para los datos de su propia cuenta de usuario (nombre, correo, identificación, credenciales y registros de acceso), MargenVivo actúa como responsable del tratamiento, únicamente para prestar el servicio, proteger la cuenta y cumplir obligaciones legales.',
    ],
  },
  {
    id: 'datos',
    titulo: '2. Datos que tratamos',
    parrafos: ['Según su relación con la plataforma, podemos tratar las siguientes categorías de datos:'],
    lista: [
      'Datos de identificación de la cuenta: nombre completo, correo electrónico, número de identificación, departamento o área y rol asignado.',
      'Credenciales: la contraseña se guarda únicamente como resumen irreversible (bcrypt). Nunca se almacena en texto plano.',
      'Datos de la empresa y de terceros que usted registra: clientes, proveedores, compras, ventas, gastos, inventario y facturas. Son datos que la empresa carga y de los que es responsable.',
      'Registros de acceso y auditoría: fecha, hora, dirección IP, tipo de evento y usuario asociado. Sirven para la seguridad de la cuenta y la trazabilidad exigida por la empresa.',
      'Datos biométricos (opcional): descriptor facial generado en su navegador, solo si otorga consentimiento biométrico expreso. Se usa exclusivamente para iniciar sesión en su propia cuenta.',
      'Evidencia de consentimiento: versión de los términos aceptados, fecha, dirección IP en el momento de la aceptación y un hash SHA-256 que permite demostrar que la aceptación ocurrió.',
    ],
  },
  {
    id: 'finalidades',
    titulo: '3. Para qué usamos sus datos',
    parrafos: ['Utilizamos los datos únicamente para las siguientes finalidades:'],
    lista: [
      'Crear y administrar su cuenta, autenticarla y mantener la sesión de forma segura.',
      'Prestar las funciones de la plataforma: control de inventario por costo promedio ponderado, análisis de márgenes, seguimiento de tipo de cambio, alertas y reportes.',
      'Ejecutar los análisis de los agentes de inteligencia artificial que usted invoque, dentro de los límites descritos en la sección 4.',
      'Enviar comunicaciones transaccionales: restablecimiento de contraseña, constancias de consentimiento y constancias de baja.',
      'Detectar y prevenir accesos no autorizados, y atender solicitudes de derechos de la persona titular.',
      'Cumplir obligaciones legales, fiscales y contables.',
    ],
  },
  {
    id: 'inteligencia-artificial',
    titulo: '4. Uso de inteligencia artificial',
    parrafos: [
      'La plataforma incluye ocho agentes de inteligencia artificial que producen análisis, clasificaciones y borradores a partir de los datos de su empresa: extracción de facturas y comprobantes, asistente conversacional sobre documentos (RAG), generación de campañas y fichas comerciales, análisis contable, talento y productividad, triaje de atención al cliente, análisis ejecutivo de márgenes y auditoría de cumplimiento de la Ley N.º 8968.',
      'Antes de enviar cualquier texto a un proveedor externo de modelos de lenguaje, el sistema aplica pseudonimización: elimina o reemplaza correos, números de identificación, teléfonos y otros datos de contacto. Las contraseñas, los tokens y las claves no forman parte de los textos enviados a ningún proveedor de IA.',
      'Los agentes pueden equivocarse. Sus resultados son orientativos y no constituyen asesoría contable, fiscal, legal ni financiera. Toda decisión que tenga efectos sobre personas, pagos, impuestos o registros oficiales debe ser revisada y aprobada por una persona autorizada.',
      'Cada ejecución de un agente queda registrada en la bitácora de la plataforma, con su resultado, su proveedor y su estado (exitosa, parcial o fallida).',
      'Si usted considera que una decisión basada en un resultado de IA le afecta, puede solicitar la revisión humana del caso a través de los canales indicados en la sección 10.',
    ],
  },
  {
    id: 'terceros',
    titulo: '5. Terceros y consultas a integraciones externas',
    parrafos: [
      'Algunas funciones consultan servicios externos. Solo compartimos con cada uno los datos estrictamente necesarios:',
    ],
    lista: [
      'Banco Central de Costa Rica (BCCR): consulta de indicadores públicos, como tipo de cambio y tasa básica pasiva. Esta consulta no incluye datos personales.',
      'Ministerio de Hacienda de Costa Rica: consulta del estado tributario de un número de identificación que la empresa ingresa para validar a un tercero. Esta consulta se limita a ese número.',
      'Proveedores de cotizaciones de mercado (Yahoo Finance): consulta de precios públicos. No se envían datos personales.',
      'Proveedor de correo transaccional (Resend): recibe la dirección de correo del destinatario y el contenido del mensaje (restablecimiento de contraseña y constancias).',
      'Proveedores de modelos de lenguaje (por ejemplo DeepSeek, OpenAI o Gemini de Google, según la configuración del servicio): reciben texto pseudonimizado para generar el análisis del agente.',
      'Proveedores de alojamiento, base de datos y automatización (n8n): almacenan o procesan los datos bajo sus propias medidas de seguridad. Las llamadas automatizadas se firman para verificar su origen.',
    ],
  },
  {
    id: 'transferencias',
    titulo: '6. Transferencias fuera del país',
    parrafos: [
      'Algunos de los proveedores indicados pueden procesar datos fuera del territorio de Costa Rica. Seleccionamos proveedores que aplican medidas de seguridad comparables a las exigidas en la plataforma y limitamos los datos enviados a lo estrictamente necesario.',
      'MargenVivo no vende datos personales ni los cede para publicidad de terceros.',
    ],
  },
  {
    id: 'seguridad',
    titulo: '7. Medidas de seguridad',
    parrafos: [
      'Aplicamos medidas técnicas y organizativas razonables: cifrado AES-256-GCM para los campos personales sensibles en reposo, índices ciegos con HMAC para búsquedas sin exponer el dato, contraseñas con bcrypt, sesiones con token firmado en cookie de solo lectura para JavaScript, protección contra falsificación de peticiones, control de acceso por rol y límites de intentos de autenticación.',
      'Ningún sistema es completamente invulnerable. Si ocurre un incidente que afecte datos personales, lo comunicaremos a las personas afectadas y a la autoridad competente en los plazos que establezca la normativa aplicable.',
    ],
  },
  {
    id: 'conservacion',
    titulo: '8. Cuánto tiempo conservamos los datos',
    parrafos: [
      'Conservamos los datos mientras la cuenta esté activa y el tratamiento sea necesario para la finalidad para la que fueron recabados.',
      'Cuando se anonimiza una cuenta, se eliminan o reemplazan el nombre, el correo, la identificación y el departamento; se invalida la contraseña; y se eliminan todos los perfiles faciales y los tokens de recuperación. Lo que se conserva, y por qué, se detalla en la sección 9.',
    ],
  },
  {
    id: 'retencion-legal',
    titulo: '9. Datos que conservamos por obligación legal o contable',
    parrafos: [
      'Algunos registros deben conservarse aunque la cuenta se anonimice, por una obligación legal, fiscal o contable, o para demostrar el cumplimiento de la ley. Esos registros se conservan con su justificación y sin identificación directa de la persona titular:',
    ],
    lista: [
      'Consentimientos legales: prueba de la aceptación de los términos y de la política de privacidad, con versión, fecha y hash probatorio.',
      'Registros contables y fiscales de la empresa (ventas, compras, gastos y movimientos): se conservan asociados a la empresa. La referencia al usuario queda anonimizada.',
      'Bitácora de auditoría: eventos de acceso y de gobernanza, para trazabilidad de seguridad y control interno.',
      'El plazo de referencia que usa la plataforma para los registros contables y fiscales es de 5 años. El plazo exacto puede variar según la normativa tributaria y contable aplicable a cada empresa.',
    ],
  },
  {
    id: 'derechos',
    titulo: '10. Sus derechos',
    parrafos: [
      'Como persona titular de los datos, usted puede ejercer los derechos de acceso, rectificación, supresión (anonimización) y oposición sobre sus datos personales. Para la cuenta, puede solicitar la baja desde la sección Perfil, con confirmación de su contraseña. La constancia de baja se envía a su correo.',
      'Si considera que sus derechos no fueron atendidos, puede acudir a la Agencia de Protección de Datos de los Habitantes (PRODHAB) de Costa Rica.',
    ],
  },
  {
    id: 'cookies',
    titulo: '11. Cookies y almacenamiento en su navegador',
    parrafos: [
      'Usamos una cookie de sesión de solo lectura para JavaScript, necesaria para mantener su sesión, y un token de protección contra falsificación de peticiones. No usamos cookies publicitarias ni de seguimiento de terceros.',
      'Las preferencias de accesibilidad se guardan en su navegador, en su equipo, y pueden borrarse en cualquier momento.',
    ],
  },
  {
    id: 'menores',
    titulo: '12. Menores de edad',
    parrafos: [
      'La plataforma está dirigida a personas usuarias de empresas y no está pensada para menores de edad. Si una empresa registra datos de menores, es responsable de contar con la autorización legal correspondiente.',
    ],
  },
  {
    id: 'cambios',
    titulo: '13. Cambios a esta política',
    parrafos: [
      'Podemos actualizar esta política. Cuando un cambio sea sustancial, se le pedirá aceptar la nueva versión antes de seguir usando la plataforma. La fecha de última actualización aparece al inicio del documento.',
    ],
  },
  {
    id: 'contacto',
    titulo: '14. Contacto',
    parrafos: [
      'Para consultas sobre privacidad o para ejercer sus derechos, utilice la solicitud de baja desde su perfil o el canal de contacto que su empresa le haya indicado para la plataforma.',
    ],
  },
];

export default function PrivacidadPage() {
  return (
    <DocumentoLegal
      titulo="Política de Privacidad — Ley N.º 8968"
      actualizado="3 de diciembre de 2026"
      introduccion="Esta política explica qué datos personales tratamos en MargenVivo, para qué los usamos, con qué terceros los compartimos, cómo los protegemos y cómo puede ejercer sus derechos conforme a la Ley N.º 8968 de Protección de la Persona frente al Tratamiento de sus Datos Personales de Costa Rica."
      secciones={SECCIONES}
    />
  );
}
