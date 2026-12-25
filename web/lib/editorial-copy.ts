import type { Locale } from "./i18n";

export type EditorialCollectionName = "help" | "guides";

type CollectionCopy = {
  label: string;
  /** Search titles: the layout appends the brand, so these never repeat it. */
  metaTitle: string;
  metaLabel: string;
  /** Sets a category's search snippet apart from the same category in the other collection. */
  categoryMetaSuffix: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
};

type EditorialCopy = {
  chrome: {
    home: string;
    help: string;
    guides: string;
    search: string;
    navLabel: string;
    skipLabel: string;
  };
  search: {
    label: string;
    title: string;
    description: string;
    inputLabel: string;
    placeholder: string;
    submit: string;
    emptyTitle: string;
    emptyDescription: string;
    noResultsTitle: string;
    noResultsDescription: string;
    all: string;
    forQuery: string;
    topics: string[];
    resultSingular: string;
    resultPlural: string;
  };
  collections: Record<EditorialCollectionName, CollectionCopy>;
  categories: Record<string, { title: string; description: string }>;
  common: {
    breadcrumbLabel: string;
    categoriesLabel: string;
    categoriesDescription: string;
    latestTitle: string;
    readArticle: string;
    backToCollection: string;
    tableOfContents: string;
    tableOfContentsLabel: string;
    relatedTitle: string;
    downloadOptions: string;
    published: string;
    productVersion: string;
    testedWith: string;
    readingTime: string;
    author: string;
    articleDetails: string;
    experimentalNotice: string;
    sourceLabel: string;
    sourceOriginal: string;
    sourceGenerated: string;
    zoomLabel: string;
    zoomCloseLabel: string;
    zoomInLabel: string;
    zoomOutLabel: string;
    zoomFitLabel: string;
    articleKinds: Record<string, string>;
  };
};

