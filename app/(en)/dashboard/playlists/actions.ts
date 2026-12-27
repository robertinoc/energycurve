"use server"

import { isHeardFrom } from "@/lib/product/heard-from"
import { answerHeardFrom, claimHeardFrom } from "@/services/heard-from-service"
import { withAuth } from "@workos-inc/authkit-nextjs"
import { revalidatePath } from "next/cache"
import { readEnergyEntries } from "@/lib/playlists/energy-bulk"
import { redirect } from "next/navigation"
import type { ZodError } from "zod"

import { captureServerEvent } from "@/lib/analytics/posthog-server"
import { buildReturnToHref } from "@/lib/auth/return-to"
import { isSuspended } from "@/lib/auth/suspension"
import { formatTemplate } from "@/lib/content/analysis-copy"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { getRequestLocale } from "@/lib/server-locale"
import type {
  PlaylistActionState,
  TaxonomyActionState,
} from "@/lib/playlists/action-state"
import { logError, logWarn } from "@/lib/observability/logger"
import { consumeRateLimit } from "@/services/rate-limit-service"
import { isOverImportLimit, tooManyTracksMessage } from "@/lib/playlists/import-limit"
import { proposeSplit } from "@/lib/playlists/import-readiness"
import { SPLIT_COPY } from "@/lib/playlists/split-copy"
import { SALES_WALL_COPY } from "@/lib/content/sales-wall-copy"
import type { SalesWall } from "@/lib/product/sales-walls"
import { isSplitCriterion, planSplit } from "@/lib/engine/set-split"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import { parseTracklist } from "@/lib/playlists/parse-tracklist"
import { decodeUploadedText } from "@/lib/playlists/decode-upload"
import type {
  ImportedTrack,
  ImportSource,
} from "@/lib/playlists/imported-track"
import { afterImportHref } from "@/lib/playlists/first-analysis"
import { shouldAnalyzeImport } from "@/services/first-analysis-service"
import {
  detectGenres,
  parseImport,
  UnsupportedImportError, EmptyImportError } from "@/lib/playlists/parse-import"
import {
  createAudioImportSchema,
  createPlaylistSchema,
  createTrackInputSchema,
  createMeasuredAudioSchema,
  createTracklistImportSchema,
  updatePlaylistDetailsSchema,
} from "@/lib/playlists/schemas"
import {
  SET_CONTEXTS,
  SUPPORTED_GENRES,
  type PlaylistContext,
  type SupportedGenre,
} from "@/lib/product/strategy"
import { can, quotaFor } from "@/lib/product/capabilities"
import { restorableOrder } from "@/lib/playlists/versions"
import { parseTrackAudioFeatures } from "@/lib/audio/track-features"
import {
  isTitleLookupConfigured,
  lookupTracks,
} from "@/services/title-lookup-service"
import type { Json } from "@/types/database"
import {
  setTrackEnergies, applyMeasuredAudio } from "@/services/playlist-service"
import { chooseMeasuredKey } from "@/lib/playlists/key-source"
import { getProfileBilling } from "@/services/billing-service"
import { mayWrite } from "@/lib/playlists/edit-lock"
import {
  addSuggestion,
  getLockState,
  mayHoldLock,
  inviteCollaborator,
  releaseEditLock,
  removeCollaborator,
  resolveSuggestion,
  takeEditLock,
  touchEditLock,
} from "@/services/collaboration-service"
import {
  captureVersion,
  compareWithCurrent,
  getVersion,
  type VersionComparison,
} from "@/services/version-service"
import { syncProfileFromWorkOSUser } from "@/services/profile-service"
import {
  PlaylistLimitError,
  addTrack,
  countPlaylists,
  createPlaylistWithTracks,
  deletePlaylist,
  getOwnedPlaylistWithTracks,
  moveTrack,
  removeTrack,
  reorderTracks,
  reorderTracksAsLockHolder,
  updatePlaylistDetails,
  updateTrack,
} from "@/services/playlist-service"
import {
  createUserContext,
  createUserGenre,
  deleteUserContext,
  deleteUserGenre,
  getUserContextById,
  getUserGenreById,
} from "@/services/taxonomy-service"

// Action messages come from the shared dashboard copy table, in the
// requester's language (cookie via getRequestLocale).
const ACTION_COPY = DASHBOARD_COPY.actions

// Per-profile sliding windows: generous for humans, tight for scripts.
const RATE_LIMITS = {
  mutation: { limit: 30, windowMs: 60_000 },
  import: { limit: 10, windowMs: 60_000 },
} as const

async function rateLimitFailure(
  profileId: string,
  kind: keyof typeof RATE_LIMITS,
  locale: SiteLocale
): Promise<PlaylistActionState | null> {
  const config = RATE_LIMITS[kind]
  const { allowed } = await consumeRateLimit({
    key: `playlist-${kind}:${profileId}`,
    limit: config.limit,
    windowMs: config.windowMs,
  })

  if (allowed) {
    return null
  }

  logWarn("playlist.action_rate_limited", { profileId, kind })
  return failure(ACTION_COPY.rateLimited[locale])
}

async function requireProfile() {
  const { user } = await withAuth()

  if (!user) {
    redirect(buildReturnToHref("/login", "/dashboard/playlists"))
  }

  const profile = await syncProfileFromWorkOSUser({
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
  })

  // One check here covers every server action in this file, which is most of
  // the writes in the product. Suspension used to be enforced only by the
  // dashboard shell — a page gate, which stops someone *seeing* the app while
  // leaving their session able to change things. The redirect matches what the
  // shell does, so a suspended user lands on the same explanation either way.
  if (isSuspended(profile)) {
    redirect("/account-suspended")
  }

  return profile
}

function collectFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}

  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form")

    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message
    }
  }

  return fieldErrors
}

function failure(
  message: string,
  fieldErrors: Record<string, string> | null = null
): PlaylistActionState {
  return { ok: false, message, fieldErrors }
}

function success(message: string): PlaylistActionState {
  return { ok: true, message, fieldErrors: null }
}

function readTrackFormData(formData: FormData) {
  return {
    artist: String(formData.get("artist") ?? ""),
    name: String(formData.get("name") ?? ""),
    bpm: formData.get("bpm"),
    energyScore: formData.get("energyScore"),
    musicalKey: String(formData.get("musicalKey") ?? ""),
    genre: String(formData.get("genre") ?? ""),
    comment: String(formData.get("comment") ?? ""),
  }
}

const CUSTOM_VALUE_PREFIX = "custom:"

