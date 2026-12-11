# PARAUTOS - Aplicacion final

Monolito modular para la operacion de PARAUTOS. La interfaz React y la API Express
se despliegan bajo el mismo dominio; MariaDB conserva los datos y almacenamiento
privado configurable conserva archivos y evidencias.

## Requisitos

- Node.js 22.12.0 o superior.
- MariaDB 11.8.9 o compatible.

## Desarrollo local

Ejecute los comandos desde la raíz del repositorio.

1. Copie `.env.example` a `.env` y complete las credenciales locales.
2. Ejecute `npm install`.
3. Ejecute `npm run migrate`.
4. Ejecute `npm run dev`.
5. Abra `http://localhost:5173`.

`npm run dev` compila los contratos de `@parautos/shared` antes de iniciar
el cliente y la API. Vite redirige las solicitudes a `/api` al servidor
local en el puerto 3000.

La primera cuenta se crea una sola vez mediante `POST /api/v1/setup/initial` con
el rol `SUPERADMINISTRADOR`.
El token de bootstrap debe eliminarse del entorno despues de completar esa operacion.

## Compilación y despliegue

`npm run build:app` compila los contratos compartidos, el servidor y el cliente.

En Hostinger mantenga el comando de build `npm run build` y agregue la variable
`DEPLOY_RUN_MIGRATIONS=true`. El build compila y aplica las migraciones **antes**
de publicar la nueva versión. Si una migración falla, Hostinger conserva la
aplicación previamente activa; la API no ejecuta migraciones al iniciar y, por
tanto, no queda bloqueada durante el arranque. En desarrollo local la variable
no debe definirse y `npm run build` sólo compilará.

Las migraciones versionadas están en [`database/migrations/`](database/migrations/).
La tabla `schema_migrations` registra las aplicadas en cada base de datos.

## Roles y permisos

| Rol | Acceso |
| --- | --- |
| `SUPERADMINISTRADOR` | Todos los módulos y administración exclusiva de cuentas: listar, crear, editar, activar, desactivar y restablecer contraseñas. |
| `ADMINISTRADOR` | Todo el flujo operativo, Reportes y Auditoría; no puede acceder a Usuarios. |
| `ASESOR` | Flujo operativo; no puede acceder a Reportes, Auditoría ni Usuarios. |

La API aplica estas reglas por ruta; ocultar una opción del menú no es el único
control de autorización.

## Asistente local de ayuda

La burbuja **Ayuda** de la esquina inferior derecha abre un asistente
determinístico que responde con la documentación interna de la aplicación. No
usa agentes, modelos de lenguaje ni servicios de IA externos, y no envía datos
de la instalación a terceros.

- La base de conocimiento tipada está en
  [`server/src/modules/assistant/conocimiento.ts`](server/src/modules/assistant/conocimiento.ts):
  módulos, flujos, estados, roles, documentos, modo demo y catálogo de errores.
- [`buscador.ts`](server/src/modules/assistant/buscador.ts) normaliza acentos,
  aplica sinónimos y ordena los artículos por relevancia; el clasificador de
  [`servicio.ts`](server/src/modules/assistant/servicio.ts) resuelve saludos,
  códigos de error, preguntas de rol y fallback controlado.
- Los endpoints autenticados son `POST /api/v1/assistant/query` y
  `GET /api/v1/assistant/suggestions?route=<ruta>`.
- La interfaz está en
  [`client/src/asistente-parautos.tsx`](client/src/asistente-parautos.tsx),
  recibe el rol, la ruta actual y el modo demo/producción, y solo ofrece enlaces
  permitidos para el rol. Es de solo lectura: explica procedimientos y navega,
  pero no modifica datos.

Para ampliar la cobertura, agregue un artículo al arreglo `articulos` o una
entrada a `erroresConocidos`; las pruebas de
[`servicio.test.ts`](server/src/modules/assistant/servicio.test.ts) verifican
normalización, sinónimos, detección de códigos y restricciones por rol.

## Archivos en producción

En desarrollo se utiliza `STORAGE_PROVIDER=local`. Para Hostinger configure un
bucket S3-compatible (por ejemplo, Cloudflare R2) y establezca
`STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` y
`S3_SECRET_ACCESS_KEY`; para R2 agregue `S3_ENDPOINT` y mantenga
`S3_REGION=auto`. `S3_PREFIX` separa los objetos de PARAUTOS dentro del bucket.
La aplicación conserva en MariaDB la clave, proveedor, hash y metadatos; las
lecturas y eliminaciones se resuelven con el proveedor registrado por adjunto.
La credencial debe disponer únicamente de `PutObject`, `GetObject` y
`DeleteObject` sobre el prefijo configurado.