const COPY: Record<Locale, EditorialCopy> = {
  "pt-BR": {
    chrome: {
      home: "Início",
      help: "Ajuda",
      guides: "Guias",
      search: "Buscar",
      navLabel: "Navegação editorial",
      skipLabel: "Pular para o conteúdo",
    },
    search: {
      label: "Pesquisa",
      title: "O que você quer resolver?",
      description:
        "Busque por OBS, upload, stream key, plataforma ou pela mensagem que apareceu.",
      inputLabel: "Buscar nos guias e na ajuda",
      placeholder: "Ex.: live travando, configurar OBS...",
      submit: "Buscar",
      emptyTitle: "Procure pelo que aconteceu.",
      emptyDescription:
        "Use poucas palavras. Você pode buscar por uma tela, uma configuração ou um sintoma.",
      noResultsTitle: "Não achei isso por aqui.",
      noResultsDescription:
        "Tente menos palavras ou procure pelo nome que aparece na tela da Corneta.",
      all: "Tudo",
      forQuery: "para",
      topics: ["OBS", "Upload", "Twitch", "YouTube"],
      resultSingular: "resultado",
      resultPlural: "resultados",
    },
    collections: {
      help: {
        label: "Central de ajuda",
        metaTitle: "Central de ajuda: multistream, OBS e plataformas",
        metaLabel: "Central de ajuda",
        categoryMetaSuffix:
          "Respostas da Central de ajuda da Corneta para resolver e voltar pra live.",
        title: "Resolva o problema e volte para a live.",
        description:
          "Respostas diretas, verificações seguras e caminhos de diagnóstico para usar a Corneta.",
        emptyTitle: "Os primeiros artigos estão em revisão.",
        emptyDescription:
          "A estrutura já está pronta. Só publicaremos respostas testadas na versão indicada do produto.",
      },
      guides: {
        label: "Guias Corneta",
        metaTitle: "Guias de multistream, OBS e qualidade de live",
        metaLabel: "Guias",
        categoryMetaSuffix:
          "Guias da Corneta para entender a live antes de apertar o botão.",
        title: "Entenda a live antes de apertar o botão.",
        description:
          "Guias completos sobre multistream, OBS Studio, qualidade, operação e segurança.",
        emptyTitle: "Os primeiros guias estão em produção.",
        emptyDescription:
          "Eles aparecerão aqui depois de teste técnico, revisão editorial e conferência das fontes.",
      },
    },
    categories: {
      "getting-started": {
        title: "Primeiros passos",
        description: "Instalação, primeira configuração e primeira live.",
      },
      "streaming-software": {
        title: "Software de transmissão",
        description:
          "OBS Studio, Streamlabs Desktop, XSplit e outros programas RTMP.",
      },
      platforms: {
        title: "Plataformas",
        description:
          "Contas, destinos, chaves e particularidades de cada serviço.",
      },
      quality: {
        title: "Qualidade e desempenho",
        description: "Upload, bitrate, encoder, resolução e carga da máquina.",
      },
      "chat-and-alerts": {
        title: "Chat e alertas",
        description: "Mensagens reunidas, moderação, notificações e overlays.",
      },
      "reports-and-data": {
        title: "Relatórios e dados",
        description:
          "Métricas, histórico, exportações e diagnóstico compartilhável.",
      },
      troubleshooting: {
        title: "Solução de problemas",
        description:
          "Árvores de diagnóstico para falhas antes, durante e depois da live.",
      },
      multistream: {
        title: "Multistream",
        description:
          "Métodos, destinos, limites e decisões para transmitir em vários lugares.",
      },
      operations: {
        title: "Operação da live",
        description:
          "Fluxos práticos para acompanhar e proteger uma transmissão ao vivo.",
      },
      security: {
        title: "Segurança",
        description:
          "Stream keys, RTMPS, privacidade e compartilhamento seguro.",
      },
      comparisons: {
        title: "Comparações",
        description:
          "Escolhas testadas entre abordagens, ferramentas e configurações.",
      },
    },
    common: {
      breadcrumbLabel: "Caminho desta página",
      categoriesLabel: "Encontre por assunto",
      categoriesDescription:
        "Escolha o ponto de partida mais próximo do que você quer configurar ou resolver.",
      latestTitle: "Conteúdo publicado",
      readArticle: "Ler conteúdo",
      backToCollection: "Voltar para a coleção",
      tableOfContents: "Nesta página",
      tableOfContentsLabel: "Sumário do artigo",
      relatedTitle: "Continue por aqui",
      downloadOptions: "Todas as opções de download",
      published: "Publicado",
      productVersion: "Versão da Corneta",
      testedWith: "Testado com",
      readingTime: "Tempo de leitura",
      author: "Autoria",
      articleDetails: "Dados do artigo",
      experimentalNotice:
        "Este fluxo pode mudar entre versões do produto. Confira abaixo a versão testada.",
      sourceLabel: "Fonte",
      sourceOriginal: "Editorial Corneta",
      sourceGenerated: "Ilustração gerada por IA",
      zoomLabel: "Ampliar imagem",
      zoomCloseLabel: "Fechar imagem ampliada",
      zoomInLabel: "Aumentar zoom",
      zoomOutLabel: "Diminuir zoom",
      zoomFitLabel: "Ajustar",
      articleKinds: {
        guide: "Guia",
        help: "Ajuda",
        comparison: "Comparação",
        troubleshooting: "Diagnóstico",
      },
    },
  },
  en: {
    chrome: {
      home: "Home",
      help: "Help",
      guides: "Guides",
      search: "Search",
      navLabel: "Editorial navigation",
      skipLabel: "Skip to content",
    },
    search: {
      label: "Search",
      title: "What do you want to solve?",
      description:
        "Search for OBS, upload, stream keys, platforms, or the message you saw.",
      inputLabel: "Search guides and help",
      placeholder: "For example: stream stuttering, set up OBS...",
      submit: "Search",
      emptyTitle: "Search for what happened.",
      emptyDescription:
        "Use a few words. You can search for a screen, a setting, or a symptom.",
      noResultsTitle: "Nothing matched that search.",
      noResultsDescription:
        "Try fewer words or use the label shown in the Corneta interface.",
      all: "All",
      forQuery: "for",
      topics: ["OBS", "Upload", "Twitch", "YouTube"],
      resultSingular: "result",
      resultPlural: "results",
    },
    collections: {
      help: {
        label: "Help center",
        metaTitle: "Help center: multistream, OBS and platforms",
        metaLabel: "Help center",
        categoryMetaSuffix:
          "Answers from the Corneta help center to fix it and get back to your stream.",
        title: "Fix the problem and get back to your stream.",
        description:
          "Direct answers, safe checks, and troubleshooting paths for using Corneta.",
        emptyTitle: "The first help articles are under review.",
        emptyDescription:
          "The foundation is ready. We will only publish answers tested against the stated product version.",
      },
      guides: {
        label: "Corneta guides",
        metaTitle: "Multistream, OBS and stream quality guides",
        metaLabel: "Guides",
        categoryMetaSuffix:
          "Corneta guides to understand your stream before you press the button.",
        title: "Understand your stream before you press the button.",
        description:
          "Complete guides to multistreaming, OBS Studio, quality, operations, and security.",
        emptyTitle: "The first guides are in production.",
        emptyDescription:
          "They will appear here after technical testing, editorial review, and source verification.",
      },
    },
    categories: {
      "getting-started": {
        title: "Getting started",
        description: "Installation, initial setup, and your first stream.",
      },
      "streaming-software": {
        title: "Streaming software",
        description:
          "OBS Studio, Streamlabs Desktop, XSplit, and other RTMP apps.",
      },
      platforms: {
        title: "Platforms",
        description:
          "Accounts, destinations, keys, and service-specific details.",
      },
      quality: {
        title: "Quality and performance",
        description:
          "Upload, bitrate, encoders, resolution, and computer load.",
      },
      "chat-and-alerts": {
        title: "Chat and alerts",
        description:
          "Unified messages, moderation, notifications, and overlays.",
      },
      "reports-and-data": {
        title: "Reports and data",
        description: "Metrics, history, exports, and shareable diagnostics.",
      },
      troubleshooting: {
        title: "Troubleshooting",
        description:
          "Decision trees for failures before, during, and after a stream.",
      },
      multistream: {
        title: "Multistreaming",
        description:
          "Methods, destinations, limits, and multi-platform decisions.",
      },
      operations: {
        title: "Stream operations",
        description:
          "Practical workflows for monitoring and protecting a live stream.",
      },
      security: {
        title: "Security",
        description: "Stream keys, RTMPS, privacy, and safe sharing.",
      },
      comparisons: {
        title: "Comparisons",
        description:
          "Tested choices between approaches, tools, and configurations.",
      },
    },
    common: {
      breadcrumbLabel: "Breadcrumb",
      categoriesLabel: "Browse by topic",
      categoriesDescription:
        "Choose the starting point closest to what you want to set up or solve.",
      latestTitle: "Published content",
      readArticle: "Read article",
      backToCollection: "Back to collection",
      tableOfContents: "On this page",
      tableOfContentsLabel: "Article table of contents",
      relatedTitle: "Keep reading",
      downloadOptions: "All download options",
      published: "Published",
      productVersion: "Corneta version",
      testedWith: "Tested with",
      readingTime: "Reading time",
      author: "Author",
      articleDetails: "Article details",
      experimentalNotice:
        "This workflow can change between product versions. Check the tested version below.",
      sourceLabel: "Source",
      sourceOriginal: "Corneta editorial",
      sourceGenerated: "AI-generated illustration",
      zoomLabel: "Enlarge image",
      zoomCloseLabel: "Close enlarged image",
      zoomInLabel: "Zoom in",
      zoomOutLabel: "Zoom out",
      zoomFitLabel: "Fit",
      articleKinds: {
        guide: "Guide",
        help: "Help",
        comparison: "Comparison",
        troubleshooting: "Troubleshooting",
      },
    },
  },
  es: {
    chrome: {
      home: "Inicio",
      help: "Ayuda",
      guides: "Guías",
      search: "Buscar",
      navLabel: "Navegación editorial",
      skipLabel: "Saltar al contenido",
    },
    search: {
      label: "Búsqueda",
      title: "¿Qué quieres resolver?",
      description:
        "Busca por OBS, subida, clave de transmisión, plataforma o por el mensaje que apareció.",
      inputLabel: "Buscar en las guías y en la ayuda",
      placeholder: "Ej.: el stream se traba, configurar OBS...",
      submit: "Buscar",
      emptyTitle: "Busca lo que pasó.",
      emptyDescription:
        "Usa pocas palabras. Puedes buscar una pantalla, un ajuste o un síntoma.",
      noResultsTitle: "No encontré eso por aquí.",
      noResultsDescription:
        "Prueba con menos palabras o busca el nombre que aparece en la pantalla de Corneta.",
      all: "Todo",
      forQuery: "para",
      topics: ["OBS", "Subida", "Twitch", "YouTube"],
      resultSingular: "resultado",
      resultPlural: "resultados",
    },
    collections: {
      help: {
        label: "Centro de ayuda",
        metaTitle: "Centro de ayuda: multistream, OBS y plataformas",
        metaLabel: "Centro de ayuda",
        categoryMetaSuffix:
          "Respuestas del centro de ayuda de Corneta para resolverlo y volver al stream.",
        title: "Resuelve el problema y vuelve al stream.",
        description:
          "Respuestas directas, comprobaciones seguras y caminos de diagnóstico para usar Corneta.",
        emptyTitle: "Los primeros artículos están en revisión.",
        emptyDescription:
          "La estructura ya está lista. Solo publicaremos respuestas probadas en la versión indicada del producto.",
      },
      guides: {
        label: "Guías de Corneta",
        metaTitle: "Guías de multistream, OBS y calidad de stream",
        metaLabel: "Guías",
        categoryMetaSuffix:
          "Guías de Corneta para entender el stream antes de apretar el botón.",
        title: "Entiende el stream antes de apretar el botón.",
        description:
          "Guías completas sobre multistream, OBS Studio, calidad, operación y seguridad.",
        emptyTitle: "Las primeras guías están en producción.",
        emptyDescription:
          "Aparecerán aquí después de la prueba técnica, la revisión editorial y la verificación de las fuentes.",
      },
    },
    categories: {
      "getting-started": {
        title: "Primeros pasos",
        description: "Instalación, primera configuración y primer stream.",
      },
      "streaming-software": {
        title: "Software de transmisión",
        description:
          "OBS Studio, Streamlabs Desktop, XSplit y otros programas RTMP.",
      },
      platforms: {
        title: "Plataformas",
        description:
          "Cuentas, destinos, claves y particularidades de cada servicio.",
      },
      quality: {
        title: "Calidad y rendimiento",
        description:
          "Subida, bitrate, codificador, resolución y carga del equipo.",
      },
      "chat-and-alerts": {
        title: "Chat y alertas",
        description:
          "Mensajes reunidos, moderación, notificaciones y overlays.",
      },
      "reports-and-data": {
        title: "Informes y datos",
        description:
          "Métricas, historial, exportaciones y diagnóstico para compartir.",
      },
      troubleshooting: {
        title: "Solución de problemas",
        description:
          "Árboles de diagnóstico para fallas antes, durante y después del stream.",
      },
      multistream: {
        title: "Multistream",
        description:
          "Métodos, destinos, límites y decisiones para transmitir en varios lugares.",
      },
      operations: {
        title: "Operación del stream",
        description:
          "Flujos prácticos para seguir y proteger una transmisión en vivo.",
      },
      security: {
        title: "Seguridad",
        description:
          "Claves de transmisión, RTMPS, privacidad y cómo compartir sin riesgos.",
      },
      comparisons: {
        title: "Comparaciones",
        description:
          "Elecciones probadas entre enfoques, herramientas y configuraciones.",
      },
    },
    common: {
      breadcrumbLabel: "Ruta de esta página",
      categoriesLabel: "Busca por tema",
      categoriesDescription:
        "Elige el punto de partida más cercano a lo que quieres configurar o resolver.",
      latestTitle: "Contenido publicado",
      readArticle: "Leer artículo",
      backToCollection: "Volver a la colección",
      tableOfContents: "En esta página",
      tableOfContentsLabel: "Índice del artículo",
      relatedTitle: "Sigue por aquí",
      downloadOptions: "Todas las opciones de descarga",
      published: "Publicado",
      productVersion: "Versión de Corneta",
      testedWith: "Probado con",
      readingTime: "Tiempo de lectura",
      author: "Autoría",
      articleDetails: "Datos del artículo",
      experimentalNotice:
        "Este flujo puede cambiar entre versiones del producto. Revisa abajo la versión probada.",
      sourceLabel: "Fuente",
      sourceOriginal: "Editorial Corneta",
      sourceGenerated: "Ilustración generada por IA",
      zoomLabel: "Ampliar imagen",
      zoomCloseLabel: "Cerrar imagen ampliada",
      zoomInLabel: "Acercar",
      zoomOutLabel: "Alejar",
      zoomFitLabel: "Ajustar",
      articleKinds: {
        guide: "Guía",
        help: "Ayuda",
        comparison: "Comparación",
        troubleshooting: "Diagnóstico",
      },
    },
  },
};

export function editorialCopy(locale: Locale) {
  return COPY[locale];
}

export function editorialCategoryCopy(locale: Locale, category: string) {
  return (
    COPY[locale].categories[category] ?? {
      title: category,
      description: "",
    }
  );
}

const ARTICLE_COUNT: Record<Locale, readonly [one: string, many: string]> = {
  "pt-BR": ["artigo", "artigos"],
  en: ["article", "articles"],
  es: ["artículo", "artículos"],
};

export function editorialCount(locale: Locale, count: number) {
  const [one, many] = ARTICLE_COUNT[locale];
  return `${count} ${count === 1 ? one : many}`;
}

export function formatEditorialDate(locale: Locale, isoDate: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}