/**
 * Resolves a context form value that may be a base enum or "custom:<id>".
 * Customs are ownership-checked and map to their base ("behaves like") for
 * the engine, keeping the display link. Returns null when invalid.
 */
async function resolveContextChoice(
  profileId: string,
  raw: string
): Promise<{ base: PlaylistContext; customId: string | null } | null> {
  if (raw.startsWith(CUSTOM_VALUE_PREFIX)) {
    const custom = await getUserContextById(
      profileId,
      raw.slice(CUSTOM_VALUE_PREFIX.length)
    )

    return custom ? { base: custom.behaves_like, customId: custom.id } : null
  }

  return (SET_CONTEXTS as readonly string[]).includes(raw)
    ? { base: raw as PlaylistContext, customId: null }
    : null
}

async function resolveGenreChoice(
  profileId: string,
  raw: string
): Promise<{ base: SupportedGenre; customId: string | null } | null> {
  if (raw.startsWith(CUSTOM_VALUE_PREFIX)) {
    const custom = await getUserGenreById(
      profileId,
      raw.slice(CUSTOM_VALUE_PREFIX.length)
    )

    return custom ? { base: custom.behaves_like, customId: custom.id } : null
  }

  return (SUPPORTED_GENRES as readonly string[]).includes(raw)
    ? { base: raw as SupportedGenre, customId: null }
    : null
}

/**
 * The "by hand" entry-point tab: creates a playlist and, when the user pasted
 * a tracklist, seeds it in the same submit. The pasted text is re-parsed
 * server-side (never trust the client preview), mirroring importTracklistAction.
 */
/**
 * Turns a plan-cap throw into the refusal the form shows as a sales wall, or
 * null when the error is something else.
 *
 * The cap is enforced in `createPlaylist` so no creation path can skip it; each
 * path still has to translate the refusal, and a shared helper keeps the four
 * from drifting into four different messages. The service has already
 * recorded `plan_limit_reached` (the limit); this records `sales_wall_shown`
 * (the wall), because every form that lands here answers with it.
 */
function playlistLimitFailure(
  error: unknown,
  locale: SiteLocale,
  profileId: string
): PlaylistActionState | null {
  if (!(error instanceof PlaylistLimitError)) {
    return null
  }

  captureServerEvent(profileId, "sales_wall_shown", {
    wall: "playlist_limit",
    plan: error.plan,
    used: error.used,
    limit: error.limit,
  })

  return {
    ok: false,
    message: formatTemplate(SALES_WALL_COPY.playlistLimitTitle[locale], {
      max: error.limit,
    }),
    fieldErrors: null,
    wall: "playlist_limit",
  }
}

