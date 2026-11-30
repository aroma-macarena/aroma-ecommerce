/**
 * The institutional copy AROMA edits from the admin. The set is fixed: each
 * block has a place in the public site, and the application decides how it
 * looks. The database stores only the words; the texts below are the
 * fallback while a block has never been saved.
 *
 * Client-safe: no database code here.
 */

export type SiteContentField = {
  label: string;
  hint: string;
  maxLength: number;
};

export type SiteContentBlock = {
  key: string;
  /**
   * "text" blocks hold copy; a "whatsapp" block holds a phone number,
   * validated and stored normalized.
   */
  kind: "text" | "whatsapp";
  label: string;
  /** Where the block appears, for administrators. */
  location: string;
  /** A public path to see it in place, when it has a single one. */
  href: string | null;
  title: SiteContentField | null;
  content: SiteContentField & { multiline: boolean };
  fallback: { title: string | null; content: string };
};

export const siteContentBlocks = [
  {
    key: "home_hero",
    kind: "text",
    label: "Portada del inicio",
    location:
      "Inicio, arriba de todo: el título principal del sitio y su frase de presentación, junto a la foto del territorio.",
    href: "/",
    title: {
      label: "Título",
      hint: "El título más grande del sitio. Corto y directo.",
      maxLength: 80,
    },
    content: {
      label: "Presentación",
      hint: "Una o dos frases bajo el título.",
      maxLength: 220,
      multiline: false,
    },
    fallback: {
      title: "Productos de La Macarena",
      content:
        "Conoce la oferta de las organizaciones y mujeres productoras de la Alianza AROMA.",
    },
  },
  {
    key: "home_alliance",
    kind: "text",
    label: "La alianza en el inicio",
    location:
      "Inicio, banda vino tinto «La alianza»: el título y el texto que presentan a AROMA, junto a la lista de organizaciones.",
    href: "/#alianza",
    title: {
      label: "Título",
      hint: "",
      maxLength: 100,
    },
    content: {
      label: "Texto",
      hint: "Quiénes son y qué hacen, en un párrafo.",
      maxLength: 400,
      multiline: false,
    },
    fallback: {
      title: "Mujeres con raíces de paz, frutos de vida",
      content:
        "AROMA es la Alianza Rural de Organizaciones de Mujeres Activas del Territorio de La Macarena: organizaciones campesinas que dan a conocer lo que producen y lo acercan a nuevos compradores.",
    },
  },
  {
    key: "associations_intro",
    kind: "text",
    label: "Presentación de las asociaciones",
    location:
      "Página «Asociaciones», bajo el título: la frase que presenta el directorio.",
    href: "/asociaciones",
    title: null,
    content: {
      label: "Presentación",
      hint: "Una o dos frases.",
      maxLength: 260,
      multiline: false,
    },
    fallback: {
      title: null,
      content:
        "Las organizaciones de mujeres productoras de La Macarena que forman la Alianza AROMA. Conoce quiénes son y qué ofrece cada una.",
    },
  },
  {
    key: "home_sponsors",
    kind: "text",
    label: "Agradecimiento a los patrocinadores",
    location:
      "Sobre el pie de todas las páginas públicas: el título y el texto de agradecimiento que acompañan los logos. Los logos se cambian en «Patrocinadores»; sin logos, la sección no se muestra.",
    href: "/#patrocinadores",
    title: {
      label: "Título",
      hint: "Corto. Por ejemplo, «Gracias a quienes nos acompañan».",
      maxLength: 80,
    },
    content: {
      label: "Agradecimiento",
      hint: "Uno o dos párrafos cortos. Cada línea en blanco separa un párrafo.",
      maxLength: 500,
      multiline: true,
    },
    fallback: {
      title: "Gracias a quienes nos acompañan",
      content:
        "Agradecemos a las instituciones y organizaciones que apoyan a la Alianza AROMA. Su acompañamiento hace posible que el trabajo de las mujeres productoras de La Macarena llegue a más personas.",
    },
  },
  {
    key: "footer_about",
    kind: "text",
    label: "Pie de página",
    location:
      "Al final de todas las páginas públicas, bajo el logo. Cada línea en blanco separa un párrafo. El agradecimiento a los patrocinadores va en su propia sección, sobre el pie.",
    href: "/",
    title: null,
    content: {
      label: "Texto",
      hint: "Uno o dos párrafos cortos.",
      maxLength: 400,
      multiline: true,
    },
    fallback: {
      title: null,
      content:
        "Productos de las organizaciones de mujeres que forman parte de la Alianza AROMA, en La Macarena, Meta.",
    },
  },
  {
    key: "alliance_whatsapp",
    kind: "whatsapp",
    label: "Contacto de la alianza",
    location:
      "El WhatsApp de la administración de la alianza. Aparece en los avisos de acceso del panel y en las fichas de producto cuya asociación no tiene WhatsApp. Sin número, esos botones no se muestran.",
    href: null,
    title: null,
    content: {
      label: "WhatsApp",
      hint: "Celular con indicativo, por ejemplo 300 111 2233. No se muestra el número: se abre el chat. Déjalo vacío para ocultar los botones.",
      maxLength: 30,
      multiline: false,
    },
    // Until it is saved, the ALLIANCE_SUPPORT_WHATSAPP variable applies.
    fallback: { title: null, content: "" },
  },
] as const satisfies readonly SiteContentBlock[];

export type SiteContentKey = (typeof siteContentBlocks)[number]["key"];

export function getSiteContentBlock(key: string) {
  return siteContentBlocks.find((block) => block.key === key) ?? null;
}

/** Paragraphs of a multiline text, split by blank lines. */
export function toParagraphs(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
