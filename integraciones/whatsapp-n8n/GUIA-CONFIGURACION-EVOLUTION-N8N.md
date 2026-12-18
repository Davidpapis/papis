# Guía de Configuración: papis.app + n8n + Evolution API (`David_trabajo`) + Supabase

## 1. Crear tablas en Supabase
1. Abre el **SQL Editor** de tu proyecto en Supabase.
2. Pega y ejecuta el contenido completo de [`supabase-schema.sql`](./supabase-schema.sql).
3. Copia desde **Project Settings → API**:
   - `Project URL` (`https://TU-PROYECTO.supabase.co`)
   - `service_role` key (secreta, solo para n8n en el servidor Synology).
4. *(Opcional muy recomendable)* Precarga tus contactos de familia y clientes actuales con la consulta A incluida al final de `supabase-schema.sql` para que `es_contacto_conocido = true` e `ia_activa = false` desde el minuto 1.

---

## 2. Importar el workflow en n8n (`http://192.168.1.150:5678`)
1. Entra en n8n → **Workflows → Import from File** y selecciona [`n8n-workflow-whatsapp-ia.json`](./n8n-workflow-whatsapp-ia.json).
2. Configura tus credenciales de dos formas (elige la que prefieras):
   - **Opción A (recomendada — variables de entorno del contenedor Docker de n8n en Synology):**
     - `SUPABASE_URL=https://TU-PROYECTO.supabase.co`
     - `SUPABASE_SERVICE_ROLE_KEY=eyJ...`
     - `GEMINI_API_KEY=AIza...`
     - `EVOLUTION_API_KEY=PON_AQUI_UNA_CLAVE_SEGURA`
     - `N8N_WEBHOOK_SECRET=una_clave_larga_aleatoria` *(opcional, para autenticar peticiones desde Vercel)*
   - **Opción B (directamente en el workflow):** abre los nodos **`Configuracion Evolution`** y **`Validar Lead Formulario Web`** y sustituye los textos `PON_AQUI_...` por tus valores reales.
3. **Activa el workflow** (interruptor **Active / Published** arriba a la derecha en n8n).

---

## 3. Qué URL pegar exactamente en Evolution Manager (`David_trabajo → Webhooks`)

Entra en **Evolution Manager** (`http://192.168.1.150:8080/manager`), abre la instancia **`David_trabajo`** → **Events / Webhooks** y configura exactamente:

- **Enabled:** `ON` (activado)
- **Webhook URL (producción, con workflow activo):**
  ```text
  http://192.168.1.150:5678/webhook/evolution-david-trabajo
  ```
  *(Nota: si estás probando con el botón "Listen for test event" en n8n sin activar el workflow, usa temporalmente `http://192.168.1.150:5678/webhook-test/evolution-david-trabajo` y luego vuelve a la URL `/webhook/evolution-david-trabajo`)*
- **Webhook by Events:** `OFF` (desactivado, para que envíe todo a esa única URL)
- **Webhook Base64:** `OFF` (desactivado, no necesitamos descargar audios/imágenes en base64)
- **Events (marcar SOLO este):**
  - `MESSAGES_UPSERT` (`messages.upsert`)

Guarda los cambios en Evolution Manager.

---

## 4. Conectar el formulario de `papis.app` (Vercel) con tu n8n del Synology

El formulario web (`/api/contact`) se ejecuta en **Vercel** (internet público), mientras que n8n corre en tu red local (`192.168.1.150:5678`). Para que Vercel pueda llamar al webhook del formulario de n8n necesitas exponer **únicamente** ese endpoint HTTPS hacia fuera (recomendado: **Cloudflare Tunnel** en el Synology o Reverse Proxy del Synology con certificado Let's Encrypt):

- URL del webhook en n8n (rama formulario):
  - En red local: `http://192.168.1.150:5678/webhook/papis-formulario-web`
  - URL pública vía túnel/reverse proxy: `https://n8n.tudominio.com/webhook/papis-formulario-web`
- En **Vercel → Settings → Environment Variables** de `papis.app`, añade:
  - `N8N_CONTACT_WEBHOOK_URL` = `https://n8n.tudominio.com/webhook/papis-formulario-web`
  - `N8N_WEBHOOK_SECRET` = *(el mismo secreto que pongas en n8n, opcional pero muy recomendable)*
- Redespliega en Vercel para que tome las variables nuevas.

---

## 5. Resumen de cómo actúan las 4 reglas en el workflow

1. **Formulario web (`/api/contact` → `/webhook/papis-formulario-web`):** si el usuario dejó un teléfono válido, se normaliza a formato `34XXXXXXXXX`, se guarda en `whatsapp_contactos` con `ia_activa = true, origen = 'formulario_web'`, la IA consulta `https://papis.app/api/knowledge` y envía la bienvenida personalizada vía `POST http://192.168.1.150:8080/message/sendText/David_trabajo`.
2. **Botón WhatsApp de la web (`https://wa.me/34652918061?text=...`):** todos los botones de la web incluyen `"Hola, vengo desde papis.app y tengo una consulta:"` (o su equivalente en inglés `"Hi, I'm coming from papis.app and I have a question:"`). Al detectar esa frase, n8n fuerza `ia_activa = true, origen = 'boton_web', es_contacto_conocido = false` y responde con la IA aunque el número hubiera tenido una pausa previa.
3. **Personas nuevas:** si entra un mensaje individual de un número que no existe en `whatsapp_contactos`, n8n lo crea con `ia_activa = true, origen = 'whatsapp_nuevo'` y contesta la IA.
4. **Familia, contactos conocidos y mensajes tuyos (`fromMe: true`):**
   - Los grupos (`@g.us`) y estados (`@broadcast`) se ignoran siempre.
   - Si escribes tú manualmente desde tu móvil (`fromMe: true`), n8n comprueba primero que no sea el eco de la propia respuesta que acaba de mandar la IA (ventana anti-bucle de 45s comparando `ultimo_texto_ia`). Si eres tú, marca `ia_activa = false` y `pausada_hasta = +24h` (configurable a `null` para pausa permanente en `pauseHoursOnDavidReply = 0`) y termina.
   - Si escribe un contacto conocido (`es_contacto_conocido = true`) o pausado sin frase clave web, el flujo termina en `Terminar en Silencio`.
