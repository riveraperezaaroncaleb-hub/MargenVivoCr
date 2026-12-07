import DocumentoLegal from '../components/legal/DocumentoLegal';

const SECCIONES = [
  {
    id: 'aceptacion',
    titulo: '1. Aceptación y capacidad',
    parrafos: [
      'Al crear una cuenta o usar MargenVivo usted acepta estos Términos y Condiciones y la Política de Privacidad. Si utiliza la plataforma en nombre de una empresa, declara que tiene autoridad para obligar a esa empresa.',
      'El registro exige marcar de forma explícita la aceptación de ambos documentos. Esa aceptación queda guardada con fecha, versión e identificador probatorio.',
    ],
  },
  {
    id: 'servicio',
    titulo: '2. Descripción del servicio',
    parrafos: [
      'MargenVivo es una plataforma multiempresa para la gestión financiera y operativa de PyMEs costarricenses. Incluye: control de inventario por costo promedio ponderado (CPP); análisis de márgenes con clasificación CABYS; registro de compras, ventas, gastos, terceros y turnos de caja; seguimiento de tipo de cambio y de indicadores del Banco Central; alertas de anomalías; ocho agentes de inteligencia artificial; consultas a servicios externos; y flujos de automatización.',
      'Podemos mejorar, modificar o retirar funciones. Cuando un cambio afecte de forma sustancial lo que usted contrató, se lo informaremos con anticipación razonable.',
    ],
  },
  {
    id: 'cuentas',
    titulo: '3. Cuentas, credenciales y roles',
    parrafos: [
      'Usted es responsable de la confidencialidad de sus credenciales y de toda actividad realizada desde su cuenta. Debe avisar de inmediato si sospecha un uso no autorizado.',
      'Cada cuenta tiene un rol: Administrador, Colaborador, Auditor o Cliente. Cada rol tiene acceso solo a las funciones que le corresponden, y la plataforma aplica esos permisos tanto en pantalla como en el servidor. Compartir una cuenta entre varias personas no está permitido.',
    ],
  },
  {
    id: 'uso-aceptable',
    titulo: '4. Uso aceptable',
    parrafos: ['Usted se compromete a no:'],
    lista: [
      'Registrar información falsa, ajena o cuyo uso no tenga autorización.',
      'Intentar acceder a datos de otra empresa, eludir los controles de acceso o alterar la bitácora de auditoría.',
      'Usar la plataforma para automatizar consultas masivas que sobrecarguen el servicio o las integraciones externas.',
      'Revender, sublicenciar o poner la plataforma a disposición de terceros sin autorización escrita.',
      'Usar los resultados de los agentes de IA para engañar a personas, clientes, proveedores o autoridades.',
    ],
  },
  {
    id: 'ia',
    titulo: '5. Alcances y limitaciones de la inteligencia artificial',
    parrafos: [
      'Los agentes de IA generan análisis, clasificaciones y borradores. Sus resultados pueden contener errores, omisiones o interpretaciones incorrectas, y pueden variar entre una ejecución y otra.',
      'Los resultados de la IA no constituyen asesoría contable, fiscal, legal, financiera ni de inversión. Usted es responsable de revisar y validar cualquier resultado antes de usarlo en decisiones, declaraciones de impuestos, pagos, contratos o comunicaciones oficiales.',
      'Los cálculos de inventario por costo promedio ponderado y de márgenes se ejecutan con reglas de negocio definidas, no con inteligencia artificial. Los agentes solo los explican o los complementan con análisis.',
      'Los textos enviados a proveedores de modelos de lenguaje están pseudonimizados. Aun así, usted debe evitar ingresar datos personales innecesarios en los campos de consulta.',
    ],
  },
  {
    id: 'datos-externos',
    titulo: '6. Datos de tipo de cambio, mercado y servicios externos',
    parrafos: [
      'Los tipos de cambio, indicadores y cotizaciones provienen de fuentes externas como el Banco Central de Costa Rica y proveedores de mercado. Pueden tener retrasos, estar temporalmente no disponibles o contener errores que no dependen de MargenVivo.',
      'Cuando una fuente no responde, la plataforma muestra la última referencia disponible o indica que no hay datos. No sustituye valores oficiales ni garantiza su exactitud.',
      'La consulta de un número de identificación en Hacienda es informativa. Su resultado no sustituye las validaciones oficiales ni el cumplimiento de sus obligaciones tributarias y de facturación electrónica.',
    ],
  },
  {
    id: 'responsabilidad-datos',
    titulo: '7. Responsabilidad sobre los datos que registra',
    parrafos: [
      'Usted es responsable de la veracidad, exactitud y legalidad de los comprobantes, terceros, inventarios y demás datos que registra en la plataforma, así como de contar con la autorización necesaria para tratar los datos de sus colaboradores, clientes y proveedores.',
      'Las acciones críticas, como el inicio de sesión, los cambios de consentimiento y las solicitudes de baja, quedan registradas en la bitácora de auditoría.',
    ],
  },
  {
    id: 'disponibilidad',
    titulo: '8. Disponibilidad y limitación de responsabilidad',
    parrafos: [
      'Hacemos esfuerzos razonables para mantener el servicio disponible, pero no garantizamos disponibilidad ininterrumpida. Pueden existir interrupciones por mantenimiento, fallas de terceros o causas de fuerza mayor.',
      'En la medida permitida por la ley, MargenVivo no responde por pérdidas indirectas, lucro cesante, decisiones tomadas con base en resultados de la IA sin validación humana, ni por la indisponibilidad de servicios de terceros.',
    ],
  },
  {
    id: 'propiedad',
    titulo: '9. Propiedad intelectual y de los datos',
    parrafos: [
      'La plataforma, su código, diseño y documentación son propiedad de sus titulares o cuentan con las licencias correspondientes. Estos términos no le transfieren ningún derecho sobre ellos.',
      'Los datos que su empresa registra son de su empresa. Usted nos autoriza a tratarlos únicamente para prestar el servicio.',
    ],
  },
  {
    id: 'baja',
    titulo: '10. Suspensión, baja y terminación',
    parrafos: [
      'Podemos suspender una cuenta que incumpla estos términos, que ponga en riesgo la seguridad del servicio o que sea utilizada de forma ilícita.',
      'Usted puede solicitar la baja de su cuenta desde la sección Perfil. La baja anonimiza sus datos personales conforme a la Política de Privacidad y conserva únicamente los registros que la ley exige, con su justificación. Recibirá una constancia en su correo.',
    ],
  },
  {
    id: 'ley-aplicable',
    titulo: '11. Ley aplicable y resolución de conflictos',
    parrafos: [
      'Estos términos se rigen por las leyes de la República de Costa Rica. Las partes procurarán resolver de buena fe cualquier controversia. Si no es posible, se someterán a los tribunales competentes de Costa Rica.',
    ],
  },
  {
    id: 'modificaciones',
    titulo: '12. Modificaciones',
    parrafos: [
      'Podemos actualizar estos términos. Cuando un cambio sea sustancial, se le pedirá aceptar la nueva versión antes de seguir usando la plataforma. El uso continuado después de la aceptación implica conformidad con la versión vigente.',
    ],
  },
  {
    id: 'contacto',
    titulo: '13. Contacto',
    parrafos: [
      'Para consultas sobre estos términos, utilice el canal de contacto que su empresa le haya indicado para la plataforma.',
    ],
  },
];

export default function TerminosPage() {
  return (
    <DocumentoLegal
      titulo="Términos y Condiciones de Uso"
      actualizado="3 de diciembre de 2026"
      introduccion="Estos términos regulan el uso de MargenVivo, incluido el uso de sus agentes de inteligencia artificial y de servicios externos. Léalos antes de crear su cuenta."
      secciones={SECCIONES}
    />
  );
}
