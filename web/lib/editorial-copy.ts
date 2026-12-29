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
    articlesTitle: string;
    startLabel: string;
    readArticle: string;
    backToCollection: string;
    tableOfContents: string;
    tableOfContentsLabel: string;
    relatedTitle: string;
    downloadOptions: string;
    published: string;
    updated: string;
    sourcesTitle: string;
    sourceChecked: string;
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
    zoomPreviousLabel: string;
    zoomNextLabel: string;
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
        "Escreva o que aconteceu ou copie a mensagem que apareceu na tela.",
      inputLabel: "Buscar nos guias e na ajuda",
      placeholder: "Ex.: live travando",
      submit: "Buscar",
      emptyTitle: "Procure pelo que aconteceu.",
      emptyDescription:
        "Poucas palavras bastam, como “tela preta” ou “sem som”.",
      noResultsTitle: "Não achei isso por aqui.",
      noResultsDescription:
        "Tente menos palavras ou procure pelo nome que aparece na tela da Corneta.",
      all: "Tudo",
      forQuery: "para",
      topics: [
        "Tela preta",
        "Live travando",
        "Imagem borrada",
        "Chave",
        "Celular",
      ],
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
          "Cada artigo mostra a tela e diz onde apertar. Procure pelo que aconteceu ou escolha um assunto.",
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
          "Multistream, OBS, internet e qualidade de imagem, explicados com desenhos e palavras do dia a dia.",
        emptyTitle: "Os primeiros guias estão em produção.",
        emptyDescription:
          "Eles aparecerão aqui depois de teste técnico, revisão editorial e conferência das fontes.",
      },
    },
    categories: {
      "getting-started": {
        title: "Primeiros passos",
        description:
          "Instalar, conectar as plataformas e fazer a primeira live.",
      },
      "streaming-software": {
        title: "OBS e outros programas",
        description: "Ligar o OBS, o Streamlabs e outros programas na Corneta.",
      },
      platforms: {
        title: "Plataformas",
        description:
          "Entrar com a conta, achar a chave e mudar título, jogo e tags.",
      },
      quality: {
        title: "Imagem, som e internet",
        description:
          "Quanto de internet precisa, que qualidade usar e o que cada número quer dizer.",
      },
      "during-the-stream": {
        title: "Durante a live",
        description:
          "O que dá pra fazer com a live no ar, pelo PC, pelo celular e pelo teclado.",
      },
      "chat-and-alerts": {
        title: "Chat e alertas",
        description:
          "Juntar os chats e pôr mensagens, alertas e contadores na tela.",
      },
      "reports-and-data": {
        title: "Relatórios e seus dados",
        description:
          "Ver como foi a live, fazer cortes, trocar de PC e saber quais dados saem dele.",
      },
      troubleshooting: {
        title: "Solução de problemas",
        description:
          "A Corneta não acha o OBS, uma plataforma caiu ou apareceu um aviso.",
      },
      multistream: {
        title: "Multistream",
        description:
          "Como transmitir em vários lugares ao mesmo tempo, e o que cada um pede.",
      },
      operations: {
        title: "No dia da live",
        description:
          "Tela preta, live sem som, chat num monitor só e cortes pra depois.",
      },
      security: {
        title: "Segurança",
        description:
          "Como proteger a chave da live e o que fazer se ela vazar.",
      },
      comparisons: {
        title: "Comparações",
        description:
          "Programas e serviços lado a lado: preço, limites e pra quem serve cada um.",
      },
    },
    common: {
      breadcrumbLabel: "Caminho desta página",
      categoriesLabel: "Escolha um assunto",
      articlesTitle: "Artigos deste assunto",
      startLabel: "Comece por aqui",
      readArticle: "Ler artigo",
      backToCollection: "Ver todos os assuntos",
      tableOfContents: "Nesta página",
      tableOfContentsLabel: "Sumário do artigo",
      relatedTitle: "Continue por aqui",
      downloadOptions: "Todas as opções de download",
      published: "Publicado",
      updated: "Atualizado",
      sourcesTitle: "Fontes",
      sourceChecked: "conferido em",
      productVersion: "Versão da Corneta",
      testedWith: "Testado com",
      readingTime: "Tempo de leitura",
      author: "Autoria",
      articleDetails: "Dados do artigo",
      experimentalNotice:
        "Ainda é um teste e pode mudar. Veja abaixo em qual versão foi conferido.",
      sourceLabel: "Fonte",
      sourceOriginal: "Editorial Corneta",
      sourceGenerated: "Ilustração gerada por IA",
      zoomLabel: "Ampliar imagem",
      zoomCloseLabel: "Fechar imagem ampliada",
      zoomInLabel: "Aumentar zoom",
      zoomOutLabel: "Diminuir zoom",
      zoomFitLabel: "Ajustar",
      zoomPreviousLabel: "Número anterior",
      zoomNextLabel: "Próximo número",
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
      description: "Type what happened, or copy the message you saw on screen.",
      inputLabel: "Search guides and help",
      placeholder: "E.g. stream lags",
      submit: "Search",
      emptyTitle: "Search for what happened.",
      emptyDescription:
        "A few words are enough, like “black screen” or “no sound”.",
      noResultsTitle: "Nothing matched that search.",
      noResultsDescription:
        "Try fewer words or use the label shown in the Corneta interface.",
      all: "All",
      forQuery: "for",
      topics: [
        "Black screen",
        "Stream lags",
        "Blurry picture",
        "Stream key",
        "Phone",
      ],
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
          "Every article shows the screen and tells you where to click. Search for what happened or pick a topic.",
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
          "Multistreaming, OBS, internet and picture quality, explained with drawings and everyday words.",
        emptyTitle: "The first guides are in production.",
        emptyDescription:
          "They will appear here after technical testing, editorial review, and source verification.",
      },
    },
    categories: {
      "getting-started": {
        title: "Getting started",
        description:
          "Install it, connect your platforms and go live for the first time.",
      },
      "streaming-software": {
        title: "OBS and other software",
        description: "Connect OBS, Streamlabs and other software to Corneta.",
      },
      platforms: {
        title: "Platforms",
        description:
          "Sign in, find your key and change the title, game and tags.",
      },
      quality: {
        title: "Picture, sound and internet",
        description:
          "How much internet you need, which quality to use and what each number means.",
      },
      "during-the-stream": {
        title: "During the stream",
        description:
          "What you can do while live, from your PC, your phone and your keyboard.",
      },
      "chat-and-alerts": {
        title: "Chat and alerts",
        description:
          "Bring the chats together and put messages, alerts and counters on screen.",
      },
      "reports-and-data": {
        title: "Reports and your data",
        description:
          "See how the stream went, make clips, change PCs and know what data leaves yours.",
      },
      troubleshooting: {
        title: "Troubleshooting",
        description:
          "Corneta can't find OBS, a platform dropped or a warning showed up.",
      },
      multistream: {
        title: "Multistreaming",
        description:
          "How to stream to several places at once, and what each one asks for.",
      },
      operations: {
        title: "On stream day",
        description:
          "Black screen, no sound, chat on a single monitor and clips for later.",
      },
      security: {
        title: "Security",
        description:
          "How to protect your stream key and what to do if it leaks.",
      },
      comparisons: {
        title: "Comparisons",
        description:
          "Software and services side by side: price, limits and who each one is for.",
      },
    },
    common: {
      breadcrumbLabel: "Breadcrumb",
      categoriesLabel: "Pick a topic",
      articlesTitle: "Articles on this topic",
      startLabel: "Start here",
      readArticle: "Read article",
      backToCollection: "See all topics",
      tableOfContents: "On this page",
      tableOfContentsLabel: "Article table of contents",
      relatedTitle: "Keep reading",
      downloadOptions: "All download options",
      published: "Published",
      updated: "Updated",
      sourcesTitle: "Sources",
      sourceChecked: "checked on",
      productVersion: "Corneta version",
      testedWith: "Tested with",
      readingTime: "Reading time",
      author: "Author",
      articleDetails: "Article details",
      experimentalNotice:
        "This is still a test and can change. See below which version it was checked on.",
      sourceLabel: "Source",
      sourceOriginal: "Corneta editorial",
      sourceGenerated: "AI-generated illustration",
      zoomLabel: "Enlarge image",
      zoomCloseLabel: "Close enlarged image",
      zoomInLabel: "Zoom in",
      zoomOutLabel: "Zoom out",
      zoomFitLabel: "Fit",
      zoomPreviousLabel: "Previous number",
      zoomNextLabel: "Next number",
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
        "Escribe lo que pasó o copia el mensaje que apareció en la pantalla.",
      inputLabel: "Buscar en las guías y en la ayuda",
      placeholder: "Ej.: se traba",
      submit: "Buscar",
      emptyTitle: "Busca lo que pasó.",
      emptyDescription:
        "Bastan pocas palabras, como “pantalla negra” o “sin sonido”.",
      noResultsTitle: "No encontré eso por aquí.",
      noResultsDescription:
        "Prueba con menos palabras o busca el nombre que aparece en la pantalla de Corneta.",
      all: "Todo",
      forQuery: "para",
      topics: [
        "Pantalla negra",
        "Se traba",
        "Imagen borrosa",
        "Clave",
        "Teléfono",
      ],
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
          "Cada artículo muestra la pantalla y dice dónde hacer clic. Busca lo que pasó o elige un tema.",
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
          "Multistream, OBS, internet y calidad de imagen, explicados con dibujos y palabras de todos los días.",
        emptyTitle: "Las primeras guías están en producción.",
        emptyDescription:
          "Aparecerán aquí después de la prueba técnica, la revisión editorial y la verificación de las fuentes.",
      },
    },
    categories: {
      "getting-started": {
        title: "Primeros pasos",
        description:
          "Instalar, conectar las plataformas y hacer el primer stream.",
      },
      "streaming-software": {
        title: "OBS y otros programas",
        description: "Conectar OBS, Streamlabs y otros programas a Corneta.",
      },
      platforms: {
        title: "Plataformas",
        description:
          "Entrar con tu cuenta, encontrar la clave y cambiar título, juego y etiquetas.",
      },
      quality: {
        title: "Imagen, sonido e internet",
        description:
          "Cuánto internet necesitas, qué calidad usar y qué quiere decir cada número.",
      },
      "during-the-stream": {
        title: "Durante el stream",
        description:
          "Qué puedes hacer en vivo desde tu PC, tu teléfono y tu teclado.",
      },
      "chat-and-alerts": {
        title: "Chat y alertas",
        description:
          "Juntar los chats y poner mensajes, alertas y contadores en pantalla.",
      },
      "reports-and-data": {
        title: "Informes y tus datos",
        description:
          "Ver cómo fue el stream, hacer clips, cambiar de PC y saber qué datos salen.",
      },
      troubleshooting: {
        title: "Solución de problemas",
        description:
          "Corneta no encuentra OBS, una plataforma se cayó o apareció un aviso.",
      },
      multistream: {
        title: "Multistream",
        description:
          "Cómo transmitir en varios lugares a la vez, y qué pide cada uno.",
      },
      operations: {
        title: "El día del stream",
        description:
          "Pantalla negra, stream sin sonido, chat en un solo monitor y clips para después.",
      },
      security: {
        title: "Seguridad",
        description:
          "Cómo proteger la clave de transmisión y qué hacer si se filtra.",
      },
      comparisons: {
        title: "Comparaciones",
        description:
          "Programas y servicios lado a lado: precio, límites y para quién es cada uno.",
      },
    },
    common: {
      breadcrumbLabel: "Ruta de esta página",
      categoriesLabel: "Elige un tema",
      articlesTitle: "Artículos de este tema",
      startLabel: "Empieza por aquí",
      readArticle: "Leer artículo",
      backToCollection: "Ver todos los temas",
      tableOfContents: "En esta página",
      tableOfContentsLabel: "Índice del artículo",
      relatedTitle: "Sigue por aquí",
      downloadOptions: "Todas las opciones de descarga",
      published: "Publicado",
      updated: "Actualizado",
      sourcesTitle: "Fuentes",
      sourceChecked: "revisado el",
      productVersion: "Versión de Corneta",
      testedWith: "Probado con",
      readingTime: "Tiempo de lectura",
      author: "Autoría",
      articleDetails: "Datos del artículo",
      experimentalNotice:
        "Todavía es una prueba y puede cambiar. Mira abajo en qué versión se revisó.",
      sourceLabel: "Fuente",
      sourceOriginal: "Editorial Corneta",
      sourceGenerated: "Ilustración generada por IA",
      zoomLabel: "Ampliar imagen",
      zoomCloseLabel: "Cerrar imagen ampliada",
      zoomInLabel: "Acercar",
      zoomOutLabel: "Alejar",
      zoomFitLabel: "Ajustar",
      zoomPreviousLabel: "Número anterior",
      zoomNextLabel: "Número siguiente",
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

export function formatEditorialDate(locale: Locale, isoDate: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}
