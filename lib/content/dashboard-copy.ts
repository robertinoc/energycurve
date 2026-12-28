import type { CurveShape, PlaylistContext } from "@/lib/product/strategy"
import type { SiteLocale } from "@/lib/content/site-copy"

/**
 * Localized copy for every dashboard surface (shell, home, playlists,
 * workspace, forms, server-action messages). Same shape as
 * analysis-copy.ts: leaves are Record<SiteLocale, string>, components index
 * with the locale they receive from their server parent, and `{slot}`
 * params interpolate via formatTemplate. The ES voice is rioplatense voseo,
 * matching the analysis recommendations.
 */

export type LocalizedLabel = Record<SiteLocale, string>

/**
 * Capitalized context labels. The ES strings deliberately keep the DJ-booth
 * jargon (same decision as CONTEXT_DISPLAY_NAMES in analysis-copy.ts) —
 * "warm up / main time / closing" is how Spanish-speaking DJs talk.
 */
export const CONTEXT_COPY: Record<PlaylistContext, LocalizedLabel> = {
  opening: { en: "Opening", es: "Opening" },
  main: { en: "Main time", es: "Main time" },
  closing: { en: "Closing", es: "Closing" },
}

/**
 * Names and one-line promises for the target-curve shapes.
 *
 * The description matters as much as the name: "after-hours" tells a DJ nothing
 * about what the scorer will now expect of them, while "starts high and holds a
 * long plateau" is a claim they can agree or disagree with before committing.
 */
export const CURVE_SHAPE_COPY: Record<
  CurveShape,
  { label: LocalizedLabel; promise: LocalizedLabel }
> = {
  warm_up: {
    label: { en: "Warm-up", es: "Warm-up" },
    promise: {
      en: "Builds slowly and hands over warm, without ever peaking.",
      es: "Sube despacio y entrega la pista caliente, sin llegar nunca al pico.",
    },
  },
  peak_time: {
    label: { en: "Peak time", es: "Peak time" },
    promise: {
      en: "Busy from track one, tops out early and holds there.",
      es: "Arranca fuerte, llega al techo temprano y se mantiene.",
    },
  },
  after_hours: {
    label: { en: "After-hours", es: "After-hours" },
    promise: {
      en: "A long hypnotic plateau — staying flat is the craft, not a flaw.",
      es: "Una meseta hipnótica larga — mantenerse plano es el oficio, no un error.",
    },
  },
  journey: {
    label: { en: "Journey", es: "Journey" },
    promise: {
      en: "Two acts: a build, a deliberate mid-set breath, then a bigger build.",
      es: "Dos actos: una subida, un respiro deliberado a mitad de set, y otra subida más grande.",
    },
  },
  landing: {
    label: { en: "Landing", es: "Landing" },
    promise: {
      en: "Peaks early and comes down on purpose, so ending lower is correct.",
      es: "Pica temprano y baja a propósito, así que terminar abajo es lo correcto.",
    },
  },
}

