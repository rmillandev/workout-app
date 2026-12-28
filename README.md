# Workout

Diario de entrenamiento con React, TypeScript, Vite, Tailwind CSS y Supabase. Puedes probar todo el registro en modo local antes de crear la tabla. Las cinco rutinas iniciales son plantillas editables. El historial empieza vacío.

## Ejecución local

Con Node 24, desde la raíz del proyecto en PowerShell, usa `npm.cmd ci` si todavía no tienes las dependencias y `npm.cmd run dev` para iniciar la aplicación. Abre la dirección que indique Vite y presiona Ctrl+C para detenerlo.

El modo local guarda el diario en el navegador de ese dispositivo. Usa siempre la misma dirección y puerto. Borrar los datos del sitio borra el diario local.

## Activar Supabase

1. Comprueba que `.env.local` esté junto a `package.json` y tenga los dos nombres de [.env.example](.env.example). Usa la URL del proyecto Workout y su clave pública `sb_publishable_…`. No pongas contraseñas ni claves secretas en Vite. Reinicia el servidor si modificas el archivo.
2. En el proyecto **workout-app** abre **SQL Editor → New query**. Copia todo [001_workout.sql](supabase/migrations/001_workout.sql) y pulsa **Run** una sola vez en una base nueva. Al final debes ver `rls = true`, `anon_read = false` y `can_save = true`.
3. En **Authentication → URL Configuration → Redirect URLs** incluye el origen que estés usando, por ejemplo `http://localhost:5173` o `http://localhost:5182`. Agrega la URL de producción cuando publiques.
4. En Workout pulsa **Modo local → Crear cuenta**. Usa correo y contraseña y confirma el correo si se solicita. Si ya tienes una cuenta en este proyecto, usa **Iniciar sesión**.
5. Si la cuenta está vacía y ya guardaste cambios locales, elige **Importar mis datos** para copiarlos o **Empezar de cero** para crear un diario independiente. El perfil local se mantiene aparte al salir. Haz la importación en el navegador en que entrenaste.

La tabla `public.workout_entries` tiene clave compuesta por usuario e identificador. Las políticas RLS permiten que cada usuario autenticado gestione sus propias filas. El plan almacena el perfil, las rutinas y los ejercicios personalizados. El borrador y cada registro de gimnasio, trote o medidas ocupan filas independientes. Las sesiones guardan los ejercicios y las series tal como se hicieron.

Al abrir el diario con una cuenta se consulta Supabase. Los cambios se guardan primero en el navegador y se envían después. Si la conexión falla, usa **Reintentar** o vuelve a abrir la aplicación al recuperar internet. Evita editar el mismo plan o la misma sesión en dos dispositivos a la vez. Prevalece la última escritura de cada fila. Espera a ver **Sincronizado** antes de cambiar de dispositivo. En cada navegador queda una copia local por usuario.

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

Las pruebas usan datos en memoria. PGlite ejecuta la migración en PostgreSQL local, simula los roles y el identificador de Supabase Auth y verifica el aislamiento de dos cuentas. No requiere credenciales ni accede al proyecto real.

Publica el contenido de `dist` en un sitio HTTPS con redirección de las rutas de la aplicación a `/index.html`. Para instalar en el móvil, abre el menú del navegador y usa **Instalar aplicación** o **Agregar a pantalla de inicio**. La versión de producción prepara una caché de la interfaz al cargarla por primera vez. Las respuestas de Supabase quedan fuera de esa caché. El registro y el acceso inicial a una cuenta requieren conexión.

Las fotos, su procedencia y las instrucciones de generación están en [docs/imagenes.md](docs/imagenes.md).