Como alternativa sin almacenamiento externo, Hostinger confirmó una carpeta
privada fuera del despliegue. Configure `STORAGE_PROVIDER=local`,
`LOCAL_UPLOAD_BASE=home` y `LOCAL_UPLOAD_DIR=parautos-data/uploads`; la ruta se
construye desde `$HOME`, sin fijar el nombre del usuario. No use `public_html`,
`hbuilds`, `nodejs` ni el directorio del proyecto para adjuntos privados. Antes
de producción, cree un archivo marcador, reinicie y redepliegue para confirmar
persistencia, y mantenga copias de seguridad de la carpeta junto con MariaDB.

## Credenciales locales de desarrollo

> No use estas credenciales en producción. Cambie las contraseñas antes de
> desplegar la aplicación en un entorno compartido.

| Perfil | Usuario | Contraseña | Rol |
| --- | --- | --- | --- |
| Desarrollador | `admin.local` | Configuración local no versionada | `ADMINISTRADOR` |
| Gerente | `C.Amaya` | Configuración local no versionada | `ADMINISTRADOR` |
| Asesor 1 | `asesor01` | Configuración local no versionada | `ASESOR` |
| Asesor 2 | `asesor02` | Configuración local no versionada | `ASESOR` |

La cuenta Superadministrador inicial se crea sólo mediante el bootstrap o una
migración controlada; no se crea desde el formulario de alta de Usuarios. Un
Superadministrador puede promover una cuenta existente desde la edición.

Cualquier usuario autenticado puede cambiar su propia contraseña desde el
perfil. El cambio exige la contraseña actual y no revoca las sesiones abiertas.

## Pruebas

`npm test` compila los contratos compartidos y ejecuta las pruebas del servidor
y del cliente. Las pruebas HTTP del servidor usan puertos temporales en
`127.0.0.1`.

### Integración con MariaDB

Para incluir las pruebas de migraciones, exporte las variables
`MIGRATION_TEST_DB_HOST`, `MIGRATION_TEST_DB_PORT`, `MIGRATION_TEST_DB_USER` y
`MIGRATION_TEST_DB_PASSWORD` en la sesión donde ejecuta `npm test`. Use una
cuenta de prueba con permisos para crear y eliminar bases temporales. La suite
crea una base temporal, aplica las migraciones de `database/migrations/` y
comprueba la migración de Superadministrador. Si falta alguna de las cuatro
variables, Vitest omite esta suite.

Para verificar el flujo HTTP completo con datos sintéticos, dos bases temporales
y adjuntos locales aislados, ejecute `node --import tsx scripts/audit-local.mjs`
con las mismas variables `MIGRATION_TEST_DB_*`. El script admite únicamente
conexiones locales a MariaDB; no utiliza la base `DB_NAME` de la aplicación.
La opción `--serve` mantiene un servidor de prueba en `127.0.0.1:4180` para
revisión visual. `Ctrl+C` elimina sus bases y adjuntos temporales. El acceso
`/audit-login` existe sólo en ese proceso de prueba con usuarios sintéticos.

La auditoría del 25 de octubre de 2026 está en [docs/auditoria/INFORME.md](docs/auditoria/INFORME.md).

## Análisis con SonarCloud

El proyecto `Medartarq_parautos_webapp` usa el análisis automático de
SonarCloud. No ejecute un escáner local ni guarde un token en el repositorio:
SonarCloud analiza las actualizaciones recibidas desde el proveedor Git
vinculado. Revise los resultados y el Quality Gate en
`https://sonarcloud.io/project/overview?id=Medartarq_parautos_webapp`.

## Estructura

- `client/`: React responsive.
- `server/`: API Express, reglas de negocio y acceso a MariaDB.
- `shared/`: contratos y validaciones compartidos.
- `database/migrations/`: esquema SQL versionado.

No se guardan contrasenas, archivos ni credenciales en el repositorio.


### Registros técnicos y caché de consultas

El servidor utiliza Pino para escribir JSON en stdout, sin transportes, workers ni un servicio de logs adicional. `LOG_LEVEL=info` es el valor habitual; se puede reducir a `warn` o `error` desde el entorno. Se registran evento, fecha, identificador de petición, método, estado, duración y clasificación técnica del fallo. Se excluyen URLs y parámetros, cuerpos, cookies, tokens, contraseñas, SQL, mensajes/stack de errores y datos personales. La auditoría funcional en MariaDB permanece independiente. La retención y el acceso a stdout se gestionan en el hosting.

TanStack Query comparte las lecturas del panel, órdenes y cotizaciones, y gestiona notificaciones/resumen. La caché sólo vive en memoria del navegador; las claves incluyen usuario y modo principal/demo. Las consultas tienen 15 segundos de frescura y 5 minutos de retención inactiva; se actualizan al montar/recuperar foco y tras escrituras relevantes. No hay polling. Se cancela y vacía la caché tras login, logout o cambio de modo exitosos. No se reintentan escrituras; una lectura puede reintentarse una vez, salvo errores HTTP 4xx.

No se incorporan Sharp ni antivirus/servicios independientes: esta versión conserva Cloud Startup y los adjuntos originales. Véase [detalle de librerías y seguridad](docs/auditoria/LIBRERIAS_Y_SEGURIDAD.md).
