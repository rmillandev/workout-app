# Workout

Diario de entrenamiento con React, TypeScript, Vite, Tailwind CSS y Supabase. Todas las rutas requieren una cuenta de Workout. Las cinco rutinas iniciales son plantillas editables. El historial empieza vacío.

## Ejecución local

Con Node 24, desde la raíz del proyecto en PowerShell, usa `npm.cmd ci` si todavía no tienes las dependencias y `npm.cmd run dev` para iniciar la aplicación. Abre la dirección que indique Vite y presiona Ctrl+C para detenerlo.

## Acceso a Workout

Inicia sesión con tu correo y contraseña. Si aún no tienes cuenta en este proyecto, pulsa **Crear cuenta**, elige una contraseña de al menos 8 caracteres y confirma el correo si se solicita. Para cambiar una contraseña olvidada, pulsa **¿Olvidaste tu contraseña?**, abre el enlace del correo y guarda la contraseña nueva.

El navegador recuerda la sesión. Al abrir o recargar la app, Workout necesita conexión para verificarla con Supabase antes de mostrar el diario, incluso si visitas directamente el historial. Para volver al login, pulsa tu avatar y elige **Mi perfil → Cerrar sesión**. El cierre se aplica a este navegador y conserva la copia local de la cuenta para sincronizar cambios pendientes cuando vuelvas a entrar.

## Activar Supabase

1. Comprueba que `.env.local` esté junto a `package.json` y tenga los dos nombres de [.env.example](.env.example). Usa la URL del proyecto Workout y su clave pública `sb_publishable_…`. No pongas contraseñas ni claves secretas en Vite. Reinicia el servidor si modificas el archivo.
2. En el proyecto **workout-app** abre **SQL Editor → New query** con el rol predeterminado `postgres`. Copia el contenido completo de [002_workout_relational.sql](supabase/migrations/002_workout_relational.sql) y pulsa **Run** una sola vez. El script funciona tanto en una base nueva como sobre la versión anterior. El resultado debe mostrar **11 filas**, todas con `rls = true`, `anon_read = false` y `account_read = true`.
3. Comprueba que el proveedor de correo esté habilitado en **Authentication**. Para que los enlaces de confirmación y recuperación vuelvan a Workout, incluye el origen de Vite en **Authentication → URL Configuration → Redirect URLs**, por ejemplo `http://localhost:5182`. Agrega la URL de producción cuando publiques.
4. Entra con tu cuenta de Workout. Si tu cuenta está vacía y usaste la versión anterior sin iniciar sesión, puedes elegir **Importar mis datos** o **Empezar de cero**. La importación requiere el mismo navegador, dirección y puerto que usabas antes. Una vez importado, el diario anterior queda asociado a esa cuenta.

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

## Instalar Workout como PWA

Abre Workout en el navegador del dispositivo y pulsa **Instalar Workout** en el login o en **Mi perfil**. Si el navegador ofrece la instalación directa, confirma la solicitud. Si aparece la guía, sigue las instrucciones de tu dispositivo.

- En Android, abre el menú de Chrome y elige **Agregar a la pantalla principal → Instalar**.
- En iPhone o iPad, usa **Compartir → Agregar a la pantalla de inicio** en Safari. Activa **Abrir como app web** si aparece y pulsa **Agregar**.
- En el computador, busca el icono de instalación en la barra de direcciones o la opción de instalar en el menú de Chrome o Edge.

Al abrir Workout desde su icono, la app usa una ventana independiente y oculta el botón de instalación. En los dispositivos compatibles, el menú del icono permite abrir directamente Rutinas, Historial o Progreso. Estos accesos también requieren iniciar sesión.

### Conexión y actualizaciones

La primera carga requiere internet. La versión de producción guarda la interfaz, las fuentes y las imágenes en una caché por versión. El service worker excluye las respuestas de Supabase. Si pierdes conexión con el diario abierto, puedes seguir entrenando. Workout conserva los cambios en este dispositivo y reintenta el envío al recuperar la conexión. Espera a ver **Sincronizado** antes de cambiar de dispositivo.

Abrir o recargar Workout sin conexión permite ver la interfaz. Para entrar en el diario, Supabase tiene que verificar la sesión en línea. Si aparece una versión antigua o el aviso de actualización, termina tu entrenamiento, cierra todas las ventanas y pestañas de Workout y vuelve a abrir la app.

## Pruebas y distribución

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview -- --port 4182 --strictPort
```

Las pruebas de acceso simulan las respuestas de Supabase Auth al iniciar, restaurar y cerrar sesión, cambiar de cuenta y recuperar la contraseña. Las pruebas de base de datos usan PGlite para ejecutar el SQL en PostgreSQL local con roles simulados. Verifican la instalación nueva, la migración desde la tabla anterior, el aislamiento de dos cuentas, la recuperación del borrador y el envío de cambios con el SDK de Supabase. Las pruebas no requieren credenciales ni acceden al proyecto real.

Las pruebas de la PWA comprueban el manifiesto, los iconos, el flujo de instalación simulado, las rutas disponibles sin red y las exclusiones de la caché.

Para probar la PWA en este equipo, abre `http://localhost:4182` después de compilar. El comando `npm.cmd run build` genera `dist/sw.js` en el paso `postbuild`. El servidor de desarrollo evita registrar el service worker para que los cambios de código aparezcan al instante.

Para instalarla desde el teléfono, publica el contenido de `dist` en la raíz de un sitio HTTPS. Sirve `/sw.js` y `/manifest.webmanifest` como archivos estáticos, permite revalidar `/sw.js` y dirige las rutas de la aplicación a `/index.html`. Agrega el origen HTTPS a las URL de redirección de Supabase. La dirección `localhost` del computador solo funciona en ese equipo.

Las fotos, su procedencia y las instrucciones de generación están en [docs/imagenes.md](docs/imagenes.md).
