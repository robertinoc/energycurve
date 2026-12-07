/**
 * Minimal WAV reader, for decoding outside the browser.
 *
 * The product decodes with `decodeAudioData`, which Node doesn't have. The
 * command-line measurement (scripts/key-accuracy.mjs) has the operating system
 * transcode each file to WAV first — macOS's `afconvert`, which reads MP3, AAC,
 * FLAC, AIFF and WAV — and reads the result here. Only the chunk walk and the
 * sample formats an encoder actually produces: 16/24/32-bit integer PCM and
 * 32-bit float, plain or WAVE_FORMAT_EXTENSIBLE.
 */

export interface DecodedWav {
  sampleRate: number
  /** One array per channel, samples in -1…1, the shape the worker takes. */
  channels: Float32Array[]
}

const PCM = 1
const IEEE_FLOAT = 3
const EXTENSIBLE = 0xfffe

function ascii(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  )
}

export function decodeWav(bytes: Uint8Array): DecodedWav {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  if (
    bytes.byteLength < 12 ||
    ascii(view, 0) !== "RIFF" ||
    ascii(view, 8) !== "WAVE"
  ) {
    throw new Error("Not a RIFF/WAVE file.")
  }

  let format: number | null = null
  let channelCount = 0
  let sampleRate = 0
  let bitsPerSample = 0
  let data: { offset: number; length: number } | null = null

  // Chunks are word-aligned: an odd-sized chunk is followed by one pad byte.
  for (let offset = 12; offset + 8 <= bytes.byteLength; ) {
    const id = ascii(view, offset)
    const size = view.getUint32(offset + 4, true)
    const body = offset + 8

    if (id === "fmt ") {
      format = view.getUint16(body, true)
      channelCount = view.getUint16(body + 2, true)
      sampleRate = view.getUint32(body + 4, true)
      bitsPerSample = view.getUint16(body + 14, true)
      if (format === EXTENSIBLE && size >= 26) {
        // The real format is the first two bytes of the sub-format GUID.
        format = view.getUint16(body + 24, true)
      }
    } else if (id === "data") {
      // A streaming encoder may leave the size unset; take what is there.
      data = {
        offset: body,
        length: Math.min(size, bytes.byteLength - body),
      }
    }

    offset = body + size + (size % 2)
  }

  if (format === null || !data) {
    throw new Error("WAV file has no fmt or data chunk.")
  }

  if (channelCount < 1 || sampleRate <= 0) {
    throw new Error("WAV file declares no channels or no sample rate.")
  }

  const bytesPerSample = bitsPerSample / 8
  const frameBytes = bytesPerSample * channelCount
  const frames = Math.floor(data.length / frameBytes)
  const channels = Array.from(
    { length: channelCount },
    () => new Float32Array(frames)
  )

  const read = sampleReader(view, format, bitsPerSample)

  for (let frame = 0; frame < frames; frame += 1) {
    const base = data.offset + frame * frameBytes
    for (let channel = 0; channel < channelCount; channel += 1) {
      channels[channel][frame] = read(base + channel * bytesPerSample)
    }
  }

  return { sampleRate, channels }
}

function sampleReader(
  view: DataView,
  format: number,
  bits: number
): (offset: number) => number {
  if (format === IEEE_FLOAT && bits === 32) {
    return (offset) => view.getFloat32(offset, true)
  }

  if (format === PCM && bits === 16) {
    return (offset) => view.getInt16(offset, true) / 32_768
  }

  if (format === PCM && bits === 24) {
    return (offset) => {
      const value =
        view.getUint8(offset) |
        (view.getUint8(offset + 1) << 8) |
        (view.getInt8(offset + 2) << 16)
      return value / 8_388_608
    }
  }

  if (format === PCM && bits === 32) {
    return (offset) => view.getInt32(offset, true) / 2_147_483_648
  }

  throw new Error(`Unsupported WAV sample format ${format}/${bits}-bit.`)
}

/**
 * The inverse, for tests and fixtures: 16-bit PCM, interleaved. Not used on any
 * product path.
 */
export function encodeWav16(channels: Float32Array[], sampleRate: number): Uint8Array {
  const channelCount = channels.length
  const frames = channels[0]?.length ?? 0
  const dataBytes = frames * channelCount * 2
  const bytes = new Uint8Array(44 + dataBytes)
  const view = new DataView(bytes.buffer)
  const write = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index))
    }
  }

  write(0, "RIFF")
  view.setUint32(4, 36 + dataBytes, true)
  write(8, "WAVE")
  write(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, PCM, true)
  view.setUint16(22, channelCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * channelCount * 2, true)
  view.setUint16(32, channelCount * 2, true)
  view.setUint16(34, 16, true)
  write(36, "data")
  view.setUint32(40, dataBytes, true)

  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channelCount; channel += 1) {
      const clamped = Math.max(-1, Math.min(1, channels[channel][frame]))
      view.setInt16(
        44 + (frame * channelCount + channel) * 2,
        Math.round(clamped * 32_767),
        true
      )
    }
  }

  return bytes
}
