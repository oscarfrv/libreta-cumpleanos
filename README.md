# Libreta de cumpleaños

Página privada para que una familia comparta listas de regalos sin comprar lo mismo dos veces y sin arruinar sorpresas. Funciona en GitHub Pages y guarda los datos en Supabase. No hay nada que instalar ni compilar.

## Publicarla

### 1. Supabase

Sigue [supabase/README_SQL.md](supabase/README_SQL.md): activar *Allow anonymous sign-ins* y ejecutar `TODO_EN_UNO_COPIAR_Y_PEGAR.sql`.

`config.js` ya tiene la dirección y la Publishable key del proyecto.

### 2. GitHub Pages

1. En VS Code abre **Source Control**, presiona **Publish to GitHub** y elige el nombre del repositorio.
2. En GitHub entra a **Settings > Pages**.
3. En **Source** elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`, y guarda.
4. En uno o dos minutos la página queda en `https://TU-USUARIO.github.io/TU-REPO/`.

En una cuenta gratuita, GitHub Pages necesita que el repositorio sea público. No es un problema: el código no contiene datos de la familia ni llaves secretas.

### 3. Entra tú primero

**Hazlo antes de compartir el enlace.** Mientras nadie administre la libreta, cualquiera que entre verá el botón **Reclamar cuenta de administrador**.

1. Abre la página y crea tu perfil, con PIN.
2. En Inicio presiona **Reclamar cuenta de administrador** y confirma.
3. El botón desaparece para siempre y para todos. Ahora sí, comparte el enlace.

Si alguien lo tocó antes que tú, usa el bloque A2 de [supabase/QUERIES_UTILES_ADMIN.sql](supabase/QUERIES_UTILES_ADMIN.sql).

### Imagen al compartir por WhatsApp

WhatsApp no muestra imágenes SVG, por eso existe también `assets/og-image.png`. Además pide la dirección completa: cuando tengas la definitiva, cambia en `index.html` las dos líneas marcadas con (1) y (2) por `https://TU-USUARIO.github.io/TU-REPO/assets/og-image.png`.

### Tenerla como app en el celular

En iPhone: Safari > Compartir > **Agregar a inicio**. En Android: Chrome > menú > **Agregar a pantalla principal**. Necesita internet para abrir; si la señal se corta con la libreta abierta, muestra la última copia y el botón **Actualizar**.

## Cómo funciona

- **Entrar:** se abre el enlace y se llena nombre, apellidos y cumpleaños. El celular queda recordado.
- **Cambiar de celular:** "Ya tengo perfil", con nombre, apellidos y PIN. Cinco intentos fallidos bloquean 15 minutos.
- **Llave familiar (opcional):** el escritorio crea un enlace con `?llave=`. Con ella activa, solo se registran quienes abran ese enlace, sin escribir nada.
- **"Ya lo compré":** el regalo desaparece para los demás y pasa a *Mis compras*. Solo quien lo marcó puede quitar la marca.
- **Sorpresas a salvo:** al cumpleañero nunca se le envía qué se compró ni las notas secretas. No es que la página lo esconda: la base de datos no se lo entrega.
- **Cada año empieza de cero:** las compras pertenecen al cumpleaños para el que se hicieron. Pasada la fecha, lo que la persona no haya marcado como "Ya lo recibí" vuelve a estar disponible para el año siguiente.

## Funciones de la actualización 02

Ideas de la familia, pendientes, cooperacha con meta, borradores, recuerdos, cartas selladas y avisos necesitan un paso más en Supabase: [supabase/README_ACTUALIZACION_02.md](supabase/README_ACTUALIZACION_02.md). Mientras no lo hagas, lo demás funciona igual y esas secciones muestran un aviso.

En **Perfil** cada quien elige, solo para su dispositivo: Modo familiar mayor, animaciones y sonidos. Si el celular o la computadora tiene apagadas las animaciones en su configuración, la libreta lo respeta y tampoco las muestra.

## Seguridad

- En el repositorio solo está la Publishable key, que es pública por diseño. Nunca subas una llave secreta.
- Ninguna tabla se puede leer desde el navegador. Todo pasa por funciones que revisan quién llama.
- Los PIN y la llave familiar se guardan cifrados con bcrypt.
- Las fotos están en un bucket privado y se ven con enlaces que caducan en una hora. Al subirlas se les quita la ubicación.
- Un PIN de 4 números protege entre familiares, no como la contraseña de un banco. No guardes aquí información delicada.
- Sin la llave familiar, cualquiera que consiga el enlace puede registrarse. Si te preocupa, activa la llave o la aprobación manual en **Escritorio > Ajustes**.

