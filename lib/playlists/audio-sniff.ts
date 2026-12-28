import { isAudioFileName } from "@/lib/playlists/parse-audio-tags"

/**
 * Whether a file is audio, by its name or, failing that, by its first bytes.
 *
 * A phone's Files app renames copies ("track.mp3 1") and some shares arrive with
 * no extension, so the name alone turns good files away.
 */
export async function isAudioFile(file: File): Promise<boolean> {
  if (isAudioFileName(file.name)) {
    return true
  }

  return looksLikeAudio(
    file.name,
    new Uint8Array(await file.slice(0, 12).arrayBuffer())
  )
}

export function looksLikeAudio(name: string, head: Uint8Array): boolean {
  const text = (from: number, to: number) =>
    String.fromCharCode(...head.subarray(from, to))

  if (text(0, 3) === "ID3" || text(0, 4) === "fLaC" || text(0, 4) === "OggS") {
    return true
  }

  if (text(0, 4) === "RIFF") {
    return text(8, 12) === "WAVE"
  }

  if (text(0, 4) === "FORM") {
    return text(8, 12) === "AIFF" || text(8, 12) === "AIFC"
  }

  // MP4 is also video and photos. Only the audio brands, unless the name says so.
  if (text(4, 8) === "ftyp") {
    return /^M4[AB]/.test(text(8, 12)) || /\.(m4a|aac)\b/i.test(name)
  }

  // An MPEG or ADTS frame header. FF FE is left out: it opens a UTF-16 file.
  return (
    head.length > 2 &&
    head[0] === 0xff &&
    head[1] !== 0xfe &&
    (head[1] & 0xe0) === 0xe0 &&
    (head[2] & 0xf0) !== 0xf0
  )
}
