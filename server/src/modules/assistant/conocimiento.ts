import type { UserRole } from "@parautos/shared";

export type EnlaceConocimiento = {
  route: string;
  label: string;
  roles?: UserRole[];
};

export type ArticuloAsistente = {
  id: string;
  titulo: string;
  categoria: string;
  resumen: string;
  contenido: string;
  pasos: string[];
  consejos: string[];
  advertencias: string[];
  palabrasClave: string[];
  enlaces: EnlaceConocimiento[];
  roles?: UserRole[];
  preguntasSugeridas: string[];
};

const operacion: UserRole[] = ["SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"];
const administracion: UserRole[] = ["SUPERADMINISTRADOR", "ADMINISTRADOR"];
const superadministracion: UserRole[] = ["SUPERADMINISTRADOR"];

export const articulos: ArticuloAsistente[] = [
  {
    id: "vision-general",
    titulo: "Cómo funciona PARAUTOS de principio a fin",
    categoria: "General",
    resumen: "La orden de servicio es el centro del sistema: recepción, diagnóstico, cotización, repuestos, reparación, control final y entrega.",
    contenido:
      "PARAUTOS es un sistema de gestión operativa para un taller automotriz. La unidad central es la orden de servicio: un vehículo ingresa, se documenta su estado, se diagnostica, se cotiza, se aprueba, se gestionan los repuestos, se repara, se controla y se entrega.\n\nEl recorrido normal tiene siete etapas: recepción con evidencia, diagnóstico y cotización, aprobación del cliente, gestión de repuestos, reparación, control final y publicación/entrega. Cada etapa deja rastro en la orden, en la auditoría y, cuando corresponde, en documentos PDF generados desde el navegador.\n\nEl sistema no maneja cobros, facturación electrónica, inventario maestro ni integración con aseguradoras. Los repuestos se controlan por solicitud y seguimiento, no por stock.",
    pasos: [
      "Crea la orden desde Nueva orden y completa la recepción con checklist, daños, evidencias y firma.",
      "Registra el diagnóstico en la pestaña Recepción del detalle de la orden.",
      "Prepara la cotización en la pestaña Cotización, guárdala como borrador y crea la versión.",
      "Marca la cotización como enviada y, cuando el cliente acepte, apruébala.",
      "Si hay repuestos, gestiona la solicitud hasta recibirlos; si no hay, inicia la reparación.",
      "Verifica toda la mano de obra en Control final y registra el control.",
      "Publica lista para entrega y registra la entrega con conformidad.",
    ],
    consejos: [
      "Usa la campana de notificaciones para ubicar pendientes de diagnóstico, cotización, repuestos y control.",
      "El buscador de este asistente acepta el nombre de la pantalla, una acción o un código de error.",
    ],
    advertencias: [
      "No existe botón para cancelar una orden desde la operación normal; la cancelación solo está disponible como corrección excepcional del superadministrador.",
      "Una recepción y su PDF son inmutables; los cambios posteriores se registran como correcciones auditadas.",
    ],
    palabrasClave: ["parautos", "sistema", "flujo", "proceso", "recorrido", "taller", "orden de servicio", "caso", "ciclo completo", "funcionamiento", "como funciona", "para que sirve"],
    enlaces: [
      { route: "dashboard", label: "Ir al panel principal", roles: operacion },
      { route: "new", label: "Crear una orden", roles: operacion },
      { route: "orders", label: "Ver órdenes", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cuál es el recorrido completo de una orden?",
      "¿Qué módulos tiene PARAUTOS?",
      "¿Qué significan los estados de la orden?",
    ],
  },
  {
    id: "roles-permisos",
    titulo: "Roles, permisos y alcance de cada usuario",
    categoria: "General",
    resumen: "Superadministrador, administrador y asesor comparten la operación; reportes, auditoría, usuarios y modo demo tienen restricciones.",
    contenido:
      "PARAUTOS tiene tres roles. El Superadministrador puede operar todos los módulos, administrar usuarios, consultar reportes y auditoría, y activar el modo demo. El Administrador puede operar el flujo completo y consultar reportes y auditoría, pero no administra usuarios ni activa el demo. El Asesor puede operar el flujo completo de órdenes, cotizaciones, repuestos y control final, pero no ve Reportes, Auditoría, Usuarios ni Modo demo.\n\nNo existe aislamiento por asesor: cualquier usuario operativo puede ver y trabajar cualquier orden. Tampoco hay separación de funciones entre quien cotiza, aprueba, controla y entrega. La interfaz oculta opciones según el rol, pero el backend vuelve a validar los permisos.",
    pasos: [
      "Si no ves un módulo en el menú, revisa tu rol en el perfil de usuario.",
      "Si necesitas reportes o auditoría, solicita que un superadministrador cambie tu rol a Administrador.",
      "Si necesitas crear o editar cuentas, solo un Superadministrador puede hacerlo.",
    ],
    consejos: [
      "El rol se muestra debajo de tu nombre en el menú de perfil.",
      "Las restricciones se aplican en la API aunque la opción no aparezca en pantalla.",
    ],
    advertencias: [
      "Un asesor no puede entrar a Reportes, Auditoría ni Usuarios aunque conozca la ruta.",
      "El modo demo solo está disponible para el Superadministrador.",
    ],
    palabrasClave: ["rol", "roles", "permiso", "permisos", "asesor", "administrador", "superadministrador", "usuario", "cuenta", "acceso", "rbac", "no puedo entrar", "no veo el menu", "restriccion"],
    enlaces: [
      { route: "users", label: "Administrar usuarios", roles: superadministracion },
      { route: "reports", label: "Abrir reportes", roles: administracion },
      { route: "configuration", label: "Abrir configuración", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué puede hacer un asesor?",
      "¿Quién puede ver reportes?",
      "¿Por qué no veo el módulo de usuarios?",
    ],
  },
  {
    id: "acceso-sesion",
    titulo: "Iniciar sesión, sesión y cambio de contraseña",
    categoria: "Cuenta",
    resumen: "El acceso usa usuario o correo y contraseña; la sesión vive en una cookie HttpOnly y se puede cerrar desde el perfil.",
    contenido:
      "Para ingresar usa tu usuario o correo electrónico y tu contraseña. Si es la primera puesta en marcha y no existe ningún usuario activo, la aplicación muestra el formulario de configuración inicial, que crea el primer Superadministrador con el token y correo configurados en el servidor.\n\nLa sesión se guarda en una cookie HttpOnly y no en JavaScript. Al cerrar sesión se revoca la sesión y se limpia la caché de consultas. Puedes cambiar tu contraseña desde el menú de perfil: se exige la contraseña actual y la nueva debe tener entre 12 y 128 caracteres.",
    pasos: [
      "Escribe tu usuario o correo y tu contraseña.",
      "Si olvidaste la contraseña, pide a un Superadministrador que la restablezca desde Usuarios.",
      "Para cambiarla, abre el menú de perfil y elige Cambiar contraseña.",
      "Ingresa la contraseña actual y confirma la nueva dos veces.",
    ],
    consejos: [
      "Si recargas la página volverás al panel principal; la navegación interna no genera URLs profundas.",
      "Al cambiar la contraseña, por seguridad se recomienda volver a iniciar sesión.",
    ],
    advertencias: [
      "No existe recuperación automática de contraseña por correo.",
      "El cambio de contraseña no revoca automáticamente otras sesiones abiertas.",
    ],
    palabrasClave: ["login", "iniciar sesion", "entrar", "contrasena", "clave", "password", "sesion", "cerrar sesion", "logout", "cookie", "credenciales", "no puedo entrar", "olvide mi contrasena", "cambiar contrasena"],
    enlaces: [
      { route: "configuration", label: "Abrir configuración", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo cambio mi contraseña?",
      "¿Qué hago si olvidé mi contraseña?",
      "¿Por qué se cierra mi sesión?",
    ],
  },
  {
    id: "configuracion",
    titulo: "Configuración de la aplicación",
    categoria: "Administración",
    resumen: "La configuración reúne parámetros operativos y tarifas de aseguradoras; algunos valores se administran desde el servidor.",
    contenido:
      "El módulo Configuración muestra parámetros de la aplicación y la configuración de tarifas por aseguradora, usadas como referencia al cotizar mano de obra. Está disponible para los tres roles, aunque no todos los cambios son editables desde la interfaz.\n\nLos datos sensibles de conexión, almacenamiento y servicios externos se configuran en las variables de entorno del servidor, no desde la pantalla. Si un valor no aparece o está bloqueado, consulta con el administrador del despliegue.",
    pasos: [
      "Abre Configuración desde el menú lateral.",
      "Revisa las tarifas o parámetros que necesites consultar.",
      "Si un cambio no está disponible, solicítalo al responsable del despliegue.",
    ],
    consejos: [
      "Las tarifas de aseguradora se usan como valor inicial al crear partidas de mano de obra.",
      "La moneda de la cotización puede ser PEN o USD.",
    ],
    advertencias: [
      "No cambies variables de entorno en producción sin una copia de seguridad y una ventana de mantenimiento.",
    ],
    palabrasClave: ["configuracion", "ajustes", "parametros", "tarifas", "aseguradora", "igv", "moneda", "setup", "configurar", "variables de entorno"],
    enlaces: [
      { route: "configuration", label: "Abrir configuración", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Dónde cambio las tarifas de las aseguradoras?",
      "¿Quién puede editar la configuración?",
    ],
  },
  {
    id: "panel-principal",
    titulo: "Panel principal, indicadores y pendientes",
    categoria: "Operación",
    resumen: "Resume el estado del taller con indicadores clicables, siniestros pendientes, recordatorios y accesos directos.",
    contenido:
      "El panel principal muestra cuatro indicadores clicables: cotizaciones pendientes, espera de aprobación, espera de repuestos y en reparación. Al seleccionar uno se abre el listado de órdenes con ese filtro. También muestra una alerta de siniestros pendientes, un bloque de pendientes operativos y la distribución por estado.\n\nLas órdenes entregadas y canceladas no aparecen como indicadores principales; se consultan en el listado y en el detalle. Al iniciar sesión o cambiar de modo se muestra una vez por sesión un recordatorio con los pendientes operativos.",
    pasos: [
      "Revisa los cuatro indicadores superiores para conocer la carga del taller.",
      "Haz clic en un indicador para abrir el listado filtrado por ese estado.",
      "Usa el bloque de pendientes para ir directo a la recepción o a la cotización de una orden.",
      "Atiende la alerta de siniestros pendientes si hay casos de aseguradora sin número de siniestro.",
    ],
    consejos: [
      "La campana de la cabecera complementa el panel con notificaciones tipadas por área.",
      "El estado de sincronización de la cabecera indica si la última consulta falló o está cargando.",
    ],
    advertencias: [
      "El panel no reemplaza al listado: para buscar una orden concreta usa Órdenes.",
    ],
    palabrasClave: ["panel", "dashboard", "inicio", "indicadores", "metricas", "pendientes", "recordatorio", "siniestros pendientes", "resumen", "carga del taller", "estado del taller"],
    enlaces: [
      { route: "dashboard", label: "Ir al panel principal", roles: operacion },
      { route: "orders", label: "Abrir órdenes", roles: operacion },
      { route: "quotes", label: "Abrir cotizaciones", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué significan los indicadores del panel?",
      "¿Cómo llego a una orden pendiente?",
      "¿Por qué no veo órdenes entregadas en el panel?",
    ],
  },
  {
    id: "nueva-orden",
    titulo: "Crear una orden y completar la recepción",
    categoria: "Recepción",
    resumen: "El wizard tiene seis pasos: datos, checklist, consideraciones, daños, evidencias y resumen con firma.",
    contenido:
      "Nueva orden abre un wizard de seis pasos: Datos, Checklist, Consideraciones, Daños, Evidencias y Resumen. El formulario se guarda automáticamente en el navegador y, tras una pausa breve, en el servidor como borrador por usuario. Al restaurar, el borrador remoto tiene prioridad; si falla la consulta se usa el borrador local.\n\nLa orden se crea cuando el checklist está completo o se deja pendiente con consentimiento, los términos están aceptados y la firma existe. La creación guarda la orden, la recepción y la firma en una sola transacción. Las evidencias se suben después; si una carga falla, la orden ya existe y el wizard permite reintentar las cargas sin crear una segunda orden.",
    pasos: [
      "Abre Nueva orden desde el menú o desde el panel.",
      "Completa los datos del cliente y del vehículo; la consulta local se dispara al salir del documento o de la placa.",
      "Responde el checklist de 44 ítems o déjalo pendiente con consentimiento del cliente.",
      "Selecciona consideraciones y marca los daños sobre los diagramas.",
      "Adjunta hasta 15 fotografías y la evaluación manuscrita si corresponde.",
      "Revisa el resumen, acepta los términos y firma en el canvas.",
      "Confirma la creación y espera la subida de evidencias; si falla, usa Reintentar cargas.",
    ],
    consejos: [
      "Puedes salir y volver: el borrador se recupera al regresar al wizard.",
      "La placa se normaliza automáticamente; si no coincide con un formato peruano conocido, la interfaz pide confirmación.",
      "Puedes usar la cámara trasera desde el paso de evidencias si el navegador lo permite.",
    ],
    advertencias: [
      "No se puede crear la orden sin firma, sin aceptación de términos y sin checklist completo o pendiente con consentimiento.",
      "Un conflicto de borrador significa que otra pestaña o sesión guardó una versión distinta; revisa antes de sobrescribir.",
      "Si la orden ya se creó y fallaron las fotos, no vuelvas a crear la orden: reintenta las cargas.",
    ],
    palabrasClave: ["nueva orden", "crear orden", "recepcion", "wizard", "asistente", "pasos", "borrador", "autoguardado", "firma", "checklist", "evidencias", "fotos", "crear caso", "registrar vehiculo", "ingreso"],
    enlaces: [
      { route: "new", label: "Crear una orden", roles: operacion },
      { route: "orders", label: "Ver órdenes", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué datos pide la recepción?",
      "¿Cómo se guarda el borrador de recepción?",
      "¿Qué hago si fallan las fotos después de crear la orden?",
    ],
  },
  {
    id: "recepcion-datos",
    titulo: "Datos del cliente, vehículo, modalidad y siniestro",
    categoria: "Recepción",
    resumen: "Documento, placa, modalidad y siniestro determinan la identidad del caso y varias validaciones posteriores.",
    contenido:
      "En el paso Datos se registra el documento (DNI de 8 dígitos, RUC de 11 o carné de extranjería), nombre o razón social, teléfono y correo opcionales, placa, marca, modelo, año, VIN, color, tipo de color y carrocería. También se registra la modalidad, el kilometraje, el combustible y si el diagnóstico queda pendiente.\n\nLas modalidades PARTICULAR, PACIFICO, MAPFRE, LA_POSITIVA, RIMAC y QUALITAS determinan el tratamiento del siniestro. PARTICULAR no admite siniestro. Las aseguradoras exigen número de siniestro o recordatorio pendiente, pero nunca ambos. El número puede completarse después desde el detalle de la orden.",
    pasos: [
      "Escribe el documento y espera la consulta local al salir del campo.",
      "Si lo deseas, usa la consulta externa Factiliza para recuperar datos; revisa y corrige lo recuperado.",
      "Ingresa la placa y confirma el vehículo recuperado o completa los datos manualmente.",
      "Elige la modalidad y registra el siniestro o marca Siniestro pendiente.",
      "Completa kilometraje, combustible y la marca de diagnóstico pendiente si corresponde.",
    ],
    consejos: [
      "La placa se guarda normalizada, por ejemplo ABC-123 o E ABC-123.",
      "La consulta externa es opcional: si Factiliza no está configurado o falla, puedes continuar manualmente.",
      "El VIN, si se informa, debe tener 17 caracteres válidos.",
    ],
    advertencias: [
      "Una modalidad particular con siniestro produce un error de validación.",
      "Si la placa y el VIN no corresponden al mismo vehículo registrado, el sistema rechaza la creación con VEHICLE_IDENTITY_CONFLICT.",
    ],
    palabrasClave: ["documento", "dni", "ruc", "carne de extranjeria", "cliente", "vehiculo", "placa", "vin", "marca", "modelo", "color", "carroceria", "modalidad", "siniestro", "aseguradora", "factiliza", "consulta", "kilometraje", "combustible", "particular", "pacifico", "mapfre", "rimac", "qualitas"],
    enlaces: [
      { route: "new", label: "Crear una orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué formatos de placa acepta el sistema?",
      "¿Cuándo es obligatorio el número de siniestro?",
      "¿Cómo consulto un DNI o una placa?",
    ],
  },
  {
    id: "checklist-recepcion",
    titulo: "Checklist de recepción de 44 ítems",
    categoria: "Recepción",
    resumen: "Cuatro categorías, respuestas SI/NO, observaciones y opción de dejar el inventario pendiente con consentimiento.",
    contenido:
      "El checklist de recepción tiene cuatro categorías y 44 ítems activos. Cada ítem se responde SI o NO y admite una observación. Puedes marcar una categoría completa como conforme y deshacer esa acción por categoría. No se avanza si falta algún ítem.\n\nSi el cliente no puede completar el inventario en ese momento, el wizard permite dejar el checklist pendiente, pero exige registrar el consentimiento del cliente. En el detalle de la orden, la pestaña Recepción permite completar posteriormente un checklist pendiente cuando la orden aún no está entregada ni cancelada.",
    pasos: [
      "Responde cada ítem de la categoría actual.",
      "Agrega observaciones en los ítems que lo requieran.",
      "Usa Marcar categoría conforme solo si todos los ítems están revisados.",
      "Si dejas el checklist pendiente, activa la casilla de consentimiento del cliente.",
      "Completa el checklist pendiente desde la pestaña Recepción del detalle antes de cerrar la orden.",
    ],
    consejos: [
      "Las observaciones ayudan a sustentar diferencias con el cliente al momento de la entrega.",
      "El checklist forma parte de la evidencia de recepción y del PDF inmutable.",
    ],
    advertencias: [
      "Un checklist incompleto impide crear la orden salvo que se deje pendiente con consentimiento.",
      "No se puede modificar el checklist de una orden entregada o cancelada.",
    ],
    palabrasClave: ["checklist", "inventario", "inspeccion", "revision", "44 items", "categorias", "si no", "observacion", "conforme", "pendiente", "consentimiento", "estado del vehiculo"],
    enlaces: [
      { route: "new", label: "Ir al wizard de recepción", roles: operacion },
      { route: "orders", label: "Buscar la orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cuántos ítems tiene el checklist?",
      "¿Qué pasa si dejo el checklist pendiente?",
      "¿Puedo completar el checklist después?",
    ],
  },
  {
    id: "diagnostico-recepcion",
    titulo: "Diagnóstico y evaluación manuscrita",
    categoria: "Recepción",
    resumen: "El diagnóstico se describe en la recepción y puede adjuntarse como evaluación manuscrita; el recordatorio se cierra al cargar el archivo.",
    contenido:
      "El diagnóstico es la evaluación técnica con la que nace la orden. En la recepción se registra una descripción y, si existe, la evaluación manuscrita del técnico o del cliente. La evaluación se adjunta como imágenes y puede tener varias páginas; se marca su legibilidad (LEGIBLE, ILEGIBLE o PENDIENTE) y su estado de revisión (PENDIENTE_REVISION o REVISADA).\n\nSi al crear la orden todavía no tienes la evaluación, puedes dejar marcado Diagnóstico pendiente. La campana mostrará la alerta Diagnóstico pendiente y el panel principal la incluirá en los pendientes operativos. El recordatorio se cierra automáticamente cuando se carga el archivo desde la pestaña Recepción. Cada carga deja un evento DIAGNOSIS_UPLOADED en la auditoría.\n\nLa evaluación también se usa como referencia visual en la cotización: el editor permite abrirla en un visor con zoom, paneo y navegación entre páginas.",
    pasos: [
      "En el wizard, paso Evidencias, adjunta la evaluación manuscrita si la tienes.",
      "Indica la legibilidad y el estado de revisión de la evaluación.",
      "Si no está disponible, marca Diagnóstico pendiente antes de crear la orden.",
      "Abre la orden, entra a la pestaña Recepción y usa Cargar evaluación o Agregar páginas.",
      "Confirma que la descripción registrada y las páginas visibles correspondan al caso.",
      "En la cotización, usa Ver diagnóstico para abrir el visor de referencia.",
    ],
    consejos: [
      "La evaluación admite varias páginas; puedes agregarlas después sin reemplazar las anteriores.",
      "El recordatorio de diagnóstico pendiente desaparece cuando la primera carga se completa.",
      "La legibilidad ayuda a distinguir una evaluación utilizable de una que requiere reemplazo.",
    ],
    advertencias: [
      "Solo se aceptan imágenes JPEG, PNG o WEBP de hasta 5 MB por archivo; un PDF no se acepta en este campo.",
      "El diagnóstico no reemplaza la cotización: es la evaluación técnica de referencia para prepararla.",
      "Si la orden ya fue creada y la evaluación falló, no vuelvas a crear la orden: usa la pestaña Recepción.",
    ],
    palabrasClave: ["diagnostico", "diagnóstico", "evaluacion", "evaluación", "evaluacion manuscrita", "diagnostico pendiente", "subir diagnostico", "cargar evaluacion", "paginas", "legible", "ilegible", "revision", "recordatorio", "diagnosis_uploaded", "informe tecnico"],
    enlaces: [
      { route: "orders", label: "Buscar la orden", roles: operacion },
      { route: "new", label: "Crear una orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo cargo un diagnóstico pendiente?",
      "¿Puedo adjuntar varias páginas de la evaluación?",
      "¿Qué significa que la evaluación esté ilegible?",
    ],
  },
  {
    id: "danos-evidencia",
    titulo: "Daños, fotografías, evaluación manuscrita y firma",
    categoria: "Recepción",
    resumen: "Los daños se marcan sobre diagramas; las evidencias admiten JPEG, PNG o WEBP de hasta 5 MB y la firma es un PNG.",
    contenido:
      "El paso Daños permite marcar trazos libres sobre cuatro variantes de carrocería (V1 a V4) y cinco vistas por variante (01 a 05). Cada trazo se guarda como puntos normalizados entre 0 y 1 y puede llevar una descripción. Se pueden deshacer trazos y se admiten hasta 100 daños en el contrato.\n\nEl paso Evidencias admite hasta 15 fotografías JPEG, PNG o WEBP de máximo 5 MB cada una. También permite una evaluación manuscrita adicional, que se guarda con la categoría EVALUACION_MANUSCRITA. La firma del cliente se captura en un canvas y se convierte a una imagen PNG dentro de la creación de la orden.",
    pasos: [
      "Elige la variante de carrocería y la vista correcta.",
      "Dibuja el daño y agrega una descripción si ayuda a identificarlo.",
      "Repite el proceso para cada zona dañada.",
      "Adjunta las fotografías y la evaluación manuscrita si existe.",
      "En el resumen, firma dentro del recuadro y confirma la creación.",
    ],
    consejos: [
      "Toma las fotos con buena luz y desde una distancia que permita ubicar el daño.",
      "La evaluación manuscrita se puede ampliar con zoom y paneo desde el editor de cotización.",
    ],
    advertencias: [
      "Los archivos que no sean JPEG, PNG o WEBP, o que superen 5 MB, son rechazados.",
      "La firma es una imagen, no una firma digital certificada.",
      "La recepción original no se reescribe; las correcciones se registran aparte.",
    ],
    palabrasClave: ["danos", "daño", "diagrama", "carroceria", "v1", "v2", "v3", "v4", "vistas", "fotos", "fotografias", "evidencias", "imagenes", "camara", "evaluacion manuscrita", "firma", "png", "5 mb", "15 fotos"],
    enlaces: [
      { route: "new", label: "Ir al wizard de recepción", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cuántas fotos puedo adjuntar?",
      "¿Qué formatos de imagen acepta?",
      "¿Cómo se guarda la firma del cliente?",
    ],
  },
  {
    id: "ordenes-listado",
    titulo: "Buscar y filtrar órdenes",
    categoria: "Órdenes",
    resumen: "El listado permite buscar por cliente, placa, marca, modelo u orden, y filtrar por estado, modalidad y siniestro pendiente.",
    contenido:
      "El módulo Órdenes muestra las órdenes del taller con búsqueda libre por cliente, placa, marca, modelo o número de orden. Se puede filtrar por estado, por modalidad y por la casilla Siniestro pendiente. La tabla muestra placa, vehículo, orden, cliente, modalidad, estado, antigüedad y acceso al detalle.\n\nLos listados son paginados. La página y el tamaño se reflejan en la URL de la consulta, pero la navegación interna no genera URLs profundas para una orden concreta. Al recargar la página vuelves al panel principal.",
    pasos: [
      "Abre Órdenes desde el menú lateral.",
      "Escribe en el buscador el número de orden, la placa, el cliente o el vehículo.",
      "Combina los filtros de estado, modalidad o siniestro pendiente.",
      "Haz clic en una fila para abrir el detalle de la orden.",
    ],
    consejos: [
      "El filtro de antigüedad se usa en reportes y listas de pendientes; en órdenes se muestra la antigüedad calculada.",
      "Si no encuentras una orden, limpia los filtros antes de concluir que no existe.",
    ],
    advertencias: [
      "No hay URLs para compartir una orden; comparte el número de orden o la placa.",
    ],
    palabrasClave: ["ordenes", "listado", "buscar orden", "filtrar", "filtros", "estado", "modalidad", "siniestro pendiente", "antiguedad", "paginacion", "tabla", "casos", "servicios"],
    enlaces: [
      { route: "orders", label: "Abrir órdenes", roles: operacion },
      { route: "quotes", label: "Abrir cotizaciones", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo busco una orden por placa?",
      "¿Qué filtros tiene el listado de órdenes?",
      "¿Por qué no aparece una orden entregada?",
    ],
  },
  {
    id: "detalle-orden",
    titulo: "Detalle de la orden y sus seis pestañas",
    categoria: "Órdenes",
    resumen: "Resumen, Recepción, Cotización, Repuestos, Control final e Historial concentran la operación del caso.",
    contenido:
      "El detalle de la orden se organiza en seis pestañas. Resumen muestra identidad, vehículo, modalidad, siniestro, asesor, estados y datos operativos. Recepción contiene checklist, consideraciones, daños, evidencias, diagnóstico y PDF de recepción. Cotización incluye el editor, el historial de versiones y las exportaciones. Repuestos muestra los repuestos del caso y su seguimiento. Control final permite verificar, cerrar, publicar y entregar. Historial resume los eventos de auditoría de la orden.\n\nEn Resumen puedes corregir datos operativos con un motivo, registrar un siniestro pendiente y abrir adjuntos. La corrección está deshabilitada en órdenes entregadas o canceladas. El superadministrador dispone además de acciones excepcionales: revertir a cotización pendiente, forzar inicio de reparación, restablecer a recepción inicial y cancelar y archivar.",
    pasos: [
      "Abre la orden desde el listado o desde una notificación.",
      "Usa Resumen para revisar identidad y estados, o para corregir datos operativos.",
      "Avanza a Recepción, Cotización, Repuestos y Control final según la etapa.",
      "Consulta Historial para ver los eventos registrados.",
    ],
    consejos: [
      "El código público y la placa son los datos que el cliente necesita para el seguimiento.",
      "Las acciones del superadministrador exigen un motivo y quedan auditadas.",
    ],
    advertencias: [
      "La recepción y su PDF no se editan; usa correcciones operativas auditadas.",
      "No se puede reabrir el control de una orden entregada.",
    ],
    palabrasClave: ["detalle", "pestanas", "resumen", "recepcion", "cotizacion", "repuestos", "control final", "historial", "corregir datos", "datos operativos", "siniestro pendiente", "superadministrador", "revertir", "archivar", "reset"],
    enlaces: [
      { route: "orders", label: "Abrir órdenes", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo corrijo el teléfono de una orden?",
      "¿Cómo completo un siniestro pendiente?",
      "¿Qué acciones puede hacer el superadministrador?",
    ],
  },
  {
    id: "cotizaciones",
    titulo: "Crear, versionar y aprobar una cotización",
    categoria: "Cotizaciones",
    resumen: "La cotización se guarda como borrador, se convierte en versión, se envía y se aprueba; cada versión es una instantánea auditable.",
    contenido:
      "En la pestaña Cotización de una orden se prepara un borrador separado del historial de versiones. El borrador no se autoguarda: usa Guardar borrador. Las partidas iniciales son planchado, pintura, mecánica y repuesto; cada línea tiene descripción, cantidad, precio unitario, descuento e IGV opcional. La cantidad se normaliza a tres decimales y el precio a dos.\n\nAl crear una versión, el borrador se convierte en una instantánea. La primera versión nace PENDIENTE y no exige motivo. Desde la segunda versión se exige un motivo de ajuste. Una versión PENDIENTE puede editarse o eliminarse; una ENVIADA no se edita ni se elimina; una APROBADA no se edita, elimina ni reemplaza. Aprobar una cotización con repuestos genera la solicitud de repuestos.",
    pasos: [
      "Abre la orden y entra a la pestaña Cotización.",
      "Elige moneda PEN o USD y marca si el servicio no requiere repuestos.",
      "Agrega las partidas de mano de obra y, si corresponde, de repuestos.",
      "Guarda el borrador y crea la versión V1.",
      "Marca la versión como enviada cuando se entregue al cliente.",
      "Cuando el cliente acepte, aprueba la versión.",
      "Si hay repuestos, genera la solicitud desde la versión aprobada.",
    ],
    consejos: [
      "El total que muestra el editor es sin IGV; el IGV se aplica según la configuración de la cotización.",
      "El diagnóstico manuscrito se puede abrir en un visor flotante con zoom y cambio de página.",
      "Puedes exportar la cotización a PDF, Excel y orden de trabajo.",
    ],
    advertencias: [
      "No existe estado RECHAZADA en el flujo de cotizaciones de una orden.",
      "No hay firma del cliente en la cotización.",
      "Si la versión no tiene líneas, no se puede crear ni enviar.",
      "Una cotización aprobada con repuestos no permite iniciar la reparación hasta generar y recibir los repuestos.",
    ],
    palabrasClave: ["cotizacion", "cotizar", "presupuesto", "proforma", "version", "borrador", "partidas", "mano de obra", "planchado", "pintura", "mecanica", "repuesto", "moneda", "pen", "usd", "igv", "descuento", "enviar", "aprobar", "reemplazar", "motivo", "pdf", "excel"],
    enlaces: [
      { route: "quotes", label: "Abrir cotizaciones", roles: operacion },
      { route: "orders", label: "Buscar la orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo creo la versión 1 de una cotización?",
      "¿Por qué no puedo editar una cotización enviada?",
      "¿Qué pasa al aprobar una cotización con repuestos?",
    ],
  },
  {
    id: "cotizaciones-independientes",
    titulo: "Cotizaciones independientes y vínculo con una orden",
    categoria: "Cotizaciones",
    resumen: "Permiten cotizar antes o después de registrar el caso; se pueden vincular a una orden y generar una solicitud de repuestos.",
    contenido:
      "El módulo Cotizaciones tiene dos pestañas: Cotizaciones de órdenes y Cotizaciones independientes. Una cotización independiente se crea con la placa como dato obligatorio y datos opcionales de vehículo, cliente, seguro y siniestro. Sirve para preparar un presupuesto antes de que exista una orden o para cotizaciones que luego se vinculan a un caso.\n\nLos estados de una cotización independiente son BORRADOR, ENVIADA, APROBADA, RECHAZADA y CANCELADA. Una cotización aprobada puede vincularse a una orden abierta y generar una solicitud de repuestos con las partidas de repuesto. El superadministrador puede aplicar una excepción con motivo para cambiar estado o vínculo.",
    pasos: [
      "Abre Cotizaciones y elige Nueva cotización o la pestaña de independientes.",
      "Registra la placa y los datos disponibles.",
      "Agrega partidas de mano de obra y repuestos, guarda y envía.",
      "Cuando se apruebe, vincula la orden desde la tarjeta de la cotización.",
      "Si corresponde, usa Generar solicitud para crear la solicitud de repuestos.",
    ],
    consejos: [
      "La búsqueda de órdenes para vincular acepta número, placa, cliente o siniestro.",
      "Si la placa o el siniestro no coinciden, el sistema muestra una advertencia antes de confirmar el vínculo.",
    ],
    advertencias: [
      "Una cotización RECHAZADA o CANCELADA no se puede vincular a una orden.",
      "La excepción administrativa solo está disponible para el Superadministrador y exige un motivo.",
    ],
    palabrasClave: ["cotizacion independiente", "cotizaciones independientes", "presupuesto independiente", "vincular orden", "sin orden", "antes del caso", "estado cotizacion", "borrador", "enviada", "aprobada", "rechazada", "cancelada", "excepcion"],
    enlaces: [
      { route: "quotes", label: "Abrir cotizaciones", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué es una cotización independiente?",
      "¿Cómo vinculo una cotización a una orden?",
      "¿Qué estados tiene una cotización independiente?",
    ],
  },
  {
    id: "repuestos-solicitudes",
    titulo: "Solicitudes de repuestos",
    categoria: "Repuestos",
    resumen: "Agrupan repuestos por placa y vehículo, pueden vincularse a una orden y se gestionan con seguimiento por movimiento.",
    contenido:
      "El módulo Repuestos abre la bandeja de Solicitudes de repuestos. Cada solicitud agrupa repuestos por placa y vehículo, con datos opcionales de cliente, seguro y siniestro. Puede crearse de forma independiente, generarse desde una cotización aprobada o vincularse a una orden existente.\n\nLos estados de la solicitud son BORRADOR, ABIERTA, CERRADA y CANCELADA. Mientras está BORRADOR o ABIERTA se pueden agregar o editar repuestos, vincular o desvincular una orden y registrar movimientos. Una solicitud cerrada ya no admite cambios ni movimientos; una cancelada se conserva como historial. Solo se pueden eliminar solicitudes sin repuestos, sin gastos y sin orden vinculada, con motivo auditado.",
    pasos: [
      "Abre Repuestos desde el menú.",
      "Usa Nueva solicitud o abre una solicitud existente.",
      "Registra placa, datos del vehículo y del caso si los tienes.",
      "Agrega cada repuesto con cantidad, calidad, tipo de abastecimiento, proveedor y fecha estimada.",
      "Vincula la solicitud a una orden cuando corresponda.",
      "Registra recepciones y movimientos desde el detalle de la solicitud.",
    ],
    consejos: [
      "La búsqueda de la bandeja acepta número de solicitud, placa o siniestro.",
      "Una solicitud sin repuestos, sin orden y sin gastos puede eliminarse con motivo.",
    ],
    advertencias: [
      "No hay inventario ni descuento de stock; el seguimiento es por movimiento.",
      "Una solicitud cerrada o cancelada no admite nuevos movimientos.",
    ],
    palabrasClave: ["solicitud de repuestos", "solicitudes", "repuestos", "piezas", "autopartes", "bandeja", "por gestionar", "pedido", "en taller", "cerrada", "cancelada", "vincular solicitud", "nueva solicitud", "proveedor"],
    enlaces: [
      { route: "parts", label: "Abrir solicitudes de repuestos", roles: operacion },
      { route: "providers", label: "Abrir proveedores", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo creo una solicitud de repuestos?",
      "¿Qué estados tiene una solicitud?",
      "¿Cómo vinculo una solicitud a una orden?",
    ],
  },
  {
    id: "repuestos-seguimiento",
    titulo: "Seguimiento de repuestos: recepción, técnico, instalación y movimientos",
    categoria: "Repuestos",
    resumen: "Cada repuesto se sigue por movimientos: recepción conforme, entrega a técnico, instalación, devolución, reposición y ajuste.",
    contenido:
      "Dentro de una solicitud, cada repuesto muestra cantidades solicitadas, recibidas, en técnico e instaladas, además de proveedor, fecha estimada y notas. La recepción puede ser parcial. Cuando la cantidad recibida alcanza la solicitada, el estado visible pasa a recibido y se registra en taller.\n\nLos movimientos disponibles son: recepción conforme, recepción dañada, repuesto equivocado, entrega a técnico, instalación, devolución del técnico, devolución al proveedor, reposición y ajuste. Algunos movimientos exigen técnico o un motivo. Cada movimiento queda en el historial y actualiza la trazabilidad del repuesto.",
    pasos: [
      "Abre la solicitud y ubica el repuesto.",
      "Usa Registrar recepción para ingresar la cantidad recibida y la condición.",
      "Si la recepción es dañada o equivocada, registra el motivo.",
      "Usa Otros movimientos para entregar a un técnico, instalar, devolver o ajustar.",
      "Revisa el historial general para confirmar la secuencia.",
    ],
    consejos: [
      "Puedes recibir por partes: el sistema acumula las recepciones conformes.",
      "La ubicación es útil para saber dónde quedó la pieza.",
      "Los movimientos con técnico quedan asociados a esa persona.",
    ],
    advertencias: [
      "No se puede recibir más cantidad que la solicitada.",
      "Una recepción dañada o equivocada no cuenta como recepción conforme.",
      "La solicitud cerrada o cancelada bloquea nuevos movimientos.",
    ],
    palabrasClave: ["recepcion de repuesto", "recibir repuesto", "movimiento", "recepcion conforme", "recepcion danada", "equivocado", "entrega a tecnico", "instalacion", "devolucion", "reposicion", "ajuste", "cantidad recibida", "parcial", "en taller", "tecnico", "trazabilidad"],
    enlaces: [
      { route: "parts", label: "Abrir solicitudes de repuestos", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo registro una recepción parcial?",
      "¿Qué significa entrega a técnico?",
      "¿Cómo devuelvo un repuesto al proveedor?",
    ],
  },
  {
    id: "proveedores",
    titulo: "Proveedores de repuestos",
    categoria: "Repuestos",
    resumen: "Catálogo compartido de empresas, marcas, calidades, tiempos de atención, flete, cobertura y contactos.",
    contenido:
      "El módulo Proveedores mantiene un catálogo compartido de empresas de repuestos. Cada proveedor puede registrar marcas, tipo de repuesto (original o alternativo), tiempo de atención, disponibilidad de flete, alcance o cobertura y contactos con nombre, correo y teléfono.\n\nLos proveedores activos se ofrecen al agregar o editar repuestos en una solicitud. Si un proveedor se informa en un repuesto, debe existir y estar activo. Puedes descargar el catálogo en Excel o PDF.",
    pasos: [
      "Abre Proveedores desde el menú.",
      "Usa Nuevo proveedor y completa nombre, marcas, calidad, atención, flete, cobertura y contacto.",
      "Guarda el proveedor.",
      "Al agregar un repuesto, selecciona el proveedor desde la lista.",
    ],
    consejos: [
      "El tiempo de atención es texto libre, por ejemplo 3 a 5 días.",
      "Mantener los contactos actualizados agiliza la gestión de repuestos.",
    ],
    advertencias: [
      "Un proveedor inactivo no se ofrece para nuevos repuestos.",
      "Si intentas usar un proveedor inexistente, la operación falla con PROVIDER_NOT_FOUND.",
    ],
    palabrasClave: ["proveedor", "proveedores", "suministro", "distribuidor", "marca", "calidad", "original", "alternativo", "flete", "cobertura", "contacto", "catalogo", "tiempo de atencion"],
    enlaces: [
      { route: "providers", label: "Abrir proveedores", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo agrego un proveedor?",
      "¿Qué datos guarda un proveedor?",
      "¿Por qué no aparece un proveedor al cargar un repuesto?",
    ],
  },
  {
    id: "reparacion",
    titulo: "Iniciar la reparación",
    categoria: "Operación",
    resumen: "Requiere una cotización aprobada y que no quede ningún repuesto pendiente de generar o recibir.",
    contenido:
      "La reparación se inicia desde la pestaña Repuestos de la orden o desde el flujo de repuestos cuando ya existe una cotización aprobada. El sistema exige que no quede ningún repuesto pendiente: todas las líneas de repuesto de la cotización aprobada deben tener su solicitud generada y todas las cantidades deben estar recibidas.\n\nSi la cotización no incluye repuestos, la aprobación puede llevar la orden directamente a EN_REPARACION. Si incluye repuestos, la orden queda en ESPERA_REPUESTOS hasta que se reciban todos. El Superadministrador puede forzar el inicio con un motivo auditado.",
    pasos: [
      "Verifica que la cotización esté aprobada.",
      "Abre la pestaña Repuestos y revisa que no haya pendientes de generar o recibir.",
      "Usa Iniciar reparación cuando el botón esté habilitado.",
      "Si el sistema bloquea, revisa el mensaje PARTS_PENDING o QUOTE_NOT_APPROVED.",
    ],
    consejos: [
      "Las recepciones parciales mantienen la orden en espera de repuestos.",
      "La orden pasa a EN_REPARACION y el estado público se actualiza.",
    ],
    advertencias: [
      "No se puede iniciar reparación desde un estado distinto de ESPERA_REPUESTOS o EN_REPARACION.",
      "Forzar el inicio es una acción excepcional de superadministrador y queda auditada.",
    ],
    palabrasClave: ["iniciar reparacion", "reparacion", "empezar reparacion", "taller", "espera de repuestos", "parts pending", "repuestos pendientes", "no puedo iniciar", "boton deshabilitado", "forzar reparacion"],
    enlaces: [
      { route: "orders", label: "Buscar la orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Por qué no puedo iniciar la reparación?",
      "¿Qué significa PARTS_PENDING?",
      "¿Cuándo pasa la orden a reparación?",
    ],
  },
  {
    id: "control-final",
    titulo: "Control final: verificar mano de obra y cerrar el control",
    categoria: "Control final",
    resumen: "Agrupa la mano de obra por categoría, muestra bloqueos y exige verificar todas las partidas y recibir todos los repuestos.",
    contenido:
      "El control final agrupa la mano de obra de la cotización aprobada por categoría. Puedes verificar una partida o marcar todas. El sistema muestra los bloqueos activos: falta de mano de obra, repuestos pendientes o partidas sin verificar. El botón Registrar control final se habilita solo cuando no hay bloqueos.\n\nAl completar el control, la orden pasa internamente a LISTA_PARA_ENTREGA, pero el estado público sigue en EN_REPARACION hasta que se publique explícitamente. Si necesitas corregir una verificación después de completar, primero debes reabrir el control con un motivo.",
    pasos: [
      "Abre la pestaña Control final de la orden.",
      "Revisa la lista de mano de obra y marca cada partida verificada.",
      "Confirma que no quedan repuestos pendientes.",
      "Pulsa Registrar control final cuando no haya bloqueos.",
      "Si necesitas corregir, usa Reabrir control con un motivo.",
    ],
    consejos: [
      "Puedes usar Marcar todo para verificar todas las partidas de una vez.",
      "El historial de la orden registra la verificación de mano de obra.",
    ],
    advertencias: [
      "No se puede completar el control si falta mano de obra, si hay repuestos pendientes o si alguna partida no está verificada.",
      "Una vez completado, no se modifican las verificaciones sin reabrir el control.",
    ],
    palabrasClave: ["control final", "control", "verificar mano de obra", "verificacion", "cerrar control", "completar control", "bloqueos", "partidas", "mano de obra", "labor", "reabrir control", "calidad", "cierre"],
    enlaces: [
      { route: "orders", label: "Buscar la orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Por qué no se habilita Registrar control final?",
      "¿Cómo reabro el control final?",
      "¿Qué pasa cuando completo el control?",
    ],
  },
  {
    id: "publicacion-entrega",
    titulo: "Publicar lista para entrega y registrar la entrega",
    categoria: "Control final",
    resumen: "Publicar actualiza el seguimiento público; entregar exige publicación previa y conformidad del cliente.",
    contenido:
      "Después de completar el control final, puedes publicar la orden como lista para entrega indicando canal y una nota. La publicación es la que actualiza el estado público del seguimiento; completar el control no basta. Cuando el vehículo se entrega, debes confirmar la conformidad del cliente y registrar la entrega.\n\nAl entregar, la orden pasa a ENTREGADA y se cierra el flujo operativo. Desde ese momento no se puede reabrir el control ni modificar la orden. El acta de conformidad se genera en el navegador y se puede descargar.",
    pasos: [
      "Completa el control final.",
      "En Control final, elige el canal, agrega una nota y pulsa Publicar lista para entrega.",
      "Verifica que el seguimiento público muestre Listo para entregar.",
      "Al recibir al cliente, marca la conformidad y pulsa Entregar.",
      "Descarga el acta de conformidad si la necesitas.",
    ],
    consejos: [
      "El canal puede ser presencial, teléfono u otro medio que uses para avisar al cliente.",
      "La entrega requiere la conformidad literal del cliente.",
    ],
    advertencias: [
      "No se puede entregar una orden que no fue publicada.",
      "Una orden entregada no se reabre ni se corrige desde la operación normal.",
      "El seguimiento público no cambia a Listo para entregar solo con completar el control.",
    ],
    palabrasClave: ["publicar", "lista para entrega", "listo para entregar", "entrega", "entregar", "conformidad", "acta", "aviso al cliente", "canal", "nota", "estado publico", "seguimiento"],
    enlaces: [
      { route: "orders", label: "Buscar la orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo publico una orden lista para entrega?",
      "¿Qué necesita la entrega?",
      "¿Dónde descargo el acta de conformidad?",
    ],
  },
  {
    id: "estados-orden",
    titulo: "Estados de la orden y transiciones válidas",
    categoria: "Estados",
    resumen: "COTIZACION_PENDIENTE, ESPERA_APROBACION, ESPERA_REPUESTOS, EN_REPARACION, LISTA_PARA_ENTREGA, ENTREGADA y CANCELADA.",
    contenido:
      "Los estados internos de la orden son: COTIZACION_PENDIENTE (recibida, falta cotización), ESPERA_APROBACION (cotización enviada), ESPERA_REPUESTOS (aprobada con repuestos por recibir), EN_REPARACION (trabajo habilitado o en curso), LISTA_PARA_ENTREGA (control final completado), ENTREGADA (caso cerrado) y CANCELADA (sin flujo posterior).\n\nLas transiciones válidas son: de COTIZACION_PENDIENTE a ESPERA_APROBACION al enviar la cotización; de ESPERA_APROBACION a ESPERA_REPUESTOS o EN_REPARACION al aprobar; de ESPERA_REPUESTOS a EN_REPARACION al iniciar reparación; de EN_REPARACION a LISTA_PARA_ENTREGA al completar el control; de LISTA_PARA_ENTREGA a ENTREGADA al entregar; y de LISTA_PARA_ENTREGA a EN_REPARACION al reabrir el control. No hay transición desde ENTREGADA ni desde CANCELADA.",
    pasos: [
      "Si la orden está en COTIZACION_PENDIENTE, crea y envía la cotización.",
      "Si está en ESPERA_APROBACION, aprueba la cotización cuando el cliente acepte.",
      "Si queda en ESPERA_REPUESTOS, gestiona y recibe todos los repuestos.",
      "Si está en EN_REPARACION, completa el control final.",
      "Si está en LISTA_PARA_ENTREGA, publica y luego entrega.",
    ],
    consejos: [
      "El estado público puede ser distinto del interno: completar el control no publica automáticamente.",
      "Usa las notificaciones para saber qué orden necesita cada transición.",
    ],
    advertencias: [
      "No existe endpoint de cancelación en la operación normal.",
      "Saltarse una transición produce ORDER_STATUS_TRANSITION_INVALID.",
      "Una orden entregada o cancelada es terminal.",
    ],
    palabrasClave: ["estado", "estados", "transicion", "flujo", "cotizacion pendiente", "espera aprobacion", "espera repuestos", "en reparacion", "lista para entrega", "entregada", "cancelada", "maquina de estados", "order status"],
    enlaces: [
      { route: "orders", label: "Abrir órdenes", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué significa ESPERA_REPUESTOS?",
      "¿Qué estados son terminales?",
      "¿Por qué el seguimiento público no cambia?",
    ],
  },
  {
    id: "seguimiento-publico",
    titulo: "Seguimiento público del cliente",
    categoria: "Seguimiento",
    resumen: "El cliente consulta el avance con placa y código de seis dígitos, sin iniciar sesión, en la ruta /seguimiento.",
    contenido:
      "El seguimiento público está disponible en la ruta /seguimiento y no requiere sesión. El cliente ingresa la placa y el código de seis dígitos que se muestra en el resumen de la orden. La barra de avance representa la etapa alcanzada, no el porcentaje físico de reparación.\n\nLas etapas públicas son: En taller (COTIZACION_PENDIENTE y ESPERA_APROBACION, 25%), Espera de repuestos (50%), En reparación (75%) y Listo para entregar (100%). ENTREGADA y CANCELADA muestran un mensaje terminal. La ruta admite los parámetros ?plate= y ?code=.",
    pasos: [
      "Comparte con el cliente la placa y el código público de la orden.",
      "Indica que abra /seguimiento e ingrese ambos datos.",
      "Si el cliente no encuentra el caso, verifica que la placa y el código coincidan exactamente.",
    ],
    consejos: [
      "El código público se muestra en la pestaña Resumen de la orden.",
      "La barra es una referencia de etapa, no un porcentaje de avance físico.",
    ],
    advertencias: [
      "Si la placa o el código no coinciden, la consulta responde TRACKING_NOT_FOUND.",
      "Hay un límite de intentos por IP para evitar abusos.",
      "Completar el control final no cambia el seguimiento hasta publicar.",
    ],
    palabrasClave: ["seguimiento", "seguimiento publico", "cliente", "placa", "codigo", "codigo de seis digitos", "consulta publica", "estado publico", "barra de avance", "seguimiento", "sin sesion", "tracking"],
    enlaces: [
      { route: "orders", label: "Buscar la orden", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Dónde encuentro el código público?",
      "¿Por qué el cliente no ve el estado actualizado?",
      "¿Qué significa la barra de avance?",
    ],
  },
  {
    id: "notificaciones",
    titulo: "Centro de notificaciones y campana",
    categoria: "Notificaciones",
    resumen: "Agrupa alertas operativas derivadas del estado y eventos de repuestos, con iconos por categoría y ocultamiento individual.",
    contenido:
      "La campana de la cabecera muestra el centro de notificaciones tipado. Las categorías son Órdenes y recepción, Diagnóstico, Cotizaciones, Repuestos y Control y entrega. Cada categoría tiene un icono y un contador. Al abrir una categoría se listan sus notificaciones; al hacer clic en una se abre la orden o la solicitud correspondiente.\n\nLas alertas operativas se calculan al leer el estado actual: diagnóstico pendiente, cotización pendiente, checklist pendiente, vehículo listo para entrega, repuesto por gestionar, repuesto vencido, recepción parcial, repuestos listos para reparación y eventos de repuestos. Puedes ocultar una notificación individual o todas las de una categoría; el ocultamiento es por usuario y no borra el registro operativo.",
    pasos: [
      "Pulsa la campana o uno de los iconos de categoría en la cabecera.",
      "Revisa el contador y el título de cada notificación.",
      "Haz clic en una notificación para abrir la orden o solicitud relacionada.",
      "Usa el botón de ocultar de una notificación o Ocultar todas para limpiar la categoría.",
    ],
    consejos: [
      "Las notificaciones se actualizan al volver a la ventana y después de las operaciones que invalidan consultas.",
      "El ocultamiento es individual: otro usuario sigue viendo la misma alerta.",
      "La campana muestra 99+ cuando hay más de 99 pendientes.",
    ],
    advertencias: [
      "Ocultar una notificación no corrige el pendiente real; la orden seguirá necesitando la acción.",
      "Si la campana no carga, revisa la conexión y el estado de sincronización de la cabecera.",
    ],
    palabrasClave: ["notificacion", "notificaciones", "campana", "alerta", "aviso", "pendiente", "centro de notificaciones", "ocultar", "categoria", "diagnostico pendiente", "cotizacion pendiente", "repuesto vencido", "recepcion parcial", "listo para entrega"],
    enlaces: [
      { route: "dashboard", label: "Ir al panel principal", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué significa cada icono de la campana?",
      "¿Cómo oculto una notificación?",
      "¿Por qué sigo viendo un pendiente después de ocultarlo?",
    ],
  },
  {
    id: "reportes",
    titulo: "Reportes operativos y exportaciones",
    categoria: "Reportes",
    resumen: "Solo para administradores: resumen ejecutivo, actividad y carga por asesor, antigüedad, embudo y listas exportables.",
    contenido:
      "El módulo Reportes está disponible para Superadministrador y Administrador. Incluye resumen ejecutivo operativo, actividad por asesor, carga por asesor, antigüedad, actividad semanal, embudo de cotizaciones y listas de cotizaciones y repuestos pendientes.\n\nLas listas se pueden exportar a CSV y PDF con todas las filas del filtro, sin paginar. Los filtros incluyen búsqueda, fechas, estado y otros criterios según la lista. Un asesor no ve este módulo ni puede acceder a sus endpoints.",
    pasos: [
      "Abre Reportes desde el menú lateral.",
      "Revisa los indicadores y el período que necesites analizar.",
      "Entra a una lista de cotizaciones o repuestos pendientes.",
      "Aplica filtros y usa Exportar CSV o PDF.",
    ],
    consejos: [
      "La exportación incluye todas las filas filtradas, no solo la página visible.",
      "La antigüedad de órdenes se agrupa en 0-2, 3-5 y más de 5 días.",
    ],
    advertencias: [
      "Los reportes no están disponibles para asesores.",
      "El PDF de reportes se genera en el navegador y no queda archivado en el servidor.",
    ],
    palabrasClave: ["reporte", "reportes", "estadisticas", "metricas", "exportar", "csv", "pdf", "embudo", "cotizaciones pendientes", "repuestos pendientes", "carga por asesor", "actividad", "antiguedad", "dashboard"],
    enlaces: [
      { route: "reports", label: "Abrir reportes", roles: administracion },
    ],
    roles: administracion,
    preguntasSugeridas: [
      "¿Qué reportes incluye el sistema?",
      "¿Cómo exporto una lista a CSV?",
      "¿Por qué no veo Reportes?",
    ],
  },
  {
    id: "auditoria",
    titulo: "Auditoría e historial de acciones",
    categoria: "Auditoría",
    resumen: "Consulta hasta 200 eventos con filtros por texto, usuario, acción y fechas; solo para administradores.",
    contenido:
      "Auditoría permite consultar los eventos registrados por el sistema. Se puede filtrar por texto, usuario, acción y rango de fechas. Cada evento muestra fecha, actor, acción, entidad, registro, request ID, IP, user agent y datos antes/después cuando existen.\n\nEl historial resumido de una orden muestra los eventos más recientes de esa orden. La bandeja de auditoría tiene un límite de 200 eventos y no pagina. Solo el Superadministrador y el Administrador pueden acceder.",
    pasos: [
      "Abre Auditoría desde el menú lateral.",
      "Aplica los filtros de texto, usuario, acción o fechas.",
      "Revisa el detalle del evento y los datos anteriores/posteriores.",
      "Para una orden concreta, usa la pestaña Historial del detalle.",
    ],
    consejos: [
      "El request ID permite correlacionar un error con los registros técnicos.",
      "Las correcciones operativas y las acciones del superadministrador quedan auditadas con motivo.",
    ],
    advertencias: [
      "La bandeja no pagina y muestra como máximo 200 eventos.",
      "Un asesor no puede acceder a Auditoría.",
    ],
    palabrasClave: ["auditoria", "historial", "eventos", "log", "trazabilidad", "actor", "request id", "antes", "despues", "acciones", "audit"],
    enlaces: [
      { route: "audit", label: "Abrir auditoría", roles: administracion },
      { route: "orders", label: "Abrir órdenes", roles: operacion },
    ],
    roles: administracion,
    preguntasSugeridas: [
      "¿Cómo veo quién modificó una orden?",
      "¿Qué información guarda la auditoría?",
      "¿Por qué no puedo entrar a Auditoría?",
    ],
  },
  {
    id: "usuarios",
    titulo: "Administración de usuarios",
    categoria: "Usuarios",
    resumen: "Solo el superadministrador crea, edita, activa, desactiva, restablece contraseñas y elimina o anonimiza cuentas.",
    contenido:
      "El módulo Usuarios está disponible solo para el Superadministrador. Permite listar cuentas, crear administradores o asesores, editar datos y rol, activar o desactivar, restablecer la contraseña de otra cuenta y eliminar o anonimizar según el historial y la retención.\n\nLa creación solo permite los roles Administrador y Asesor. El Superadministrador no se crea desde el formulario de alta: el primero se crea en la configuración inicial y luego se puede promover una cuenta existente desde la edición. No puedes desactivarte ni eliminarte a ti mismo, y no se puede eliminar al último superadministrador. Si una cuenta tiene historial o antigüedad suficiente, la eliminación exige un proceso de retención de 30 días y puede terminar en anonimización.",
    pasos: [
      "Abre Usuarios desde el menú lateral.",
      "Usa Nuevo usuario y completa nombre, usuario, correo, rol y contraseña.",
      "Para editar, abre la cuenta y cambia los datos permitidos.",
      "Para restablecer una contraseña, usa la acción correspondiente en la cuenta.",
      "Para desactivar, usa el interruptor de estado.",
      "Para eliminar, revisa las indicaciones de retención antes de confirmar.",
    ],
    consejos: [
      "La contraseña debe tener entre 12 y 128 caracteres.",
      "El usuario admite letras, números, punto, guion y guion bajo.",
      "Un superadministrador puede promover a otro usuario desde la edición.",
    ],
    advertencias: [
      "No puedes desactivar ni eliminar tu propia cuenta.",
      "No se puede eliminar al último superadministrador.",
      "El cambio de contraseña no revoca automáticamente las sesiones abiertas.",
    ],
    palabrasClave: ["usuario", "usuarios", "cuenta", "cuentas", "crear usuario", "editar usuario", "desactivar", "activar", "eliminar usuario", "restablecer contrasena", "rol", "superadministrador", "administrador", "asesor", "retencion", "anonimizar"],
    enlaces: [
      { route: "users", label: "Abrir usuarios", roles: superadministracion },
    ],
    roles: superadministracion,
    preguntasSugeridas: [
      "¿Cómo creo un usuario?",
      "¿Cómo restablezco una contraseña?",
      "¿Por qué no puedo eliminar una cuenta?",
    ],
  },
  {
    id: "documentos",
    titulo: "Documentos PDF y Excel generados en el navegador",
    categoria: "Documentos",
    resumen: "Recepción, cotización, orden de trabajo, acta, reportes y programación se generan localmente y no se archivan en el servidor.",
    contenido:
      "La aplicación genera documentos en el navegador: PDF de recepción, PDF de cotización, Excel de cotización, PDF de orden de trabajo, PDF de acta de conformidad, reportes CSV/PDF y la programación de trabajo. Se usan jsPDF, autotable, svg2pdf y ExcelJS.\n\nLos documentos no se guardan en el servidor ni se pueden recuperar desde la API. El membrete corporativo es fijo en el código. La descarga depende de que el navegador permita crear el archivo.",
    pasos: [
      "Abre la orden o la vista correspondiente.",
      "Usa el botón de PDF o Excel de la barra de exportación.",
      "Espera a que el navegador genere y descargue el archivo.",
      "Si el navegador bloquea la descarga, revisa los permisos del sitio.",
    ],
    consejos: [
      "La cotización puede exportarse en PDF y Excel; la orden de trabajo solo en PDF.",
      "El acta de conformidad se habilita después de la entrega.",
    ],
    advertencias: [
      "Los documentos no quedan archivados en el servidor.",
      "La recepción y su PDF son inmutables.",
    ],
    palabrasClave: ["pdf", "excel", "xlsx", "csv", "documento", "documentos", "exportar", "descargar", "cotizacion pdf", "orden de trabajo", "acta", "recepcion pdf", "reporte pdf", "programacion"],
    enlaces: [
      { route: "orders", label: "Abrir órdenes", roles: operacion },
      { route: "quotes", label: "Abrir cotizaciones", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Cómo descargo la cotización en PDF?",
      "¿Dónde está el acta de conformidad?",
      "¿Los documentos se guardan en el servidor?",
    ],
  },
  {
    id: "modo-demo",
    titulo: "Modo demo: datos ficticios aislados",
    categoria: "Demo",
    resumen: "Solo el superadministrador puede activarlo; usa otra base de datos y otra carpeta de archivos, sin mezclar datos reales.",
    contenido:
      "El modo demo permite recorrer la aplicación con datos ficticios aislados. Solo el Superadministrador puede activarlo desde el botón Modo demo de la cabecera. Al entrar o salir se recarga la página y se limpia la caché de consultas. La base demo y la carpeta de archivos son distintas de las de producción.\n\nEl modo demo tiene su propio registro de borradores y recordatorios por usuario. Los cambios realizados en demo no afectan a las órdenes reales. Si el servidor no tiene DEMO_MODE_ENABLED=true, el botón no aparece.",
    pasos: [
      "Inicia sesión como Superadministrador.",
      "Pulsa Modo demo en la cabecera.",
      "Espera la recarga y verifica el aviso Modo demostración.",
      "Para volver, pulsa Salir de demo.",
    ],
    consejos: [
      "Usa el modo demo para capacitación y pruebas sin riesgo.",
      "El aviso de modo demo permanece visible para evitar confusiones.",
    ],
    advertencias: [
      "Los datos demo no se mezclan con los reales.",
      "Si el botón no aparece, el modo demo está deshabilitado en el servidor.",
      "Un cambio en demo no corrige un pendiente de producción.",
    ],
    palabrasClave: ["demo", "modo demo", "demostracion", "datos ficticios", "pruebas", "capacitacion", "aislado", "entrar demo", "salir demo", "demo mode"],
    enlaces: [
      { route: "dashboard", label: "Ir al panel principal", roles: operacion },
    ],
    roles: superadministracion,
    preguntasSugeridas: [
      "¿Cómo activo el modo demo?",
      "¿Los cambios de demo afectan a producción?",
      "¿Por qué no veo el botón de demo?",
    ],
  },
  {
    id: "errores-generales",
    titulo: "Cómo interpretar y resolver errores",
    categoria: "Errores",
    resumen: "Los errores muestran un código estable, un mensaje y un request ID; el código indica si es validación, permiso, estado o conexión.",
    contenido:
      "Cuando una operación falla, la API responde con un objeto de error que contiene code, message y requestId. El código es estable y sirve para buscar la causa. Los errores de validación se agrupan como VALIDATION_ERROR y no revelan el detalle campo a campo; revisa los campos marcados en el formulario.\n\nLos códigos 400 suelen indicar datos inválidos o una regla de negocio; 401 falta de sesión; 403 falta de permisos; 404 recurso inexistente; 409 conflicto de estado o duplicado; 413 archivo o cuerpo demasiado grande; 429 demasiados intentos; 500 error interno; 502, 503 y 504 problemas de un servicio externo. El request ID permite correlacionar el error con los registros técnicos.",
    pasos: [
      "Lee el código y el mensaje del error.",
      "Si es 401, vuelve a iniciar sesión.",
      "Si es 403, revisa tu rol o pide permisos.",
      "Si es 409, actualiza la pantalla y revisa el estado actual antes de reintentar.",
      "Si es 500, anota el request ID y contacta al administrador.",
      "Si el error menciona un código concreto, búscalo en este asistente.",
    ],
    consejos: [
      "No repitas una operación que ya se completó: actualiza primero para evitar duplicados.",
      "Los errores de archivo suelen deberse a formato o tamaño.",
    ],
    advertencias: [
      "No compartas contraseñas ni tokens en un reporte de error.",
      "Un error 500 no muestra el stack al usuario; el request ID es la referencia útil.",
    ],
    palabrasClave: ["error", "errores", "fallo", "falla", "problema", "no funciona", "no puedo", "codigo de error", "request id", "validacion", "permiso", "sesion", "500", "409", "403", "401"],
    enlaces: [
      { route: "dashboard", label: "Volver al panel", roles: operacion },
    ],
    preguntasSugeridas: [
      "¿Qué significa VALIDATION_ERROR?",
      "¿Qué hago con un error 500?",
      "¿Dónde encuentro el request ID?",
    ],
  },
];

export const articuloPorRuta: Record<string, string> = {
  dashboard: "panel-principal",
  new: "nueva-orden",
  orders: "ordenes-listado",
  orderDetail: "detalle-orden",
  quotes: "cotizaciones",
  parts: "repuestos-solicitudes",
  partsDetail: "repuestos-seguimiento",
  providers: "proveedores",
  reports: "reportes",
  audit: "auditoria",
  users: "usuarios",
  configuration: "configuracion",
};

export function articuloPorId(id: string): ArticuloAsistente | undefined {
  return articulos.find((articulo) => articulo.id === id);
}

export const visionGeneral = articuloPorId("vision-general")!;

export type ErrorConocido = {
  codigo: string;
  titulo: string;
  significado: string;
  causa: string;
  solucion: string[];
  enlaces?: EnlaceConocimiento[];
};

export const erroresConocidos: Record<string, ErrorConocido> = {
  AUTHENTICATION_REQUIRED: {
    codigo: "AUTHENTICATION_REQUIRED",
    titulo: "La sesión no está iniciada",
    significado: "La operación necesita una sesión válida y no se encontró la cookie de sesión.",
    causa: "La sesión expiró, se cerró en otra pestaña o el navegador no envió la cookie.",
    solucion: ["Vuelve a iniciar sesión.", "Si el problema persiste, cierra sesión y vuelve a entrar.", "Verifica que el navegador permita cookies para el sitio."],
  },
  SESSION_INVALID: {
    codigo: "SESSION_INVALID",
    titulo: "La sesión venció o fue revocada",
    significado: "El token de sesión ya no es válido.",
    causa: "Pasó el tiempo de vida de la sesión o se cerró sesión en otro dispositivo.",
    solucion: ["Inicia sesión nuevamente.", "Guarda los cambios antes de recargar si estás en un formulario."],
  },
  INVALID_CREDENTIALS: {
    codigo: "INVALID_CREDENTIALS",
    titulo: "Usuario o contraseña incorrectos",
    significado: "Las credenciales no coinciden con una cuenta activa.",
    causa: "Error de escritura, contraseña cambiada o cuenta desactivada.",
    solucion: ["Revisa el usuario o correo y la contraseña.", "Si olvidaste la contraseña, pide a un Superadministrador que la restablezca.", "Confirma que tu cuenta esté activa."],
  },
  LOGIN_RATE_LIMITED: {
    codigo: "LOGIN_RATE_LIMITED",
    titulo: "Demasiados intentos de inicio de sesión",
    significado: "El límite de intentos por IP o por cuenta se alcanzó.",
    causa: "Se realizaron varios intentos fallidos en poco tiempo.",
    solucion: ["Espera unos minutos antes de reintentar.", "Verifica las credenciales antes de volver a intentar."],
  },
  AUTHORIZATION_REQUIRED: {
    codigo: "AUTHORIZATION_REQUIRED",
    titulo: "No tienes permisos para esta acción",
    significado: "Tu rol no incluye la capacidad solicitada.",
    causa: "La opción es exclusiva de Administrador o Superadministrador.",
    solucion: ["Revisa tu rol en el perfil.", "Solicita el cambio de rol si la tarea es parte de tu función.", "No intentes repetir la acción con otro usuario."],
    enlaces: [{ route: "users", label: "Administrar usuarios", roles: superadministracion }],
  },
  VALIDATION_ERROR: {
    codigo: "VALIDATION_ERROR",
    titulo: "Datos inválidos en el formulario",
    significado: "La solicitud no cumple el formato o las longitudes esperadas.",
    causa: "Un campo obligatorio está vacío, tiene un formato incorrecto o supera el máximo.",
    solucion: ["Revisa los campos marcados en la pantalla.", "Completa los obligatorios y corrige formatos.", "Vuelve a guardar."],
  },
  ORDER_NOT_FOUND: {
    codigo: "ORDER_NOT_FOUND",
    titulo: "La orden no existe",
    significado: "El identificador de la orden no corresponde a un registro existente.",
    causa: "Se abrió una orden eliminada, cambió la base o el enlace está desactualizado.",
    solucion: ["Vuelve al listado de órdenes y búscala por número o placa.", "Actualiza la página.", "Si el problema persiste, revisa el entorno demo/producción."],
    enlaces: [{ route: "orders", label: "Abrir órdenes", roles: operacion }],
  },
  ORDER_TERMINAL: {
    codigo: "ORDER_TERMINAL",
    titulo: "La orden está cerrada",
    significado: "La orden está ENTREGADA o CANCELADA y no admite la operación.",
    causa: "Se intentó modificar una orden que ya terminó su flujo.",
    solucion: ["Consulta el historial para confirmar el estado.", "Si necesitas una corrección excepcional, contacta al Superadministrador."],
  },
  ORDER_STATUS_TRANSITION_INVALID: {
    codigo: "ORDER_STATUS_TRANSITION_INVALID",
    titulo: "Transición de estado no permitida",
    significado: "El cambio de estado no está declarado en la máquina de estados.",
    causa: "Se intentó saltar una etapa, por ejemplo completar el control desde ESPERA_REPUESTOS.",
    solucion: ["Revisa el estado actual de la orden.", "Completa la etapa previa que falta.", "Actualiza la pantalla antes de reintentar."],
  },
  CHECKLIST_INCOMPLETE: {
    codigo: "CHECKLIST_INCOMPLETE",
    titulo: "Faltan ítems del checklist",
    significado: "El checklist no contiene todos los ítems activos respondidos.",
    causa: "Se intentó crear la orden sin completar el checklist ni dejarlo pendiente con consentimiento.",
    solucion: ["Responde los ítems faltantes.", "O marca el checklist como pendiente y registra el consentimiento del cliente."],
  },
  RECEPTION_DRAFT_CONFLICT: {
    codigo: "RECEPTION_DRAFT_CONFLICT",
    titulo: "Conflicto en el borrador de recepción",
    significado: "Otra pestaña o sesión guardó una versión distinta del borrador.",
    causa: "Se editó el mismo borrador en dos lugares.",
    solucion: ["Decide qué versión conservar.", "Recarga el borrador más reciente antes de continuar.", "No sobrescribas sin revisar los datos."],
  },
  VEHICLE_IDENTITY_CONFLICT: {
    codigo: "VEHICLE_IDENTITY_CONFLICT",
    titulo: "La placa y el VIN no coinciden",
    significado: "Los datos del vehículo chocan con otro registro existente.",
    causa: "La placa o el VIN ya se registraron en otra recepción con datos distintos.",
    solucion: ["Revisa la placa y el VIN.", "Busca el vehículo por placa para confirmar los datos existentes.", "Corrige el dato erróneo antes de crear la orden."],
  },
  CLAIM_REQUIRED: {
    codigo: "CLAIM_REQUIRED",
    titulo: "Falta el número de siniestro",
    significado: "La modalidad de aseguradora exige siniestro o recordatorio pendiente.",
    causa: "Se eligió una aseguradora sin número de siniestro y sin marcar pendiente.",
    solucion: ["Ingresa el número de siniestro.", "O marca la casilla de siniestro pendiente."],
  },
  CLAIM_NOT_ALLOWED: {
    codigo: "CLAIM_NOT_ALLOWED",
    titulo: "La modalidad particular no admite siniestro",
    significado: "Se intentó registrar un siniestro en una orden particular.",
    causa: "La modalidad es PARTICULAR y el siniestro está presente.",
    solucion: ["Elimina el siniestro.", "Cambia la modalidad si el caso realmente es de aseguradora."],
  },
  CLAIM_INVARIANT: {
    codigo: "CLAIM_INVARIANT",
    titulo: "Siniestro y recordatorio no pueden coexistir",
    significado: "La orden tiene número de siniestro y recordatorio pendiente a la vez.",
    causa: "Se completaron ambos campos en la corrección operativa.",
    solucion: ["Conserva el número de siniestro o el pendiente, pero no ambos.", "Guarda nuevamente."],
  },
  CLAIM_ALREADY_RECORDED: {
    codigo: "CLAIM_ALREADY_RECORDED",
    titulo: "El siniestro ya fue registrado",
    significado: "La orden ya tiene un número de siniestro.",
    causa: "Se intentó completar un siniestro que ya existía.",
    solucion: ["Revisa el detalle de la orden.", "Si el número es incorrecto, usa la corrección de datos operativos con motivo."],
  },
  QUOTE_NOT_FOUND: {
    codigo: "QUOTE_NOT_FOUND",
    titulo: "La cotización no existe",
    significado: "El identificador de la cotización no corresponde a un registro existente.",
    causa: "La versión fue eliminada o el enlace está desactualizado.",
    solucion: ["Actualiza la pestaña Cotización.", "Verifica el historial de versiones."],
  },
  QUOTE_NOT_EDITABLE: {
    codigo: "QUOTE_NOT_EDITABLE",
    titulo: "La cotización no se puede editar",
    significado: "Solo las versiones PENDIENTES admiten edición.",
    causa: "La versión está ENVIADA o APROBADA.",
    solucion: ["Crea una nueva versión desde el borrador.", "Si la versión está enviada, usa el flujo de nueva versión con motivo."],
  },
  QUOTE_CANNOT_BE_DELETED: {
    codigo: "QUOTE_CANNOT_BE_DELETED",
    titulo: "La cotización no se puede eliminar",
    significado: "Solo las versiones PENDIENTES se pueden eliminar.",
    causa: "La versión está ENVIADA o APROBADA.",
    solucion: ["Conserva la versión y crea una nueva si necesitas corregir.", "No intentes eliminar una versión aprobada."],
  },
  QUOTE_EMPTY: {
    codigo: "QUOTE_EMPTY",
    titulo: "La cotización no tiene líneas",
    significado: "Se intentó enviar o aprobar una cotización sin partidas.",
    causa: "El borrador está vacío o todas las descripciones están en blanco.",
    solucion: ["Agrega al menos una partida con descripción y cantidad.", "Guarda el borrador y crea la versión."],
  },
  QUOTE_DRAFT_REQUIRED: {
    codigo: "QUOTE_DRAFT_REQUIRED",
    titulo: "Falta el borrador de cotización",
    significado: "No existe un borrador con partidas para crear la versión.",
    causa: "Se intentó crear la versión sin guardar el borrador.",
    solucion: ["Completa las partidas.", "Pulsa Guardar borrador.", "Luego crea la versión."],
  },
  QUOTE_NOT_APPROVED: {
    codigo: "QUOTE_NOT_APPROVED",
    titulo: "La cotización no está aprobada",
    significado: "La operación exige una versión aprobada.",
    causa: "La cotización está pendiente o enviada, o no existe.",
    solucion: ["Marca la cotización como enviada.", "Apruébala cuando el cliente acepte.", "Reintenta la operación."],
  },
  INVALID_QUOTE_TRANSITION: {
    codigo: "INVALID_QUOTE_TRANSITION",
    titulo: "Cambio de estado de cotización no válido",
    significado: "La acción no corresponde al estado actual de la cotización.",
    causa: "Se intentó enviar una cotización ya enviada o aprobar una pendiente.",
    solucion: ["Actualiza el historial de versiones.", "Realiza solo la acción disponible para el estado actual."],
  },
  QUOTE_STATUS_NOT_ALLOWED: {
    codigo: "QUOTE_STATUS_NOT_ALLOWED",
    titulo: "Estado de cotización no permitido",
    significado: "La cotización independiente no admite ese cambio de estado.",
    causa: "El estado de origen no permite la transición solicitada.",
    solucion: ["Revisa los estados BORRADOR, ENVIADA, APROBADA, RECHAZADA y CANCELADA.", "Usa la acción disponible en la tarjeta."],
  },
  QUOTE_PARTS_ALREADY_REQUESTED: {
    codigo: "QUOTE_PARTS_ALREADY_REQUESTED",
    titulo: "Los repuestos ya tienen solicitud",
    significado: "Todas las partidas de repuesto ya fueron incluidas en una solicitud.",
    causa: "Se intentó generar dos veces la solicitud para la misma cotización.",
    solucion: ["Abre la solicitud existente desde Repuestos.", "No generes una segunda solicitud."],
    enlaces: [{ route: "parts", label: "Abrir solicitudes", roles: operacion }],
  },
  QUOTE_ORDER_REQUIRED: {
    codigo: "QUOTE_ORDER_REQUIRED",
    titulo: "La cotización no tiene orden vinculada",
    significado: "Para generar la solicitud de repuestos se necesita una orden vinculada.",
    causa: "La cotización independiente está aprobada pero sin orden.",
    solucion: ["Vincula una orden desde la tarjeta de la cotización.", "Luego genera la solicitud."],
    enlaces: [{ route: "quotes", label: "Abrir cotizaciones", roles: operacion }],
  },
  PART_NOT_FOUND: {
    codigo: "PART_NOT_FOUND",
    titulo: "El repuesto no existe",
    significado: "El identificador del repuesto no corresponde a un registro existente.",
    causa: "El repuesto fue eliminado o la pantalla está desactualizada.",
    solucion: ["Actualiza la solicitud.", "Vuelve a abrir el repuesto desde la lista."],
  },
  INVALID_RECEIVED_QUANTITY: {
    codigo: "INVALID_RECEIVED_QUANTITY",
    titulo: "Cantidad recibida inválida",
    significado: "La cantidad recibida supera la solicitada.",
    causa: "Se ingresó un número mayor al pendiente.",
    solucion: ["Revisa la cantidad solicitada y lo ya recibido.", "Ingresa una cantidad igual o menor al pendiente."],
  },
  PARTS_PENDING: {
    codigo: "PARTS_PENDING",
    titulo: "Aún hay repuestos pendientes",
    significado: "No se puede iniciar la reparación porque falta generar o recibir repuestos.",
    causa: "Hay líneas sin solicitud o cantidades sin recepción conforme.",
    solucion: ["Abre la solicitud de repuestos y revisa las líneas.", "Genera las solicitudes faltantes.", "Registra las recepciones conformes."],
    enlaces: [{ route: "parts", label: "Abrir solicitudes", roles: operacion }],
  },
  INVALID_REPAIR_TRANSITION: {
    codigo: "INVALID_REPAIR_TRANSITION",
    titulo: "La orden no permite iniciar reparación",
    significado: "El estado actual no es ESPERA_REPUESTOS ni EN_REPARACION.",
    causa: "La orden está en cotización, aprobación o ya fue entregada.",
    solucion: ["Revisa el estado de la orden.", "Completa la etapa previa correspondiente."],
  },
  PROVIDER_NOT_FOUND: {
    codigo: "PROVIDER_NOT_FOUND",
    titulo: "El proveedor no existe o está inactivo",
    significado: "El proveedor informado no está disponible.",
    causa: "Se seleccionó un proveedor eliminado, inactivo o inexistente.",
    solucion: ["Abre Proveedores y verifica el estado.", "Selecciona un proveedor activo o deja el campo vacío."],
    enlaces: [{ route: "providers", label: "Abrir proveedores", roles: operacion }],
  },
  REQUEST_NOT_FOUND: {
    codigo: "REQUEST_NOT_FOUND",
    titulo: "La solicitud de repuestos no existe",
    significado: "El identificador de la solicitud no corresponde a un registro existente.",
    causa: "La solicitud fue eliminada o el enlace está desactualizado.",
    solucion: ["Vuelve a la bandeja de Repuestos.", "Busca la solicitud por número o placa."],
    enlaces: [{ route: "parts", label: "Abrir solicitudes", roles: operacion }],
  },
  REQUEST_NOT_EDITABLE: {
    codigo: "REQUEST_NOT_EDITABLE",
    titulo: "La solicitud no admite cambios",
    significado: "Solo las solicitudes BORRADOR o ABIERTA permiten editar o agregar repuestos.",
    causa: "La solicitud está CERRADA o CANCELADA.",
    solucion: ["Revisa el estado de la solicitud.", "Si necesitas una corrección, crea una nueva solicitud."],
  },
  FINAL_CONTROL_REOPEN_REQUIRED: {
    codigo: "FINAL_CONTROL_REOPEN_REQUIRED",
    titulo: "Debes reabrir el control final",
    significado: "El control está completado y no se pueden modificar verificaciones.",
    causa: "Se intentó cambiar una verificación después de completar el control.",
    solucion: ["Pulsa Reabrir control con un motivo.", "Luego modifica la verificación."],
  },
  FINAL_CONTROL_NOT_COMPLETED: {
    codigo: "FINAL_CONTROL_NOT_COMPLETED",
    titulo: "El control final no está registrado",
    significado: "La operación exige un control final completado.",
    causa: "Se intentó publicar o reabrir sin haber completado el control.",
    solucion: ["Verifica toda la mano de obra y registra el control final.", "Luego publica o reabre según corresponda."],
  },
  LABOR_REQUIRED: {
    codigo: "LABOR_REQUIRED",
    titulo: "No hay mano de obra para verificar",
    significado: "La cotización aprobada no contiene partidas de mano de obra.",
    causa: "Se intentó completar el control sin partidas de mano de obra.",
    solucion: ["Revisa la cotización aprobada.", "Agrega mano de obra en una nueva versión si corresponde."],
  },
  LABOR_NOT_VERIFIED: {
    codigo: "LABOR_NOT_VERIFIED",
    titulo: "Faltan partidas de mano de obra por verificar",
    significado: "Todas las partidas deben estar verificadas antes de completar el control.",
    causa: "Quedó al menos una partida sin marcar.",
    solucion: ["Revisa la lista de mano de obra.", "Marca las partidas faltantes o usa Marcar todo."],
  },
  LABOR_LINE_NOT_APPROVED: {
    codigo: "LABOR_LINE_NOT_APPROVED",
    titulo: "La partida no pertenece a la cotización aprobada",
    significado: "La línea de mano de obra no está en la versión aprobada.",
    causa: "Se intentó verificar una partida de otra versión o de otra orden.",
    solucion: ["Actualiza la pestaña Control final.", "Verifica solo las partidas listadas."],
  },
  ORDER_ALREADY_DELIVERED: {
    codigo: "ORDER_ALREADY_DELIVERED",
    titulo: "La orden ya fue entregada",
    significado: "No se puede modificar ni reabrir una orden entregada.",
    causa: "La orden está en estado ENTREGADA.",
    solucion: ["Consulta el historial y el acta de conformidad.", "Si necesitas una corrección excepcional, contacta al Superadministrador."],
  },
  ORDER_NOT_READY: {
    codigo: "ORDER_NOT_READY",
    titulo: "La orden no está lista para la operación",
    significado: "Falta una condición previa de estado.",
    causa: "Se intentó publicar o entregar antes de completar el paso anterior.",
    solucion: ["Revisa el estado y los bloqueos del control final.", "Completa la etapa previa."],
  },
  ORDER_NOT_PUBLISHED: {
    codigo: "ORDER_NOT_PUBLISHED",
    titulo: "La orden no está publicada",
    significado: "La entrega exige que la orden se haya publicado como lista.",
    causa: "Se intentó entregar sin publicar.",
    solucion: ["Completa el control final.", "Publica lista para entrega.", "Luego registra la entrega."],
  },
  ATTACHMENT_NOT_FOUND: {
    codigo: "ATTACHMENT_NOT_FOUND",
    titulo: "El adjunto no existe",
    significado: "El archivo solicitado no está registrado o ya fue eliminado.",
    causa: "Se abrió un enlace antiguo, el adjunto fue borrado o la pantalla está desactualizada.",
    solucion: ["Actualiza la orden y vuelve a abrir la pestaña Recepción.", "Verifica la lista de evidencias antes de reintentar.", "Si el archivo falta, vuelve a subirlo desde la orden."],
    enlaces: [{ route: "orders", label: "Abrir órdenes", roles: operacion }],
  },
  INVALID_ATTACHMENT_CATEGORY: {
    codigo: "INVALID_ATTACHMENT_CATEGORY",
    titulo: "Categoría de evidencia no válida",
    significado: "La categoría enviada no pertenece a las evidencias admitidas por la orden.",
    causa: "Se intentó subir un archivo con una categoría desconocida o manipulada.",
    solucion: ["Usa el formulario de evidencias de la orden.", "Selecciona fotografías o la evaluación manuscrita según corresponda.", "Vuelve a intentar la carga."],
  },
  INVALID_FILE: {
    codigo: "INVALID_FILE",
    titulo: "Archivo inválido",
    significado: "El archivo no cumple el formato o el tamaño permitido.",
    causa: "No es JPEG, PNG o WEBP, o supera 5 MB.",
    solucion: ["Convierte la imagen a JPEG o PNG.", "Reduce el tamaño por debajo de 5 MB.", "Vuelve a subirla."],
  },
  FILE_TOO_LARGE: {
    codigo: "FILE_TOO_LARGE",
    titulo: "El archivo supera el límite",
    significado: "El archivo pesa más de 5 MB.",
    causa: "La imagen original es demasiado grande.",
    solucion: ["Comprime o redimensiona la imagen.", "Vuelve a intentar la carga."],
  },
  INVALID_IMAGE_CONTENT: {
    codigo: "INVALID_IMAGE_CONTENT",
    titulo: "El contenido no coincide con una imagen válida",
    significado: "El archivo declara un tipo de imagen pero sus bytes no lo son.",
    causa: "El archivo está dañado o fue renombrado con otra extensión.",
    solucion: ["Abre la imagen para verificar que no esté dañada.", "Exporta una copia nueva en JPEG o PNG.", "Vuelve a subirla."],
  },
  INVALID_PLATE: {
    codigo: "INVALID_PLATE",
    titulo: "Placa inválida",
    significado: "La placa no tiene un formato utilizable.",
    causa: "Está vacía o no contiene caracteres alfanuméricos suficientes.",
    solucion: ["Revisa la placa.", "Usa un formato como ABC-123 o E ABC-123."],
  },
  FACTILIZA_NOT_CONFIGURED: {
    codigo: "FACTILIZA_NOT_CONFIGURED",
    titulo: "La consulta externa no está configurada",
    significado: "Factiliza no tiene token o URL configurados en el servidor.",
    causa: "La integración externa está deshabilitada.",
    solucion: ["Continúa con el registro manual.", "Si necesitas la consulta, pide al administrador que configure Factiliza."],
  },
  FACTILIZA_TIMEOUT: {
    codigo: "FACTILIZA_TIMEOUT",
    titulo: "La consulta externa tardó demasiado",
    significado: "Factiliza no respondió dentro del tiempo máximo.",
    causa: "Latencia o indisponibilidad del servicio externo.",
    solucion: ["Reintenta más tarde.", "Puedes continuar manualmente sin la consulta."],
  },
  TRACKING_NOT_FOUND: {
    codigo: "TRACKING_NOT_FOUND",
    titulo: "No se encontró el seguimiento",
    significado: "La combinación de placa y código no coincide con una orden pública.",
    causa: "Placa o código incorrectos, o el caso no tiene seguimiento público.",
    solucion: ["Verifica la placa y el código de seis dígitos.", "Pide al asesor que confirme el código público."],
  },
  TRACKING_RATE_LIMITED: {
    codigo: "TRACKING_RATE_LIMITED",
    titulo: "Demasiadas consultas de seguimiento",
    significado: "Se alcanzó el límite de intentos por IP.",
    causa: "Varias consultas en poco tiempo.",
    solucion: ["Espera unos minutos antes de volver a consultar.", "Verifica los datos antes de reintentar."],
  },
  INTERNAL_ERROR: {
    codigo: "INTERNAL_ERROR",
    titulo: "Error interno del servidor",
    significado: "Ocurrió un fallo inesperado y no se expone el detalle técnico.",
    causa: "Puede ser un problema de base de datos, configuración o despliegue.",
    solucion: ["Actualiza la página y reintenta.", "Anota el request ID que muestra el error.", "Contacta al administrador con el request ID y la hora."],
  },
};
