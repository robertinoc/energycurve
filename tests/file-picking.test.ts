import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { isAudioFile, looksLikeAudio } from "@/lib/playlists/audio-sniff"
import { decodeUploadedText } from "@/lib/playlists/decode-upload"
import { assessImport } from "@/lib/playlists/import-readiness"
import { splitFilenameToArtistTitle } from "@/lib/playlists/parse-audio-tags"
import { canPickFolder, isIosDevice } from "@/lib/tools/file-device"
import { convertPlaylistFile, ConversionError } from "@/lib/tools/playlist-converter"
import { AUDIO_ACCEPT, AUDIO_FILE_EXTENSIONS } from "@/lib/tools/upload-accept"

import {
  AUDIO_FILES,
  CONVERTER_FILES,
  INVALID_FILE,
  PLAYLIST_FILES,
} from "./fixtures/picked-files"

const bytes = (buffer: Buffer) => new Uint8Array(buffer).buffer as ArrayBuffer

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
const IPAD =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15"
const ANDROID = (chrome: number) =>
  `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome}.0.0.0 Mobile Safari/537.36`

describe("the device", () => {
  it("knows an iPhone and an iPad that says it is a Mac, and not a Mac", () => {
    expect(isIosDevice({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(true)
    expect(isIosDevice({ userAgent: IPAD, maxTouchPoints: 5 })).toBe(true)
    expect(isIosDevice({ userAgent: IPAD, maxTouchPoints: 0 })).toBe(false)
    expect(isIosDevice({ userAgent: ANDROID(140), maxTouchPoints: 5 })).toBe(false)
  })

  it("offers a folder only where one can really be picked", () => {
    const ios = (userAgent: string) => canPickFolder({ userAgent, maxTouchPoints: 5 }, true)

    expect(ios(IPHONE)).toBe(true)
    expect(ios(IPAD)).toBe(false)
    expect(ios("Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) Mobile/15E148")).toBe(false)
    expect(ios("Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148")).toBe(true)
    expect(canPickFolder({ userAgent: ANDROID(131) }, true)).toBe(false)
    expect(canPickFolder({ userAgent: ANDROID(132) }, true)).toBe(true)
    expect(canPickFolder({ userAgent: ANDROID(140) }, false)).toBe(false)
  })
})

describe("a playlist is what it contains", () => {
  it.each(PLAYLIST_FILES)("imports $name", ({ buffer }) => {
    expect(assessImport(decodeUploadedText(bytes(buffer)))).toMatchObject({
      kind: "ready",
      tracks: 6,
    })
  })

  it("refuses a picture", () => {
    expect(assessImport(decodeUploadedText(bytes(INVALID_FILE.buffer))).kind).toBe(
      "unrecognised"
    )
  })

  it.each(CONVERTER_FILES)("converts $name", ({ name, buffer }) => {
    const result = convertPlaylistFile(name, decodeUploadedText(bytes(buffer)))

    expect(result.files[0].trackCount).toBeGreaterThan(0)
    expect(result.files[0].filename).not.toMatch(/\.(nml|m3u8?) \d/i)
  })

  it("names the NML after the playlist, without the copy number", () => {
    const m3u8 = "#EXTM3U\n#EXTINF:1,A - B\n/Music/b.mp3\n"

    expect(convertPlaylistFile("my set.m3u8 4", m3u8).files[0].filename).toBe("my set.nml")
  })

  it.each([
    ["a picture", INVALID_FILE.name, decodeUploadedText(bytes(INVALID_FILE.buffer))],
    ["a shopping list", "set.m3u8", "milk\nbread\n"],
    ["a Rekordbox XML", "set.nml", "<?xml version='1.0'?><DJ_PLAYLISTS></DJ_PLAYLISTS>"],
  ])("does not convert %s", (_label, name, contents) => {
    expect(() => convertPlaylistFile(name, contents)).toThrow(ConversionError)
  })
})

describe("audio is recognised by name or by content", () => {
  it.each(AUDIO_FILES)("$name, and the same bytes with a phone's name", async ({ name, buffer }) => {
    for (const odd of [name, `${name} 1`, "download"]) {
      // m4a without an M4A brand is the one case that needs its name.
      expect(await isAudioFile(new File([new Uint8Array(buffer)], odd)), odd).toBe(true)
    }
  })

  it("does not take a video, a photo or a UTF-16 text for audio", () => {
    const head = (text: string) => new Uint8Array(Buffer.from(text, "latin1"))

    expect(looksLikeAudio("clip", head("\0\0\0\x18ftypqt  "))).toBe(false)
    expect(looksLikeAudio("clip.mov", head("\0\0\0\x18ftypisom"))).toBe(false)
    expect(looksLikeAudio("IMG", head("\0\0\0\x18ftypheic"))).toBe(false)
    expect(looksLikeAudio("list", new Uint8Array([0xff, 0xfe, 0x23, 0x00]))).toBe(false)
    expect(looksLikeAudio(INVALID_FILE.name, new Uint8Array(INVALID_FILE.buffer))).toBe(false)
  })

  it("reads artist and title past the number of a copy", () => {
    expect(splitFilenameToArtistTitle("Artist - Title.mp3 2")).toEqual({
      artist: "Artist",
      name: "Title",
    })
  })

  it("has one list of formats", () => {
    for (const extension of AUDIO_FILE_EXTENSIONS) {
      expect(AUDIO_ACCEPT).toContain(`.${extension}`)
    }
  })
})

describe("every picker", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      const path = join(dir, entry)
      if (statSync(path).isDirectory()) {
        return entry === "backstage" ? [] : files(path)
      }
      return path.endsWith(".tsx") ? [path] : []
    })

  it("takes its filter from the device hook, never a literal", () => {
    const pickers = [...files("app"), ...files("components")].filter((path) =>
      readFileSync(path, "utf8").includes('type="file"')
    )

    expect(pickers.length).toBe(6)

    for (const path of pickers) {
      const source = readFileSync(path, "utf8")

      expect(source, path).toContain("usePickerAccept(")
      expect(source, path).not.toMatch(/accept=(?!\{accept\})/)
    }
  })
})