**Cambiar la Publishable key:** en Supabase ve a **Project Settings > API Keys**, crea una nueva, ponla en `config.js`, sube el cambio y, cuando la página ya funcione, borra la anterior.

**Buscadores:** las páginas llevan `noindex`. El `robots.txt` solo tiene efecto si la libreta está en la raíz del dominio; en `/TU-REPO/` quien protege es `noindex`.

## Respaldos

En **Escritorio > Respaldo** se descargan un JSON (para restaurar) y un CSV (para Excel). Hazlo cada pocos meses y antes de cualquier limpieza. Guárdalos fuera del repositorio: tienen datos de la familia, y `.gitignore` ya evita subirlos por accidente. Las fotos y los PIN no van incluidos.

**Probar que un respaldo sirve:**

1. Crea un proyecto gratuito nuevo en Supabase y ejecuta en él `TODO_EN_UNO_COPIAR_Y_PEGAR.sql`.
2. Ejecuta el bloque F de `QUERIES_UTILES_ADMIN.sql` con el contenido de tu JSON.
3. Ejecuta el bloque D y compara el número de familiares y regalos.
4. Borra ese proyecto de prueba.

## Volver a una versión anterior

En VS Code abre **Source Control > Graph**, busca el cambio que causó el problema, haz clic derecho y elige **Revert Commit**. Sube el resultado y GitHub Pages publicará la versión corregida. Esto afecta solo a la página; los datos de Supabase no cambian.

## Límites del plan gratuito de Supabase

Cerca de 500 MB de base de datos, 1 GB de fotos y 5 GB de descargas al mes. Cada foto se reduce antes de subirse y suele pesar entre 100 y 300 KB. El escritorio muestra cuánto llevas. Si nadie entra en unos siete días, Supabase puede pausar el proyecto; se reactiva desde su panel. Los límites cambian con el tiempo: revísalos en [supabase.com/pricing](https://supabase.com/pricing).

## Pruebas a mano con dos perfiles

Usa tu navegador normal para el perfil **A** y una ventana de incógnito para el **B**.

**Administrador único**
- [ ] Sin admin, A y B ven el botón de reclamo en Inicio y en Perfil.
- [ ] A lo reclama. Al recargar, B ya no lo ve en ningún lado.
- [ ] B abre `#/admin` a mano y regresa a Inicio.
- [ ] En el SQL Editor, `UPDATE public.profiles SET is_admin = true WHERE NOT is_admin;` falla por `only_one_admin_idx`.
- [ ] En la ventana de B abre la consola (F12) y pega lo siguiente. Debe responder "La cuenta de administrador ya fue asignada.":

```js
(await import('./js/api.js')).claimFirstAdmin().catch((e) => console.log(e.message));
```

**Regalos**
- [ ] A agrega uno solo con nombre, uno solo con enlace, uno solo con descripción y uno solo con foto. Cada uno tiene un papel distinto.
- [ ] Un regalo totalmente vacío no se guarda y explica por qué.
- [ ] Un enlace `javascript:alert(1)` se rechaza.

**Compras y sorpresas**
- [ ] B marca "Ya lo compré": el regalo desaparece de la lista de A para B y para cualquier otra persona.
- [ ] A ve su lista igual que antes. En F12 > Network, la respuesta de `get_family_wishlist` no menciona compras.
- [ ] A edita ese regalo: B ve el aviso en *Mis compras*. A lo quita: B ve el otro aviso.
- [ ] B usa "Quitar 'Ya lo compré'" y el regalo vuelve a aparecer.
- [ ] Con dos ventanas listas en la misma confirmación, solo la primera gana.

**Fechas**
- [ ] Con un cumpleaños a menos de un mes aparecen la invitación en Inicio y el número en la campana.
- [ ] El bloque D de las consultas útiles da 18, 0 y 1 (cruce de año y 29 de febrero).

**Entrada**
- [ ] Con PIN, B cierra sesión y vuelve a entrar con "Ya tengo perfil".
- [ ] Cinco PIN equivocados bloquean la entrada.
- [ ] Con la llave activa, el enlace normal la pide y el enlace con `?llave=` entra directo y la borra de la barra.

**En un celular real**
- [ ] Las hojas suben desde abajo y se cierran arrastrando su encabezado.
- [ ] Al tocar un campo, la página no hace zoom.
- [ ] En modo avión aparece el aviso con **Actualizar** y al volver la señal todo sigue funcionando.
- [ ] Al tocar una foto se abre en grande y se cierra tocando fuera.
- [ ] La última tarjeta de cada página se ve completa por encima de la barra inferior.
