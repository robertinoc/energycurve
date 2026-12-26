import type {
  CapabilityKey,
  NON_GATED_MATRIX_ROWS,
} from "@/lib/product/capabilities"
import { PLAN_PRICING } from "@/lib/product/plans"

export const supportedLocales = ["en", "es"] as const

export type SiteLocale = (typeof supportedLocales)[number]
export type ResolvedSiteCopy = ReturnType<typeof getSiteCopy>

type LocalizedLabel = Record<SiteLocale, string>

/**
 * A cell in the plan comparison table. Tokens keep the table readable and
 * mean a check mark or a "soon" badge is spelled the same way everywhere;
 * anything with real text (a quota) carries its own translation.
 *
 * "soon" is load-bearing honesty: several PRO capabilities are still being
 * built, and a pricing page must not imply you can buy them today.
 */
type PlanCell = "yes" | "no" | "soon" | LocalizedLabel

interface SiteCopySchema {
  nav: {
    features: LocalizedLabel
    how: LocalizedLabel
    story: LocalizedLabel
    faq: LocalizedLabel
    contact: LocalizedLabel
    cta: LocalizedLabel
    /**
     * Headings for the Resources panel. Ten loose items in a dropdown get
     * scanned and abandoned; four labelled groups get read. Named for what the
     * visitor wants to do, not for what kind of page it is — "Try it free" is
     * the only one of the four that needs no account, so it goes first.
     */
    groupTry: LocalizedLabel
    groupLearn: LocalizedLabel
    groupReference: LocalizedLabel
    groupPlans: LocalizedLabel
  }
  hero: {
    title: LocalizedLabel
    subtitle: LocalizedLabel
    /**
     * The free tool's box, the hero's main action (26/12/2026). It hands the
     * file to `/tools/energy-curve` through `lib/tools/handoff.ts`: nothing is
     * parsed here and nothing is uploaded anywhere.
     */
    tool: {
      title: LocalizedLabel
      body: LocalizedLabel
      choose: LocalizedLabel
      example: LocalizedLabel
    }
    support: LocalizedLabel
    socialProof: LocalizedLabel
    cta: {
      primary: LocalizedLabel
    }
  }
  features: {
    title: LocalizedLabel
    /** The real analysis of the example set, captured from the running tool. */
    capture: {
      alt: LocalizedLabel
      caption: LocalizedLabel
    }
    energy: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
    transition: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
    compare: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
    design: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
  }
  how: {
    title: LocalizedLabel
    step1: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
    step2: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
    step3: {
      title: LocalizedLabel
      desc: LocalizedLabel
    }
    cta: LocalizedLabel
  }
  story: {
    title: LocalizedLabel
    body: LocalizedLabel[]
    /** Under the founder's name, which lives in `lib/content/founder.ts`. */
    founderRole: LocalizedLabel
  }
  /**
   * The product's position in one picture: the DJ picks the tracks, EnergyCurve
   * reads what that selection is doing, the floor hears the result. Drawn once,
   * in the differentiation section. It also opened the hero until 26/12/2026,
   * where it pushed the title below the fold on a phone.
   */
  layer: {
    toolsHeading: LocalizedLabel
    toolsItems: LocalizedLabel[]
    toolsCaption: LocalizedLabel
    engineHeading: LocalizedLabel
    engineBody: LocalizedLabel
    engineCaption: LocalizedLabel
    stageHeading: LocalizedLabel
    stageBody: LocalizedLabel
    stageCaption: LocalizedLabel
  }
  diff: {
    title: LocalizedLabel
    body: LocalizedLabel
  }
  suite: {
    body: LocalizedLabel
    link: LocalizedLabel
  }
  faq: {
    eyebrow: LocalizedLabel
    title: LocalizedLabel
    intro: LocalizedLabel
    items: { id: string; q: LocalizedLabel; a: LocalizedLabel }[]
  }
  loop: {
    title: LocalizedLabel
    stages: {
      title: LocalizedLabel
      items: {
        // Joins lib/product/capabilities.ts — tests assert every item is a
        // shipped capability and the badge matches its real minPlan.
        capability: CapabilityKey
        plan: "pro" | "pro_plus"
        title: LocalizedLabel
        desc: LocalizedLabel
      }[]
    }[]
  }
  pricing: {
    navLabel: LocalizedLabel
    eyebrow: LocalizedLabel
    title: LocalizedLabel
    subtitle: LocalizedLabel
    teaserTitle: LocalizedLabel
    teaserBody: LocalizedLabel
    teaserCta: LocalizedLabel
    liveBadge: LocalizedLabel
    soonBadge: LocalizedLabel
    recommendedBadge: LocalizedLabel
    included: LocalizedLabel
    notIncluded: LocalizedLabel
    perMonth: LocalizedLabel
    perYear: LocalizedLabel
    annualPrefix: LocalizedLabel
    /** Goes before the amount, which is computed from PLAN_PRICING. */
    annualSavingPrefix: LocalizedLabel
    intervalMonthly: LocalizedLabel
    intervalYearly: LocalizedLabel
    intervalYearlyNote: LocalizedLabel
    checkoutStarting: LocalizedLabel
    checkoutError: LocalizedLabel
    plans: {
      id: string
      name: LocalizedLabel
      price: LocalizedLabel
      annual: LocalizedLabel | null
      tagline: LocalizedLabel
      /**
       * `capability` names the entry in lib/product/capabilities.ts a bullet
       * sells, when it sells exactly one. tests/capabilities.test.ts then holds
       * the bullet's `soon` to that entry's status, the same way it already holds
       * the matrix rows — the B2B bullet said "soon" for four months after
       * b2b_sets shipped because nothing linked the two.
       */
      highlights: { text: LocalizedLabel; soon?: boolean; capability?: string }[]
      live: boolean
      recommended?: boolean
      cta: LocalizedLabel
      ctaHref: string
    }[]
    matrixTitle: LocalizedLabel
    /**
     * What isn't built yet, apart from the table. The items are the matrix rows
     * whose cells say "soon", so tests/capabilities.test.ts still ties each one
     * to the registry and nothing can be listed here that the registry calls
     * shipped.
     */
    comingTitle: LocalizedLabel
    comingBody: LocalizedLabel
    comingPlan: LocalizedLabel
    columnCapability: LocalizedLabel
    rows: {
      /**
       * Joins this row to `lib/product/capabilities.ts`. Typed as the union of
       * registry keys plus the rows that describe the offer without gating any
       * code, so a new row can't be added without deciding which it is —
       * `tests/capabilities.test.ts` then proves the tier here matches the tier
       * the gate enforces.
       */
      key: CapabilityKey | (typeof NON_GATED_MATRIX_ROWS)[number]
      capability: LocalizedLabel
      free: PlanCell
      pro: PlanCell
      proPlus: PlanCell
    }[]
    billingTitle: LocalizedLabel
    billingBody: LocalizedLabel
    questionsEyebrow: LocalizedLabel
    questionsTitle: LocalizedLabel
    /** Rendered through `buildFaqPage`, the page's FAQPage JSON-LD. */
    questions: { id: string; q: LocalizedLabel; a: LocalizedLabel }[]
    questionsMore: LocalizedLabel
    questionsCta: LocalizedLabel
  }
  contact: {
    title: LocalizedLabel
    desc: LocalizedLabel
    form: {
      name: LocalizedLabel
      email: LocalizedLabel
      message: LocalizedLabel
      submit: LocalizedLabel
    }
    status: {
      sending: LocalizedLabel
      genericError: LocalizedLabel
    }
  }
  cta: {
    title: LocalizedLabel
    subtitle: LocalizedLabel
    primary: LocalizedLabel
  }
  consent: {
    title: LocalizedLabel
    body: LocalizedLabel
    accept: LocalizedLabel
    reject: LocalizedLabel
    policyLink: LocalizedLabel
    changeChoice: LocalizedLabel
    changed: LocalizedLabel
  }
  footer: {
    product: LocalizedLabel
    features: LocalizedLabel
    contact: LocalizedLabel
    rights: LocalizedLabel
    description: LocalizedLabel
    madeIn: LocalizedLabel
    family: LocalizedLabel
    billing: LocalizedLabel
    resources: LocalizedLabel
    stagelink: LocalizedLabel
    freeTool: LocalizedLabel
    /** The two tools that reached no menu until now, plus the hub. */
    camelotWheel: LocalizedLabel
    keyBpmChecker: LocalizedLabel
    /** TraktorBox, ported (30/09). The one tool that writes a file. */
    playlistConverter: LocalizedLabel
    toolsHub: LocalizedLabel
    blog: LocalizedLabel
    glossary: LocalizedLabel
    guides: LocalizedLabel
    comparisons: LocalizedLabel
    energyTags: LocalizedLabel
    importFormats: LocalizedLabel
    harmonicCheatSheet: LocalizedLabel
    legal: LocalizedLabel
    privacy: LocalizedLabel
    terms: LocalizedLabel
    cookies: LocalizedLabel
  }
  install: {
    bannerTitle: LocalizedLabel
    bannerBody: LocalizedLabel
    bannerCta: LocalizedLabel
    bannerDismiss: LocalizedLabel
    footerLink: LocalizedLabel
    title: LocalizedLabel
    description: LocalizedLabel
    androidTitle: LocalizedLabel
    androidSteps: LocalizedLabel[]
    iosTitle: LocalizedLabel
    iosSteps: LocalizedLabel[]
    noteTitle: LocalizedLabel
    note: LocalizedLabel
    openApp: LocalizedLabel
    backHome: LocalizedLabel
    faqHeading: LocalizedLabel
    /** `question`/`answer`, so it can be handed straight to the shared `<FAQ>`. */
    faq: { question: LocalizedLabel; answer: LocalizedLabel }[]
  }
  ui: {
    login: LocalizedLabel
    differentiation: LocalizedLabel
    directContact: LocalizedLabel
  }
}