export async function createPlaylistWithTracksAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }

  const contextChoice = await resolveContextChoice(
    profile.id,
    String(formData.get("context") ?? "")
  )
  const genreChoice = await resolveGenreChoice(
    profile.id,
    String(formData.get("genre") ?? "")
  )

  const parsed = createPlaylistSchema(locale).safeParse({
    name: String(formData.get("name") ?? ""),
    genre: genreChoice?.base ?? "",
    context: contextChoice?.base ?? "",
  })

  if (!parsed.success) {
    return failure(
      ACTION_COPY.reviewFields[locale],
      collectFieldErrors(parsed.error)
    )
  }

  // Optional pasted tracklist. Empty text = create an empty playlist.
  const text = String(formData.get("text") ?? "").trim()
  let pastedTracks: ReturnType<typeof parseTracklist>["tracks"] = []

  if (text) {
    const tracklistParsed = createTracklistImportSchema(locale).safeParse({
      text,
      format: String(formData.get("format") ?? ""),
    })

    if (!tracklistParsed.success) {
      return failure(
        ACTION_COPY.reviewFields[locale],
        collectFieldErrors(tracklistParsed.error)
      )
    }

    const { tracks, errors } = parseTracklist(
      tracklistParsed.data.text,
      tracklistParsed.data.format
    )

    if (tracks.length === 0) {
      return failure(
        errors.length > 0
          ? formatTemplate(ACTION_COPY.noValidLinesParsed[locale], {
              count: errors.length,
            })
          : ACTION_COPY.noValidLines[locale]
      )
    }

    if (isOverImportLimit(tracks.length)) {
      return failure(tooManyTracksMessage(tracks.length, locale))
    }

    pastedTracks = tracks
  }

  let playlistId: string

  try {
    // Playlist and tracks together, or neither: a failed tracks write no
    // longer leaves an empty set behind (IMP.1).
    const playlist = await createPlaylistWithTracks(
      profile.id,
      {
        ...parsed.data,
        customContextId: contextChoice?.customId ?? null,
        customGenreId: genreChoice?.customId ?? null,
      },
      pastedTracks.map((track) => ({
        artist: track.artist,
        name: track.name,
        bpm: track.bpm,
        energyScore: null,
      }))
    )
    playlistId = playlist.id
  } catch (error) {
    const limited = playlistLimitFailure(error, locale, profile.id)
    if (limited) {
      return limited
    }

    logError("playlist.create_with_tracks_failed", error, {
      profileId: profile.id,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  captureServerEvent(profile.id, "playlist_created", {
    playlistId,
    via: "manual",
    trackCount: pastedTracks.length,
    genre: parsed.data.genre,
    context: parsed.data.context,
  })

  revalidatePath("/dashboard/playlists")
  revalidatePath("/dashboard")
  redirect(`/dashboard/playlists/${playlistId}`)
}

/** Rename + optional description, from the detail-page header editor. */
export async function updatePlaylistDetailsAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }

  const playlistId = String(formData.get("playlistId") ?? "")

  if (!playlistId) {
    return failure(ACTION_COPY.genericError[locale])
  }

  const parsed = updatePlaylistDetailsSchema(locale).safeParse({
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    // `has`, not `get`: a field the submitted form never carried stays absent, so
    // the schema and service leave the stored value untouched instead of clearing
    // it. Coercing a missing field to "" would read as "the user cleared this".
    ...(formData.has("venue")
      ? { venue: String(formData.get("venue") ?? "") }
      : {}),
    ...(formData.has("slotStart")
      ? { slotStart: String(formData.get("slotStart") ?? "") }
      : {}),
    ...(formData.has("slotEnd")
      ? { slotEnd: String(formData.get("slotEnd") ?? "") }
      : {}),
    ...(formData.has("targetShape")
      ? {
          targetShape: String(formData.get("targetShape") ?? ""),
          targetTemplateId: String(formData.get("targetShape") ?? ""),
        }
      : {}),
  })

  if (!parsed.success) {
    return failure(
      ACTION_COPY.reviewFields[locale],
      collectFieldErrors(parsed.error)
    )
  }

  try {
    // Mapped explicitly rather than spread: the schema speaks the form's language
    // (clock strings named slotStart) and the service speaks the column's
    // (minutes named slotStartMinutes). Spreading would silently drop them.
    await updatePlaylistDetails(profile.id, playlistId, {
      name: parsed.data.name,
      description: parsed.data.description,
      slotStartMinutes: parsed.data.slotStart,
      slotEndMinutes: parsed.data.slotEnd,
      targetShape: parsed.data.targetShape,
      targetTemplateId: parsed.data.targetTemplateId,
    })
  } catch (error) {
    logError("playlist.update_details_action_failed", error, {
      profileId: profile.id,
      playlistId,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  revalidatePath("/dashboard/playlists")
  revalidatePath("/dashboard")
  return success(ACTION_COPY.detailsSaved[locale])
}

export async function deletePlaylistAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }
  const playlistId = String(formData.get("playlistId") ?? "")

  if (!playlistId) {
    return failure(ACTION_COPY.genericError[locale])
  }

  try {
    await deletePlaylist(profile.id, playlistId)
  } catch (error) {
    logError("playlist.delete_action_failed", error, {
      profileId: profile.id,
      playlistId,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  revalidatePath("/dashboard/playlists")
  revalidatePath("/dashboard")
  return success(ACTION_COPY.playlistDeleted[locale])
}

export async function addTrackAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }
  const playlistId = String(formData.get("playlistId") ?? "")

  if (!playlistId) {
    return failure(ACTION_COPY.genericError[locale])
  }

  const parsed = createTrackInputSchema(locale).safeParse(
    readTrackFormData(formData)
  )

  if (!parsed.success) {
    return failure(
      ACTION_COPY.reviewFields[locale],
      collectFieldErrors(parsed.error)
    )
  }

  try {
    // Typed in the form, so the DJ's own: protected from measuring.
    await addTrack(profile.id, playlistId, {
      ...parsed.data,
      musicalKeySource: "manual",
    })
  } catch (error) {
    logError("track.add_action_failed", error, {
      profileId: profile.id,
      playlistId,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  return success(ACTION_COPY.trackAdded[locale])
}

export async function updateTrackAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }
  const playlistId = String(formData.get("playlistId") ?? "")
  const trackId = String(formData.get("trackId") ?? "")

  if (!playlistId || !trackId) {
    return failure(ACTION_COPY.genericError[locale])
  }

  const parsed = createTrackInputSchema(locale).safeParse(
    readTrackFormData(formData)
  )

  if (!parsed.success) {
    return failure(
      ACTION_COPY.reviewFields[locale],
      collectFieldErrors(parsed.error)
    )
  }

  try {
    await updateTrack(profile.id, playlistId, trackId, {
      ...parsed.data,
      musicalKeySource: "manual",
    })
  } catch (error) {
    logError("track.update_action_failed", error, {
      profileId: profile.id,
      playlistId,
      trackId,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  return success(ACTION_COPY.trackUpdated[locale])
}

/**
 * The table's «fill in energy» mode. Direct call, like reorderTracksAction.
 * Everything is checked before the first write.
 */
export async function saveEnergiesAction(
  playlistId: string,
  entries: Array<{ trackId: string; value: string }>
): Promise<{ ok: boolean; message: string }> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()
  const copy = DASHBOARD_COPY.trackTable

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? "" }
  }

  try {
    const playlist = await getOwnedPlaylistWithTracks(profile.id, String(playlistId))

    if (!playlist) {
      return { ok: false, message: ACTION_COPY.genericError[locale] }
    }

    const read = readEnergyEntries(
      entries,
      playlist.tracks.map((track) => track.id)
    )

    if (!read.ok) {
      const names = playlist.tracks.flatMap((track, index) =>
        read.invalid.includes(track.id) ? [`${index + 1}. ${track.name}`] : []
      )

      return {
        ok: false,
        message: names.length
          ? formatTemplate(copy.bulkInvalid[locale], { tracks: names.join(", ") })
          : ACTION_COPY.genericError[locale],
      }
    }

    await setTrackEnergies(profile.id, playlist.id, read.changes)

    const emptied = read.changes.filter((change) => change.energy === null).length

    // Counts only, and only with analytics consent. No track names.
    captureServerEvent(profile.id, "energy_bulk_saved", {
      filled: read.changes.length - emptied,
      emptied,
    })
  } catch (error) {
    logError("track.energy_bulk_action_failed", error, {
      profileId: profile.id,
      playlistId,
    })
    revalidatePath(`/dashboard/playlists/${playlistId}`)
    return { ok: false, message: copy.bulkFailed[locale] }
  }

  // Same as editing one track: the set is read again, and the analysis is
  // computed from it on the next visit.
  revalidatePath(`/dashboard/playlists/${playlistId}`)
  return { ok: true, message: copy.bulkSaved[locale] }
}

export async function removeTrackAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }
  const playlistId = String(formData.get("playlistId") ?? "")
  const trackId = String(formData.get("trackId") ?? "")

  if (!playlistId || !trackId) {
    return failure(ACTION_COPY.genericError[locale])
  }

  try {
    await removeTrack(profile.id, playlistId, trackId)
  } catch (error) {
    logError("track.remove_action_failed", error, {
      profileId: profile.id,
      playlistId,
      trackId,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  return success(ACTION_COPY.trackRemoved[locale])
}

export async function moveTrackAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return rateLimited
  }
  const playlistId = String(formData.get("playlistId") ?? "")
  const trackId = String(formData.get("trackId") ?? "")
  const direction = String(formData.get("direction") ?? "")

  if (!playlistId || !trackId || (direction !== "up" && direction !== "down")) {
    return failure(ACTION_COPY.genericError[locale])
  }

  try {
    await moveTrack(profile.id, playlistId, trackId, direction)
  } catch (error) {
    logError("track.move_action_failed", error, {
      profileId: profile.id,
      playlistId,
      trackId,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  return success(ACTION_COPY.trackMoved[locale])
}
/**
 * What to call the set when the file itself carried no name. Only reached after
 * the embedded playlist name and the file's own basename, so it is the last
 * resort — but naming a CSV import "Rekordbox" was simply wrong.
 */
const IMPORT_SOURCE_LABELS: Partial<Record<ImportSource, string>> = {
  traktor: "Traktor",
  rekordbox: "Rekordbox",
  m3u8: "M3U8",
  csv: "CSV",
  files: "audio",
  text: "text",
}

const IMPORT_MAX_FILE_BYTES = 12 * 1024 * 1024 // 12 MB — full collections can be large

export async function importPlaylistAction(
  _prevState: PlaylistActionState,
  formData: FormData
): Promise<PlaylistActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "import", locale)

  if (rateLimited) {
    return rateLimited
  }

  const file = formData.get("file")
  const contextRaw = String(formData.get("context") ?? "")
  const genreRaw = String(formData.get("genre") ?? "") // "" = auto-detect
  const nameOverride = String(formData.get("name") ?? "").trim()

  if (!(file instanceof File) || file.size === 0) {
    return failure(ACTION_COPY.chooseFile[locale])
  }

  if (file.size > IMPORT_MAX_FILE_BYTES) {
    return failure(ACTION_COPY.fileTooLarge[locale])
  }

  const contextChoice = await resolveContextChoice(profile.id, contextRaw)

  if (!contextChoice) {
    return failure(ACTION_COPY.pickContext[locale])
  }

  let parsed
  try {
    // Decode by BOM: Rekordbox' .txt export is UTF-16, everything else UTF-8.
    parsed = parseImport(decodeUploadedText(await file.arrayBuffer()))
  } catch (error) {
    if (error instanceof UnsupportedImportError) {
      return failure(error.message)
    }
    // The server's half of the readiness rule: an export with no tracks saves
    // nothing. The form already refuses it before submit; this is for the
    // request that arrives without the form. Not logged as a parse failure,
    // because nothing failed to parse — the file is simply empty.
    if (error instanceof EmptyImportError) {
      return failure(ACTION_COPY.emptyFile[locale])
    }
    logError("playlist.import_parse_failed", error, { profileId: profile.id })
    return failure(ACTION_COPY.cantReadFile[locale])
  }

  const { dominant } = detectGenres(parsed.tracks)
  // Explicit choice (base or custom) wins; otherwise the detected dominant
  // genre; otherwise a safe default so the playlist is analyzable.
  const genreChoice =
    genreRaw === "" ? null : await resolveGenreChoice(profile.id, genreRaw)
  const genre: SupportedGenre = genreChoice?.base ?? dominant ?? "house"

  // txt / m3u8 exports carry no embedded playlist name — fall back to the
  // file's own name before the generic templated default.
  const fileBaseName = file.name.replace(/\.[^.]+$/, "").trim()
  const name =
    nameOverride ||
    parsed.playlistName ||
    fileBaseName ||
    formatTemplate(ACTION_COPY.importedSetName[locale], {
      source: IMPORT_SOURCE_LABELS[parsed.source] ?? "Rekordbox",
    })

  // Rejected whole, not cut: a list past the optimizer's bound could not be
  // ordered or split, and keeping its first 80 tracks would be a set the DJ
  // never chose (lib/playlists/import-limit.ts).
  if (isOverImportLimit(parsed.tracks.length)) {
    return failure(tooManyTracksMessage(parsed.tracks.length, locale))
  }

  const tracks = parsed.tracks
  const playlistInput = {
    name,
    genre,
    context: contextChoice.base,
    importSource: parsed.source,
    sourceHeader: parsed.sourceHeader ?? null,
    customContextId: contextChoice.customId,
    customGenreId: genreChoice?.customId ?? null,
  }

  // Several sets instead of one, when the DJ chose it. Everything the form
  // showed is recomputed here from the file, and a choice the file does not
  // support (a count not offered, harmonic without the keys) is refused.
  const splitCount = Number(formData.get("splitCount") ?? 0)

  if (Number.isInteger(splitCount) && splitCount >= 2) {
    return importAsSplitSets(profile.id, locale, {
      tracks,
      count: splitCount,
      criterion: String(formData.get("splitCriterion") ?? ""),
      playlistInput,
      source: parsed.source,
    })
  }

  let playlistId: string

  try {
    // Playlist and tracks together, or neither (IMP.1).
    const playlist = await createPlaylistWithTracks(
      profile.id,
      playlistInput,
      tracks.map(importedTrackWrite)
    )
    playlistId = playlist.id
  } catch (error) {
    const limited = playlistLimitFailure(error, locale, profile.id)
    if (limited) {
      return limited
    }

    logError("playlist.import_failed", error, {
      profileId: profile.id,
      source: parsed.source,
    })
    return failure(ACTION_COPY.genericError[locale])
  }

  // `playlistId` on every path that creates a playlist, under the same name:
  // it is what lets one set be followed from here to `analysis_completed`.
  // The imports used to leave it out, so a funnel keyed on it counted only
  // the sets built by hand — and said nothing about having done so.
  captureServerEvent(profile.id, "playlist_created", {
    playlistId,
    via: "import",
    source: parsed.source,
    trackCount: tracks.length,
    genre,
    context: contextChoice.base,
  })

  const analyze = await shouldAnalyzeImport(profile.id, {
    id: playlistId,
    trackCount: tracks.length,
    genre,
    context: contextChoice.base,
  })

  revalidatePath("/dashboard/playlists")
  revalidatePath("/dashboard")
  // `imported=1` makes the detail page state, once, what the file actually
  // carried. A format that cannot express BPM or energy has to say so — a wall
  // of blanks with no explanation reads as a broken reader, which is exactly
  // how an alpha user read his M3U8 import.
  redirect(afterImportHref(playlistId, analyze))
}

/** An exported track as the tracks table stores it. Shared by one set and many. */
function importedTrackWrite(track: ImportedTrack) {
  return {
    artist: track.artist || "Unknown artist",
    name: track.name || "Untitled",
    bpm: track.bpm,
    energyScore: track.energy,
    sourceUri: track.sourceUri,
    musicalKey: track.key,
    // From the DJ software's export (Rekordbox, Traktor, CSV): theirs. Unless
    // the file itself says it is our estimate (EnergyCurve's CSV, "Key
    // Estimated"): then it stays one, and keeps out of library exports.
    musicalKeySource: track.keyEstimated ? ("detected" as const) : ("import" as const),
    genre: track.genre,
    comment: track.comment,
    durationSeconds: track.durationSeconds,
    perceivedDb: track.perceivedDb ?? null,
    sourcePayload: track.sourcePayload ?? null,
    sourcePayloadFormat: track.sourcePayloadFormat ?? null,
    energySource: track.energySource ?? null,
  }
}

/**
 * One uploaded list, created as several sets of about an hour.
 *
 * Split first, order second (lib/engine/set-split.ts): the tracks are dealt
 * into groups by the chosen criterion, and each group is then ordered on its
 * own against its own target. Each set is stored in that suggested order — the
 * DJ asked for sets, so they arrive ready to play.
 *
 * All or nothing, like a single import (IMP.1): the plan's playlist allowance
 * is checked for the whole split before the first set is created, and if one
 * set fails to save the ones already created are deleted again.
 */
async function importAsSplitSets(
  profileId: string,
  locale: SiteLocale,
  input: {
    tracks: ImportedTrack[]
    count: number
    criterion: string
    playlistInput: {
      name: string
      genre: SupportedGenre
      context: PlaylistContext
      importSource: ImportSource
      sourceHeader: unknown
      customContextId: string | null
      customGenreId: string | null
    }
    source: ImportSource
  }
): Promise<PlaylistActionState> {
  const { tracks, count, criterion, playlistInput } = input
  const billing = await getProfileBilling(profileId)

  // PRO from the first day (docs/conversion-plan.md, step 2.2). Checked before
  // the choice itself: the form shows a FREE account the split as a PRO wall
  // and never sends a count, so a count arriving here was sent by hand.
  if (!can(billing.plan, billing.status, "multi_set_split")) {
    return failure(SPLIT_COPY.proOnly[locale])
  }

  const proposal = proposeSplit(tracks)

  if (
    !proposal ||
    !proposal.counts.includes(count) ||
    !isSplitCriterion(criterion) ||
    (criterion === "harmonic" && !proposal.harmonic.available)
  ) {
    return failure(SPLIT_COPY.invalidChoice[locale])
  }

  const limit = quotaFor(billing.plan, billing.status, "active_playlists")

  if (limit !== null) {
    const room = Math.max(0, limit - (await countPlaylists(profileId)))

    if (room < count) {
      return failure(
        formatTemplate(SPLIT_COPY.notEnoughRoom[locale], { count, room })
      )
    }
  }

  const energies = resolveTrackEnergies(
    tracks.map((track, index) => ({
      position: index + 1,
      bpm: track.bpm,
      energy_score: track.energy,
      genre: track.genre,
      musical_key: track.key,
      perceived_db: track.perceivedDb ?? null,
    })),
    playlistInput.context,
    playlistInput.genre
  )
  const sets = planSplit(
    tracks.map((track, index) => ({
      energy: energies[index],
      durationSeconds: track.durationSeconds,
      bpm: track.bpm,
    })),
    count,
    criterion,
    { genre: playlistInput.genre, context: playlistInput.context }
  )

  const created: string[] = []

  try {
    for (const set of sets) {
      const playlist = await createPlaylistWithTracks(
        profileId,
        {
          ...playlistInput,
          name: formatTemplate(SPLIT_COPY.setName[locale], {
            name: playlistInput.name,
            number: set.number,
            total: sets.length,
          }),
        },
        set.order.map((index) => importedTrackWrite(tracks[index]))
      )

      created.push(playlist.id)
    }
  } catch (error) {
    for (const id of created) {
      try {
        await deletePlaylist(profileId, id)
      } catch (cleanupError) {
        logError("playlist.split_rollback_failed", cleanupError, { profileId, playlistId: id })
      }
    }

    const limited = playlistLimitFailure(error, locale, profileId)

    if (limited) {
      return limited
    }

    logError("playlist.split_import_failed", error, { profileId, count, criterion })
    return failure(ACTION_COPY.genericError[locale])
  }

  // Still one event for the whole import, so the count of `playlist_created`
  // means what it meant before. `playlistId` is the first set — the one the
  // night starts with — and `playlistIds` names all of them, in playing order,
  // because a funnel that follows only `playlistId` sees one set of several.
  captureServerEvent(profileId, "playlist_created", {
    playlistId: created[0],
    playlistIds: created.join(","),
    via: "import",
    source: input.source,
    trackCount: tracks.length,
    genre: playlistInput.genre,
    context: playlistInput.context,
    splitInto: sets.length,
    splitCriterion: criterion,
  })

  revalidatePath("/dashboard/playlists")
  revalidatePath("/dashboard")
  redirect(
    `/dashboard/playlists/split?ids=${created.join(",")}&criterion=${criterion}`
  )
}

export interface AudioImportResult {
  ok: boolean
  message?: string
  playlistId?: string
  /** A first import: go straight to the analysis. */
  analyze?: boolean
  /** As on PlaylistActionState: answer with this sales wall, not an error line. */
  wall?: SalesWall | null
}

/**
 * Creates a playlist from client-parsed audio-file tags ("from your music
 * files"). The browser reads each file's embedded tags with music-metadata
 * and sends ONLY the parsed metadata — audio bytes never reach the server.
 * That JSON is the trust boundary: createAudioImportSchema sanitizes strings
 * and coerces out-of-range numbers to null before anything is persisted.
 * Direct-call action (like reorderTracksAction); returns the playlist id so
 * the preview UI can surface errors inline and navigate on success.
 */
export async function importAudioFilesAction(
  payload: unknown
): Promise<AudioImportResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "import", locale)

  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  const parsed = createAudioImportSchema(locale).safeParse(payload)

  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? ACTION_COPY.genericError[locale],
    }
  }

  const contextChoice = await resolveContextChoice(
    profile.id,
    parsed.data.context
  )

  if (!contextChoice) {
    return { ok: false, message: ACTION_COPY.pickContext[locale] }
  }

  // Shape the validated tracks as ImportedTrack so detectGenres and the
  // replaceTracks mapping below mirror the file-export import path.
  const tracks: ImportedTrack[] = parsed.data.tracks.map((track) => ({
    artist: track.artist,
    name: track.name,
    bpm: track.bpm,
    key: track.key,
    genre: track.genre,
    energy: track.energy,
    energySource: track.energySource,
    sourceUri: track.sourceUri,
    comment: track.comment,
    durationSeconds: track.durationSeconds,
    audioFeatures: track.audioFeatures,
  }))

  const { dominant } = detectGenres(tracks)
  const genreChoice =
    parsed.data.genre === ""
      ? null
      : await resolveGenreChoice(profile.id, parsed.data.genre)
  const genre: SupportedGenre = genreChoice?.base ?? dominant ?? "house"

  const name =
    parsed.data.name ||
    // "Imported audio set" / "Set importado de audio"
    formatTemplate(ACTION_COPY.importedSetName[locale], { source: "audio" })

  let playlistId: string

  try {
    // Playlist and tracks together, or neither (IMP.1).
    const playlist = await createPlaylistWithTracks(
      profile.id,
      {
      name,
      genre,
      context: contextChoice.base,
      importSource: "files",
      customContextId: contextChoice.customId,
      customGenreId: genreChoice?.customId ?? null,
      },
      tracks.map((track) => ({
        artist: track.artist || "Unknown artist",
        name: track.name || "Untitled",
        bpm: track.bpm,
        energyScore: track.energy,
        sourceUri: track.sourceUri,
        musicalKey: track.key,
        // Read from each file's key tag in the browser; this path never
        // stores a detected key (components/playlists/audio-files-import.tsx).
        musicalKeySource: "file_tag" as const,
        genre: track.genre,
        comment: track.comment,
        durationSeconds: track.durationSeconds,
        perceivedDb: null,
        audioFeatures: track.audioFeatures ?? null,
      }))
    )
    playlistId = playlist.id
  } catch (error) {
    const limited = playlistLimitFailure(error, locale, profile.id)
    if (limited) {
      return { ok: false, message: limited.message ?? undefined, wall: limited.wall }
    }

    logError("playlist.audio_import_failed", error, {
      profileId: profile.id,
      trackCount: tracks.length,
    })
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  captureServerEvent(profile.id, "playlist_created", {
    playlistId,
    via: "files",
    trackCount: tracks.length,
    genre,
    context: contextChoice.base,
  })

  const analyze = await shouldAnalyzeImport(profile.id, {
    id: playlistId,
    trackCount: tracks.length,
    genre,
    context: contextChoice.base,
  })

  revalidatePath("/dashboard/playlists")
  revalidatePath("/dashboard")
  return { ok: true, playlistId, analyze }
}