export const DASHBOARD_COPY = {
  shell: {
    shared: { en: "Shared with me", es: "Compartidos conmigo" },
    workspace: { en: "Workspace", es: "Workspace" },
    home: { en: "Home", es: "Inicio" },
    playlists: { en: "Playlists", es: "Playlists" },
    library: { en: "Library", es: "Librería" },
    logOut: { en: "Log out", es: "Cerrar sesión" },
    openMenu: { en: "Open menu", es: "Abrir menú" },
    closeMenu: { en: "Close menu", es: "Cerrar menú" },
    language: { en: "Language", es: "Idioma" },
  },

  home: {
    heroSubtitle: {
      en: "Upload a set, get its energy curve, set score, and concrete fixes per track.",
      es: "Subí un set y recibí su curva de energía, el puntaje y arreglos concretos por tema.",
    },
    dbAlertTitle: {
      en: "Database setup still needs attention",
      es: "La configuración de la base de datos necesita atención",
    },
    supabaseMissing: {
      en: "Your WorkOS session is valid, but Supabase is not configured yet. Add the required Supabase environment variables and restart the dev server.",
      es: "Tu sesión de WorkOS es válida, pero Supabase todavía no está configurado. Agregá las variables de entorno de Supabase y reiniciá el servidor de desarrollo.",
    },
    dbBootstrapFailed: {
      en: "Your WorkOS session is valid, but the application database could not be initialized. Confirm the Supabase environment variables and apply the initial schema migration.",
      es: "Tu sesión de WorkOS es válida, pero la base de datos de la aplicación no pudo inicializarse. Confirmá las variables de entorno de Supabase y aplicá la migración inicial del esquema.",
    },
    // Error boundary: shown instead of the browser's own failure page when a
    // dashboard render throws. Keeps the user inside the app, with a way out.
    crashTitle: {
      en: "The dashboard didn't load",
      es: "El dashboard no cargó",
    },
    // App-wide variant (app/(en)/error.tsx covers every route, not just /dashboard).
    crashTitleApp: {
      en: "This page didn't load",
      es: "Esta página no cargó",
    },
    crashBodyApp: {
      en: "Something failed on our side. Your data is safe — try again, and if it keeps happening the reference below helps us trace it.",
      es: "Algo falló de nuestro lado. Tus datos están a salvo — probá de nuevo, y si sigue pasando la referencia de abajo nos ayuda a rastrearlo.",
    },
    crashBody: {
      en: "Something failed on our side while loading your sets. Your data is safe — try again, and if it keeps happening the reference below helps us trace it.",
      es: "Algo falló de nuestro lado al cargar tus sets. Tus datos están a salvo — probá de nuevo, y si sigue pasando la referencia de abajo nos ayuda a rastrearlo.",
    },
    crashRetry: {
      en: "Try again",
      es: "Reintentar",
    },
    crashHome: {
      en: "Back to home",
      es: "Volver al inicio",
    },
    crashReference: {
      en: "Reference",
      es: "Referencia",
    },
    // 404. Ten `notFound()` calls existed with no not-found.tsx behind any of
    // them, so every one rendered Next's built-in page: unstyled, English only,
    // no way back. Two variants because the two audiences are not the same
    // person — see app/not-found.tsx and app/(en)/dashboard/not-found.tsx.
    missingTitle: {
      en: "This page doesn't exist",
      es: "Esta página no existe",
    },
    // Deliberately covers three different causes at once — a wrong URL, a
    // revoked share link, and a set that was deleted — because the public page
    // refuses to distinguish them on purpose (naming which one would confirm a
    // set id exists). The copy has to be true for all three.
    missingBody: {
      en: "The link may be wrong, or it may have pointed at something that was removed. If someone shared a set with you, ask them for a fresh link.",
      es: "Puede que el link esté mal, o que apuntara a algo que ya no está. Si alguien te compartió un set, pedile un link nuevo.",
    },
    missingTitleDashboard: {
      en: "That set isn't here",
      es: "Ese set no está acá",
    },
    missingBodyDashboard: {
      en: "It may have been deleted, or it may belong to another account. Your other sets are untouched.",
      es: "Puede que lo hayas borrado, o que pertenezca a otra cuenta. Tus otros sets están intactos.",
    },
    missingBackToSets: {
      en: "Back to my sets",
      es: "Volver a mis sets",
    },
    byHand: {
      en: "Prefer to build it by hand?",
      es: "¿Preferís armarla a mano?",
    },
    newFromScratch: {
      en: "New playlist from scratch",
      es: "Nueva playlist desde cero",
    },
    latestPlaylists: { en: "Latest playlists", es: "Últimas playlists" },
    pickUp: {
      en: "Pick up where you left off",
      es: "Retomá donde lo dejaste",
    },
    viewAll: { en: "View all", es: "Ver todas" },
    trackCount: {
      en: "{count} track{plural}",
      es: "{count} tema{plural}",
    },
    edit: { en: "Edit", es: "Editar" },
    analyze: { en: "Analyze", es: "Analizar" },
  },

  playlists: {
    title: { en: "Your playlists", es: "Tus playlists" },
    subtitle: {
      en: "Each playlist is a set you can analyze: name, genre, and context drive how the energy engine reads the flow.",
      es: "Cada playlist es un set que podés analizar: el nombre, el género y el contexto definen cómo el motor de energía lee el flow.",
    },
    emptyTitle: { en: "No playlists yet", es: "Todavía no hay playlists" },
    emptyDescription: {
      en: "Create your first one above — then add tracks manually or paste a full tracklist.",
      es: "Creá la primera acá arriba — después sumá temas a mano o pegá un tracklist completo.",
    },
    trackCount: { en: "{count} track(s)", es: "{count} tema(s)" },
    yourSets: { en: "Your sets", es: "Tus sets" },
    searchPlaceholder: { en: "Search sets…", es: "Buscar sets…" },
    viewRecent: { en: "Recent", es: "Recientes" },
    viewByGenre: { en: "By genre", es: "Por género" },
    noMatches: {
      en: 'No sets match "{query}".',
      es: 'Ningún set coincide con "{query}".',
    },
  },

  firstRun: {
    title: { en: "Get your first set scored", es: "Conseguí el puntaje de tu primer set" },
    subtitle: {
      en: "Three steps. It disappears on its own once you've done them.",
      es: "Tres pasos. Desaparece solo cuando los hiciste.",
    },
    importTitle: { en: "Bring your music in", es: "Traé tu música" },
    importBody: {
      en: "Add a Rekordbox or Traktor export, your audio files, or paste a tracklist. Your audio never leaves your machine.",
      es: "Sumá un export de Rekordbox o Traktor, tus archivos de audio, o pegá un tracklist. Tu audio nunca sale de tu máquina.",
    },
    analyzeTitle: { en: "See the shape of it", es: "Mirá qué forma tiene" },
    analyzeBody: {
      en: "The curve, a score out of ten, and the specific tracks that break it.",
      es: "La curva, un puntaje sobre diez, y los temas concretos que la rompen.",
    },
    improveTitle: { en: "Change something and run it again", es: "Cambiá algo y analizalo de nuevo" },
    improveBody: {
      en: "Apply a fix or reorder by hand, then re-analyse. Watching the score move is the whole point.",
      es: "Aplicá un arreglo o reordená a mano, y volvé a analizar. Ver moverse el puntaje es todo el punto.",
    },
    currentBadge: { en: "You're here", es: "Estás acá" },
  },

  compare: {
    title: { en: "Compare two sets", es: "Comparar dos sets" },
    back: { en: "Back to set", es: "Volver al set" },
    pick: { en: "Compare with", es: "Comparar con" },
    pickEmpty: {
      en: "You need a second set to compare against.",
      es: "Necesitás un segundo set para comparar.",
    },
    pickPrompt: {
      en: "Pick a set to compare this one against.",
      es: "Elegí contra qué set querés comparar este.",
    },
    scoreA: { en: "This set", es: "Este set" },
    scoreB: { en: "The other one", es: "El otro" },
    harmony: { en: "Harmonic transitions", es: "Transiciones armónicas" },
    overlapTitle: { en: "Played in both", es: "Tocados en los dos" },
    overlapNone: {
      en: "Nothing repeats between these two. For a residency, that's the answer you want.",
      es: "No se repite nada entre estos dos. Para una residencia, esa es la respuesta que querés.",
    },
    overlapRatio: {
      en: "{percent}% of the shorter set repeats",
      es: "Se repite el {percent}% del set más corto",
    },
    positions: { en: "#{a} here · #{b} there", es: "#{a} acá · #{b} allá" },
    onlyA: { en: "Only in this set", es: "Solo en este set" },
    onlyB: { en: "Only in the other", es: "Solo en el otro" },
    lockedTitle: {
      en: "Comparing sets is a PRO+ feature",
      es: "Comparar sets es una función PRO+",
    },
    lockedBody: {
      en: "PRO+ puts two sets side by side: both curves on one axis, how harmonic each one runs, and which records you played in both — the question every resident ends up asking.",
      es: "PRO+ pone dos sets lado a lado: las dos curvas en un eje, qué tan armónico corre cada uno, y qué discos tocaste en los dos — la pregunta que todo residente termina haciéndose.",
    },
    lockedCta: { en: "See plans", es: "Ver planes" },
  },

  share: {
    button: { en: "Share the shape", es: "Compartir la forma" },
    copied: { en: "Link copied", es: "Link copiado" },
    hint: {
      en: "A public page with the curve and the score. Your tracklist is not on it.",
      es: "Una página pública con la curva y el puntaje. Tu tracklist no está ahí.",
    },
  },

  publicCurve: {
    eyebrow: { en: "The shape of a set", es: "La forma de un set" },
    scoreLabel: { en: "Set score", es: "Puntaje del set" },
    trackCount: { en: "{count} tracks", es: "{count} temas" },
    /**
     * Named on the page a DJ sends to other people. The reader has no idea what
     * was imported, so the hollow rings need a sentence or they're just decoration.
     */
    estimatedNote: {
      en: "{count} of {total} points are estimated from the track's position — those tracks carried no BPM or audio data. The hollow rings mark them.",
      es: "{count} de {total} puntos están estimados por la posición del tema — esos temas no traían BPM ni datos de audio. Los anillos huecos los marcan.",
    },
    privacyNote: {
      en: "The tracklist stays private — this page only shows the shape.",
      es: "El tracklist queda privado — esta página solo muestra la forma.",
    },
    cta: { en: "Map your own set", es: "Mapeá tu propio set" },
    tagline: {
      en: "EnergyCurve reads the energy curve of a DJ set and tells you where it breaks.",
      es: "EnergyCurve lee la curva de energía de un set y te dice dónde se rompe.",
    },
  },

  versions: {
    title: { en: "Order history", es: "Historial de órdenes" },
    intro: {
      en: "Every time you save a new order, the previous one is kept here. Nothing you try is lost.",
      es: "Cada vez que guardás un orden nuevo, el anterior queda acá. Nada de lo que probás se pierde.",
    },
    emptyBody: {
      en: "Nothing here yet. The first order you save will keep the one it replaced.",
      es: "Todavía no hay nada. El primer orden que guardes va a conservar al que reemplaza.",
    },
    kindImported: { en: "As imported", es: "Como se importó" },
    kindCurated: { en: "Curated", es: "Curado" },
    kindAi: { en: "AI order", es: "Orden de la IA" },
    kindPlayed: { en: "As played", es: "Como se tocó" },
    current: { en: "Current order", es: "Orden actual" },
    best: { en: "Best score", es: "Mejor puntaje" },
    noScore: { en: "not scored", es: "sin puntaje" },
    restore: { en: "Restore", es: "Restaurar" },
    restoring: { en: "Restoring…", es: "Restaurando…" },
    trackCount: { en: "{count} tracks", es: "{count} temas" },
    lockedTitle: {
      en: "Order history is a PRO feature",
      es: "El historial de órdenes es una función PRO",
    },
    lockedBody: {
      en: "We're already keeping every order you save. PRO lets you look back at them, compare what each one scored, and restore any of them.",
      es: "Ya estamos guardando cada orden que salvás. PRO te deja mirarlos, comparar cuánto puntuó cada uno y restaurar el que quieras.",
    },
    lockedCta: { en: "See plans", es: "Ver planes" },
    markPlayed: { en: "This is what I played", es: "Esto es lo que toqué" },
    markingPlayed: { en: "Saving…", es: "Guardando…" },
    compare: { en: "Compare with now", es: "Comparar con ahora" },
    comparing: { en: "Comparing…", es: "Comparando…" },
    hide: { en: "Hide", es: "Ocultar" },
    diffIdentical: {
      en: "Identical — you played exactly this order.",
      es: "Idéntico — tocaste exactamente este orden.",
    },
    diffMoved: { en: "Moved", es: "Se movieron" },
    diffSkipped: { en: "Never played", es: "No se tocaron" },
    diffAdded: { en: "Played unplanned", es: "Se tocaron sin plan" },
    diffUnchanged: {
      en: "{count} stayed in place",
      es: "{count} se quedaron en su lugar",
    },
    diffScore: { en: "Score", es: "Puntaje" },
    diffScoreUnknown: {
      en: "One of these orders was never scored, so there is nothing to compare.",
      es: "Uno de estos órdenes nunca se puntuó, así que no hay nada que comparar.",
    },
    diffCurveMissing: {
      en: "This version predates per-track energy capture, so only the score can be compared.",
      es: "Esta versión es anterior a que guardáramos la energía por tema, así que solo se puede comparar el puntaje.",
    },
    diffMovedBy: { en: "{from} → {to}", es: "{from} → {to}" },
    curveBefore: { en: "then", es: "entonces" },
    curveAfter: { en: "now", es: "ahora" },
  },

  playlistDetail: {
    back: { en: "Playlists", es: "Playlists" },
    analyzeSet: { en: "Analyze set", es: "Analizar set" },
    setSheet: { en: "Set sheet", es: "Hoja de set" },
    gigMode: { en: "Gig Mode", es: "Modo cabina" },
  },

  /**
   * The step after bringing a set in (lib/playlists/analyze-prompt.ts).
   *
   * The verb alone explains nothing, so every string here says what the
   * analysis *gives*: the curve, a score, the jumps, what to move — the same
   * three things the first-run guide promises on the dashboard, said where the
   * person actually is. Nothing here sells: analysing is free on every plan,
   * and the note says so because the screens around it now carry sales walls.
   */
  analyzeNext: {
    eyebrow: { en: "Next step", es: "Lo que sigue" },
    title: {
      en: "See your set's energy curve",
      es: "Mirá la curva de energía de tu set",
    },
    body: {
      en: "The analysis draws the curve, scores the set out of ten, and shows where the jumps are and which tracks to move. It's free and takes a few seconds.",
      es: "El análisis dibuja la curva, le pone al set un puntaje sobre diez y te muestra dónde están los saltos y qué temas conviene mover. Es gratis y tarda unos segundos.",
    },
    /** Beside the button on a set that was never analysed. Short on purpose. */
    hint: {
      en: "The curve, a score, and what to move",
      es: "La curva, un puntaje y qué mover",
    },
    moreActions: { en: "More actions", es: "Más acciones" },
  },

  /**
   * Gig Mode. Written for someone reading a phone at arm's length, in the dark,
   * with a monitor going — so the strings are short and say one thing each.
   */
  gigMode: {
    pageTitle: { en: "Gig Mode", es: "Modo cabina" },
    back: { en: "Leave Gig Mode", es: "Salir del modo cabina" },
    open: { en: "Gig Mode", es: "Modo cabina" },
    nowPlaying: { en: "Playing now", es: "Suena ahora" },
    upNext: { en: "Up next", es: "Sigue" },
    setEnd: { en: "End of set", es: "Fin del set" },
    prev: { en: "Back", es: "Atrás" },
    next: { en: "Next track", es: "Siguiente" },
    restart: { en: "Back to the top", es: "Volver al principio" },
    position: { en: "Track", es: "Tema" },
    of: { en: "of", es: "de" },
    due: { en: "Due", es: "Va a las" },
    /**
     * Pace copy. Phrased as a fact plus a consequence, never as an instruction:
     * cutting two tracks or riding a long mix is the DJ's call, and a booth screen
     * telling someone what to play is the fastest way to get itself ignored.
     */
    paceOnTime: { en: "On schedule", es: "En horario" },
    paceBehind: { en: "{gap} behind schedule", es: "{gap} atrasado" },
    paceAhead: { en: "{gap} ahead of schedule", es: "{gap} adelantado" },
    paceRoom: {
      en: "{gap} left for {count} tracks — about {each} min each",
      es: "Quedan {gap} para {count} temas — unos {each} min cada uno",
    },
    paceSlotOver: {
      en: "Your slot ended {gap} ago",
      es: "Tu slot terminó hace {gap}",
    },
    keepAwake: { en: "Keep screen on", es: "Mantener pantalla encendida" },
    keepAwakeOn: { en: "Screen stays on", es: "Pantalla siempre encendida" },
    keepAwakeUnsupported: {
      en: "This browser won't let a page hold the screen awake.",
      es: "Este navegador no permite que una página mantenga la pantalla encendida.",
    },
    offlineReady: {
      en: "Saved for offline — this set opens without signal.",
      es: "Guardado sin conexión — este set abre sin señal.",
    },
    offlineNow: {
      en: "No connection. Running from the copy saved on this device.",
      es: "Sin conexión. Funcionando con la copia guardada en este dispositivo.",
    },
    resumed: {
      en: "Picked up where you left off.",
      es: "Retomado donde lo dejaste.",
    },
    peak: { en: "Peak", es: "Pico" },
    hint: {
      en: "Tap the big button as each track ends. Your place is saved on this device, so locking the phone or losing signal doesn't lose it.",
      es: "Tocá el botón grande cuando termina cada tema. Tu posición se guarda en este dispositivo, así que bloquear el celular o perder señal no la pierde.",
    },
    emptyTitle: { en: "No tracks to play", es: "No hay temas para tocar" },
    emptyBody: {
      en: "Add tracks to this set and Gig Mode has something to walk you through.",
      es: "Agregá temas a este set y el modo cabina tiene algo para guiarte.",
    },
    lockedTitle: {
      en: "Gig Mode is a PRO+ feature",
      es: "El modo cabina es una función PRO+",
    },
    lockedBody: {
      en: "The booth view keeps your set, its curve and every transition on one screen that stays awake and works without signal.",
      es: "La vista de cabina mantiene tu set, su curva y cada transición en una pantalla que no se apaga y funciona sin señal.",
    },
    lockedCta: { en: "See plans", es: "Ver planes" },
  },

  setSheet: {
    pageTitle: { en: "Set sheet", es: "Hoja de set" },
    back: { en: "Back to set", es: "Volver al set" },
    print: { en: "Print / Save as PDF", es: "Imprimir / Guardar como PDF" },
    hint: {
      en: "One page for the booth. Print it, or save it as a PDF from the same dialog — it reads the same on paper and on a phone.",
      es: "Una página para la cabina. Imprimila, o guardala como PDF desde el mismo diálogo — se lee igual en papel que en el celular.",
    },
    tracks: { en: "tracks", es: "temas" },
    time: { en: "Time", es: "Hora" },
    track: { en: "Track", es: "Tema" },
    key: { en: "Key", es: "Tono" },
    keyEstimatedMark: { en: "estimated", es: "estimada" },
    keyEstimatedNote: {
      en: "* Key estimated from the audio, not read from your library.",
      es: "* Tonalidad estimada a partir del audio, no leída de tu librería.",
    },
    energy: { en: "Energy", es: "Energía" },
    notes: { en: "Notes", es: "Notas" },
    setNotes: { en: "Set notes", es: "Notas del set" },
    peak: { en: "Peak", es: "Pico" },
    emptyTitle: { en: "Nothing to print yet", es: "Todavía no hay nada que imprimir" },
    emptyBody: {
      en: "Add tracks to this set and the sheet builds itself.",
      es: "Agregá temas a este set y la hoja se arma sola.",
    },
    lockedTitle: {
      en: "The set sheet is a PRO feature",
      es: "La hoja de set es una función PRO",
    },
    lockedBody: {
      en: "PRO turns any set into a one-page sheet for the booth: the tracklist with BPM and key, the curve, and the clock time each track lands on.",
      es: "PRO convierte cualquier set en una hoja de una página para la cabina: el tracklist con BPM y tono, la curva, y la hora a la que cae cada tema.",
    },
    lockedCta: { en: "See plans", es: "Ver planes" },
  },

  workspace: {
    /**
     * The legend for the hollow rings. Short: the chart is the message, this is
     * just the key to it.
     */
    estimatedPoints: {
      en: "Hollow points are estimated from the track's position — those tracks carry no BPM or audio data.",
      es: "Los puntos huecos están estimados por la posición del tema — esos temas no tienen BPM ni datos de audio.",
    },
    curveEyebrow: { en: "Set energy curve", es: "Curva de energía del set" },
    curveTitle: { en: "The shape of the night", es: "La forma de la noche" },
    legendYourSet: { en: "your set", es: "tu set" },
    legendTarget: { en: "target", es: "objetivo" },
    previewUnsaved: {
      en: "Preview — unsaved order",
      es: "Vista previa — orden sin guardar",
    },
    undo: { en: "Undo", es: "Deshacer" },
    discard: { en: "Discard", es: "Descartar" },
    saveOrder: { en: "Save order", es: "Guardar orden" },
    saving: { en: "Saving…", es: "Guardando…" },
    orderSaved: { en: "Set order saved", es: "Orden del set guardado" },
    orderSaveFailed: {
      en: "Could not save order",
      es: "No se pudo guardar el orden",
    },
    statsTracks: { en: "tracks", es: "temas" },
    statsAvg: { en: "avg", es: "prom." },
    statsEnergy: { en: "energy", es: "energía" },
    minutesShort: { en: "{minutes} min", es: "{minutes} min" },
  },

  trackTable: {
    tracklist: { en: "Tracklist", es: "Tracklist" },
    energyLegendLow: { en: "low → high", es: "baja → alta" },
    energyLegend: { en: "Energy", es: "Energía" },
    columns: { en: "Columns", es: "Columnas" },
    optionalColumns: { en: "Optional columns", es: "Columnas opcionales" },
    emptyState: {
      en: "No tracks yet. Add one below, or paste a full tracklist in the import panel.",
      es: "Todavía no hay temas. Sumá uno abajo, o pegá un tracklist completo en el panel de import.",
    },
    headerEnergy: { en: "Energy", es: "Energía" },
    headerArtist: { en: "Artist", es: "Artista" },
    headerTitle: { en: "Title", es: "Título" },
    headerBpm: { en: "BPM", es: "BPM" },
    headerKey: { en: "Key", es: "Tonalidad" },
    /**
     * One Key column in the notation the DJ reads, switched from its own
     * header. Was two columns — Camelot and the raw imported string — which
     * showed the same key twice and still made an Open Key reader translate.
     */
    keyNotationAria: {
      en: "Change key notation (currently {current})",
      es: "Cambiar la notación de tonalidad (ahora {current})",
    },
    keyNotationCamelot: { en: "Camelot", es: "Camelot" },
    keyNotationOpenKey: { en: "Open Key", es: "Open Key" },
    keyNotationMusical: { en: "Musical", es: "Musical" },
    keyNotationAsImported: { en: "As imported", es: "Como se importó" },
    /** Tooltip on a cell, so the DJ can always see their own value. */
    keyAsImported: { en: "In your library: {value}", es: "En tu librería: {value}" },
    headerComment: { en: "Comment", es: "Comentario" },
    fieldArtist: { en: "Artist", es: "Artista" },
    fieldTrack: { en: "Track", es: "Tema" },
    fieldTrackPlaceholder: { en: "Track title", es: "Título del tema" },
    fieldEnergy: { en: "Energy (1–10)", es: "Energía (1–10)" },
    fieldKey: { en: "Key", es: "Tonalidad" },
    fieldGenre: { en: "Genre", es: "Género" },
    fieldComment: { en: "Comment", es: "Comentario" },
    fieldEnergyPlaceholder: { en: "Optional", es: "Opcional" },
    addTrack: { en: "Add track", es: "Agregar tema" },
    adding: { en: "Adding…", es: "Agregando…" },
    saveChanges: { en: "Save changes", es: "Guardar cambios" },
    saving: { en: "Saving…", es: "Guardando…" },
    cancel: { en: "Cancel", es: "Cancelar" },
    close: { en: "Close", es: "Cerrar" },
    confirm: { en: "Confirm", es: "Confirmar" },
    editTrack: { en: "Edit track", es: "Editar tema" },
    removeTrack: { en: "Remove track", es: "Quitar tema" },
    cancelRemove: { en: "Cancel remove", es: "Cancelar quitar" },
    dragToReorder: { en: "Drag to reorder", es: "Arrastrá para reordenar" },
    moveUp: { en: "Move up", es: "Subir" },
    moveDown: { en: "Move down", es: "Bajar" },
    /** Typing many energies at once. Free on every plan, like the single edit. */
    bulkOpen: { en: "Fill in energy", es: "Cargar energía" },
    bulkIntro: {
      en: "Type a value from 1 to 10. Enter or Tab goes to the next track. A blank one keeps the estimate.",
      es: "Escribí un valor de 1 a 10. Con Enter o Tab pasás al siguiente. Si lo dejás vacío, queda la estimación.",
    },
    bulkEstimated: { en: "estimated {value}", es: "estimado {value}" },
    bulkInputLabel: { en: "Energy of {track}", es: "Energía de {track}" },
    bulkClear: { en: "Empty the energy of {track}", es: "Vaciar la energía de {track}" },
    bulkSave: { en: "Save all", es: "Guardar todo" },
    bulkSaved: { en: "Energy saved.", es: "Energía guardada." },
    bulkInvalid: {
      en: "Nothing was saved. Use a number from 1 to 10 in: {tracks}.",
      es: "No se guardó nada. Usá un número de 1 a 10 en: {tracks}.",
    },
    bulkFailed: {
      en: "Saving failed. Some tracks may not be saved: save again.",
      es: "No se pudo guardar. Puede que algunos temas no hayan quedado: guardá de nuevo.",
    },
    energySource: {
      en: "energy source: {source}",
      es: "origen de la energía: {source}",
    },
  },

  columnLabels: {
    genre: { en: "Genre", es: "Género" },
    duration: { en: "Time", es: "Duración" },
    comment: { en: "Comment", es: "Comentario" },
  },

  importUpload: {
    eyebrow: { en: "Upload your playlist", es: "Cargá tu playlist" },
    title: {
      en: "Load your set. See its energy.",
      es: "Cargá tu set. Mirá su energía.",
    },
    // Per-method subtitles — the card hosts three entry ways (tabs).
    subtitle: {
      en: "Export from Rekordbox or Traktor and we chart the whole set — BPM, keys, genres and Mixed In Key energies included.",
      es: "Exportá desde Rekordbox o Traktor y graficamos el set completo — BPM, tonalidades, géneros y energías de Mixed In Key incluidos.",
    },
    subtitleAudio: {
      en: "Pick tracks (or a whole folder) from your computer — we read BPM, keys, genres and Mixed In Key energies from the files' tags. Your audio never leaves your machine.",
      es: "Elegí temas (o una carpeta entera) de tu computadora — leemos BPM, tonalidades, géneros y energías de Mixed In Key de los tags. Tu audio nunca sale de tu máquina.",
    },
    subtitleManual: {
      en: "Name your set, pick genre and context, and optionally paste a tracklist — the analysis engine adapts to both.",
      es: "Nombrá tu set, elegí género y contexto, y si querés pegá un tracklist — el motor de análisis se adapta a los dos.",
    },
    dropzoneMain: {
      en: "Drag your playlist here, or",
      es: "Arrastrá tu playlist acá, o",
    },
    /** Where there is nothing to drag, the same sentence without dragging. */
    tapMain: { en: "Tap to", es: "Tocá y" },
    browse: { en: "browse files", es: "elegí el archivo" },
    dropzoneHint: {
      en: "One file, straight from your DJ software",
      es: "Un archivo, directo de tu software de DJ",
    },
    /**
     * Readiness is earned by the parse, not by the extension (F1 audit, A3).
     * "Ready to import" used to appear the moment a file had a name; it now
     * appears only once the browser has read the file and found tracks in it,
     * and it says how many, because a count is the proof that something was
     * read. The three refusals name what happened and what to do, since this
     * is the first screen somebody from a search result sees of the product.
     */
    fileChecking: { en: "Reading the file…", es: "Leyendo el archivo…" },
    fileReady: { en: "Ready to import", es: "Listo para importar" },
    fileReadyCount: {
      en: "Ready to import · {count} tracks",
      es: "Listo para importar · {count} temas",
    },
    fileReadyOne: {
      en: "Ready to import · 1 track",
      es: "Listo para importar · 1 tema",
    },
    fileEmpty: {
      en: "This file has no tracks in it. Export the playlist again from your DJ software and check it isn't empty.",
      es: "Este archivo no tiene temas. Volvé a exportar la playlist desde tu software de DJ y fijate que no esté vacía.",
    },
    fileUnrecognised: {
      en: "This doesn't look like a playlist export. We read Rekordbox XML, TXT and M3U8, Traktor NML, M3U, and CSV with a title column.",
      es: "Esto no parece un export de playlist. Leemos XML, TXT y M3U8 de Rekordbox, NML de Traktor, M3U, y CSV con una columna de título.",
    },
    fileBroken: {
      en: "We couldn't read this file — it looks cut off or damaged. Export it again from your DJ software.",
      es: "No pudimos leer este archivo: parece cortado o dañado. Volvé a exportarlo desde tu software de DJ.",
    },
    readsLabel: { en: "We read for you", es: "Leemos por vos" },
    readKey: { en: "Key → Camelot", es: "Tonalidad → Camelot" },
    readGenres: { en: "Genre tags", es: "Tags de género" },
    /**
     * Was "Mixed In Key energy", which was both too narrow and the reason an
     * alpha user had to ask which tag we read: he tags with Lexicon DJ.
     */
    readEnergy: { en: "Energy tags", es: "Tags de energía" },
    readEnergyHelp: {
      en: "Which tag, and in what format",
      es: "En qué tag y con qué formato",
    },
    /** Said before the upload, not after: M3U8 carries almost nothing. */
    m3u8Heads: {
      en: "Rekordbox XML, Traktor NML, CSV and the .txt export carry all of this. An M3U8 carries only file paths and track lengths — no BPM, key, genre or energy.",
      es: "El XML de Rekordbox, el NML de Traktor, un CSV y el export .txt traen todo esto. Un M3U8 sólo trae rutas de archivo y duraciones — sin BPM, tonalidad, género ni energía.",
    },
    /** Links the format reference, which is also the CSV column spec. */
    formatsHelp: {
      en: "Which formats we read, and the CSV columns",
      es: "Qué formatos leemos, y las columnas del CSV",
    },
    setContext: { en: "Set context", es: "Contexto del set" },
    genre: { en: "Genre", es: "Género" },
    autoDetect: { en: "Auto-detect from file", es: "Auto-detectar del archivo" },
    recommended: { en: "Recommended", es: "Recomendado" },
    importing: { en: "Importing…", es: "Importando…" },
    importCta: { en: "Import playlist", es: "Importar playlist" },
    ctaHint: {
      en: "~5 seconds · nothing leaves your account",
      es: "~5 segundos · nada sale de tu cuenta",
    },
    tabDjSoftware: { en: "From DJ software", es: "Desde tu software DJ" },
    tabAudioFiles: {
      en: "From your music files",
      es: "Desde tus archivos de audio",
    },
    tabManual: { en: "Manual entry", es: "Carga manual" },
  },

  playlistHeaderEdit: {
    editAria: { en: "Edit name and description", es: "Editar nombre y descripción" },
    nameLabel: { en: "Set name", es: "Nombre del set" },
    descriptionLabel: {
      en: "Description (optional)",
      es: "Descripción (opcional)",
    },
    descriptionPlaceholder: {
      en: "Notes about this set — venue, vibe, what you're going for…",
      es: "Notas sobre este set — el lugar, la vibra, lo que buscás…",
    },
    venueLabel: { en: "Venue", es: "Club" },
    venuePlaceholder: { en: "Club X", es: "Club X" },
    /**
     * Says what it's for and what it costs, because a blank field with no
     * explanation gets left blank — and left blank, residency mode never fires.
     */
    venueHint: {
      en: "Fill this in and sets you mark as played here won't be suggested back to you next time. Leave it blank and nothing changes.",
      es: "Si lo completás, los sets que marques como tocados acá no te van a volver a ser sugeridos la próxima fecha. Si lo dejás vacío, no cambia nada.",
    },
    slotLabel: { en: "Your slot (optional)", es: "Tu horario (opcional)" },
    slotStartLabel: { en: "From", es: "Desde" },
    slotEndLabel: { en: "To", es: "Hasta" },
    slotHint: {
      en: "Venue time, no timezone. Sets that cross midnight are fine — 23:00 to 02:00 reads as three hours.",
      es: "Hora del venue, sin zona horaria. Los sets que cruzan medianoche funcionan igual — 23:00 a 02:00 se leen como tres horas.",
    },
    shapeLabel: { en: "Target curve", es: "Curva objetivo" },
    shapeDerived: {
      en: "Automatic — from genre and set context",
      es: "Automática — según género y contexto del set",
    },
    shapeHint: {
      en: "Pick a shape when the set isn't an ordinary climb. Your analysis is then scored against what you said you're playing.",
      es: "Elegí una forma cuando el set no es una subida común. El análisis se mide contra lo que dijiste que vas a tocar.",
    },
    save: { en: "Save", es: "Guardar" },
    saving: { en: "Saving…", es: "Guardando…" },
    cancel: { en: "Cancel", es: "Cancelar" },
  },

  transitions: {
    title: { en: "The mixes", es: "Las mezclas" },
    subtitle: {
      en: "Every transition, judged on key and on how big the energy step is for this genre.",
      es: "Cada transición, juzgada por tonalidad y por qué tan grande es el salto de energía para este género.",
    },
    allGood: {
      en: "Every mix in this set works. Nothing to flag.",
      es: "Todas las mezclas de este set funcionan. Nada que señalar.",
    },
    rough: { en: "Rough", es: "Áspera" },
    workable: { en: "Workable", es: "Pasable" },
    tierClash: { en: "keys clash", es: "las tonalidades chocan" },
    /**
     * Split by direction: the same two-hour jump lifts a room going clockwise
     * and releases it going the other way. One label for both was the product
     * calling a drop a boost.
     */
    tierBoost: { en: "energy-boost jump", es: "salto de energía hacia arriba" },
    tierDrop: { en: "energy-drop jump", es: "salto de energía hacia abajo" },
    /**
     * The transition table's own names for the move (section 2.2 of the
     * reference file an alpha user sent). Shown instead of the generic
     * boost/drop wording when the table names the move, because "+3 semitones
     * up" and "parallel major" are different advice and the DJ can act on the
     * difference. Left untranslated where the notation is the notation:
     * "Energy Boost ++" reads the same in both languages, and it is what his
     * own file says.
     */
    levelBoost1: { en: "Energy Boost +", es: "Energy Boost +" },
    levelBoost2: { en: "Energy Boost ++", es: "Energy Boost ++" },
    levelBoost3: { en: "Energy Boost +++", es: "Energy Boost +++" },
    levelDrop1: { en: "Energy Drop -", es: "Energy Drop -" },
    levelDrop2: { en: "Energy Drop --", es: "Energy Drop --" },
    levelDrop3: { en: "Energy Drop ---", es: "Energy Drop ---" },
    levelMood: { en: "Mood change", es: "Cambio de mood" },
    /** The parenthesised option of a level — his table's second choice. */
    levelSecondary: { en: "second choice", es: "segunda opción" },
    /**
     * The ±7% crossfade margin (section 2.3). Its own flag, not a verdict:
     * a mix can be harmonically perfect and still be untouchable at that tempo
     * distance, and saying so is more use than folding it into "rough".
     */
    tempo: { en: "Tempo", es: "Tempo" },
    tempoGap: {
      en: "BPM gap of {gap} (margin ±7%)",
      es: "diferencia de BPM de {gap} (margen ±7%)",
    },
    tempoHalf: { en: "at half time", es: "a mitad de tiempo" },
    tempoDouble: { en: "at double time", es: "a doble tiempo" },
    /**
     * Requested by the alpha user who sent the wheel palette, and scoped to
     * this view on purpose: a sortable table would line the colours up and
     * imply a harmonically optimal set. Off by default — a colour that carries
     * meaning should be something you asked for.
     */
    colorKeys: { en: "Colour the keys", es: "Colorear las tonalidades" },
    tierUnknown: { en: "no key on one side", es: "falta la tonalidad de un lado" },
    bigStep: { en: "step of {delta}", es: "salto de {delta}" },
    suggestion: {
      en: "#{position} would fit better here",
      es: "El #{position} encajaría mejor acá",
    },
    lockedTitle: {
      en: "Per-transition advice is a PRO+ feature",
      es: "El detalle por transición es una función PRO+",
    },
    lockedBody: {
      en: "PRO+ judges every mix in the set on its own — the key relationship and whether the energy step is one your genre tolerates — and names a track you already have that would sit better.",
      es: "PRO+ juzga cada mezcla del set por separado — la relación de tonalidades y si el salto de energía es de los que tu género tolera — y te dice qué tema que ya tenés encajaría mejor.",
    },
    lockedCta: { en: "See plans", es: "Ver planes" },
  },

  manualCreate: {
    name: { en: "Set name", es: "Nombre del set" },
    namePlaceholder: { en: "Friday warm-up", es: "Warm-up del viernes" },
    pasteTitle: {
      en: "Paste a tracklist (optional)",
      es: "Pegá un tracklist (opcional)",
    },
    pasteHint: {
      en: 'One track per line. Numbering prefixes and a trailing "(128 bpm)" are picked up automatically. Leave it empty to start from scratch and add tracks later.',
      es: 'Un track por línea. Los prefijos numerados y un "(128 bpm)" al final se detectan solos. Dejalo vacío para arrancar de cero y sumar tracks después.',
    },
    createCta: { en: "Create playlist", es: "Crear playlist" },
    createWithTracksCta: {
      en: "Create playlist · {count} tracks",
      es: "Crear playlist · {count} temas",
    },
    creating: { en: "Creating…", es: "Creando…" },
  },

  curveTemplates: {
    saveButton: { en: "Save this shape", es: "Guardar esta forma" },
    saving: { en: "Saving…", es: "Guardando…" },
    namePlaceholder: { en: "Name this shape", es: "Nombrá esta forma" },
    save: { en: "Save", es: "Guardar" },
    cancel: { en: "Cancel", es: "Cancelar" },
    saved: { en: "Saved", es: "Guardada" },
    hint: {
      en: "Turns this set's curve into a target you can aim other sets at.",
      es: "Convierte la curva de este set en un objetivo al que apuntar otros sets.",
    },
    yours: { en: "Your shapes", es: "Tus formas" },
    builtIn: { en: "Built-in", es: "Predefinidas" },
    lockedHint: {
      en: "Saving your own shapes is a PRO+ feature.",
      es: "Guardar tus propias formas es una función PRO+.",
    },
  },

  audioImport: {
    analyzeTitle: {
      en: "Read the real BPM from the audio",
      es: "Leer el BPM real del audio",
    },
    analyzeBody: {
      en: "{count} of these tracks carry no BPM tag, so their energy is being estimated from position alone. Reading the audio fills in the BPM, and the energy is then estimated from it. A couple of seconds per track, on your machine. Nothing is uploaded.",
      es: "{count} de estos temas no traen BPM en los tags, así que su energía se está estimando sólo por la posición. Leer el audio completa el BPM, y con él se estima la energía. Un par de segundos por tema, en tu máquina. No se sube nada.",
    },
    analyzeCta: { en: "Analyse {count} tracks", es: "Analizar {count} temas" },
    /**
     * Shown when every file already has a BPM tag, where the original pitch —
     * "your energy is being guessed" — would be false. What tags never carry is the
     * spectral side, so that's what this offers.
     */
    analyzeFeaturesBody: {
      en: "These tracks all carry a BPM tag, so there is nothing to fill in. Reading {count} of them only saves sound data for a future model: your curve and score do not change today. Nothing is uploaded.",
      es: "Estos temas ya traen BPM, así que no hay nada que completar. Leer {count} sólo guarda datos del sonido para un modelo futuro: hoy tu curva y tu score no cambian. No se sube nada.",
    },
    analyzeAllCta: {
      en: "Measure all {count}",
      es: "Medir los {count}",
    },
    analyzeProgress: { en: "{done} of {total}", es: "{done} de {total}" },
    analyzeCancel: { en: "Stop", es: "Frenar" },
    analyzeDone: {
      en: "{ok} of {total} measured. A BPM your tags already had stays as it is.",
      es: "{ok} de {total} medidos. El BPM que ya traían los tags queda como está.",
    },
    analyzeFailed: {
      en: "{count} had no detectable beat — ambient or beatless material.",
      es: "{count} no tenían pulso detectable — material ambient o sin beat.",
    },
    analyzeLockedBody: {
      en: "PRO reads the real BPM out of files that carry no tags — the wav, flac and aiff that today get their energy guessed from position alone.",
      es: "PRO lee el BPM real de los archivos que no traen tags — los wav, flac y aiff a los que hoy se les adivina la energía solo por la posición.",
    },
    analyzeLockedCta: { en: "See plans", es: "Ver planes" },
    dropzoneMain: {
      en: "Drag your tracks here, or",
      es: "Arrastrá tus temas acá, o",
    },
    tapMain: { en: "Tap to", es: "Tocá y" },
    browse: { en: "choose files", es: "elegí los archivos" },
    chooseFolder: { en: "Choose a folder", es: "Elegir una carpeta" },
    dropzoneHint: {
      en: "MP3, M4A, FLAC, WAV… — we read the tags, your audio never leaves your computer",
      es: "MP3, M4A, FLAC, WAV… — leemos los tags, tu audio nunca sale de tu computadora",
    },
    readingProgress: {
      en: "Reading tags… {done}/{total}",
      es: "Leyendo tags… {done}/{total}",
    },
    filteredNote: {
      en: "Kept {kept} of {total} files (audio only)",
      es: "Quedaron {kept} de {total} archivos (solo audio)",
    },
    truncatedNote: {
      en: "Keeping the first {max} files",
      es: "Tomamos los primeros {max} archivos",
    },
    unreadableNote: {
      en: "{count} file(s) couldn't be read — using their filenames",
      es: "{count} archivo(s) no se pudieron leer — usamos sus nombres",
    },
    zeroReadable: {
      en: "No audio files found in that selection. We read MP3, M4A, AAC, FLAC, WAV, AIFF, OGG and Opus.",
      es: "No encontramos archivos de audio en esa selección. Leemos MP3, M4A, AAC, FLAC, WAV, AIFF, OGG y Opus.",
    },
    missingTagsNote: {
      en: "{noBpm} of {total} tracks missing BPM · {noKey} missing key — analysis quality depends on your tags",
      es: "{noBpm} de {total} temas sin BPM · {noKey} sin tonalidad — la calidad del análisis depende de tus tags",
    },
    fromFilename: { en: "from filename", es: "del nombre de archivo" },
    excludeAria: {
      en: "Include {name} in the import",
      es: "Incluir {name} en el import",
    },
    nameLabel: { en: "Set name", es: "Nombre del set" },
    namePlaceholder: {
      en: "Friday warm-up",
      es: "Warm-up del viernes",
    },
    clearSelection: { en: "Start over", es: "Empezar de nuevo" },
    createCta: {
      en: "Create set with {count} tracks",
      es: "Crear set con {count} temas",
    },
    creating: { en: "Creating…", es: "Creando…" },
  },

  tracklistImport: {
    title: { en: "Paste a tracklist", es: "Pegá un tracklist" },
    description: {
      en: 'One track per line. Numbering prefixes and a trailing "(128 bpm)" are picked up automatically. Flip the format if the preview looks swapped.',
      es: 'Un track por línea. Los prefijos numerados y un "(128 bpm)" al final se detectan solos. Cambiá el formato si la vista previa se ve invertida.',
    },
    lineFormat: { en: "Line format", es: "Formato de línea" },
    formatArtistTrack: { en: "Artist – Track", es: "Artista – Tema" },
    formatTrackArtist: { en: "Track – Artist", es: "Tema – Artista" },
    tracklist: { en: "Tracklist", es: "Tracklist" },
    preview: {
      en: "Preview — {count} track(s)",
      es: "Vista previa — {count} tema(s)",
    },
    skippedSuffix: {
      en: ", {count} skipped line(s)",
      es: ", {count} línea(s) salteada(s)",
    },
    andMore: { en: "…and {count} more", es: "…y {count} más" },
    lineError: {
      en: "Line {line}: no “Artist – Track” separator found — it will be skipped.",
      es: "Línea {line}: no se encontró el separador “Artista – Tema” — se va a saltear.",
    },
    replacesWarning: {
      en: "Importing replaces the {count} track(s) currently in this playlist.",
      es: "Importar reemplaza los {count} tema(s) que tiene esta playlist ahora.",
    },
    importing: { en: "Importing…", es: "Importando…" },
    importCta: {
      en: "Import {count} track(s)",
      es: "Importar {count} tema(s)",
    },
  },

  exportMenu: {
    export: { en: "Export…", es: "Exportar…" },
    djSoftware: { en: "DJ software", es: "Software de DJ" },
    forRekordbox: { en: "For Rekordbox", es: "Para Rekordbox" },
    forTraktor: { en: "For Traktor", es: "Para Traktor" },
    forMusicApps: { en: "For music apps", es: "Para apps de música" },
    forSerato: { en: "For Serato", es: "Para Serato" },
    soon: { en: "soon", es: "pronto" },
    plain: { en: "Plain", es: "Plano" },
    csvFile: { en: "CSV file", es: "Archivo CSV" },
    textFile: { en: "Text file", es: "Archivo de texto" },
    defaultTag: { en: "default", es: "por defecto" },
    recommendedTag: { en: "recommended", es: "recomendado" },
    /** Shown when the playlist came from local audio files. */
    filesWarningTitle: {
      en: "Rekordbox and Traktor won't find these tracks",
      es: "Rekordbox y Traktor no van a encontrar estos temas",
    },
    filesWarningBody: {
      en: "This playlist came from files on your computer, so we only know their names — not where they live. Those two formats will open with every track missing. Use M3U8 and save it in the same folder as your music.",
      es: "Esta playlist salió de archivos de tu computadora, así que sólo conocemos sus nombres — no dónde están. Esos dos formatos van a abrir con todos los temas en missing. Usá M3U8 y guardalo en la misma carpeta que tu música.",
    },
    /** Hover/aria label on the affected rows; the block above explains why. */
    willBeMissing: {
      en: "Tracks will show as missing in this format",
      es: "Los temas van a aparecer como missing en este formato",
    },
    /**
     * Shown when we still hold the library entries this playlist was imported
     * from, so the native export can hand them back untouched. Said out loud
     * because the previous behaviour cost people hotcues, and someone who has
     * been burned once needs to see that it changed.
     */
    preservedTitle: {
      en: "Your track data comes back untouched",
      es: "Tus datos de los temas vuelven intactos",
    },
    preservedBody: {
      en: "Only the order changes. Hotcues, cue points, comments, ratings, album and label tags and the analysis are written back exactly as they came out of your library.",
      es: "Sólo cambia el orden. Hotcues, cue points, comentarios, ratings, tags de álbum y sello y el análisis se escriben tal como salieron de tu librería.",
    },
    /**
     * Said when we hold no source entry for a playlist that came from DJ
     * software — every set imported before preservation shipped. The export
     * still works; it just carries the fields we model instead of the DJ's own
     * bytes, which in Traktor looks like the metadata went missing.
     */
    staleImportTitle: {
      en: "This set was imported before we started preserving your track data",
      es: "Este set se importó antes de que empezáramos a preservar tus datos",
    },
    staleImportBody: {
      en: "So this export rebuilds each track from what we store, and your hotcues, comments and album tags won't be in it. Import the same file again and they will be — nothing else about the set changes.",
      es: "Así que este export reconstruye cada tema con lo que guardamos, y tus hotcues, comentarios y tags de álbum no van a estar. Importá el mismo archivo de nuevo y sí van a estar — no cambia nada más del set.",
    },
    /** Partial: some tracks preserved, some added by hand afterwards. */
    partialPreservedBody: {
      en: "{preserved} of {total} tracks come back untouched. The rest were added by hand, so we rebuild those from what we store.",
      es: "{preserved} de {total} temas vuelven intactos. El resto se agregaron a mano, así que esos los reconstruimos con lo que guardamos.",
    },
    /** The one write into the DJ's library we offer, and never by default. */
    writeEnergyLabel: {
      en: "Also write energy into the comment tag",
      es: "Escribir también la energía en el tag de comentario",
    },
    writeEnergyHint: {
      en: "Off by default — this changes a tag in your library. With it on, an existing \"Energy N\" is updated in place and any other comment text is kept.",
      es: "Apagado por defecto — esto cambia un tag en tu librería. Si lo activás, un \"Energy N\" existente se actualiza en el lugar y el resto del comentario se conserva.",
    },
  },

  /**
   * Shown once, right after an import: what came through, what didn't, and
   * whether the file format could have carried it.
   *
   * Exists because an alpha user imported an M3U8, got no BPM, key, genre or
   * duration, and reasonably concluded the reader was broken. Extended M3U
   * carries a path and a duration and nothing else — the product knew that and
   * said nothing, which is the actual defect.
   */
  // IMP.1 — shown instead of an empty set while an import's tracks are still
  // being written. Anchored at importSummary, not at the end of the table, so a
  // parallel branch adding copy elsewhere does not collide here.
  importArriving: {
    title: { en: "Still bringing your tracks in", es: "Todavía estamos trayendo tus temas" },
    body: {
      en: "The set exists and its tracks are on their way. This page updates on its own in a moment.",
      es: "El set ya existe y los temas están llegando. Esta página se actualiza sola en un momento.",
    },
  },

  importSummary: {
    title: { en: "What we read from your file", es: "Qué leímos de tu archivo" },
    tracks: { en: "{count} tracks", es: "{count} temas" },
    ofTracks: { en: "{count} of {total}", es: "{count} de {total}" },
    all: { en: "all {total}", es: "las {total}" },
    none: { en: "none", es: "ninguno" },
    bpm: { en: "BPM", es: "BPM" },
    key: { en: "Key", es: "Tonalidad" },
    genre: { en: "Genre", es: "Género" },
    energy: { en: "Energy", es: "Energía" },
    duration: { en: "Length", es: "Duración" },
    /** Said instead of a count when the format can't express the field at all. */
    unsupported: {
      en: "not in this format",
      es: "no existe en este formato",
    },
    m3u8Note: {
      en: "An M3U8 only carries file paths and track lengths — there is no BPM, key, genre or energy in the format itself, so there was nothing for us to read. To bring those across, export the same playlist as Rekordbox XML or Traktor NML, or import the audio files directly.",
      es: "Un M3U8 sólo lleva rutas de archivo y duraciones — el formato no tiene BPM, tonalidad, género ni energía, así que no había nada que leer. Para traer todo eso, exportá la misma playlist como XML de Rekordbox o NML de Traktor, o importá los archivos de audio directamente.",
    },
    energyFrom: {
      en: "Energy read from the {field} tag.",
      es: "La energía se leyó del tag {field}.",
    },
    energyFromMixed: {
      en: "Energy read from more than one tag: {fields}.",
      es: "La energía se leyó de más de un tag: {fields}.",
    },
    /**
     * Informative, not an alert: no energy in the tags is how most libraries
     * look, and the set is analysed either way.
     */
    noEnergyTitle: {
      en: "Your tags carry no energy, and that is not an error",
      es: "Tus tags no traen energía, y no es un error",
    },
    noEnergyUsed: {
      en: "What we used in this set instead:",
      es: "Qué usamos en este set en su lugar:",
    },
    /** Said to someone who has seen the full note before. */
    noEnergyShort: {
      en: "No energy in these tags either, and that is fine. Used:",
      es: "Estos tags tampoco traen energía, y está bien. Usamos:",
    },
    usedBpm: { en: "BPM in {count}", es: "BPM en {count}" },
    usedPosition: {
      en: "position in the set in {count} (no BPM)",
      es: "la posición en el set en {count} (sin BPM)",
    },
    addEnergyCta: {
      en: "Add your energy in the table",
      es: "Cargar tu energía en la tabla",
    },
    energyDocsLink: {
      en: "Where to put your energy values",
      es: "Dónde poner la energía",
    },
    dismiss: { en: "Got it", es: "Entendido" },
  },

  /**
   * The account page, and the in-app way to reach us.
   *
   * Added after an alpha user reported having to LOG OUT to send feedback —
   * the contact form lived only on the landing page. Making a bug report cost
   * a logout is a good way to stop receiving bug reports, and reports are the
   * only thing we actually want from people during an alpha.
   */
  account: {
    navLabel: { en: "Account", es: "Cuenta" },
    title: { en: "Your account", es: "Tu cuenta" },
    subtitle: {
      en: "Your details, your plan, and a direct line to us.",
      es: "Tus datos, tu plan, y una línea directa con nosotros.",
    },
    detailsHeading: { en: "Details", es: "Datos" },
    nameLabel: { en: "Name", es: "Nombre" },
    emailLabel: { en: "Email", es: "Email" },
    // Rectification (Art. 16). Name only — see app/(en)/dashboard/account/actions.ts
    // for why the email is not editable here.
    nameEditHeading: { en: "Change your name", es: "Cambiá tu nombre" },
    nameEditHint: {
      en: "This is the name on your account. Leave both fields empty to remove it.",
      es: "Es el nombre de tu cuenta. Dejá los dos campos vacíos para sacarlo.",
    },
    firstNameLabel: { en: "First name", es: "Nombre" },
    lastNameLabel: { en: "Last name", es: "Apellido" },
    nameSave: { en: "Save", es: "Guardar" },
    nameSaving: { en: "Saving…", es: "Guardando…" },
    nameSaved: { en: "Name updated.", es: "Nombre actualizado." },
    nameInvalid: {
      en: "A name can be at most 80 characters per field.",
      es: "Cada campo del nombre puede tener como máximo 80 caracteres.",
    },
    nameFailed: {
      en: "We couldn't save that. Try again in a moment.",
      es: "No pudimos guardarlo. Probá de nuevo en un momento.",
    },
    nameRateLimited: {
      en: "Too many changes in a row. Try again later.",
      es: "Demasiados cambios seguidos. Probá más tarde.",
    },
    // The email is deliberately not editable. Saying why, where someone looks
    // for the control, beats letting them conclude it was forgotten.
    emailChangeNote: {
      en: "To change your email, write to us — it is also your login, and sets shared with you are matched by address.",
      es: "Para cambiar tu email, escribinos — también es tu usuario, y los sets compartidos con vos se asocian por dirección.",
    },
    languageLabel: { en: "Language", es: "Idioma" },
    keyNotationLabel: { en: "Key notation", es: "Notación de tonalidad" },
    keyNotationHint: {
      en: "Switched from the Key column header on any tracklist.",
      es: "Se cambia desde el encabezado de la columna Tonalidad en cualquier tracklist.",
    },
    planHeading: { en: "Plan", es: "Plan" },
    contactHeading: { en: "Talk to us", es: "Escribinos" },
    contactBody: {
      en: "Bugs, missing formats, a tag we don't read, an idea — all of it is useful, and none of it needs to be polished. EnergyCurve is in alpha and this is how it gets better.",
      es: "Bugs, formatos que faltan, un tag que no leemos, una idea — todo sirve, y nada tiene que venir prolijo. EnergyCurve está en alfa y así es como mejora.",
    },
    dataHeading: { en: "Your data", es: "Tus datos" },
    dataBody: {
      en: "Everything we hold about your account, as one JSON file: your sets and their tracks, your saved orders and analyses, your own shapes and labels, and your plan. The file also names what is held by Stripe, WorkOS and PostHog rather than by us, so you know where the rest is.",
      es: "Todo lo que tenemos de tu cuenta, en un solo archivo JSON: tus sets y sus temas, los órdenes y análisis que guardaste, tus formas y etiquetas propias, y tu plan. El archivo además dice qué guardan Stripe, WorkOS y PostHog en vez de nosotros, así sabés dónde está el resto.",
    },
    dataDownload: { en: "Download my data", es: "Descargar mis datos" },
    dataAudioNote: {
      en: "Your audio files are not in it because they never leave your device — only what your tags say about them does.",
      es: "Tus archivos de audio no están porque nunca salen de tu dispositivo — solo viaja lo que dicen sus tags.",
    },

    // The rights that are not a button (Arts. 16 for the email, 18 and 21).
    // Worded to send people away from the form when what they want is one
    // click: filing a request to turn off analytics and then waiting a month
    // for it would be a worse outcome than not offering the form at all.
    rightsHeading: { en: "Other requests about your data", es: "Otros pedidos sobre tus datos" },
    rightsBody: {
      en: "Some things aren't a switch. Ask here and it goes on the record with a deadline — we answer within 30 days, and you'll see the request and its due date on this page until we do.",
      es: "Hay cosas que no son un interruptor. Pedilas acá y quedan registradas con un plazo — contestamos dentro de 30 días, y vas a ver el pedido y su fecha límite en esta página hasta que lo hagamos.",
    },
    rightsAlreadySelfServe: {
      en: "Two of these you can do yourself, right now, and neither needs a request: change your name in the field above, and turn analytics off on the Cookie Policy page. Both take effect immediately.",
      es: "Dos de estas cosas las podés hacer vos, ahora, y ninguna necesita un pedido: cambiar tu nombre en el campo de arriba, y apagar la analítica en la página de Política de Cookies. Las dos tienen efecto inmediato.",
    },
    rightsKindLabel: { en: "What do you need?", es: "¿Qué necesitás?" },
    rightsKindRectifyEmail: {
      en: "Change the email on my account",
      es: "Cambiar el email de mi cuenta",
    },
    rightsKindObject: {
      en: "Object to a use of my data",
      es: "Oponerme a un uso de mis datos",
    },
    rightsKindRestrict: {
      en: "Restrict how my data is used",
      es: "Limitar el uso de mis datos",
    },
    rightsKindOther: { en: "Something else", es: "Otra cosa" },
    // Each option says what it actually means here, because "restriction of
    // processing" is a phrase from a regulation and not from anyone's life.
    rightsKindHintRectifyEmail: {
      en: "Your email is also your login, and sets shared with you are matched by address — so changing it is a couple of steps on our side rather than a save button. Tell us the new address and we'll confirm before switching anything.",
      es: "Tu email también es tu usuario, y los sets compartidos con vos se asocian por dirección — así que cambiarlo son un par de pasos de nuestro lado y no un botón de guardar. Decinos la dirección nueva y te confirmamos antes de cambiar nada.",
    },
    rightsKindHintObject: {
      en: "For a use you don't agree with. Analytics is already a switch on the Cookie Policy page; this is for anything else.",
      es: "Para un uso con el que no estás de acuerdo. La analítica ya es un interruptor en la página de Política de Cookies; esto es para cualquier otra cosa.",
    },
    rightsKindHintRestrict: {
      en: "We keep your data but stop using it while something is being sorted out — for example if you think something we hold about you is wrong and we're checking.",
      es: "Guardamos tus datos pero dejamos de usarlos mientras se resuelve algo — por ejemplo si creés que algo que tenemos sobre vos está mal y lo estamos verificando.",
    },
    rightsDetailsLabel: { en: "Anything we should know", es: "Algo que tengamos que saber" },
    rightsDetailsHint: {
      en: "Optional, and short is fine. You don't need to explain yourself or cite anything.",
      es: "Opcional, y breve está bien. No hace falta que te justifiques ni que cites nada.",
    },
    rightsSubmit: { en: "File the request", es: "Registrar el pedido" },
    rightsSubmitting: { en: "Filing…", es: "Registrando…" },
    rightsFiled: {
      en: "Filed. We'll answer at your account address within 30 days.",
      es: "Registrado. Te contestamos a la dirección de tu cuenta dentro de 30 días.",
    },
    rightsInvalid: {
      en: "Pick what you need, and keep any note under 2,000 characters.",
      es: "Elegí qué necesitás, y dejá la nota en menos de 2.000 caracteres.",
    },
    rightsFailed: {
      en: "We couldn't file that. Try again in a moment, or write to us — either way the deadline is the same.",
      es: "No pudimos registrarlo. Probá de nuevo en un momento, o escribinos — de cualquier forma el plazo es el mismo.",
    },
    rightsTooMany: {
      en: "You already have open requests waiting on us. We'll answer those first — reply to our email if there's more to add.",
      es: "Ya tenés pedidos abiertos esperando respuesta nuestra. Vamos a contestar esos primero — si hay algo más que agregar, respondé nuestro mail.",
    },
    rightsOpenHeading: { en: "Waiting on us", es: "Esperando respuesta nuestra" },
    // The deadline is shown to the person who filed the request, not just kept
    // on our side. A clock only we can see is a clock we can quietly miss.
    rightsDueOn: { en: "Answer due {date}", es: "Respuesta antes del {date}" },
    rightsResolvedOn: { en: "Answered {date}", es: "Contestado el {date}" },
    rightsRefusedOn: { en: "Declined {date}", es: "Rechazado el {date}" },
    rightsFallback: {
      en: "You can also write to hello@energycurve.app. The 30-day deadline is the same either way — filing it here just means neither of us has to remember.",
      es: "También podés escribir a hello@energycurve.app. El plazo de 30 días es el mismo de las dos formas — registrarlo acá sólo significa que ninguno de los dos tiene que acordarse.",
    },

    // Erasure (Art. 17), self-serve, with thirty days of grace.
    //
    // The copy's job here is narrower than usual: tell somebody exactly what
    // they are about to lose, BEFORE they can confirm it. Everything below is
    // written to be read by a person who has already decided — so it does not
    // argue, and it does not hide the two things they might not have thought of
    // (the subscription, and that the audio files were never ours to delete).
    deleteHeading: { en: "Delete your account", es: "Borrar tu cuenta" },
    deleteBody: {
      en: "This deletes your account and everything in it: your sets, their tracks, your saved orders, your analyses and versions, your own shapes and labels, and the collaborations you started.",
      es: "Esto borra tu cuenta y todo lo que tiene adentro: tus sets, sus temas, los órdenes que guardaste, tus análisis y versiones, tus formas y etiquetas propias, y las colaboraciones que abriste.",
    },
    deleteGrace: {
      en: "It happens 30 days from when you ask, not immediately — and you can undo it from this page at any point in those 30 days. Your account keeps working normally in the meantime.",
      es: "Pasa 30 días después de que lo pidas, no en el momento — y lo podés deshacer desde esta página en cualquier momento de esos 30 días. Mientras tanto tu cuenta funciona normal.",
    },
    // Said before they confirm, because it is the thing most likely to be a
    // surprise afterwards — and a surprise about money afterwards is a
    // chargeback.
    deletePlanWarning: {
      en: "Your subscription stops renewing as soon as you ask, and your plan stays active until {date}. There is no refund for the unused part. If all you want is to stop paying, use Manage subscription above instead — that keeps your account and your sets.",
      es: "Tu suscripción deja de renovarse en cuanto lo pedís, y tu plan sigue activo hasta el {date}. No hay reembolso por la parte no usada. Si lo único que querés es dejar de pagar, usá Gestionar suscripción más arriba — eso te deja la cuenta y los sets.",
    },
    deleteExportFirst: {
      en: "Download your data first if you want to keep it. Once the 30 days are up there is nothing left to download.",
      es: "Descargá tus datos primero si los querés conservar. Pasados los 30 días no queda nada que descargar.",
    },
    // The one thing this deletion does not do, said here rather than left to be
    // inferred: it is also the product's best privacy property.
    deleteAudioNote: {
      en: "Your audio files are untouched — they were never on our servers. What goes is what your tags said about them.",
      es: "Tus archivos de audio quedan intactos — nunca estuvieron en nuestros servidores. Lo que se va es lo que decían sus tags.",
    },
    deleteConfirmLabel: {
      en: "Type your email address to confirm",
      es: "Escribí tu dirección de email para confirmar",
    },
    deleteConfirmHint: {
      en: "Typed out, not a checkbox. The friction is on purpose — this is the only thing on this page you cannot get back after 30 days.",
      es: "Escrito, no un tilde. La fricción es a propósito — es lo único de esta página que no se recupera pasados los 30 días.",
    },
    deleteSubmit: { en: "Schedule deletion", es: "Programar el borrado" },
    deleteSubmitting: { en: "Scheduling…", es: "Programando…" },
    deleteMismatch: {
      en: "That is not the email on this account, so nothing was scheduled.",
      es: "Ese no es el email de esta cuenta, así que no se programó nada.",
    },
    deleteFailed: {
      en: "We couldn't schedule that. Nothing was deleted. Try again, or write to us.",
      es: "No pudimos programarlo. No se borró nada. Probá de nuevo, o escribinos.",
    },
    deleteRateLimited: {
      en: "Too many attempts. Try again in a while — nothing was deleted.",
      es: "Demasiados intentos. Probá más tarde — no se borró nada.",
    },
    deleteScheduled: {
      en: "Scheduled. Your account and everything in it will be deleted on {date}. We sent a confirmation to your email — if this wasn't you, come back here and undo it.",
      es: "Programado. Tu cuenta y todo lo que tiene se van a borrar el {date}. Te mandamos una confirmación por mail — si no fuiste vos, volvé acá y deshacelo.",
    },
    deletePendingHeading: {
      en: "Deletion scheduled",
      es: "Borrado programado",
    },
    deletePendingBody: {
      en: "Your account will be deleted on {date}. Until then everything works normally and you can still download your data.",
      es: "Tu cuenta se va a borrar el {date}. Hasta entonces todo funciona normal y todavía podés descargar tus datos.",
    },
    deleteCancel: { en: "Keep my account", es: "Quedarme con mi cuenta" },
    deleteCancelling: { en: "Cancelling…", es: "Cancelando…" },
    deleteCancelled: {
      en: "Cancelled. Nothing was deleted, and your subscription goes back to renewing as before.",
      es: "Cancelado. No se borró nada, y tu suscripción vuelve a renovarse como antes.",
    },
    deleteCancelFailed: {
      en: "We couldn't cancel it. Try again, or write to us — your account is not deleted yet either way.",
      es: "No pudimos cancelarlo. Probá de nuevo, o escribinos — de cualquier forma tu cuenta todavía no está borrada.",
    },
    // Shown when the deletion was scheduled but stopping the renewal failed.
    // Better to say it than to let somebody discover a charge they thought they
    // had stopped.
    deleteSubscriptionWarning: {
      en: "One thing went wrong: we could not stop your subscription from renewing. Open Manage subscription and cancel it there, or write to us and we will.",
      es: "Una cosa falló: no pudimos detener la renovación de tu suscripción. Abrí Gestionar suscripción y cancelala ahí, o escribinos y lo hacemos nosotros.",
    },
  },

  deleteButton: {
    deleteAria: { en: "Delete {name}", es: "Eliminar {name}" },
    deleting: { en: "Deleting…", es: "Eliminando…" },
    confirmDelete: { en: "Confirm delete", es: "Confirmar eliminación" },
    cancel: { en: "Cancel", es: "Cancelar" },
  },

  /**
   * The signed-in account, shown under the mobile top bar (lote 16/12). On a
   * phone and in the installed PWA the sidebar is a closed drawer, so the
   * email used to be one tap away — and somebody with two accounts had to
   * open the menu to know which one they were in. Anchored here, after
   * deleteButton, so it does not collide with the blocks other branches add.
   */
  sessionEmail: {
    signedInAs: { en: "Signed in as", es: "Sesión iniciada como" },
  },

  genreNote: {
    detected: { en: "Main genre detected", es: "Género principal detectado" },
  },

  /** Messages returned by server actions (toasts / inline). */
  actions: {
    lookupUnavailable: {
      en: "Looking tracks up by name isn't available right now.",
      es: "Buscar temas por nombre no está disponible ahora.",
    },
    turnHeld: {
      en: "The other DJ has the set open right now. You'll be able to edit when they hand it back.",
      es: "El otro DJ tiene el set abierto ahora. Vas a poder editar cuando lo devuelva.",
    },
    turnLost: {
      en: "Your turn ran out. Take it again to keep editing — nothing was lost.",
      es: "Se te terminó el turno. Tomalo de nuevo para seguir editando — no se perdió nada.",
    },
    genericError: {
      en: "Something went wrong while saving. Please try again.",
      es: "Algo salió mal al guardar. Probá de nuevo.",
    },
    versionStale: {
      en: "This version is from before you added a track, so restoring it would leave that track out. Reorder by hand instead.",
      es: "Esta versión es de antes de que agregaras un tema, así que restaurarla lo dejaría afuera. Reordená a mano.",
    },
    rateLimited: {
      en: "Too many changes in a short time. Wait a moment and try again.",
      es: "Demasiados cambios en poco tiempo. Esperá un momento y probá de nuevo.",
    },
    reviewFields: {
      en: "Review the highlighted fields.",
      es: "Revisá los campos marcados.",
    },
    playlistDeleted: { en: "Playlist deleted.", es: "Playlist eliminada." },
    trackAdded: { en: "Track added.", es: "Tema agregado." },
    trackUpdated: { en: "Track updated.", es: "Tema actualizado." },
    trackRemoved: { en: "Track removed.", es: "Tema eliminado." },
    trackMoved: { en: "Track moved.", es: "Tema movido." },
    detailsSaved: { en: "Playlist updated.", es: "Playlist actualizada." },
    importedTracks: {
      en: "Imported {count} track(s).{skipped}",
      es: "Se importaron {count} tema(s).{skipped}",
    },
    chooseFile: {
      en: "Choose a Rekordbox XML or Traktor NML file to import.",
      es: "Elegí un archivo XML de Rekordbox o NML de Traktor para importar.",
    },
    fileTooLarge: {
      en: "That file is too large. Export a single playlist and retry.",
      es: "Ese archivo es demasiado grande. Exportá una sola playlist y reintentá.",
    },
    pickContext: {
      en: "Pick a set context (opening, main, or closing).",
      es: "Elegí un contexto de set (opening, main o closing).",
    },
    cantReadFile: {
      en: "We couldn't read that file. Make sure it's a Rekordbox XML or Traktor NML export.",
      es: "No pudimos leer ese archivo. Asegurate de que sea un export XML de Rekordbox o NML de Traktor.",
    },
    /** The server's half of the same rule: an export with no tracks saves nothing. */
    emptyFile: {
      en: "That file has no tracks in it, so there is nothing to import. Export the playlist again and check it isn't empty.",
      es: "Ese archivo no tiene temas, así que no hay nada que importar. Volvé a exportar la playlist y fijate que no esté vacía.",
    },
    noValidLines: {
      en: "No valid lines found in the pasted text.",
      es: "No se encontraron líneas válidas en el texto pegado.",
    },
    noValidLinesParsed: {
      en: "No valid lines found — {count} line(s) could not be parsed.",
      es: "No se encontraron líneas válidas — {count} línea(s) no se pudieron interpretar.",
    },
    importSkippedSuffix: {
      en: " {count} line(s) were skipped.",
      es: " Se saltearon {count} línea(s).",
    },
    audioAnalysisNotEntitled: {
      en: "Measuring audio is a PRO feature.",
      es: "Medir el audio es una función PRO.",
    },
    inviteBadEmail: {
      en: "That doesn't look like an email address.",
      es: "Eso no parece una dirección de email.",
    },
    inviteSelf: {
      en: "That's your own address — the set is already yours.",
      es: "Esa es tu propia dirección — el set ya es tuyo.",
    },
    inviteNotEntitled: {
      en: "Sharing a set with another DJ is a PRO+ feature.",
      es: "Compartir un set con otro DJ es una función PRO+.",
    },
    suggestionEmpty: {
      en: "Write something first.",
      es: "Escribí algo primero.",
    },
    // `no_access` from the collaboration service. Before this it fell through to
    // genericError, which told a collaborator whose share had just been revoked
    // to "try again" — the one thing that could never work (banco UX.4).
    // Worded to be true for an id that was never shared too, so it confirms
    // nothing about which sets exist, the same stance as the shared page's 404.
    suggestionNoAccess: {
      en: "This set isn't shared with you anymore, so nothing was sent. Ask the owner to share it again.",
      es: "Este set ya no está compartido con vos, así que no se envió nada. Pedile al dueño que te lo vuelva a compartir.",
    },
    turnNoAccess: {
      en: "This set isn't shared with you anymore, so you can't take the turn. Ask the owner to share it again.",
      es: "Este set ya no está compartido con vos, así que no podés tomar el turno. Pedile al dueño que te lo vuelva a compartir.",
    },
    importedSetName: {
      en: "Imported {source} set",
      es: "Set importado de {source}",
    },
  },

  /** Custom contexts & genres ("behaves like" model). */
  taxonomy: {
    groupStandard: { en: "Standard", es: "Estándar" },
    groupYours: { en: "Yours", es: "Tuyos" },
    behavesLikeHint: { en: "≈ {base}", es: "≈ {base}" },
    addContext: { en: "Add your own context", es: "Agregá tu propio contexto" },
    addGenre: { en: "Add your own genre", es: "Agregá tu propio género" },
    modalContextTitle: {
      en: "Add your own context",
      es: "Agregá tu propio contexto",
    },
    modalGenreTitle: { en: "Add your own genre", es: "Agregá tu propio género" },
    modalContextSub: {
      en: "Name it the way you play it — the engine just needs to know what it feels like.",
      es: "Nombralo como lo tocás — el motor solo necesita saber a qué se parece.",
    },
    modalGenreSub: {
      en: "Name it the way you tag it — the engine just needs to know what it sounds closest to.",
      es: "Nombralo como lo etiquetás — el motor solo necesita saber a qué suena más parecido.",
    },
    nameLabel: { en: "Name", es: "Nombre" },
    contextNamePlaceholder: { en: "Sunset", es: "Sunset" },
    genreNamePlaceholder: { en: "Folktronica", es: "Folktronica" },
    feelsClosestTo: { en: "Feels closest to", es: "Se parece más a" },
    whyContext: {
      en: "EnergyCurve scores your set against an ideal curve per context. Your custom context borrows the curve of the one it feels closest to — so it gets a proven shape with your own name everywhere in the app.",
      es: "EnergyCurve puntúa tu set contra una curva ideal por contexto. Tu contexto custom toma prestada la curva del que más se le parece — una forma probada, con tu nombre en toda la app.",
    },
    whyGenre: {
      en: "Genres drive BPM bands and transition tolerances. Your custom genre borrows the rules of the closest one — no invented scoring, your name everywhere in the app.",
      es: "Los géneros definen bandas de BPM y tolerancias de transición. Tu género custom toma prestadas las reglas del más cercano — sin reglas inventadas, con tu nombre en toda la app.",
    },
    create: { en: "Create", es: "Crear" },
    creating: { en: "Creating…", es: "Creando…" },
    cancel: { en: "Cancel", es: "Cancelar" },
    deleteEntryAria: { en: "Delete {name}", es: "Eliminar {name}" },
    nameInvalid: {
      en: "Use 2–32 characters.",
      es: "Usá entre 2 y 32 caracteres.",
    },
    limitReached: {
      en: "You reached the limit of {max} custom entries.",
      es: "Llegaste al límite de {max} entradas custom.",
    },
    duplicateName: {
      en: "You already have one with that name.",
      es: "Ya tenés una con ese nombre.",
    },
  },
  /**
   * Plan state, shown on the dashboard. Every string here answers one question a
   * paying customer asks: what am I on, until when, and what do I do about it.
   */
  /**
   * Shared sets. The words are chosen to keep the read-only nature obvious: a
   * collaborator who thinks they can reorder and then can't reads the feature as
   * broken rather than as scoped.
   */
  /**
   * Measuring the audio of a playlist that already exists.
   *
   * The words lean on "measure" rather than "analyse" throughout: the app already
   * uses "analyse" for what it does to a *set*, and a DJ reading "analyse the
   * audio" next to "analyse the set" has no way to tell which is which.
   */
  /**
   * Title lookup. The copy names the recipient before the DJ clicks, because this
   * is the one feature here that sends their data somewhere else — and "we look it
   * up for you" would hide exactly the part they'd want to know.
   */
  titleLookup: {
    title: { en: "Look them up by name", es: "Buscarlos por nombre" },
    intro: {
      en: "For the tracks you don't have the files for. We send the artist and title to GetSongBPM and write back whatever BPM and key they have. No audio is sent — we don't have it either.",
      es: "Para los temas de los que no tenés el archivo. Mandamos artista y título a GetSongBPM y escribimos el BPM y la tonalidad que tengan. No se manda audio — tampoco lo tenemos.",
    },
    /** Shown on the button, so the count is the last thing read before clicking. */
    lookUp: {
      en: "Look up {count} tracks",
      es: "Buscar {count} temas",
    },
    looking: { en: "Looking up…", es: "Buscando…" },
    /** Both numbers, because a partial result reads as a bug otherwise. */
    doneCount: {
      en: "{written} of {asked} found. The rest aren't in their database — measuring the audio is the other way.",
      es: "{written} de {asked} encontrados. El resto no están en su base — medir el audio es el otro camino.",
    },
    nothingMissing: {
      en: "Every track already has a BPM. Nothing to look up.",
      es: "Todos los temas ya tienen BPM. No hay nada que buscar.",
    },
    /** The attribution their terms require, and which we'd owe them anyway. */
    credit: { en: "BPM and key data by", es: "Datos de BPM y tonalidad por" },
  },

  audioEnrich: {
    title: { en: "Measure the audio", es: "Medir el audio" },
    // Only what the write does (applyMeasuredAudio). BPM and key are filled
    // in, not measured over (BPM: decision of 17/12/2026; key: #326). The key:
    // tag first, then our estimate, which agreed with Traktor on 35 % of 715
    // tracks (docs/key-accuracy-2026-12-07.md). "One in three" is that number,
    // and it has to change if the number does.
    intro: {
      en: "Point at the folder with these tracks and we fill in what is missing: BPM and key. BPM is only filled in where a track has none; a BPM you already had stays as it is. The key, too, is only filled in where a track has none: from the file's own tag, or else our estimate, which agrees with Traktor on about one track in three. Keys you already had stay as they are; only one we estimated before gets redone. The audio never leaves your machine, only the numbers are saved. You review which file goes with which track before anything is written.",
      es: "Apuntá a la carpeta con estos temas y completamos lo que falta: BPM y tonalidad. El BPM sólo se completa en los temas que no lo tienen; el que ya tenías queda como está. La tonalidad también sólo se completa en los temas que no la tienen: con la etiqueta del archivo o, si no hay, con nuestra estimación, que coincide con Traktor en más o menos uno de cada tres temas. Las tonalidades que ya tenías quedan como están; sólo se rehace una que hayamos estimado nosotros. El audio nunca sale de tu máquina, sólo se guardan los números. Vos revisás qué archivo va con cada tema antes de que se escriba nada.",
    },
    pickFolder: { en: "Choose folder", es: "Elegir carpeta" },
    pickFiles: { en: "Choose files", es: "Elegir archivos" },
    reading: { en: "Reading tags", es: "Leyendo tags" },
    measuring: { en: "Measuring", es: "Midiendo" },
    keepTabOpen: {
      en: "Keep this tab in front — measuring pauses in a background tab.",
      es: "Mantené esta pestaña adelante — la medición se pausa en una pestaña de fondo.",
    },
    titleOnly: {
      en: "title only — check this one",
      es: "sólo por título — revisá este",
    },
    leftOut: {
      en: "{unmatched} tracks had no matching file, and {ambiguous} matched more than one. Those are left exactly as they are.",
      es: "{unmatched} temas no encontraron archivo, y {ambiguous} coincidieron con más de uno. Esos quedan exactamente como están.",
    },
    measureCount: {
      en: "Measure {count} tracks",
      es: "Medir {count} temas",
    },
    cancel: { en: "Start over", es: "Empezar de nuevo" },
    doneCount: {
      en: "{count} tracks updated",
      es: "{count} temas actualizados",
    },
    doneBpm: {
      en: "· BPM added to {bpm}",
      es: "· BPM agregado en {bpm}",
    },
    doneKeys: {
      en: "· key added to {keys}",
      es: "· tonalidad agregada en {keys}",
    },
    noAudioFiles: {
      en: "No audio files we can read there. We read MP3, M4A, AAC, FLAC, WAV, AIFF, OGG and Opus.",
      es: "Ahí no hay archivos de audio que podamos leer. Leemos MP3, M4A, AAC, FLAC, WAV, AIFF, OGG y Opus.",
    },
    nothingMeasured: {
      en: "Nothing could be measured from those files.",
      es: "No se pudo medir nada de esos archivos.",
    },
    // Results are stored in batches of five, so a failure can land after some
    // are already saved. Naming that beats an error that implies nothing worked.
    partiallySaved: {
      en: "Some tracks were saved and some couldn't be. Run it again to finish the rest.",
      es: "Algunos temas se guardaron y otros no. Volvé a correrlo para terminar el resto.",
    },
  },

  /**
   * Turn-based editing. The words avoid "lock", which sounds like a failure — the
   * DJ isn't locked out of anything, the other one is holding the pen.
   */
  editTurn: {
    free: {
      en: "Nobody is editing right now. Take a turn and you can move tracks.",
      es: "Nadie está editando ahora. Tomá un turno y podés mover temas.",
    },
    youHaveIt: {
      en: "You have the set. Move tracks freely — your turn renews with every change and lapses after {minutes} minutes idle.",
      es: "Tenés el set. Mové temas libremente — tu turno se renueva con cada cambio y se vence a los {minutes} minutos sin actividad.",
    },
    theyHaveIt: {
      en: "{owner} is editing right now. You'll be able to take a turn when they hand it back, or shortly after they stop.",
      es: "{owner} está editando ahora. Vas a poder tomar un turno cuando lo devuelva, o poco después de que pare.",
    },
    expired: {
      en: "The last turn lapsed. You can take it now.",
      es: "El último turno se venció. Podés tomarlo ahora.",
    },
    take: { en: "Take a turn", es: "Tomar un turno" },
    taking: { en: "Taking…", es: "Tomando…" },
    handBack: { en: "Hand it back", es: "Devolverlo" },
    moveUp: { en: "Move {track} up", es: "Subir {track}" },
    moveDown: { en: "Move {track} down", es: "Bajar {track}" },
  },

  collaboration: {
    sectionLabel: { en: "Shared with", es: "Compartido con" },
    intro: {
      en: "They can see this set and leave suggestions. They can't reorder it, rename it or export it.",
      es: "Pueden ver este set y dejar sugerencias. No pueden reordenarlo, renombrarlo ni exportarlo.",
    },
    emailPlaceholder: { en: "dj@email.com", es: "dj@email.com" },
    invite: { en: "Share", es: "Compartir" },
    inviting: { en: "Sharing…", es: "Compartiendo…" },
    remove: { en: "Remove", es: "Quitar" },
    empty: {
      en: "Not shared with anyone yet.",
      es: "Todavía no lo compartiste con nadie.",
    },
    /** Shown when the invite lands before the other DJ has an account. */
    pendingHint: {
      en: "If they don't have an account yet, the set appears for them the moment they sign up with that address.",
      es: "Si todavía no tienen cuenta, el set les aparece en el momento en que se registran con esa dirección.",
    },
    suggestionsLabel: { en: "Suggestions", es: "Sugerencias" },
    suggestionPlaceholder: {
      en: "Swap 6 and 7 — that one's too much for 01:00.",
      es: "Cambiá 6 y 7 — ese es demasiado para la 01:00.",
    },
    send: { en: "Send", es: "Enviar" },
    sending: { en: "Sending…", es: "Enviando…" },
    noSuggestions: {
      en: "No suggestions yet.",
      es: "Todavía no hay sugerencias.",
    },
    resolve: { en: "Mark as handled", es: "Marcar como resuelta" },
    resolved: { en: "Handled", es: "Resuelta" },
    aboutTrack: { en: "About track {position}", es: "Sobre el tema {position}" },
    sharedIndexTitle: { en: "Shared with me", es: "Compartidos conmigo" },
    sharedIndexIntro: {
      en: "Sets other DJs shared with you. Read-only — you can leave suggestions.",
      es: "Sets que otros DJs compartieron con vos. Sólo lectura — podés dejar sugerencias.",
    },
    sharedIndexEmpty: {
      en: "Nobody has shared a set with you yet.",
      es: "Todavía nadie te compartió un set.",
    },
    sharedBy: { en: "Shared by {email}", es: "Compartido por {email}" },
    readOnlyBanner: {
      en: "You're viewing {owner}'s set. You can leave suggestions; only they can change the order.",
      es: "Estás viendo el set de {owner}. Podés dejar sugerencias; sólo esa persona puede cambiar el orden.",
    },
  },

  billing: {
    sectionLabel: { en: "Your plan", es: "Tu plan" },
    planName: {
      free: { en: "FREE", es: "FREE" },
      pro: { en: "PRO", es: "PRO" },
      pro_plus: { en: "PRO+", es: "PRO+" },
    },

    free: {
      title: { en: "You're on FREE", es: "Estás en FREE" },
      body: {
        en: "3 playlists, unlimited applied fixes, and 1 AI ordering a month. Native export is included, and always will be.",
        es: "3 playlists, arreglos aplicados sin límite y 1 ordenamiento con IA por mes. El export nativo está incluido, y va a seguir estándolo.",
      },
    },
    active: {
      title: { en: "{plan} is active", es: "{plan} está activo" },
      body: { en: "Renews on {date}.", es: "Se renueva el {date}." },
    },
    // H-25 (lote 22): an active plan with no renewal date on record — a
    // complimentary PRO+, or a period end Stripe never sent. Rendering the
    // sentence above with an empty date read «Se renueva el .». Says what is
    // known instead of promising a renewal it cannot date.
    activeNoDate: {
      body: {
        en: "No renewal date on record.",
        es: "Sin fecha de renovación registrada.",
      },
    },
    ending: {
      title: { en: "{plan} ends on {date}", es: "{plan} termina el {date}" },
      body: {
        en: "You keep everything until then, and you can reactivate any time before that date.",
        es: "Conservás todo hasta esa fecha, y podés reactivarlo en cualquier momento antes.",
      },
    },
    pastDue: {
      title: { en: "Your payment didn't go through", es: "Tu pago no se procesó" },
      body: {
        en: "{plan} still works for now. Update your card so you don't lose it.",
        es: "{plan} sigue funcionando por ahora. Actualizá tu tarjeta para no perderlo.",
      },
    },
    unpaid: {
      title: {
        en: "We couldn't charge your card",
        es: "No pudimos cobrar tu tarjeta",
      },
      body: {
        en: "The retries ran out, so {plan} is off for now. Update your card and it comes straight back — nothing you made was touched.",
        es: "Se agotaron los reintentos, así que {plan} está apagado por ahora. Actualizá tu tarjeta y vuelve en el momento — nada de lo que hiciste se tocó.",
      },
    },
    ended: {
      title: {
        en: "Your {plan} subscription ended",
        es: "Tu suscripción {plan} terminó",
      },
      body: {
        en: "You're back on the free limits. Everything you made is still here.",
        es: "Volviste a los límites del plan gratuito. Todo lo que hiciste sigue acá.",
      },
    },
    incomplete: {
      title: { en: "Your checkout wasn't finished", es: "No se completó tu pago" },
      body: {
        en: "Nothing was charged. You can start again whenever you want.",
        es: "No se te cobró nada. Podés empezar de nuevo cuando quieras.",
      },
    },

    seePlans: { en: "See plans", es: "Ver planes" },
    manage: { en: "Manage subscription", es: "Gestionar suscripción" },
    managing: { en: "Opening…", es: "Abriendo…" },
    manageError: {
      en: "Couldn't open the billing portal. Try again in a moment.",
      es: "No se pudo abrir el portal de facturación. Probá de nuevo en un momento.",
    },

    checkoutSuccess: {
      title: { en: "You're in — welcome to {plan}", es: "Listo — bienvenido a {plan}" },
      /**
       * Says nothing about whether money moved, because this banner does not
       * know. It used to open with "Your payment went through" — which a 100%
       * coupon turned into the product telling someone a false fact about
       * their own money, on both plans, at the one moment they are paying
       * closest attention to it. That is the kind of sentence people screenshot
       * and quote back at you.
       *
       * The amount is genuinely unavailable here: `BillingSnapshot` does not
       * carry it, the success URL is a bare `?checkout=success` with no session
       * id, and the plan's list price is the *wrong* number precisely in the
       * coupon case. Reaching the real figure means a Stripe read or a new
       * persisted field — billing work, deliberately out of scope for a copy
       * fix. See the PR for what a true zero-amount variant would cost.
       *
       * "Any charge" is the phrasing that survives both cases and is also more
       * useful than the old one: it still names the billing entity before an
       * unrecognised statement line becomes a dispute, and it covers every
       * future renewal rather than only this moment.
       */
      body: {
        en: "You're all set. Any charge appears on your statement as StageLink LLC, the company that operates EnergyCurve.",
        es: "Ya está todo listo. Cualquier cobro aparece en tu resumen como StageLink LLC, la empresa que opera EnergyCurve.",
      },
      dismiss: { en: "Dismiss", es: "Cerrar" },
    },
  },
  library: {
    title: { en: "Your library", es: "Tu librería" },
    subtitle: {
      en: "Every record across your sets, collapsed into one list.",
      es: "Todos tus discos cruzando tus sets, en una sola lista.",
    },
    records: { en: "records", es: "discos" },
    repeated: { en: "in more than one set", es: "en más de un set" },
    neverPlayed: { en: "never marked played", es: "nunca marcados como tocados" },
    /**
     * Shown when the read stopped at its row ceiling. It names a number rather
     * than saying "some": a DJ deciding whether to trust the counts needs to
     * know where the line fell, and "part of your library" is the kind of
     * hedge that gets read as "all of it, roughly".
     */
    truncated: {
      en: "This is the first {count} records we could read. Your library is larger, so the counts above are a floor, not a total.",
      es: "Estos son los primeros {count} discos que pudimos leer. Tu librería es más grande, así que los números de arriba son un piso, no un total.",
    },
    filterAll: { en: "All", es: "Todos" },
    filterRepeated: { en: "Repeated", es: "Repetidos" },
    filterNeverPlayed: { en: "Never played", es: "Nunca tocados" },
    inSets: { en: "in {count} sets", es: "en {count} sets" },
    inOneSet: { en: "in 1 set", es: "en 1 set" },
    neverPlayedCaveat: {
      en: "\"Never played\" only counts sets you marked as played — it doesn't know about nights you didn't record.",
      es: "\"Nunca tocados\" cuenta solo los sets que marcaste como tocados — no sabe de las noches que no registraste.",
    },
    empty: {
      en: "Import a set and your library builds itself.",
      es: "Importá un set y tu librería se arma sola.",
    },
    emptyFiltered: {
      en: "Nothing matches this filter.",
      es: "Nada coincide con este filtro.",
    },
    lockedTitle: {
      en: "Your library is a PRO+ feature",
      es: "Tu librería es una función PRO+",
    },
    lockedBody: {
      en: "PRO+ collapses every set you own into one list: what you lean on, what repeats across nights, and what you've never once played.",
      es: "PRO+ junta todos tus sets en una sola lista: en qué te apoyás, qué se repite entre noches, y qué nunca tocaste ni una vez.",
    },
    lockedCta: { en: "See plans", es: "Ver planes" },
  },
} as const
