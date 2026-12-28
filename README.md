# Workout

Diario de entrenamiento con React, TypeScript, Vite, Tailwind CSS y Supabase. Puedes probar todo el registro en modo local antes de crear las tablas. Las cinco rutinas iniciales son plantillas editables. El historial empieza vacío.

## Ejecución local

Con Node 24, desde la raíz del proyecto en PowerShell, usa `npm.cmd ci` si todavía no tienes las dependencias y `npm.cmd run dev` para iniciar la aplicación. Abre la dirección que indique Vite y presiona Ctrl+C para detenerlo.

El modo local guarda el diario en el navegador de ese dispositivo. Usa siempre la misma dirección y puerto. Borrar los datos del sitio borra el diario local.

## Activar Supabase

1. Comprueba que `.env.local` esté junto a `package.json` y tenga los dos nombres de [.env.example](.env.example). Usa la URL del proyecto Workout y su clave pública `sb_publishable_…`. No pongas contraseñas ni claves secretas en Vite. Reinicia el servidor si modificas el archivo.
2. En el proyecto **workout-app** abre **SQL Editor → New query** con el rol predeterminado `postgres`. Copia el contenido completo de [002_workout_relational.sql](supabase/migrations/002_workout_relational.sql) y pulsa **Run** una sola vez. El script funciona tanto en una base nueva como sobre la versión anterior. El resultado debe mostrar **11 filas**, todas con `rls = true`, `anon_read = false` y `account_read = true`.
3. En **Authentication → URL Configuration → Redirect URLs** incluye el origen que estés usando, por ejemplo `http://localhost:5173` o `http://localhost:5182`. Agrega la URL de producción cuando publiques.
4. En Workout pulsa **Modo local → Crear cuenta**. Usa correo y contraseña y confirma el correo si se solicita. Si ya tienes una cuenta en este proyecto, usa **Iniciar sesión**.
5. Si la cuenta está vacía y ya guardaste cambios locales, elige **Importar mis datos** para copiarlos o **Empezar de cero** para crear un diario independiente. El perfil local se mantiene aparte al salir. Haz la importación en el navegador en que entrenaste.

Si ya usabas la tabla anterior, deja que termine la sincronización y cierra las pestañas de la versión antigua antes de ejecutar el SQL. Si existe `public.workout_entries`, el script copia sus datos y mueve la tabla original a `workout_archive.workout_entries`. Solo queda disponible para administración. Una falla durante la conversión revierte la transacción. El archivo `001_workout.sql` bajo `tests/fixtures` se usa exclusivamente en las pruebas. Para una instalación nueva basta el archivo 002.

Si dejaste la app abierta con el aviso de que falta la migración, pulsa **Reintentar** después de ejecutar el SQL. Para comprobar la conexión, inicia sesión, cambia tu meta semanal, espera a ver **Sincronizado** y vuelve a cargar la página. En el editor de tablas de Supabase verás la preferencia en `profiles.weekly_goal`.

## Modelo relacional

| Tablas | Datos |
| --- | --- |
| `profiles` | Perfil asociado a `auth.users`, unidad de peso, descanso y meta semanal |
| `muscle_groups`, `exercises` | Nueve grupos, 42 ejercicios compartidos de solo lectura y ejercicios privados por cuenta |
| `routines`, `routine_days`, `routine_exercises` | Plantillas, días de la semana (lunes = 0), orden, series y repeticiones objetivo |
| `workouts`, `workout_exercises`, `workout_sets` | Una sesión en curso como máximo por cuenta, sesiones finalizadas y detalle de cada serie |
| `body_measurements` | Peso, cintura, pecho y brazo |
| `running_sessions` | Distancia, duración y notas de cada trote |

Las políticas RLS separan los datos de cada cuenta. Al borrar una rutina se conservan sus sesiones y se desvincula la plantilla. Al eliminar una sesión se eliminan también sus ejercicios y series. Cada serie pertenece a un ejercicio concreto de una sesión.

La app llama a `load_workout_journal` para leer los datos y a `save_workout_changes` para aplicar los cambios en una transacción con los permisos de quien inició sesión. El JSON se usa para el intercambio con la API. Los datos se almacenan en columnas relacionales.

Los cambios se guardan primero en el navegador y se envían después. Si la conexión falla, usa **Reintentar** o vuelve a abrir la aplicación al recuperar internet. Evita editar las rutinas o una misma sesión en dos dispositivos a la vez. La lista de rutinas se sincroniza en conjunto y prevalece la última escritura. Espera a ver **Sincronizado** antes de cambiar de dispositivo. En cada navegador queda una copia local por usuario.

## Entrenar

- En **Rutinas**, pulsa una tarjeta y el lápiz para personalizarla. También puedes duplicarla, cambiar su portada, elegir varios días y ajustar las series, repeticiones y el orden de los ejercicios. Sin días asignados queda disponible para cuando la necesites.
- En **Inicio**, selecciona un día para revisar su rutina. Iniciar desde otro día abre una sesión para hoy. La duración de la portada es aproximada. Si hay varias rutinas ese día puedes elegir cuál comenzar.
- En una sesión, indica el peso y las repeticiones. Usa 0 para peso corporal. Marca cada serie al terminar. Desmárcala para corregirla. Solo cuentan las series marcadas. Puedes agregar o quitar ejercicios sin cambiar la rutina original.
- En el perfil, cambia el nombre, la meta de gimnasio, la unidad de peso o el descanso. Un descanso de 0 segundos desactiva el temporizador. La sesión ya iniciada conserva su unidad.
- En **Historial**, elige una fecha para ver sus registros. En **Progreso** compara el peso máximo de cada ejercicio, el volumen por sesión (suma de peso por repeticiones), el peso corporal y las distancias de trote.
- El trote se registra manualmente. Puedes pegar el enlace de Strava en las notas. No se importa ninguna actividad externa ni se suma a la meta de gimnasio.

## Pruebas y distribución

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

Las pruebas usan PGlite para ejecutar el SQL en PostgreSQL local con roles simulados de Supabase Auth. Verifican la instalación nueva, la migración desde la tabla anterior, el aislamiento de dos cuentas, la recuperación del borrador y el envío de cambios con el SDK de Supabase. El transporte de prueba dirige las llamadas a la base en memoria. No requiere credenciales ni accede al proyecto real.

Publica el contenido de `dist` en un sitio HTTPS con redirección de las rutas de la aplicación a `/index.html`. Para instalar en el móvil, abre el menú del navegador y usa **Instalar aplicación** o **Agregar a pantalla de inicio**. La versión de producción prepara una caché de la interfaz al cargarla por primera vez. Las respuestas de Supabase quedan fuera de esa caché. El registro y el acceso inicial a una cuenta requieren conexión.

Las fotos, su procedencia y las instrucciones de generación están en [docs/imagenes.md](docs/imagenes.md).
