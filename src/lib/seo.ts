import siteSettings from '../content/singletons/site-settings.json';

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export function buildPersonSchema() {
  const socialLinks = (siteSettings.socialLinks ?? []) as Array<{
    network: string;
    url: string;
  }>;
  const sameAs = socialLinks
    .map((item) => item.url)
    .filter((url) => Boolean(url && url.startsWith('http')));

  return {
    '@type': 'Person',
    '@id': `${siteSettings.domain}/#founder`,
    name: siteSettings.legalOwner,
    jobTitle: 'Fundador, Desarrollador Web, Software a Medida y Técnico Informático',
    url: siteSettings.domain,
    email: siteSettings.email,
    telephone: siteSettings.phoneDisplay,
    worksFor: {
      '@id': `${siteSettings.domain}/#organization`,
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Marbella',
      addressRegion: 'Málaga',
      addressCountry: 'ES',
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildLocalBusinessSchema() {
  const socialLinks = (siteSettings.socialLinks ?? []) as Array<{
    network: string;
    url: string;
  }>;
  const sameAs = socialLinks
    .map((item) => item.url)
    .filter((url) => Boolean(url && url.startsWith('http')));

  return {
    '@type': 'ProfessionalService',
    '@id': `${siteSettings.domain}/#organization`,
    name: siteSettings.brandName,
    url: siteSettings.domain,
    email: siteSettings.email,
    telephone: siteSettings.phoneDisplay,
    description: siteSettings.defaultSeoDescription,
    founder: {
      '@id': `${siteSettings.domain}/#founder`,
    },
    priceRange: '€€',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Marbella',
      addressRegion: 'Málaga',
      addressCountry: 'ES',
    },
    areaServed: (siteSettings.serviceAreas ?? ['Marbella', 'Costa del Sol']).map((name) => ({
      '@type': 'City',
      name,
    })),
    serviceType: [
      'Diseño y Desarrollo Web a Medida',
      'Posicionamiento SEO Local y GEO (Generative Engine Optimization)',
      'Desarrollo de Software ERP y CRM para Empresas',
      'Software de Gestión Inmobiliaria',
      'Software de Gestión para Academias de Baile',
      'Servicio Técnico Informático a Domicilio',
      'Clases Particulares de Informática y Móvil',
    ],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildWebSiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${siteSettings.domain}/#website`,
    url: siteSettings.domain,
    name: siteSettings.brandName,
    inLanguage: 'es-ES',
    publisher: {
      '@id': `${siteSettings.domain}/#organization`,
    },
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${siteSettings.domain}${item.url}`,
    })),
  };
}

export function buildServiceSchema(params: {
  name: string;
  description: string;
  url: string;
  serviceType: string;
}) {
  return {
    '@type': 'Service',
    name: params.name,
    serviceType: params.serviceType,
    description: params.description,
    url: `${siteSettings.domain}${params.url}`,
    provider: {
      '@id': `${siteSettings.domain}/#organization`,
    },
    areaServed: (siteSettings.serviceAreas ?? ['Marbella']).map((name) => ({
      '@type': 'City',
      name,
    })),
  };
}

export function buildFaqSchema(faqs: FaqItem[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildCreativeWorkSchema(params: {
  name: string;
  description: string;
  url: string;
  datePublished: string;
  image?: string;
}) {
  return {
    '@type': 'CreativeWork',
    name: params.name,
    description: params.description,
    url: `${siteSettings.domain}${params.url}`,
    datePublished: params.datePublished,
    creator: {
      '@id': `${siteSettings.domain}/#organization`,
    },
    ...(params.image ? { image: params.image } : {}),
  };
}

export const WHATSAPP_TRIGGER_ES = 'Hola, vengo desde papis.app y tengo una consulta:';
export const WHATSAPP_TRIGGER_EN = "Hi, I'm coming from papis.app and I have a question:";

/**
 * Normaliza un número de teléfono al formato internacional de dígitos requerido por WhatsApp / Evolution API (ej. 34652918061).
 * Devuelve null si el texto no corresponde a un teléfono válido.
 */
export function normalizeWhatsAppPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (digits.length === 9 && /^[6789]/.test(digits)) {
    digits = `34${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return digits;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${siteSettings.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