/**
 * Records the order the set is in right now as "what I actually played".
 *
 * Recorded even when the order is identical to the last version, unlike an
 * ordinary capture: playing exactly what you planned is the common case, and it
 * is precisely the fact worth writing down.
 */
export async function markAsPlayedAction(
  playlistId: string
): Promise<ReorderResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  const billing = await getProfileBilling(profile.id)

  if (!can(billing.plan, billing.status, "planned_vs_played")) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const playlist = await getOwnedPlaylistWithTracks(profile.id, playlistId)

  if (!playlist || playlist.tracks.length === 0) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  await captureVersion(
    playlistId,
    playlist.tracks,
    playlist.genre,
    playlist.context,
    "played"
  )

  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

export interface CompareResult {
  ok: boolean
  message?: string
  comparison?: VersionComparison
}

/**
 * Compares a stored version against the order the set is in now.
 *
 * Fetched on demand rather than computed for every version when the page renders:
 * a playlist keeps up to twenty versions and a reader opens at most one or two.
 */
export async function compareVersionAction(
  playlistId: string,
  versionId: string
): Promise<CompareResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()
  const billing = await getProfileBilling(profile.id)

  if (!can(billing.plan, billing.status, "version_history")) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const playlist = await getOwnedPlaylistWithTracks(profile.id, playlistId)

  if (!playlist) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const comparison = await compareWithCurrent(
    playlistId,
    versionId,
    playlist.tracks,
    playlist.genre,
    playlist.context
  )

  if (!comparison) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  return { ok: true, comparison }
}

