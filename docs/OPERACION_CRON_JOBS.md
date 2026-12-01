# Cron jobs de operación en Hostinger

Los jobs se ejecutan en el entorno de producción de PARAUTOS y usan las variables
configuradas por Hostinger. No reciben credenciales como argumentos y no hacen
backups, migraciones, seeds, purgas de demo ni eliminaciones de adjuntos.

## Scripts disponibles

| Script ejecutado por Hostinger | Comando local tras compilar | Acción |
| --- | --- | --- |
| `m.mjs` | `npm run cron:maintenance` | Lanza el job compilado que elimina, en lotes de 1000, sesiones expiradas y ventanas de rate limit con más de dos horas de antigüedad en la base principal y, si está activa, la demo. |
| `h.mjs` | `npm run cron:healthcheck` | Lanza el job compilado que ejecuta `SELECT 1` en MariaDB principal y demo; para almacenamiento local crea/comprueba únicamente el directorio privado, sin leer ni escribir adjuntos. En S3/R2 informa `not_checked`, ya que las credenciales operativas no requieren permiso adicional de listado. |

Ambos scripts cierran sus pools de MariaDB. Sus salidas son logs JSON de Pino con
eventos `cron_maintenance_completed`, `cron_healthcheck_completed`,
`maintenance_failed` o `healthcheck_failed`. No incluyen secretos, SQL, nombres de
archivo, datos personales ni cuerpos de petición.

## Configuración en Hostinger

Antes de crear los jobs, publicar una versión que haya ejecutado correctamente
`npm run build`: los scripts se generan bajo `server/dist/jobs/`.
Hostinger expande el comando Node con rutas absolutas y limita su longitud a 255
caracteres; por ello los jobs usan los lanzadores cortos `m.mjs` y `h.mjs`, que
importan los scripts compilados.

1. Abrir **Advanced → Cron Jobs**.
2. Seleccionar **Node.js**; no usar **Custom**.
3. Mantener el ejecutable y el `--env-file` que Hostinger propone.
4. En el campo final de comando escribir una de estas rutas:
   - `m.mjs`
   - `h.mjs`
5. Guardar cada job por separado y revisar **Advanced → Activity Log** y
   **Runtime logs** después de su primera ejecución.

### Programación recomendada

| Job | Minuto | Hora | Día / mes / semana |
| --- | ---: | ---: | --- |
| Mantenimiento | 15 | 02 | Todos los días |
| Health check | 0 | Cada hora | Todos los días |

Si el panel permite `0,30` en el campo minuto, el health check puede ejecutarse
cada 30 minutos. No configurar más de una ejecución simultánea del mismo job.

## Backups y restauración

Hostinger realiza los backups automáticos de archivos y de las bases principal y
demo. El rollback de un deployment recupera versiones de aplicación, pero no
sustituye la restauración de base de datos ni de adjuntos. Se debe conservar:

1. La confirmación/fecha del backup de Hostinger.
2. Una copia externa periódica de adjuntos subidos.
3. Una prueba mensual de restauración en una base y directorio aislados.

No programar `npm run build`, `npm run migrate`, scripts de seed, ni tareas que
eliminen adjuntos como cron jobs.
