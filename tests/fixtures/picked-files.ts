import { asCsv, asM3u8, asRekordboxXml, asTraktorNml, syntheticPlaylist } from "./playlists"

/**
 * One sample per format a picker offers, built here so there is no binary to
 * keep. Every one of them is also offered under a name a phone might give it.
 */
const tracks = syntheticPlaylist({ length: 6 })

const utf8 = (text: string) => Buffer.from(text, "utf8")
const utf16le = (text: string) =>
  Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")])

const rekordboxTxt = [
  "#\tTrack Title\tArtist\tBPM\tKey",
  ...tracks.map((_, i) => `${i + 1}\tTrack ${i + 1}\tArtist\t${124 + i}.00\t8A`),
].join("\r\n")

const plainM3u = tracks.map((_, i) => `/Music/Artist - Track ${i + 1}.mp3`).join("\n")

export const PLAYLIST_SAMPLES = {
  rekordboxXml: utf8(asRekordboxXml(tracks)),
  rekordboxTxtUtf16: utf16le(rekordboxTxt),
  traktorNml: utf8(asTraktorNml(tracks)),
  m3u8: utf8(asM3u8(tracks)),
  m3u: utf8(asM3u8(tracks)),
  csv: utf8(asCsv(tracks)),
  txt: utf8(asCsv(tracks, { delimiter: "\t" })),
} as const

export const PLAYLIST_FILES: { name: string; buffer: Buffer }[] = [
  { name: "set.xml", buffer: PLAYLIST_SAMPLES.rekordboxXml },
  { name: "set.txt", buffer: PLAYLIST_SAMPLES.rekordboxTxtUtf16 },
  { name: "set.nml", buffer: PLAYLIST_SAMPLES.traktorNml },
  { name: "set.m3u8", buffer: PLAYLIST_SAMPLES.m3u8 },
  { name: "set.m3u", buffer: PLAYLIST_SAMPLES.m3u },
  { name: "set.csv", buffer: PLAYLIST_SAMPLES.csv },
  { name: "tracks.txt", buffer: PLAYLIST_SAMPLES.txt },
  { name: "set.nml 4", buffer: PLAYLIST_SAMPLES.traktorNml },
  { name: "SET (1).XML", buffer: PLAYLIST_SAMPLES.rekordboxXml },
  { name: "export", buffer: PLAYLIST_SAMPLES.traktorNml },
]

export const CONVERTER_FILES: { name: string; buffer: Buffer }[] = [
  { name: "set.nml", buffer: PLAYLIST_SAMPLES.traktorNml },
  { name: "set.nml 4", buffer: PLAYLIST_SAMPLES.traktorNml },
  { name: "export", buffer: PLAYLIST_SAMPLES.traktorNml },
  { name: "set.m3u8", buffer: PLAYLIST_SAMPLES.m3u8 },
  { name: "SET (1).M3U", buffer: utf8(plainM3u) },
  { name: "set.txt", buffer: utf16le(asM3u8(tracks)) },
]

/** A picture someone picked by mistake. */
export const INVALID_FILE = {
  name: "photo.jpg",
  buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]),
}

const chunk = (head: string, size = 64) =>
  Buffer.concat([Buffer.from(head, "latin1"), Buffer.alloc(size)])

function wav() {
  const header = Buffer.alloc(44)
  header.write("RIFF", 0)
  header.writeUInt32LE(36 + 800, 4)
  header.write("WAVEfmt ", 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(8000, 24)
  header.writeUInt32LE(16000, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write("data", 36)
  header.writeUInt32LE(800, 40)
  return Buffer.concat([header, Buffer.alloc(800)])
}

/** The first bytes of each audio format, which is what gets a file recognised. */
export const AUDIO_SAMPLES: Record<string, Buffer> = {
  mp3: Buffer.concat(Array(4).fill(Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(413)]))),
  m4a: chunk("\0\0\0\x18ftypM4A \0\0\0\0M4A isom"),
  aac: Buffer.concat([Buffer.from([0xff, 0xf1, 0x50, 0x80, 0x02, 0x1f, 0xfc]), Buffer.alloc(64)]),
  flac: chunk("fLaC\x80\0\0\x22"),
  wav: wav(),
  aiff: chunk("FORM\0\0\0\x2eAIFF"),
  aif: chunk("FORM\0\0\0\x2eAIFF"),
  ogg: chunk("OggS\0\x02"),
  opus: chunk("OggS\0\x02"),
}

export const AUDIO_FILES = Object.entries(AUDIO_SAMPLES).map(([ext, buffer]) => ({
  name: `Artist - Sample ${ext.toUpperCase()}.${ext}`,
  buffer,
}))