/**
 * Puts the playlist back into a previous order.
 *
 * Goes through `reorderTracks`, which captures the order being replaced first, so
 * restoring is itself undoable — the DJ can always come back. That's also why this
 * is safe to offer at all.
 */
export async function restoreVersionAction(
  playlistId: string,
  versionId: string
): Promise<ReorderResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  const billing = await getProfileBilling(profile.id)

  if (!can(billing.plan, billing.status, "version_history")) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const playlist = await getOwnedPlaylistWithTracks(profile.id, playlistId)

  if (!playlist) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const version = await getVersion(playlistId, versionId)

  if (!version) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const order = restorableOrder(
    version.tracks,
    playlist.tracks.map((track) => track.id)
  )

  // Null means the set has gained a track this version says nothing about, so
  // applying it would drop that track out of the playlist. Told plainly rather
  // than silently doing something destructive.
  if (!order) {
    return { ok: false, message: ACTION_COPY.versionStale[locale] }
  }

  try {
    await reorderTracks(profile.id, playlistId, order)
  } catch (error) {
    logError("playlist.restore_version_failed", error, {
      profileId: profile.id,
      playlistId,
      versionId,
    })
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

export interface ReorderResult {
  ok: boolean
  message?: string
}

/**
 * Persists a manual set reorder. Called directly (not through a form) by the
 * tracklist's Save button with the full ordered track-id list.
 */
export async function reorderTracksAction(
  playlistId: string,
  orderedTrackIds: string[]
): Promise<ReorderResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  if (
    !playlistId ||
    !Array.isArray(orderedTrackIds) ||
    orderedTrackIds.length === 0
  ) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  try {
    await reorderTracks(profile.id, playlistId, orderedTrackIds)
  } catch (error) {
    logError("playlist.reorder_action_failed", error, {
      profileId: profile.id,
      playlistId,
    })
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  revalidatePath("/dashboard")
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Custom contexts & genres ("behaves like"): user-owned labels mapped to a
// base context/genre. The playlist stores the base enum (the engine never
// sees customs) plus a display-only link to the custom entry.
// ---------------------------------------------------------------------------

const TAXONOMY_COPY = DASHBOARD_COPY.taxonomy

export async function createCustomTaxonomyAction(
  _prevState: TaxonomyActionState,
  formData: FormData
): Promise<TaxonomyActionState> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited) {
    return { ok: false, message: rateLimited.message, createdId: null }
  }

  const kind = String(formData.get("kind") ?? "")
  const name = String(formData.get("name") ?? "")
  const behavesLike = String(formData.get("behavesLike") ?? "")

  if (kind !== "context" && kind !== "genre") {
    return {
      ok: false,
      message: ACTION_COPY.genericError[locale],
      createdId: null,
    }
  }

  try {
    const result =
      kind === "context"
        ? await createUserContext(profile.id, name, behavesLike)
        : await createUserGenre(profile.id, name, behavesLike)

    if (result.validationError) {
      const message =
        result.validationError === "limit_reached"
          ? formatTemplate(TAXONOMY_COPY.limitReached[locale], {
              max: result.limit,
            })
          : result.validationError === "duplicate_name"
            ? TAXONOMY_COPY.duplicateName[locale]
            : TAXONOMY_COPY.nameInvalid[locale]

      return { ok: false, message, createdId: null }
    }

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/playlists")

    return { ok: true, message: null, createdId: result.entry?.id ?? null }
  } catch (error) {
    logError("taxonomy.create_action_failed", error, {
      profileId: profile.id,
      kind,
    })
    return {
      ok: false,
      message: ACTION_COPY.genericError[locale],
      createdId: null,
    }
  }
}

