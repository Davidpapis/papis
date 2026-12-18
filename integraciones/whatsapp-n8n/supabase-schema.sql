-- ============================================================================
-- Esquema Supabase para automatización WhatsApp IA (papis.app + n8n + Evolution)
-- ============================================================================
-- Reglas cubiertas:
--   1. Formulario web (origen = 'formulario_web') -> ia_activa = true
--   2. Botón WhatsApp web (origen = 'boton_web')   -> ia_activa = true
--   3. Persona nueva (no existe en tabla)          -> ia_activa = true (origen = 'whatsapp_nuevo')
--   4. Contacto conocido (es_contacto_conocido = true) o David escribe (fromMe = true)
--      -> ia_activa = false (pausa 24h o permanente) y la IA se calla.
-- ============================================================================

-- 1. Tabla principal de control por teléfono
CREATE TABLE IF NOT EXISTS public.whatsapp_contactos (
  telefono text PRIMARY KEY CHECK (telefono ~ '^[0-9]{10,15}$'),
  nombre text,
  ia_activa boolean NOT NULL DEFAULT true,
  es_contacto_conocido boolean NOT NULL DEFAULT false,
  origen text NOT NULL DEFAULT 'whatsapp_nuevo' CHECK (
    origen IN (
      'formulario_web',
      'boton_web',
      'whatsapp_nuevo',
      'contacto_conocido',
      'manual_david'
    )
  ),
  -- Si ia_activa = false y pausada_hasta IS NULL => pausa permanente hasta reactivar manualmente o llegar desde la web.
  -- Si ia_activa = false y pausada_hasta > now() => pausa temporal (ej. 24h desde que David escribe).
  pausada_hasta timestamptz,
  -- Control anti-bucle: guarda el último texto enviado por la IA para distinguirlo de mensajes escritos por David en el móvil (ambos llegan con fromMe = true).
  ultimo_texto_ia text,
  ultima_respuesta_ia_at timestamptz,
  ultima_interaccion timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Historial de conversación por teléfono (para dar contexto real a la IA)
CREATE TABLE IF NOT EXISTS public.whatsapp_historial (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  telefono text NOT NULL REFERENCES public.whatsapp_contactos(telefono) ON DELETE CASCADE,
  rol text NOT NULL CHECK (rol IN ('user', 'model')),
  mensaje text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Índices de consulta rápida para n8n
CREATE INDEX IF NOT EXISTS idx_whatsapp_contactos_ia_activa
  ON public.whatsapp_contactos (ia_activa, es_contacto_conocido);

CREATE INDEX IF NOT EXISTS idx_whatsapp_historial_telefono_created
  ON public.whatsapp_historial (telefono, created_at DESC);

-- 4. Trigger automático para mantener updated_at actualizado
CREATE OR REPLACE FUNCTION public.set_whatsapp_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_whatsapp_contactos_updated_at ON public.whatsapp_contactos;
CREATE TRIGGER trg_whatsapp_contactos_updated_at
  BEFORE UPDATE ON public.whatsapp_contactos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_whatsapp_updated_at();

-- 5. Seguridad (Row Level Security)
-- n8n se conecta usando la clave service_role (que bypassa RLS de forma segura en backend).
-- Ningún usuario anónimo (anon) ni autenticado de la web pública puede leer o alterar teléfonos.
ALTER TABLE public.whatsapp_contactos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_historial ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- CONSULTAS ÚTILES DE ADMINISTRACIÓN (ejecutar manualmente en SQL Editor)
-- ============================================================================

-- A) Precargar familia, amigos o clientes actuales para que la IA NUNCA les conteste:
-- INSERT INTO public.whatsapp_contactos (telefono, nombre, ia_activa, es_contacto_conocido, origen, pausada_hasta)
-- VALUES
--   ('34600111222', 'Mamá', false, true, 'contacto_conocido', NULL),
--   ('34600333444', 'Cliente Actual SL', false, true, 'contacto_conocido', NULL)
-- ON CONFLICT (telefono) DO UPDATE SET
--   nombre = EXCLUDED.nombre,
--   ia_activa = false,
--   es_contacto_conocido = true,
--   origen = 'contacto_conocido',
--   pausada_hasta = NULL;

-- B) Reactivar la IA manualmente para un teléfono concreto:
-- UPDATE public.whatsapp_contactos
-- SET ia_activa = true, es_contacto_conocido = false, pausada_hasta = NULL
-- WHERE telefono = '34600111222';

-- C) Verificación transaccional de integridad referencial (alta padre+hijo + ON DELETE CASCADE sin dejar datos):
-- BEGIN;
--   INSERT INTO public.whatsapp_contactos (telefono, nombre, ia_activa, es_contacto_conocido, origen)
--   VALUES ('34699999999', 'Test Integridad', true, false, 'formulario_web');
--
--   INSERT INTO public.whatsapp_historial (telefono, rol, mensaje)
--   VALUES ('34699999999', 'user', 'Hola, prueba de integridad');
--
--   DELETE FROM public.whatsapp_contactos WHERE telefono = '34699999999';
--   -- Debe devolver 0 filas:
--   SELECT count(*) AS hijos_huerfanos FROM public.whatsapp_historial WHERE telefono = '34699999999';
-- ROLLBACK;
