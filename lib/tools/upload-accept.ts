/**
 * Every format a file picker offers, in one place.
 *
 * On its own, with no imports, because the landing's hero box reads it and must
 * not pull in a parser to learn a list of extensions.
 *
 * These are `accept` hints, never the verdict: what a file is gets decided by
 * reading it. And on iOS they are not sent at all (`lib/tools/file-device.ts`).
 */

/** File extensions we treat as audio. */
export const AUDIO_FILE_EXTENSIONS = [
  "mp3",
  "m4a",
  "aac",
  "flac",
  "wav",
  "aiff",
  "aif",
  "ogg",
  "opus",
] as const

export const AUDIO_ACCEPT = [
  "audio/*",
  ...AUDIO_FILE_EXTENSIONS.map((extension) => `.${extension}`),
].join(",")

/** The playlist exports the free energy-curve tool reads. */
export const TOOL_UPLOAD_ACCEPT = ".xml,.nml,.m3u8,.m3u,.csv,.txt"

/** The same exports on the dashboard's import form, with the MIME types. */
export const DJ_IMPORT_ACCEPT =
  ".xml,.nml,.txt,.csv,.m3u8,.m3u,text/xml,application/xml,text/plain,text/csv,audio/x-mpegurl"

export const CONVERTER_ACCEPT = ".nml,.m3u8,.m3u"

/** The largest export the import action takes (full collections can be big). */
export const IMPORT_MAX_FILE_BYTES = 12 * 1024 * 1024

/**
 * The tools that read in the browser have no server limit. This one only stops
 * a video, picked by mistake, from being decoded as text.
 */
export const TOOL_MAX_FILE_BYTES = 100 * 1024 * 1024