/** Direct-call action (no form): remove a custom entry; playlists fall back to the base label. */
export async function deleteCustomTaxonomyAction(
  kind: "context" | "genre",
  id: string
): Promise<{ ok: boolean }> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)

  if (rateLimited || !id) {
    return { ok: false }
  }

  try {
    if (kind === "context") {
      await deleteUserContext(profile.id, id)
    } else {
      await deleteUserGenre(profile.id, id)
    }
  } catch (error) {
    logError("taxonomy.delete_action_failed", error, {
      profileId: profile.id,
      kind,
      id,
    })
    return { ok: false }
  }

  revalidatePath("/dashboard")
  revalidatePath("/dashboard/playlists")
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Shared sets (B2B/B3B, first slice): invite, revoke, suggest, resolve.
// ---------------------------------------------------------------------------

export interface CollaborationResult {
  ok: boolean
  message?: string
}

/**
 * Shares a set with another DJ by email.
 *
 * The entitlement check lives in the service, not here — every reason this can
 * fail is something the person typing needs to read, so the action's job is
 * turning a reason code into their language.
 */
export async function inviteCollaboratorAction(
  playlistId: string,
  email: string
): Promise<CollaborationResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  const result = await inviteCollaborator(
    profile.id,
    profile.email,
    playlistId,
    email
  )

  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "bad_email"
          ? ACTION_COPY.inviteBadEmail[locale]
          : result.reason === "self"
            ? ACTION_COPY.inviteSelf[locale]
            : result.reason === "not_entitled"
              ? ACTION_COPY.inviteNotEntitled[locale]
              : ACTION_COPY.genericError[locale],
    }
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