const siteCopy: SiteCopySchema = {
  nav: {
    features: { en: "Features", es: "Características" },
    how: { en: "How it Works", es: "Cómo funciona" },
    groupTry: { en: "Try it free", es: "Probalo gratis" },
    groupLearn: { en: "Learn", es: "Aprender" },
    groupReference: { en: "Before you import", es: "Antes de importar" },
    groupPlans: { en: "Plans & answers", es: "Planes y respuestas" },
    story: { en: "Story", es: "Historia" },
    faq: { en: "FAQ", es: "FAQ" },
    contact: { en: "Contact", es: "Contacto" },
    cta: { en: "Create your account", es: "Creá tu cuenta" },
  },
  hero: {
    title: {
      en: "Analyze your DJ set’s energy curve — and fix the order before you play",
      es: "Analizá la curva de energía de tu set — y arreglá el orden antes de tocar",
    },
    subtitle: {
      en: "Import from Rekordbox, Traktor, or your own audio files. EnergyCurve scores the set out of 10, draws the energy curve it actually traces, and names the exact move that fixes it — then exports the new order back to your DJ software.",
      es: "Importá desde Rekordbox, Traktor o tus propios archivos de audio. EnergyCurve puntúa el set sobre 10, dibuja la curva de energía que traza de verdad y te dice el movimiento exacto que lo arregla — y después exporta el orden nuevo de vuelta a tu software de DJ.",
    },
    tool: {
      title: {
        en: "See your set’s energy curve",
        es: "Mirá la curva de energía de tu set",
      },
      body: {
        en: "Drop a Rekordbox, Traktor, M3U8 or CSV export here. It’s read in your browser and never uploaded. No account.",
        es: "Soltá acá un export de Rekordbox, Traktor, M3U8 o CSV. Se lee en tu navegador y no se sube a ningún lado. Sin cuenta.",
      },
      choose: { en: "Choose your export", es: "Elegí tu export" },
      example: { en: "Try the example set", es: "Probá con el set de ejemplo" },
    },
    support: {
      en: "Your audio never leaves your computer. No plugin, no install.",
      es: "Tu audio nunca sale de tu computadora. Sin plugin ni instalación.",
    },
    /**
     * Source: 188 registered profiles on the backstage's Users screen, cited in
     * docs/conversion-plan.md. "More than a hundred" is the rounding Robertino
     * chose on 26/12/2026. It says accounts created, not active users.
     */
    socialProof: {
      en: "More than a hundred DJs have created their account.",
      es: "Más de cien DJs ya crearon su cuenta.",
    },
    cta: {
      primary: {
        en: "Create your account",
        es: "Creá tu cuenta",
      },
    },
  },
  features: {
    title: {
      en: "Your set already has a shape. This is what it looks like.",
      es: "Tu set ya tiene una forma. Esto es cómo se ve.",
    },
    // The numbers are what `analyzeForTool` returns for the example set;
    // tests/landing.test.ts recomputes them, so a scoring change that leaves the
    // capture out of date fails instead of shipping. Regenerate it with
    // `node scripts/capture-example-analysis.mjs`.
    capture: {
      alt: {
        en: "EnergyCurve’s analysis of a 12-track example set. Score: 4.1 out of 10. The energy curve climbs to its peak at track 4, falls at track 5 and climbs again.",
        es: "Análisis de EnergyCurve de un set de ejemplo de 12 temas. Score: 4.1 sobre 10. La curva de energía sube hasta el pico en el tema 4, cae en el 5 y vuelve a subir.",
      },
      caption: {
        en: "The example set, as the free tool reads it: 4.1 out of 10. It peaks at track 4 of 12, drops from 9 to 4, and one transition clashes.",
        es: "El set de ejemplo, como lo lee la herramienta gratis: 4.1 sobre 10. Hace pico en el tema 4 de 12, cae de 9 a 4, y una transición choca.",
      },
    },
    energy: {
      title: {
        en: "The whole arc, not track by track",
        es: "La curva completa, no tema por tema",
      },
      desc: {
        en: "Mixed In Key tells you what each track is. This tells you what the set is: where it builds, where it stalls, where you popped the balloon too early.",
        es: "Mixed In Key te dice qué es cada tema; esto te dice qué es el conjunto: dónde crece, dónde se estanca, dónde pinchaste el globo antes de tiempo.",
      },
    },
    transition: {
      title: {
        en: "Harmony and the jumps between consecutive tracks",
        es: "Armonía y saltos entre temas consecutivos",
      },
      desc: {
        en: "Keys that clash on the Camelot wheel and energy drops big enough to empty a floor, marked where they happen.",
        es: "Tonalidades que chocan en la rueda Camelot y caídas de energía capaces de vaciar una pista, marcadas donde pasan.",
      },
    },
    compare: {
      title: {
        en: "The fixed order goes back to the booth",
        es: "El orden corregido vuelve a la cabina",
      },
      desc: {
        en: "Rekordbox XML, Traktor NML, M3U8, CSV or TXT — with BPM, key and energy.",
        es: "XML de Rekordbox, NML de Traktor, M3U8, CSV o TXT — con BPM, tonalidad y energía.",
      },
    },
    design: {
      title: {
        en: "And when there's no data, we say so",
        es: "Y si no hay dato, te lo decimos",
      },
      desc: {
        en: "When a track's energy is estimated rather than measured, it's marked as estimated. We'd rather withhold a score than invent one.",
        es: "Cuando la energía de un tema es estimada y no medida, la marcamos como estimada. Preferimos no darte un score antes que inventarte uno.",
      },
    },
  },
  how: {
    title: {
      en: "From playlist to a better set order in minutes",
      es: "De tu playlist a un mejor orden de set en minutos",
    },
    step1: {
      title: { en: "Import your playlist", es: "Importá tu playlist" },
      desc: {
        en: "Rekordbox XML, Traktor NML, M3U8, a plain tracklist, or your audio files — read locally",
        es: "XML de Rekordbox, NML de Traktor, M3U8, una tracklist pegada o tus archivos de audio — leídos localmente",
      },
    },
    step2: {
      title: { en: "Get the score and the curve", es: "Recibí el score y la curva" },
      desc: {
        en: "A 1–10 set score, the energy curve, and every issue marked where it happens",
        es: "Un score del set de 1 a 10, la curva de energía y cada problema marcado donde ocurre",
      },
    },
    step3: {
      title: { en: "Fix it and export", es: "Arreglalo y exportá" },
      desc: {
        en: "Apply the suggested moves, watch the score climb, export the new order",
        es: "Aplicá los movimientos sugeridos, mirá subir el score y exportá el orden nuevo",
      },
    },
    cta: {
      en: "Try it with your latest set",
      es: "Probalo con tu último set",
    },
  },
  story: {
    title: {
      en: "Built by a DJ (who also faced the same problem)",
      es: "Creado por un DJ (que también tuvo el mismo problema)",
    },
    body: [
      {
        en: "As a DJ and producer, I always had the same problem: sets that were technically fine and still didn’t feel like anything. The tracks mixed, the keys matched, and somewhere in the middle the room went flat. I’d only notice from the booth, too late to fix it.",
        es: "Como DJ y productor siempre tuve el mismo problema: sets técnicamente correctos que igual no se sentían como nada. Los temas mezclaban, las tonalidades coincidían y en algún punto del medio la pista se apagaba. Me daba cuenta desde la cabina, tarde para arreglarlo.",
      },
      {
        en: "Rekordbox and Mixed In Key describe tracks, one at a time. Nothing I owned looked at the set as one thing. So I built the tool I wanted: one that reads the whole arc and tells me which track is breaking it, before the night does.",
        es: "Rekordbox y Mixed In Key describen temas, de a uno. Nada de lo que tenía miraba el set como una sola cosa. Así que construí la herramienta que quería: una que lee el arco completo y me dice qué tema lo está rompiendo, antes de que lo haga la noche.",
      },
      {
        en: "Your ear still decides. Now it decides with the shape of the set in front of it.",
        es: "Tu oído sigue decidiendo. Ahora decide con la forma del set adelante.",
      },
    ],
    founderRole: {
      en: "DJ, producer and founder of EnergyCurve",
      es: "DJ, productor y fundador de EnergyCurve",
    },
  },
  layer: {
    toolsHeading: { en: "What you pick", es: "Lo que vos elegís" },
    toolsItems: [
      { en: "rekordbox · Traktor · Serato", es: "rekordbox · Traktor · Serato" },
      { en: "Mixed In Key, or your own files with no tags", es: "Mixed In Key, o tus archivos sin tags" },
      { en: "your ear and your judgement", es: "tu oído y tu criterio" },
    ],
    toolsCaption: {
      en: "they tell you what each track is",
      es: "te dicen qué es cada tema",
    },
    engineHeading: { en: "EnergyCurve", es: "EnergyCurve" },
    engineBody: {
      en: "Reads the whole set, scores it, and tells you which track to move.",
      es: "Lee el set completo, lo puntúa y te dice qué tema mover.",
    },
    engineCaption: {
      en: "it tells you what the set is",
      es: "te dice qué es el conjunto",
    },
    stageHeading: { en: "What happens on the floor", es: "Lo que pasa en la pista" },
    stageBody: {
      en: "Your set, in the order that actually works.",
      es: "Tu set, en el orden que de verdad funciona.",
    },
    stageCaption: {
      en: "the only thing the floor hears",
      es: "lo único que la pista escucha",
    },
  },
  diff: {
    title: {
      en: "It doesn’t replace your DJ software. It reads what your set is doing.",
      es: "No reemplaza tu software de DJ. Lee qué está haciendo tu set.",
    },
    body: {
      en: "Mixed In Key tells you what each track is. Rekordbox and Traktor store and play them. EnergyCurve reads the set you built and shows you where momentum builds, where transitions lose impact, and which tracks to move.",
      es: "Mixed In Key te dice qué es cada tema. Rekordbox y Traktor los guardan y los reproducen. EnergyCurve lee el set que armaste vos y te muestra dónde crece el momentum, dónde las transiciones pierden impacto y qué temas mover.",
    },
  },
  suite: {
    // "Family", not "suite": a suite implies products sold together. These are
    // separate tools that share a team. One line under the story since
    // 26/12/2026; the footer keeps the permanent StageLink LLC billing line and
    // /pricing carries the footnote next to the prices.
    body: {
      en: "EnergyCurve is part of the StageLink family: tools for artists, and this one is for DJs.",
      es: "EnergyCurve es parte de la familia StageLink: herramientas para artistas, y ésta es para DJs.",
    },
    link: { en: "Visit StageLink", es: "Conocé StageLink" },
  },
  faq: {
    eyebrow: { en: "Questions", es: "Preguntas" },
    title: {
      en: "Frequently asked questions",
      es: "Preguntas frecuentes",
    },
    intro: {
      en: "Short, straight answers. Anything missing, write to us — a human replies.",
      es: "Respuestas cortas y directas. Si falta algo, escribinos — responde una persona.",
    },
    items: [
      {
        id: "what-it-does",
        q: {
          en: "What does EnergyCurve actually do?",
          es: "¿Qué hace EnergyCurve exactamente?",
        },
        a: {
          en: "EnergyCurve analyzes the order of a DJ set. It imports your playlist, resolves each track’s BPM, musical key, and energy, scores the whole set from 1 to 10, draws its energy curve, and lists the specific track moves that would improve it. You apply the moves and export the corrected order back to your DJ software.",
          es: "EnergyCurve analiza el orden de un set de DJ. Importa tu playlist, resuelve el BPM, la tonalidad y la energía de cada tema, puntúa el set completo de 1 a 10, dibuja su curva de energía y lista los movimientos concretos de temas que lo mejorarían. Vos aplicás los movimientos y exportás el orden corregido de vuelta a tu software de DJ.",
        },
      },
      {
        // Mixed In Key made 1-10 mean *per-track* energy, and that reading is
        // deeply embedded. Our 1-10 scores the whole set, so say it outright.
        id: "score-scope",
        q: {
          en: "Is the 1–10 score per track or for the whole set?",
          es: "¿El score de 1 a 10 es por tema o de todo el set?",
        },
        a: {
          en: "The 1–10 score rates the whole set, not each track on its own. Mixed In Key’s familiar 1–10 measures each track’s energy; ours rates how well the set is put together — its energy flow, its arc, the size of the jumps between tracks. A set full of 9-energy bangers can still score 4 out of 10, because playing nine peaks in a row isn’t a journey. Per-track energy is shown separately, next to each track.",
          es: "El score de 1 a 10 califica el set completo, no cada tema por separado. El 1 a 10 conocido de Mixed In Key mide la energía de cada tema; el nuestro califica qué tan bien está armado el set: su flujo de energía, su arco, el tamaño de los saltos entre temas. Un set lleno de bombas de energía 9 puede sacar 4 de 10, porque tocar nueve picos seguidos no es un viaje. La energía por tema se muestra aparte, al lado de cada uno.",
        },
      },
      {
        id: "dj-software",
        q: {
          en: "Which DJ software does EnergyCurve support?",
          es: "¿Con qué software de DJ funciona EnergyCurve?",
        },
        a: {
          en: "Import and export both work with Rekordbox (XML), Traktor (NML), M3U8 playlists, Rekordbox text exports, and CSV. You can also drop in your audio files directly, or paste a plain tracklist. Serato support is on the roadmap.",
          es: "El import y el export funcionan con Rekordbox (XML), Traktor (NML), playlists M3U8, exports de texto de Rekordbox y CSV. También podés soltar directamente tus archivos de audio o pegar una tracklist en texto. El soporte de Serato está en el roadmap.",
        },
      },
      {
        id: "upload-music",
        q: {
          en: "Do I have to upload my music?",
          es: "¿Tengo que subir mi música?",
        },
        a: {
          en: "No, you don’t have to upload your music. When you pick audio files, EnergyCurve reads their tags in your browser and only the resulting text data (artist, title, BPM, key, energy) is sent to the server. The audio itself never leaves your computer.",
          es: "No, no tenés que subir tu música. Cuando elegís archivos de audio, EnergyCurve lee sus tags en tu navegador y sólo se envían al servidor los datos de texto resultantes (artista, título, BPM, tonalidad, energía). El audio nunca sale de tu computadora.",
        },
      },
      {
        id: "missing-tags",
        q: {
          en: "What if my tracks have no BPM or key tags?",
          es: "¿Y si mis temas no tienen tags de BPM ni de tonalidad?",
        },
        a: {
          en: "EnergyCurve still analyzes the set, falling back through four sources in order: your own manual value first, then the tag, then a genre-anchored estimate from BPM, and finally an estimate from the track’s position. Every value shows which source it came from, so you always know what’s measured and what’s inferred. You can also type any value in by hand.",
          es: "EnergyCurve igual analiza el set, y recurre a cuatro fuentes en orden: primero tu valor manual, después el tag, después una estimación por BPM anclada al género y por último una estimación por la posición del tema. Cada valor muestra de qué fuente viene, así siempre sabés qué está medido y qué inferido. También podés escribir cualquier valor a mano.",
        },
      },
      {
        id: "cost",
        q: {
          en: "How much does EnergyCurve cost?",
          es: "¿Cuánto cuesta EnergyCurve?",
        },
        a: {
          en: "EnergyCurve has a free plan, with no card and no time limit. Paid plans — PRO at US$9.99/month and PRO+ at US$19.99/month, with roughly two months free on annual — are available now and unlock real BPM analysis from your audio, unlimited playlists, and unlimited AI ordering. Your card statement will read “StageLink LLC”.",
          es: "EnergyCurve tiene un plan gratis, sin tarjeta y sin límite de tiempo. Los planes pagos — PRO a u$s9,99/mes y PRO+ a u$s19,99/mes, con unos dos meses gratis en el anual — ya están disponibles y habilitan BPM real medido de tu audio, playlists ilimitadas y ordenamiento con IA ilimitado. En el resumen de tu tarjeta va a figurar “StageLink LLC”.",
        },
      },
      {
        id: "receipt-name",
        q: {
          en: "Why does my receipt say StageLink LLC?",
          es: "¿Por qué mi recibo dice StageLink LLC?",
        },
        a: {
          en: "Because EnergyCurve is part of the StageLink family and is operated by StageLink LLC, the company behind it. Payments are processed under that name, so “StageLink LLC” is what appears on your card statement and receipts. It’s the same company that builds EnergyCurve.",
          es: "Porque EnergyCurve es parte de la familia StageLink y está operado por StageLink LLC, la empresa detrás del producto. Los pagos se procesan bajo ese nombre, así que “StageLink LLC” es lo que aparece en tu resumen de tarjeta y en los recibos. Es la misma empresa que construye EnergyCurve.",
        },
      },
      {
        id: "replacement",
        q: {
          en: "Is EnergyCurve a replacement for Rekordbox or Mixed In Key?",
          es: "¿EnergyCurve reemplaza a Rekordbox o a Mixed In Key?",
        },
        a: {
          en: "No: EnergyCurve doesn’t replace Rekordbox or Mixed In Key, it sits between them. Mixed In Key tells you what each track is; Rekordbox stores and plays them. EnergyCurve reads the set you built, as a whole, and tells you what to change. It works alongside whatever you already use.",
          es: "No: EnergyCurve no reemplaza a Rekordbox ni a Mixed In Key, se ubica entre los dos. Mixed In Key te dice qué es cada tema; Rekordbox los guarda y los reproduce. EnergyCurve lee el set que armaste vos, como un todo, y te dice qué cambiar. Funciona junto a lo que ya uses.",
        },
      },
      {
        id: "genres",
        q: {
          en: "Which genres does it work with?",
          es: "¿Con qué géneros funciona?",
        },
        a: {
          en: "EnergyCurve works with every genre. Genre sets the expected BPM and energy band — techno, house, drum & bass, and more are built in — and you can create your own genre and set context (opening, main time, closing) if the presets don’t match what you play.",
          es: "EnergyCurve funciona con todos los géneros. El género define la banda esperada de BPM y energía — techno, house, drum & bass y más vienen incluidos — y podés crear tu propio género y contexto de set (apertura, main time, cierre) si los presets no coinciden con lo que tocás.",
        },
      },
      {
        id: "offline-booth",
        q: {
          en: "Can I use EnergyCurve in the DJ booth without internet?",
          es: "¿Puedo usar EnergyCurve en la cabina sin internet?",
        },
        a: {
          en: "Only Gig Mode (PRO+) does, and that's the part built for the booth: big tracklist, the energy curve, and your per-track notes. Install EnergyCurve as an app, open the set before you leave, and that view keeps working with no signal. The rest of the app — importing, analysing, your library — needs a connection, and we'd rather say so than have you find out during a set.",
          es: "Sólo el Gig Mode (PRO+), y es la parte pensada para la cabina: tracklist grande, la curva de energía y tus notas por tema. Instalá EnergyCurve como app, abrí el set antes de salir, y esa vista sigue funcionando sin señal. El resto de la app — importar, analizar, tu librería — necesita conexión, y preferimos decirlo antes que lo descubras en pleno set.",
        },
      },
      {
        id: "residency-repeats",
        q: {
          en: "Does EnergyCurve warn me if I'm about to repeat tracks at a residency?",
          es: "¿EnergyCurve me avisa si voy a repetir temas en una residencia?",
        },
        a: {
          en: "Yes, EnergyCurve flags the tracks you would be repeating at a residency. Residency mode (PRO+) compares your new order against the sets you marked as played at that same venue and flags the tracks you'd be repeating. It needs a venue on the playlist and at least one earlier set marked as played there.",
          es: "Sí, EnergyCurve te avisa si vas a repetir temas en una residencia. El modo residencia (PRO+) compara tu orden nuevo contra los sets que marcaste como tocados en ese mismo club y señala los temas que estarías repitiendo. Necesita que la playlist tenga un club asignado y al menos un set anterior marcado como tocado ahí.",
        },
      },
      {
        id: "planned-vs-played",
        q: {
          en: "Can I compare what I planned with what I actually played?",
          es: "¿Puedo comparar lo que planifiqué con lo que toqué de verdad?",
        },
        a: {
          en: "Yes, you can compare the set you planned against the one you played. After the gig, mark what you actually played and in what order, and EnergyCurve (PRO) puts the planned curve next to the real one. That's the point of the loop: the next set starts from what the floor actually got, not from memory.",
          es: "Sí, podés comparar el set que planificaste con el que realmente tocaste. Después de la fecha, marcá qué tocaste y en qué orden, y EnergyCurve (PRO) pone la curva planificada al lado de la real. Ése es el sentido del loop: el próximo set arranca de lo que la pista recibió de verdad, no de la memoria.",
        },
      },
      {
        /**
         * The assumption this exists to kill: that sharing a set needs two paid
         * accounts. Nothing said otherwise, and the matrix puts the row in the
         * PRO+ column — so a reader concludes their B2B partner has to pay too.
         * That stops the person who *would* have paid from paying, and means the
         * collaborator who'd have arrived on FREE never hears the feature exists.
         *
         * Phrased as the question someone actually types, because this table is
         * also the FAQPage structured data an answer engine reads.
         */
        id: "b2b-partner-plan",
        q: {
          en: "Does my B2B partner need PRO+ too, to see a set I share?",
          es: "¿Mi compañero de B2B también necesita PRO+ para ver un set que le comparto?",
        },
        a: {
          en: "No, your B2B partner does not need PRO+ to open a set you share with them. Only the person sharing needs PRO+. Whoever you share with opens the set and leaves suggestions on any plan, including the free one — they don't even need an account when you send the invite, since the set appears for them the moment they sign up with that address. Requiring both sides to pay would make the feature only work between two subscribers, which isn't much of a feature.",
          es: "No, tu compañero de B2B no necesita PRO+ para abrir un set que le compartas. Sólo necesita PRO+ quien comparte. La persona con la que compartís abre el set y deja sugerencias con cualquier plan, incluido el gratuito — de hecho no necesita ni tener cuenta cuando le mandás la invitación, porque el set le aparece en el momento en que se registra con esa dirección. Pedir que paguen los dos haría que la función sólo sirva entre dos suscriptores, que no es mucha función.",
        },
      },
    ],
  },
  loop: {
    title: {
      en: "What each plan adds, from the first draft to the next set",
      es: "Qué suma cada plan, del primer borrador al próximo set",
    },
    stages: [
      {
        title: { en: "Plan", es: "Planificá" },
        items: [
          {
            capability: "slot_aware_planning",
            plan: "pro",
            title: { en: "Your curve, on the real clock", es: "Tu curva, en el reloj real" },
            desc: {
              en: "Say when you play, \"01:00 to 03:00\", and the curve maps to your slot. If the peak lands too early, you find out at home.",
              es: "Decile a qué hora tocás, \"de 01:00 a 03:00\", y la curva se mapea a tu horario. Si el pico cae temprano, te enterás en casa.",
            },
          },
          {
            capability: "named_curve_shapes",
            plan: "pro",
            title: { en: "Named curve shapes", es: "Curvas con nombre" },
            desc: {
              en: "Warm-up, peak time, after-hours: the order is judged against the shape the gig calls for.",
              es: "Warm-up, peak time, after-hours: el orden se mide contra la forma que pide la fecha.",
            },
          },
        ],
      },
      {
        title: { en: "Play", es: "Tocá" },
        items: [
          {
            capability: "gig_mode",
            plan: "pro_plus",
            title: { en: "Gig Mode: the booth, offline", es: "Gig Mode: la cabina, sin internet" },
            desc: {
              en: "Big tracklist, the curve and your notes. Load the set before you leave and it opens with no signal.",
              es: "Tracklist grande, la curva y tus notas. Cargá el set antes de salir y se abre sin señal.",
            },
          },
          {
            capability: "printable_set_sheet",
            plan: "pro",
            title: { en: "Printable set sheet", es: "Set sheet imprimible" },
            desc: {
              en: "Order, BPM, key and energy on a PDF, for the booth or your phone.",
              es: "Orden, BPM, tonalidad y energía en un PDF, para la cabina o el teléfono.",
            },
          },
          {
            capability: "residency_mode",
            plan: "pro_plus",
            title: { en: "Residency mode", es: "Modo residencia" },
            desc: {
              en: "Give the set a venue and it flags what you already played there.",
              es: "Ponele el club al set y te marca lo que ya tocaste ahí.",
            },
          },
        ],
      },
      {
        title: { en: "Learn", es: "Aprendé" },
        items: [
          {
            capability: "planned_vs_played",
            plan: "pro",
            title: { en: "Planned vs. played", es: "Planificado vs. tocado" },
            desc: {
              en: "Mark what you really played and see both curves together. The next set starts from that.",
              es: "Marcá lo que tocaste de verdad y mirá las dos curvas juntas. El próximo set arranca de ahí.",
            },
          },
          {
            capability: "version_history",
            plan: "pro",
            title: { en: "Version history", es: "Historial de versiones" },
            desc: {
              en: "Original, fixed, AI order: compare the curves and scores of the same set.",
              es: "Original, arreglado, orden de la IA: compará curvas y scores del mismo set.",
            },
          },
          {
            capability: "title_lookup",
            plan: "pro_plus",
            title: {
              en: "No files? Look them up",
              es: "¿No tenés los archivos? Buscalos",
            },
            desc: {
              en: "Pasted a tracklist? We look up each track by name and fill in the BPM and key we find.",
              es: "¿Pegaste una lista de temas? Buscamos cada uno por nombre y completamos el BPM y la tonalidad que encontremos.",
            },
          },
          {
            capability: "global_library",
            plan: "pro_plus",
            title: { en: "Your whole library", es: "Tu librería completa" },
            desc: {
              en: "Every track across your sets: what you repeat, what you never play, and two sets side by side.",
              es: "Todos los temas de tus sets: qué repetís, qué no tocás nunca y dos sets lado a lado.",
            },
          },
        ],
      },
    ],
  },
  pricing: {
    navLabel: { en: "Pricing", es: "Precios" },
    eyebrow: { en: "Plans", es: "Planes" },
    title: {
      en: "Simple pricing, and a free tier that stays free",
      es: "Precios simples, y un plan gratis que sigue siendo gratis",
    },
    subtitle: {
      en: "Start free, with no card. PRO and PRO+ are available now, monthly or yearly, and you can change or cancel from your account.",
      es: "Empezá gratis, sin tarjeta. PRO y PRO+ ya están disponibles, por mes o por año, y los cambiás o cancelás desde tu cuenta.",
    },
    teaserTitle: {
      en: "Start free. PRO is for the sets with a date on them.",
      es: "Empezá gratis. PRO es para los sets que tienen fecha.",
    },
    teaserBody: {
      en: "The analysis, the energy curve, the fixes and the export to Rekordbox, Traktor and M3U8 are free, and they stay free. PRO plans the set against your real slot, measures the BPM from your audio and compares what you planned with what you played. PRO+ adds the booth, your whole library and sets shared with other DJs.",
      es: "El análisis, la curva de energía, los arreglos y el export a Rekordbox, Traktor y M3U8 son gratis, y lo van a seguir siendo. PRO planifica el set contra tu horario real, mide el BPM de tu audio y compara lo que planificaste con lo que tocaste. PRO+ suma la cabina, tu librería completa y los sets compartidos con otros DJs.",
    },
    teaserCta: { en: "See all plans", es: "Ver todos los planes" },
    liveBadge: { en: "Available now", es: "Disponible ahora" },
    soonBadge: { en: "Soon", es: "Pronto" },
    recommendedBadge: { en: "Recommended", es: "Recomendado" },
    included: { en: "Included", es: "Incluido" },
    notIncluded: { en: "Not included", es: "No incluido" },
    perMonth: { en: "/month", es: "/mes" },
    perYear: { en: "/year", es: "/año" },
    annualPrefix: { en: "or", es: "o" },
    annualSavingPrefix: { en: "Yearly saves you", es: "El anual te ahorra" },
    intervalMonthly: { en: "Monthly", es: "Mensual" },
    intervalYearly: { en: "Yearly", es: "Anual" },
    // Concrete rather than "save 17%": two months is what a DJ can picture.
    intervalYearlyNote: { en: "2 months free", es: "2 meses gratis" },
    checkoutStarting: { en: "Taking you to checkout…", es: "Te llevamos al pago…" },
    checkoutError: {
      en: "Couldn't start checkout. Try again in a moment.",
      es: "No se pudo iniciar el pago. Probá de nuevo en un momento.",
    },
    plans: [
      {
        id: "free",
        name: { en: "Free", es: "Gratis" },
        price: { en: "US$0", es: "u$s0" },
        annual: null,
        tagline: {
          en: "See your set’s curve and feel the gap. No card, no trial clock.",
          es: "Mirá la curva de tu set y sentí la diferencia. Sin tarjeta y sin reloj de prueba.",
        },
        highlights: [
          {
            capability: "active_playlists",
            text: { en: "3 active playlists", es: "3 playlists activas" },
          },
          {
            capability: "import_all_formats",
            text: {
              en: "Import from every format, including your audio files",
              es: "Import de todos los formatos, incluidos tus archivos de audio",
            },
          },
          {
            capability: "analysis_core",
            text: {
              en: "Full analysis: 1–10 score, energy curve, issue markers",
              es: "Análisis completo: score de 1 a 10, curva de energía y marcadores",
            },
          },
          {
            capability: "applied_fixes",
            text: {
              en: "Unlimited applied fixes",
              es: "Arreglos aplicados ilimitados",
            },
          },
          {
            // Native export stays free, permanently. It is the thing that makes
            // the tool usable at all, and paywalling it would break the loop.
            capability: "native_export",
            text: {
              en: "Export to Rekordbox, Traktor, M3U8, CSV, and TXT — all of it, free",
              es: "Export a Rekordbox, Traktor, M3U8, CSV y TXT — todo, gratis",
            },
          },
        ],
        live: true,
        cta: { en: "Start free", es: "Empezar gratis" },
        ctaHref: "/signup?returnTo=%2Fdashboard",
      },
      {
        id: "pro",
        name: { en: "PRO", es: "PRO" },
        price: { en: "US$9.99", es: "u$s9,99" },
        annual: { en: "US$99 / year", es: "u$s99 / año" },
        tagline: {
          en: "For the DJ who plays regularly and preps every set.",
          es: "Para el DJ que toca seguido y prepara cada set.",
        },
        // Ordered by what the DJ gets out of it; the quotas go last. A cap as the
        // first line of the plan we want them to buy sold the limit, not PRO.
        highlights: [
          {
            capability: "slot_aware_planning",
            text: {
              en: "Know at home if the peak lands too early: your curve on the hours you play",
              es: "Enterate en casa si el pico cae temprano: tu curva sobre el horario en que tocás",
            },
          },
          {
            // audio_analysis ships BPM only. Key detection is still planned, so
            // this bullet must not claim it.
            capability: "audio_analysis",
            text: {
              en: "BPM measured from your audio, in your browser, when your tracks have no tags",
              es: "BPM medido de tu audio, en tu navegador, cuando tus temas no tienen tags",
            },
          },
          {
            capability: "named_curve_shapes",
            text: {
              en: "The set judged against the night you have: warm-up, peak time or after-hours",
              es: "El set medido contra la noche que te toca: warm-up, peak time o after-hours",
            },
          },
          {
            text: {
              en: "What you planned against what you played, your set’s version history and a set sheet to print",
              es: "Lo que planificaste contra lo que tocaste, el historial de versiones del set y un set sheet para imprimir",
            },
          },
          {
            text: {
              en: "Unlimited playlists and custom genres",
              es: "Playlists y géneros propios ilimitados",
            },
          },
          {
            capability: "ai_ordering",
            text: {
              en: "3 AI orderings per month",
              es: "3 ordenamientos con IA por mes",
            },
          },
        ],
        live: true,
        recommended: true,
        cta: { en: "Get PRO", es: "Quiero PRO" },
        // Fallback for a visitor without JS: the checkout button replaces this,
        // but a plain link has to land somewhere sensible rather than nowhere.
        ctaHref: "/signup?returnTo=%2Fpricing",
      },
      {
        id: "proPlus",
        name: { en: "PRO+", es: "PRO+" },
        price: { en: "US$19.99", es: "u$s19,99" },
        annual: { en: "US$199 / year", es: "u$s199 / año" },
        tagline: {
          en: "For the working professional: the booth, the whole library, no limits.",
          es: "Para el profesional: la cabina, la librería completa y sin límites.",
        },
        highlights: [
          {
            capability: "gig_mode",
            text: {
              en: "The booth with no signal: your set opens offline in Gig Mode",
              es: "La cabina sin señal: tu set se abre offline en Gig Mode",
            },
          },
          {
            // Sharing plus turn-based reordering, not real-time co-editing: the
            // wording says turns so nobody pays expecting two people editing at
            // once. The collaborator needs no plan; only the person sharing pays.
            capability: "b2b_sets",
            text: {
              en: "B2B and B3B sets: share a set with other DJs. They suggest changes and reorder it by turns, and don’t need a plan",
              es: "Sets B2B y B3B: compartí un set con otros DJs. Sugieren cambios y lo reordenan por turnos, sin necesitar plan",
            },
          },
          {
            capability: "residency_mode",
            text: {
              en: "Residency mode: it flags what you already played at that venue",
              es: "Modo residencia: te marca lo que ya tocaste en ese club",
            },
          },
          {
            capability: "ai_ordering",
            text: {
              en: "AI ordering with no monthly limit",
              es: "Ordenamiento con IA sin límite por mes",
            },
          },
          {
            text: {
              en: "Your whole track library in one place, priority support and early access",
              es: "Toda tu librería de temas en un lugar, soporte prioritario y acceso anticipado",
            },
          },
          { text: { en: "And everything in PRO", es: "Y todo lo de PRO" } },
        ],
        live: true,
        cta: { en: "Get PRO+", es: "Quiero PRO+" },
        ctaHref: "/signup?returnTo=%2Fpricing",
      },
    ],
    matrixTitle: {
      en: "What’s in each plan",
      es: "Qué incluye cada plan",
    },
    comingTitle: { en: "On the way", es: "En camino" },
    comingBody: {
      en: "We’re still building these. No plan includes them today, paid ones included, so don’t choose a plan for them.",
      es: "Esto todavía lo estamos construyendo. Hoy no está en ningún plan, tampoco en los pagos, así que no elijas un plan por esto.",
    },
    comingPlan: { en: "Will come with", es: "Va a venir con" },
    columnCapability: { en: "Capability", es: "Función" },
    rows: [
      {
        key: "active_playlists",
        capability: { en: "Active playlists", es: "Playlists activas" },
        free: { en: "3", es: "3" },
        pro: { en: "Unlimited", es: "Ilimitadas" },
        proPlus: { en: "Unlimited", es: "Ilimitadas" },
      },
      {
        key: "import_all_formats",
        capability: {
          en: "Import (Rekordbox, Traktor, M3U8, TXT, audio files)",
          es: "Import (Rekordbox, Traktor, M3U8, TXT, archivos de audio)",
        },
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "analysis_core",
        capability: {
          en: "Analysis: score, energy curve, issue markers",
          es: "Análisis: score, curva de energía, marcadores",
        },
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "applied_fixes",
        capability: { en: "Applied fixes", es: "Arreglos aplicados" },
        // Uncapped on every tier. Applying a fix is local, instant and
        // reversible — there is no server boundary to meter, and a cap here made
        // the free tier feel broken on the interaction that demonstrates the
        // product. The differentiators are playlists, AI ordering and audio
        // analysis.
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "heuristic_reordering",
        capability: {
          en: "Heuristic reordering (no AI)",
          es: "Reordenamiento heurístico (sin IA)",
        },
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "ai_ordering",
        capability: { en: "AI ordering", es: "Ordenamiento con IA" },
        free: { en: "1 / month", es: "1 / mes" },
        pro: { en: "3 / month", es: "3 / mes" },
        proPlus: { en: "Unlimited", es: "Ilimitado" },
      },
      {
        key: "export_csv_txt",
        capability: { en: "Export to CSV and TXT", es: "Export a CSV y TXT" },
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        // Free forever: exporting back to the booth is the whole point of the
        // tool, so it is never a paid upgrade.
        key: "native_export",
        capability: {
          en: "Native export (Rekordbox XML, Traktor NML, M3U8)",
          es: "Export nativo (XML de Rekordbox, NML de Traktor, M3U8)",
        },
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "custom_taxonomies",
        capability: {
          en: "Custom genres and set contexts",
          es: "Géneros y contextos de set propios",
        },
        free: { en: "2", es: "2" },
        pro: { en: "Unlimited", es: "Ilimitados" },
        proPlus: { en: "Unlimited", es: "Ilimitados" },
      },
      {
        key: "search_organization",
        capability: {
          en: "Search and organization",
          es: "Búsqueda y organización",
        },
        free: "yes",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "audio_analysis",
        capability: {
          // Names BPM specifically rather than "real audio analysis", which a DJ
          // reads as BPM *and* key — the comparison being Mixed In Key. Key
          // detection isn't shippable yet (21% against tagged files), so
          // claiming it here would be the pricing page writing a cheque the
          // product can't cash. Widen this line when key lands.
          en: "Real BPM read from the audio, in your browser",
          es: "BPM real leído del audio, en tu navegador",
        },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "key_detection",
        capability: {
          en: "Musical key read from the audio",
          es: "Tonalidad leída del audio",
        },
        free: "no",
        pro: "soon",
        proPlus: "soon",
      },
      {
        key: "energy_model_v3",
        capability: {
          en: "Energy Model v3 (multi-feature)",
          es: "Energy Model v3 (multi-feature)",
        },
        free: "no",
        pro: "soon",
        proPlus: "soon",
      },
      {
        key: "version_history",
        capability: { en: "Set version history", es: "Historial de versiones del set" },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "slot_aware_planning",
        capability: {
          en: "Slot-aware planning (map the curve to clock time)",
          es: "Planificación por horario de slot (curva mapeada al reloj)",
        },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "named_curve_shapes",
        capability: {
          en: "Named target curve shapes (warm-up, peak time, after-hours…)",
          es: "Curvas objetivo con nombre (warm-up, peak time, after-hours…)",
        },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "custom_curve_templates",
        capability: {
          en: "Save your own curve templates",
          es: "Guardar tus propias plantillas de curva",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "planned_vs_played",
        capability: {
          en: "Planned vs played comparison",
          es: "Comparación entre planificado y tocado",
        },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "printable_set_sheet",
        capability: {
          en: "Printable PDF set sheet",
          es: "Set sheet imprimible en PDF",
        },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      {
        key: "multi_set_split",
        capability: {
          en: "Split a long list into sets of about an hour, each with its own curve",
          es: "Partir una lista larga en sets de alrededor de una hora, cada uno con su curva",
        },
        free: "no",
        pro: "yes",
        proPlus: "yes",
      },
      // Suggested CUE points used to be a row here, "soon" on PRO and PRO+.
      // Taken off the page on 01/11/2026: Phase A (PR #292) recommended against
      // building them on the current beat detection, and a "soon" on the page
      // people are asked to pay on is a promise. The tier stays PRO; it is
      // recorded in docs/conversion-plan.md, not published.
      {
        key: "residency_mode",
        capability: {
          en: "Residency mode (don’t repeat recent sets at a venue)",
          es: "Modo residencia (no repetir sets recientes en un club)",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "b2b_sets",
        /**
         * Named as what it is rather than as "collaborative sets", which promises
         * simultaneous editing this doesn't do. Someone who pays expecting to
         * co-edit and finds a read-only view plus comments has been mis-sold, and
         * the fix for that is the wording here, not a bigger feature.
         */
        capability: {
          en: "Share a set with another DJ — they see it and suggest changes (they don't need a plan)",
          es: "Compartir un set con otro DJ — lo ve y sugiere cambios (no necesita plan)",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "set_comparator",
        capability: {
          en: "Compare two sets — curves, harmony and repeated tracks",
          es: "Comparar dos sets — curvas, armonía y temas repetidos",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "gig_mode",
        capability: {
          en: "Gig Mode (offline performance view)",
          es: "Gig Mode (vista de performance offline)",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "global_library",
        capability: {
          en: "Global track library and insights",
          es: "Librería global de temas e insights",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "title_lookup",
        capability: {
          en: "Fill in BPM and key by track name",
          es: "Completar BPM y tonalidad por nombre del tema",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "transition_suggestions",
        capability: {
          en: "Per-transition suggestions",
          es: "Transiciones sugeridas tema a tema",
        },
        free: "no",
        pro: "no",
        proPlus: "yes",
      },
      {
        key: "support",
        capability: { en: "Support", es: "Soporte" },
        free: { en: "Community", es: "Comunidad" },
        pro: { en: "Standard", es: "Estándar" },
        proPlus: { en: "Priority + early access", es: "Prioritario + acceso anticipado" },
      },
    ],
    // Rendered as a footnote marked with an asterisk beside the paid prices,
    // not as its own panel: it repeats what the footer already says, and a full
    // box for it read as a warning about something that isn't a problem.
    billingTitle: {
      en: "Who charges the card",
      es: "Quién cobra la tarjeta",
    },
    billingBody: {
      en: "EnergyCurve is part of the StageLink family and is operated by StageLink LLC: your card statement, invoices, and receipts read “StageLink LLC”, not “EnergyCurve”. Same company.",
      es: "EnergyCurve es parte de la familia StageLink y lo opera StageLink LLC: en tu resumen de tarjeta, las facturas y los recibos vas a leer “StageLink LLC”, no “EnergyCurve”. Es la misma empresa.",
    },
    questionsEyebrow: { en: "Before you pay", es: "Antes de pagar" },
    questionsTitle: { en: "Questions about billing", es: "Preguntas sobre el pago" },
    /*
     * Each answer is checked against what the code does, not against what we
     * would like: cancelling is `at_period_end` and changes are prorated
     * (scripts/create-portal-config.mjs), and going over the playlist cap blocks
     * new playlists only (services/playlist-service.ts). The amounts are
     * recomputed from PLAN_PRICING by tests/pricing-copy.test.ts.
     */
    questions: [
      {
        id: "cancel",
        q: { en: "What happens if I cancel?", es: "¿Qué pasa si cancelo?" },
        a: {
          en: "Your plan stays active until the end of the period you already paid for, and it doesn’t renew. After that your account goes back to Free, without the paid features. Your sets stay there and you can keep editing them, but you can’t create new playlists while you’re over the free limit. You cancel from “Manage subscription”, in your account.",
          es: "Tu plan sigue activo hasta que termina el período que ya pagaste, y no se renueva. Después tu cuenta vuelve al plan gratis, sin las funciones pagas. Tus sets quedan ahí y los podés seguir editando, pero no podés crear playlists nuevas mientras pases el límite gratis. Se cancela desde «Gestionar suscripción», en tu cuenta.",
        },
      },
      {
        id: "change-plan",
        q: { en: "Can I change plans later?", es: "¿Puedo cambiar de plan después?" },
        a: {
          en: "You can move between PRO and PRO+, and between monthly and yearly, from “Manage subscription” in your account. It changes the subscription you already have, so you never pay for two. The part you haven’t used counts towards the new plan, and Stripe shows you the amount before you confirm.",
          es: "Podés pasar de PRO a PRO+ o al revés, y de mensual a anual, desde «Gestionar suscripción» en tu cuenta. Cambia la suscripción que ya tenés, así que nunca pagás dos. La parte que no usaste cuenta para el plan nuevo, y Stripe te muestra el monto antes de que confirmes.",
        },
      },
      {
        id: "monthly-or-yearly",
        q: { en: "Monthly or yearly?", es: "¿Mensual o anual?" },
        a: {
          en: "Yearly costs about two months less: PRO is US$99 instead of US$119.88, and PRO+ is US$199 instead of US$239.88. Monthly suits you better if you only play part of the year. Both include exactly the same.",
          es: "El anual sale unos dos meses menos: PRO cuesta u$s99 en vez de u$s119,88, y PRO+ u$s199 en vez de u$s239,88. El mensual te conviene más si tocás sólo una parte del año. Los dos incluyen exactamente lo mismo.",
        },
      },
      {
        id: "receipt-name",
        q: {
          en: "Why does the receipt say StageLink LLC?",
          es: "¿Por qué el recibo dice StageLink LLC?",
        },
        a: {
          en: "StageLink LLC is the company that operates EnergyCurve and charges the card. That’s the name you’ll read on your card statement, your invoices and your receipts, not “EnergyCurve”.",
          es: "StageLink LLC es la empresa que opera EnergyCurve y cobra la tarjeta. Es el nombre que vas a leer en el resumen de la tarjeta, en las facturas y en los recibos, no «EnergyCurve».",
        },
      },
    ],
    questionsMore: {
      en: "Something else about how it works?",
      es: "¿Otra duda sobre cómo funciona?",
    },
    questionsCta: { en: "Read the general FAQ", es: "Leer el FAQ general" },
  },
  contact: {
    title: { en: "Get in touch", es: "Contacto" },
    desc: {
      en: "A question, feedback, or something your set prep needs and we don’t do yet? Write to us — a human answers.",
      es: "¿Una duda, feedback o algo que te falta para preparar tus sets y todavía no hacemos? Escribinos — responde una persona.",
    },
    form: {
      name: { en: "Name", es: "Nombre" },
      email: { en: "Email", es: "Email" },
      message: { en: "Message", es: "Mensaje" },
      submit: { en: "Send message", es: "Enviar mensaje" },
    },
    status: {
      sending: { en: "Sending", es: "Enviando" },
      genericError: {
        en: "Something went wrong while sending your message. Please try again.",
        es: "Ocurrió un problema al enviar tu mensaje. Intentá nuevamente.",
      },
    },
  },
  cta: {
    title: {
      en: "Find out what your last set actually scored",
      es: "Enterate qué score sacó tu último set",
    },
    subtitle: {
      en: "Free, no card, nothing to install. Import a set you’ve already played, see the curve it drew, and read the moves that would have made it hit harder. Built for DJs, producers and performers.",
      es: "Gratis, sin tarjeta y sin instalar nada. Importá un set que ya tocaste, mirá la curva que dibujó y leé los movimientos que lo habrían hecho pegar más fuerte. Hecho para DJs, productores y performers.",
    },
    primary: { en: "Create your account", es: "Creá tu cuenta" },
  },
  consent: {
    title: {
      en: "Can we count this visit?",
      es: "\u00bfPodemos contar esta visita?",
    },
    body: {
      en: "We use PostHog to see which parts of the app get used. It never records your screen, your IP or your music. Say no and it still works.",
      es: "Usamos PostHog para ver qu\u00e9 partes de la app se usan. Nunca graba tu pantalla, tu IP ni tu m\u00fasica. Si dec\u00eds que no, funciona igual.",
    },
    accept: { en: "Yes, count it", es: "S\u00ed, cont\u00e1la" },
    reject: { en: "No, thanks", es: "No, gracias" },
    policyLink: { en: "What we collect", es: "Qu\u00e9 recolectamos" },
    changeChoice: {
      en: "Change my analytics choice",
      es: "Cambiar mi decisi\u00f3n sobre anal\u00edtica",
    },
    changed: {
      en: "Cleared. You'll be asked again on your next page.",
      es: "Listo. Te vamos a volver a preguntar en la pr\u00f3xima p\u00e1gina.",
    },
  },
  footer: {
    product: { en: "Product", es: "Producto" },
    features: { en: "Features", es: "Características" },
    contact: { en: "Contact", es: "Contacto" },
    rights: {
      en: "© EnergyCurve. All rights reserved.",
      es: "© EnergyCurve. Todos los derechos reservados.",
    },
    description: {
      en: "EnergyCurve helps DJs understand set energy, transitions, and performance flow.",
      es: "EnergyCurve ayuda a DJs a entender la energía del set, las transiciones y el flujo de la performance.",
    },
    madeIn: {
      en: "Built in Argentina — for DJs all over the world.",
      es: "Hecho en Argentina — para DJs de todo el mundo.",
    },
    family: {
      en: "Part of the StageLink family — tools for artists, this one for DJs.",
      es: "Parte de la familia StageLink — herramientas para artistas, ésta para DJs.",
    },
    billing: {
      en: "Operated by StageLink LLC. Payments and receipts appear as “StageLink LLC”.",
      es: "Operado por StageLink LLC. Los pagos y recibos aparecen como “StageLink LLC”.",
    },
    resources: { en: "Resources", es: "Recursos" },
    stagelink: { en: "StageLink", es: "StageLink" },
    /*
     * Named by what the visitor gets, not by what the page is. "Free energy
     * curve tool" describes the artefact; a stranger scanning a menu is asking
     * what they would be able to do, and these are the only pages on the site
     * that answer it without an account.
     */
    freeTool: {
      en: "See your set's energy curve",
      es: "Mirá la curva de tu set",
    },
    camelotWheel: {
      en: "Which keys mix together",
      es: "Qué tonalidades mezclan",
    },
    keyBpmChecker: {
      en: "Check if two tracks mix",
      es: "Fijate si dos temas mezclan",
    },
    playlistConverter: {
      en: "Convert Traktor ↔ Rekordbox playlists",
      es: "Convertí playlists Traktor ↔ Rekordbox",
    },
    toolsHub: {
      en: "All free tools",
      es: "Todas las herramientas",
    },
    // Both languages call it Blog; the EN index has its own honest empty state.
    blog: { en: "Blog", es: "Blog" },
    // "Glossary" is the filing cabinet; this is what is inside it. Forty-two
    // pages hang off this one link, so the label is doing real work.
    glossary: { en: "DJ terms, explained", es: "Términos de DJ, explicados" },
    guides: { en: "Guides", es: "Guías" },
    comparisons: { en: "Compared to", es: "Comparado con" },
    /**
     * The two reference pages. Labelled by the question they answer rather than
     * by their slug: "Energy tags" means nothing to somebody who has not yet
     * discovered that their energy values are not being read, and the phrasing
     * here is the one a DJ would search for.
     */
    energyTags: {
      en: "Why energy values go missing",
      es: "Por qué se pierden los valores de energía",
    },
    importFormats: {
      en: "What we can import",
      es: "Qué podemos importar",
    },
    // Lote 13. Named after the query, "harmonic mixing cheat sheet", because
    // that is the name a DJ types for the thing the page is.
    harmonicCheatSheet: {
      en: "Harmonic mixing cheat sheet",
      es: "Tabla de mezcla armónica",
    },
    legal: { en: "Legal", es: "Legal" },
    privacy: { en: "Privacy Policy", es: "Política de Privacidad" },
    terms: { en: "Terms of Service", es: "Términos del Servicio" },
    cookies: { en: "Cookie Policy", es: "Política de Cookies" },
  },
  install: {
    bannerTitle: {
      en: "Get the EnergyCurve app",
      es: "Descargá la app de EnergyCurve",
    },
    bannerBody: {
      en: "Add it to your home screen for the full-screen experience.",
      es: "Agregala a tu pantalla de inicio para usarla a pantalla completa.",
    },
    bannerCta: { en: "Install", es: "Instalar" },
    bannerDismiss: { en: "Dismiss", es: "Cerrar" },
    footerLink: { en: "Install the app", es: "Instalá la app" },
    title: {
      en: "Add EnergyCurve to your home screen",
      es: "Agregá EnergyCurve a tu pantalla de inicio",
    },
    description: {
      en: "EnergyCurve works in your browser and installs like an app on your phone or tablet — no app store required. Once installed, it opens straight into your dashboard.",
      es: "EnergyCurve funciona en tu navegador y se instala como una app en tu teléfono o tablet — sin pasar por ninguna tienda. Una vez instalada, se abre directo en tu dashboard.",
    },
    androidTitle: {
      en: "Android / Chrome",
      es: "Android / Chrome",
    },
    androidSteps: [
      {
        en: "Open energycurve.app in Chrome.",
        es: "Abrí energycurve.app en Chrome.",
      },
      {
        en: "Tap the ⋮ menu in the top-right corner.",
        es: "Tocá el menú ⋮ arriba a la derecha.",
      },
      {
        en: "Tap “Add to Home screen” (or “Install app”).",
        es: "Tocá “Agregar a la pantalla principal” (o “Instalar app”).",
      },
      {
        en: "Confirm — the EnergyCurve icon appears on your home screen.",
        es: "Confirmá — el ícono de EnergyCurve aparece en tu pantalla de inicio.",
      },
    ],
    iosTitle: {
      en: "iPhone / iPad (Safari)",
      es: "iPhone / iPad (Safari)",
    },
    iosSteps: [
      {
        en: "Open energycurve.app in Safari.",
        es: "Abrí energycurve.app en Safari.",
      },
      {
        en: "Tap the Share button (the square with an arrow).",
        es: "Tocá el botón Compartir (el cuadrado con la flecha).",
      },
      {
        en: "Scroll and tap “Add to Home Screen”.",
        es: "Deslizá y tocá “Agregar a pantalla de inicio”.",
      },
      {
        en: "Tap “Add” — the EnergyCurve icon appears on your home screen.",
        es: "Tocá “Agregar” — el ícono de EnergyCurve aparece en tu pantalla de inicio.",
      },
    ],
    noteTitle: {
      en: "How it opens",
      es: "Cómo se abre",
    },
    note: {
      en: "Launching the app takes you straight to your dashboard when you're logged in — otherwise you'll land on the login screen first.",
      es: "Al abrir la app vas directo a tu dashboard si ya iniciaste sesión — si no, primero ves la pantalla de login.",
    },
    openApp: { en: "Open EnergyCurve", es: "Abrir EnergyCurve" },
    backHome: { en: "Back to home", es: "Volver al inicio" },
    faqHeading: { en: "Common questions", es: "Preguntas frecuentes" },
    /**
     * The three questions an install page is actually asked. Rendered through
     * the shared `<FAQ>` block, and read by `buildInstallStructuredData` to
     * build the `FAQPage` — one source, so the markup cannot claim an answer
     * the page does not show.
     *
     * The offline answer is deliberately narrow and deliberately unflattering.
     * The service worker in `public/sw.js` caches exactly two things: hashed
     * static assets, and navigations matching the Gig Mode route. Everything
     * else needs the network. "Yes, it works offline" would be the easy answer
     * and it would be false in a booth, which is the one place it would be
     * tested.
     */
    faq: [
      {
        question: {
          en: "Does the installed app work offline?",
          es: "¿La app instalada funciona sin conexión?",
        },
        answer: {
          en: "Only Gig Mode does, and that is on purpose. A set you have opened in Gig Mode stays openable with no signal, because that is the screen you need in a booth. The rest of the app — importing, analysing, your library — needs a connection, and we would rather say so than have you find out during a set.",
          es: "Sólo el Gig Mode, y es a propósito. Un set que ya abriste en Gig Mode se sigue pudiendo abrir sin señal, porque esa es la pantalla que necesitás en la cabina. El resto de la app — importar, analizar, tu librería — necesita conexión, y preferimos decirlo antes de que lo descubras tocando.",
        },
      },
      {
        question: {
          en: "Can I install it on an iPhone?",
          es: "¿La puedo instalar en un iPhone?",
        },
        answer: {
          en: "Yes, from Safari: open energycurve.app, tap the Share button, and choose \"Add to Home Screen\". It has to be Safari — on iOS, adding to the home screen is a Safari feature, so the same steps in Chrome or Firefox will not offer it.",
          es: "Sí, desde Safari: abrí energycurve.app, tocá el botón Compartir y elegí \"Agregar a pantalla de inicio\". Tiene que ser Safari — en iOS, agregar a la pantalla de inicio es una función de Safari, así que los mismos pasos en Chrome o Firefox no te la van a ofrecer.",
        },
      },
      {
        question: {
          en: "How do updates work?",
          es: "¿Cómo se actualiza?",
        },
        answer: {
          en: "By themselves. There is no app store and nothing to download: the installed app is the website, so you get the current version every time you open it with a connection. You never have to reinstall it to get a new feature.",
          es: "Sola. No hay tienda de apps ni nada que descargar: la app instalada es el sitio, así que cada vez que la abrís con conexión ya tenés la versión actual. Nunca hace falta reinstalarla para tener algo nuevo.",
        },
      },
    ],
  },
  ui: {
    login: { en: "Login", es: "Ingresar" },
    differentiation: { en: "Differentiation", es: "Diferenciación" },
    directContact: { en: "Direct contact", es: "Contacto directo" },
  },
}

/** Resolved shape of a plan-matrix cell: a token the table renders as an
 *  icon/badge, or plain text for quotas. */
export type ResolvedPlanCell =
  | { kind: "yes" }
  | { kind: "no" }
  | { kind: "soon" }
  | { kind: "text"; text: string }

function resolvePlanCell(cell: PlanCell, locale: SiteLocale): ResolvedPlanCell {
  if (cell === "yes" || cell === "no" || cell === "soon") {
    return { kind: cell }
  }

  return { kind: "text", text: cell[locale] }
}

/** Copy-side plan id → the plan's key in the price table. */
const PRICED_PLAN: Record<string, "pro" | "pro_plus"> = { pro: "pro", proPlus: "pro_plus" }

/**
 * What a year costs less than twelve months, or null for a plan with no yearly
 * price. Computed, so a price change can't leave an old saving on the card.
 */
function annualSaving(planId: string, locale: SiteLocale): string | null {
  const plan = PRICED_PLAN[planId]
  if (!plan) {
    return null
  }

  const { monthly, yearly } = PLAN_PRICING[plan]
  const amount = (monthly * 12 - yearly).toFixed(2)

  return locale === "es" ? `u$s${amount.replace(".", ",")}` : `US$${amount}`
}

export function getSiteCopy(locale: SiteLocale = "en") {
  return {
    /**
     * The locale this copy was resolved for.
     *
     * Carried on the object because every internal link now has a per-language
     * URL (`/pricing` vs `/es/pricing`), and every component that renders one
     * already receives `copy`. Threading a second `locale` prop through the
     * section tree in parallel would just create a way for the two to disagree.
     */
    locale,
    nav: {
      features: siteCopy.nav.features[locale],
      how: siteCopy.nav.how[locale],
      story: siteCopy.nav.story[locale],
      faq: siteCopy.nav.faq[locale],
      contact: siteCopy.nav.contact[locale],
      cta: siteCopy.nav.cta[locale],
      groupTry: siteCopy.nav.groupTry[locale],
      groupLearn: siteCopy.nav.groupLearn[locale],
      groupReference: siteCopy.nav.groupReference[locale],
      groupPlans: siteCopy.nav.groupPlans[locale],
    },
    hero: {
      title: siteCopy.hero.title[locale],
      subtitle: siteCopy.hero.subtitle[locale],
      tool: {
        title: siteCopy.hero.tool.title[locale],
        body: siteCopy.hero.tool.body[locale],
        choose: siteCopy.hero.tool.choose[locale],
        example: siteCopy.hero.tool.example[locale],
      },
      support: siteCopy.hero.support[locale],
      socialProof: siteCopy.hero.socialProof[locale],
      cta: {
        primary: siteCopy.hero.cta.primary[locale],
      },
    },
    features: {
      title: siteCopy.features.title[locale],
      capture: {
        alt: siteCopy.features.capture.alt[locale],
        caption: siteCopy.features.capture.caption[locale],
      },
      cards: [
        {
          title: siteCopy.features.energy.title[locale],
          description: siteCopy.features.energy.desc[locale],
          key: "energy",
        },
        {
          title: siteCopy.features.transition.title[locale],
          description: siteCopy.features.transition.desc[locale],
          key: "transition",
        },
        {
          title: siteCopy.features.compare.title[locale],
          description: siteCopy.features.compare.desc[locale],
          key: "compare",
        },
        {
          title: siteCopy.features.design.title[locale],
          description: siteCopy.features.design.desc[locale],
          key: "design",
        },
      ],
    },
    how: {
      title: siteCopy.how.title[locale],
      cta: siteCopy.how.cta[locale],
      steps: [
        {
          title: siteCopy.how.step1.title[locale],
          description: siteCopy.how.step1.desc[locale],
          /**
           * The import step is the one place on the landing where a reader is
           * already thinking about their own files, which makes it the only
           * honest place to link the two reference pages from. Same labels as
           * the footer — it is the same pair of questions, and a second wording
           * would be a second thing to keep true.
           *
           * Paths, not URLs: the component localizes them, so `/es` gets the
           * Spanish twin without this table knowing how routing works.
           */
          links: [
            {
              path: "/import-formats",
              label: siteCopy.footer.importFormats[locale],
            },
            {
              path: "/energy-tags",
              label: siteCopy.footer.energyTags[locale],
            },
          ] as { path: string; label: string }[],
        },
        {
          title: siteCopy.how.step2.title[locale],
          description: siteCopy.how.step2.desc[locale],
          links: [] as { path: string; label: string }[],
        },
        {
          title: siteCopy.how.step3.title[locale],
          description: siteCopy.how.step3.desc[locale],
          links: [] as { path: string; label: string }[],
        },
      ],
    },
    story: {
      title: siteCopy.story.title[locale],
      paragraphs: siteCopy.story.body.map((entry) => entry[locale]),
      founderRole: siteCopy.story.founderRole[locale],
    },
    layer: {
      toolsHeading: siteCopy.layer.toolsHeading[locale],
      toolsItems: siteCopy.layer.toolsItems.map((item) => item[locale]),
      toolsCaption: siteCopy.layer.toolsCaption[locale],
      engineHeading: siteCopy.layer.engineHeading[locale],
      engineBody: siteCopy.layer.engineBody[locale],
      engineCaption: siteCopy.layer.engineCaption[locale],
      stageHeading: siteCopy.layer.stageHeading[locale],
      stageBody: siteCopy.layer.stageBody[locale],
      stageCaption: siteCopy.layer.stageCaption[locale],
    },
    diff: {
      title: siteCopy.diff.title[locale],
      body: siteCopy.diff.body[locale],
    },
    suite: {
      body: siteCopy.suite.body[locale],
      link: siteCopy.suite.link[locale],
    },
    faq: {
      eyebrow: siteCopy.faq.eyebrow[locale],
      title: siteCopy.faq.title[locale],
      intro: siteCopy.faq.intro[locale],
      items: siteCopy.faq.items.map((item) => ({
        id: item.id,
        question: item.q[locale],
        answer: item.a[locale],
      })),
    },
    loop: {
      title: siteCopy.loop.title[locale],
      stages: siteCopy.loop.stages.map((stage) => ({
        title: stage.title[locale],
        items: stage.items.map((item) => ({
          capability: item.capability,
          plan: item.plan,
          title: item.title[locale],
          desc: item.desc[locale],
        })),
      })),
    },
    pricing: {
      navLabel: siteCopy.pricing.navLabel[locale],
      eyebrow: siteCopy.pricing.eyebrow[locale],
      title: siteCopy.pricing.title[locale],
      subtitle: siteCopy.pricing.subtitle[locale],
      teaserTitle: siteCopy.pricing.teaserTitle[locale],
      teaserBody: siteCopy.pricing.teaserBody[locale],
      teaserCta: siteCopy.pricing.teaserCta[locale],
      liveBadge: siteCopy.pricing.liveBadge[locale],
      soonBadge: siteCopy.pricing.soonBadge[locale],
      recommendedBadge: siteCopy.pricing.recommendedBadge[locale],
      included: siteCopy.pricing.included[locale],
      notIncluded: siteCopy.pricing.notIncluded[locale],
      perMonth: siteCopy.pricing.perMonth[locale],
      perYear: siteCopy.pricing.perYear[locale],
      annualPrefix: siteCopy.pricing.annualPrefix[locale],
      annualSavingPrefix: siteCopy.pricing.annualSavingPrefix[locale],
      intervalMonthly: siteCopy.pricing.intervalMonthly[locale],
      intervalYearly: siteCopy.pricing.intervalYearly[locale],
      intervalYearlyNote: siteCopy.pricing.intervalYearlyNote[locale],
      checkoutStarting: siteCopy.pricing.checkoutStarting[locale],
      checkoutError: siteCopy.pricing.checkoutError[locale],
      plans: siteCopy.pricing.plans.map((plan) => ({
        id: plan.id,
        name: plan.name[locale],
        price: plan.price[locale],
        annual: plan.annual ? plan.annual[locale] : null,
        annualSaving: annualSaving(plan.id, locale),
        tagline: plan.tagline[locale],
        highlights: plan.highlights.map((entry) => ({
          text: entry.text[locale],
          soon: entry.soon ?? false,
          capability: entry.capability ?? null,
        })),
        live: plan.live,
        recommended: plan.recommended ?? false,
        cta: plan.cta[locale],
        ctaHref: plan.ctaHref,
      })),
      matrixTitle: siteCopy.pricing.matrixTitle[locale],
      comingTitle: siteCopy.pricing.comingTitle[locale],
      comingBody: siteCopy.pricing.comingBody[locale],
      comingPlan: siteCopy.pricing.comingPlan[locale],
      columnCapability: siteCopy.pricing.columnCapability[locale],
      rows: siteCopy.pricing.rows.map((row) => ({
        // Carried through so the table can key React children off something
        // stable and, later, link a locked row to its upgrade CTA.
        key: row.key,
        capability: row.capability[locale],
        free: resolvePlanCell(row.free, locale),
        pro: resolvePlanCell(row.pro, locale),
        proPlus: resolvePlanCell(row.proPlus, locale),
      })),
      billingTitle: siteCopy.pricing.billingTitle[locale],
      billingBody: siteCopy.pricing.billingBody[locale],
      questionsTitle: siteCopy.pricing.questionsTitle[locale],
      questionsEyebrow: siteCopy.pricing.questionsEyebrow[locale],
      questions: siteCopy.pricing.questions.map((item) => ({
        id: item.id,
        question: item.q[locale],
        answer: item.a[locale],
      })),
      questionsMore: siteCopy.pricing.questionsMore[locale],
      questionsCta: siteCopy.pricing.questionsCta[locale],
    },
    contact: {
      title: siteCopy.contact.title[locale],
      description: siteCopy.contact.desc[locale],
      locale,
      form: {
        name: siteCopy.contact.form.name[locale],
        email: siteCopy.contact.form.email[locale],
        message: siteCopy.contact.form.message[locale],
        submit: siteCopy.contact.form.submit[locale],
      },
      status: {
        sending: siteCopy.contact.status.sending[locale],
        genericError: siteCopy.contact.status.genericError[locale],
      },
    },
    cta: {
      title: siteCopy.cta.title[locale],
      subtitle: siteCopy.cta.subtitle[locale],
      primary: siteCopy.cta.primary[locale],
    },
    consent: {
      title: siteCopy.consent.title[locale],
      body: siteCopy.consent.body[locale],
      accept: siteCopy.consent.accept[locale],
      reject: siteCopy.consent.reject[locale],
      policyLink: siteCopy.consent.policyLink[locale],
      changeChoice: siteCopy.consent.changeChoice[locale],
      changed: siteCopy.consent.changed[locale],
    },
    footer: {
      product: siteCopy.footer.product[locale],
      features: siteCopy.footer.features[locale],
      contact: siteCopy.footer.contact[locale],
      rights: siteCopy.footer.rights[locale],
      description: siteCopy.footer.description[locale],
      madeIn: siteCopy.footer.madeIn[locale],
      family: siteCopy.footer.family[locale],
      billing: siteCopy.footer.billing[locale],
      resources: siteCopy.footer.resources[locale],
      stagelink: siteCopy.footer.stagelink[locale],
      freeTool: siteCopy.footer.freeTool[locale],
      camelotWheel: siteCopy.footer.camelotWheel[locale],
      keyBpmChecker: siteCopy.footer.keyBpmChecker[locale],
      playlistConverter: siteCopy.footer.playlistConverter[locale],
      toolsHub: siteCopy.footer.toolsHub[locale],
      blog: siteCopy.footer.blog[locale],
      glossary: siteCopy.footer.glossary[locale],
      energyTags: siteCopy.footer.energyTags[locale],
      importFormats: siteCopy.footer.importFormats[locale],
      guides: siteCopy.footer.guides[locale],
      comparisons: siteCopy.footer.comparisons[locale],
      harmonicCheatSheet: siteCopy.footer.harmonicCheatSheet[locale],
      legal: siteCopy.footer.legal[locale],
      privacy: siteCopy.footer.privacy[locale],
      terms: siteCopy.footer.terms[locale],
      cookies: siteCopy.footer.cookies[locale],
    },
    install: {
      bannerTitle: siteCopy.install.bannerTitle[locale],
      bannerBody: siteCopy.install.bannerBody[locale],
      bannerCta: siteCopy.install.bannerCta[locale],
      bannerDismiss: siteCopy.install.bannerDismiss[locale],
      footerLink: siteCopy.install.footerLink[locale],
      title: siteCopy.install.title[locale],
      description: siteCopy.install.description[locale],
      androidTitle: siteCopy.install.androidTitle[locale],
      androidSteps: siteCopy.install.androidSteps.map((step) => step[locale]),
      iosTitle: siteCopy.install.iosTitle[locale],
      iosSteps: siteCopy.install.iosSteps.map((step) => step[locale]),
      noteTitle: siteCopy.install.noteTitle[locale],
      note: siteCopy.install.note[locale],
      openApp: siteCopy.install.openApp[locale],
      backHome: siteCopy.install.backHome[locale],
      faqHeading: siteCopy.install.faqHeading[locale],
      // Unresolved: `<FAQ>` picks the language itself, and the structured-data
      // builder needs both halves.
      faq: siteCopy.install.faq,
    },
    ui: {
      login: siteCopy.ui.login[locale],
      differentiation: siteCopy.ui.differentiation[locale],
      directContact: siteCopy.ui.directContact[locale],
    },
  }
}