export async function removeCollaboratorAction(
  playlistId: string,
  collaboratorId: string
): Promise<CollaborationResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  if (!(await removeCollaborator(profile.id, playlistId, collaboratorId))) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

/**
 * Leaves a suggestion on a set.
 *
 * Revalidates both the owner's page and the collaborator's view, because the two
 * sides of one conversation are two routes and whichever one you're not on is the
 * one that would go stale.
 */
export async function addSuggestionAction(
  playlistId: string,
  body: string,
  trackId: string | null
): Promise<CollaborationResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  const result = await addSuggestion(
    profile.id,
    profile.email,
    playlistId,
    body,
    trackId
  )

  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "bad_body"
          ? ACTION_COPY.suggestionEmpty[locale]
          : result.reason === "no_access"
            ? ACTION_COPY.suggestionNoAccess[locale]
            : ACTION_COPY.genericError[locale],
    }
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  revalidatePath(`/dashboard/shared/${playlistId}`)

  return { ok: true }
}

export async function resolveSuggestionAction(
  playlistId: string,
  suggestionId: string
): Promise<CollaborationResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  if (!(await resolveSuggestion(profile.id, playlistId, suggestionId))) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  revalidatePath(`/dashboard/playlists/${playlistId}`)
  revalidatePath(`/dashboard/shared/${playlistId}`)

  return { ok: true }
}

// ---------------------------------------------------------------------------
// Enriching an existing playlist from audio files on disk.
// ---------------------------------------------------------------------------

export interface EnrichAudioResult {
  ok: boolean
  written?: number
  /** Of `written`, the tracks whose key was filled in or replaced. */
  keysWritten?: number
  bpmWritten?: number
  message?: string
}

/**
 * Writes measured BPM, key and spectral features onto tracks that already exist.
 *
 * Measured values never blank stored ones, and the key is filled in rather
 * than measured over: the file's tag first, then the detection, and only where
 * the track has no key or one we detected before (applyMeasuredAudio).
 *
 * The matching happened in the browser, where the files are, and the DJ already
 * reviewed it — this only persists what they confirmed. Features are re-validated
 * here anyway with `parseTrackAudioFeatures`: the payload crossed a network
 * boundary, and a jsonb column will accept whatever it's handed.
 *
 * Gated on `audio_analysis`, the same capability the import-time flow uses. It is
 * the same measurement; doing it to a playlist you already have shouldn't cost a
 * different plan than doing it while creating one.
 */
export async function applyMeasuredAudioAction(
  payload: unknown
): Promise<EnrichAudioResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "import", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  const parsed = createMeasuredAudioSchema().safeParse(payload)

  if (!parsed.success) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const billing = await getProfileBilling(profile.id)

  if (!can(billing.plan, billing.status, "audio_analysis")) {
    return { ok: false, message: ACTION_COPY.audioAnalysisNotEntitled[locale] }
  }

  try {
    const { written, keysWritten, bpmWritten } = await applyMeasuredAudio(
      profile.id,
      parsed.data.playlistId,
      parsed.data.updates.map((update) => {
        // The file's own tag first, then the detection. Whether either may
        // land on the stored key is decided in the write (applyMeasuredAudio).
        const key = chooseMeasuredKey(update)

        return {
          trackId: update.trackId,
          bpm: update.bpm,
          musicalKey: key?.musicalKey ?? null,
          musicalKeySource: key?.source ?? null,
          // Null rather than a rejection when the shape is wrong: the BPM and key
          // are the part the DJ came for, and losing them because one feature field
          // arrived malformed would be the wrong trade. Null keeps whatever
          // features were stored before.
          audioFeatures:
            (parseTrackAudioFeatures(update.features) as unknown as Json) ?? null,
        }
      })
    )

    revalidatePath(`/dashboard/playlists/${parsed.data.playlistId}`)
    revalidatePath(`/dashboard/playlists/${parsed.data.playlistId}/analysis`)

    return { ok: true, written, keysWritten, bpmWritten }
  } catch (error) {
    logError("playlist.audio_enrich_failed", error, {
      profileId: profile.id,
      playlistId: parsed.data.playlistId,
    })

    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }
}

// ---------------------------------------------------------------------------
// Turn-based editing on a shared set.
// ---------------------------------------------------------------------------

export interface TurnResult {
  ok: boolean
  message?: string
}

/** Claims the pen on a shared set. */
export async function takeEditTurnAction(
  playlistId: string
): Promise<TurnResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const result = await takeEditLock(profile.id, profile.email, playlistId)

  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "held"
          ? ACTION_COPY.turnHeld[locale]
          : result.reason === "no_access"
            ? ACTION_COPY.turnNoAccess[locale]
            : ACTION_COPY.genericError[locale],
    }
  }

  revalidatePath(`/dashboard/shared/${playlistId}`)
  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

/** Hands it back. */
export async function releaseEditTurnAction(
  playlistId: string
): Promise<TurnResult> {
  const profile = await requireProfile()

  await releaseEditLock(profile.id, playlistId)

  revalidatePath(`/dashboard/shared/${playlistId}`)
  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

/**
 * Reorders a shared set, if the caller holds the turn.
 *
 * A separate action from `reorderTracksAction` rather than a branch inside it.
 * That one is the owner's path and checks ownership; folding two authorisation
 * models into one function is how the weaker of the two ends up applying to both.
 *
 * The lock is re-checked here rather than trusted from the render that drew the
 * buttons: a page open since before the turn expired would otherwise write on a
 * turn it no longer has.
 */
export async function reorderSharedTracksAction(
  playlistId: string,
  orderedTrackIds: string[]
): Promise<ReorderResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "mutation", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  if (!Array.isArray(orderedTrackIds) || orderedTrackIds.length === 0) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  // Access, explicitly, before the lock. The lock check alone was sound — you
  // cannot become the holder without passing `mayHoldLock` — but that is an
  // authorisation two hops away in another function, and `reorderTracksAsLockHolder`
  // verifies nothing itself. One change to how an expired lock resolves and this
  // becomes "any signed-in user can reorder any playlist".
  //
  // The same refusal either way: a caller with no access must not be able to
  // tell "you lost the turn" from "that set isn't yours".
  const hasAccess = await mayHoldLock(profile.id, profile.email, playlistId)
  const state = hasAccess
    ? await getLockState(profile.id, playlistId)
    : null

  if (!state || !mayWrite(state)) {
    return { ok: false, message: ACTION_COPY.turnLost[locale] }
  }

  try {
    await reorderTracksAsLockHolder(profile.id, playlistId, orderedTrackIds)
  } catch (error) {
    logError("playlist.shared_reorder_failed", error, {
      profileId: profile.id,
      playlistId,
    })
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  // Renewed after a successful write, so an active editor never hits the expiry.
  await touchEditLock(profile.id, playlistId)

  revalidatePath(`/dashboard/shared/${playlistId}`)
  revalidatePath(`/dashboard/playlists/${playlistId}`)

  return { ok: true }
}

// ---------------------------------------------------------------------------
// Filling in BPM and key by looking tracks up by name.
// ---------------------------------------------------------------------------

export interface TitleLookupResult {
  ok: boolean
  /** How many tracks gained something. */
  written?: number
  /** How many were asked about, so the DJ can see what didn't match. */
  asked?: number
  message?: string
}

/**
 * Looks up the tracks of a playlist that have no BPM, and writes what comes back.
 *
 * Explicitly invoked, never on a timer or on import: this sends artist and title
 * to a third party, and the DJ agrees to that per playlist with the recipient
 * named. The audio promise is untouched — no audio is uploaded here or anywhere —
 * but a track name is still their data leaving their machine.
 *
 * Only tracks missing a BPM are asked about. Re-asking about a track that already
 * has one would spend the rate limit to overwrite better data with worse: a
 * measured value or a value from the DJ's own tags beats a crowd-contributed one.
 */
export async function lookupTitlesAction(
  playlistId: string
): Promise<TitleLookupResult> {
  const profile = await requireProfile()
  const locale = await getRequestLocale()

  const rateLimited = await rateLimitFailure(profile.id, "import", locale)
  if (rateLimited) {
    return { ok: false, message: rateLimited.message ?? undefined }
  }

  if (!isTitleLookupConfigured()) {
    return { ok: false, message: ACTION_COPY.lookupUnavailable[locale] }
  }

  const billing = await getProfileBilling(profile.id)

  // Its own capability, at PRO+. Measuring audio and looking a title up fill the
  // same two fields, which is why this used to share that gate — but the tier
  // rule keys on cost, not on output, and only one of the two spends someone
  // else's rate limit.
  if (!can(billing.plan, billing.status, "title_lookup")) {
    return { ok: false, message: ACTION_COPY.audioAnalysisNotEntitled[locale] }
  }

  const playlist = await getOwnedPlaylistWithTracks(profile.id, playlistId)

  if (!playlist) {
    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }

  const missing = playlist.tracks.filter((track) => track.bpm === null)

  if (missing.length === 0) {
    return { ok: true, written: 0, asked: 0 }
  }

  try {
    const outcomes = await lookupTracks(
      missing.map((track) => ({
        trackId: track.id,
        artist: track.artist,
        title: track.name,
      }))
    )

    const updates = outcomes
      .filter((outcome) => outcome.result !== null)
      .map((outcome) => ({
        trackId: outcome.trackId,
        bpm: outcome.result!.bpm,
        musicalKey: outcome.result!.musicalKey,
        // Fills an empty key only: a crowd-sourced key never replaces one the
        // track already has (replaceableKeySources).
        musicalKeySource: "lookup" as const,
        // No spectral features from a lookup: those describe the audio, and we
        // never heard it. Null leaves the column as it is, so features measured
        // earlier survive, and a track never analysed stays distinguishable
        // from one that was, which the energy scorer depends on.
        audioFeatures: null,
      }))

    const { written } = await applyMeasuredAudio(profile.id, playlistId, updates)

    revalidatePath(`/dashboard/playlists/${playlistId}`)
    revalidatePath(`/dashboard/playlists/${playlistId}/analysis`)

    return { ok: true, written, asked: missing.length }
  } catch (error) {
    logError("playlist.title_lookup_failed", error, {
      profileId: profile.id,
      playlistId,
    })

    return { ok: false, message: ACTION_COPY.genericError[locale] }
  }
}

/** The analysis page asks once; this is what makes «once» true. */
export async function claimHeardFromAction(): Promise<boolean> {
  const profile = await requireProfile()

  return claimHeardFrom(profile.id)
}

export async function answerHeardFromAction(answer: string): Promise<boolean> {
  const profile = await requireProfile()

  return isHeardFrom(answer) ? answerHeardFrom(profile.id, answer) : false
}
