/**
 * Who built it, for the landing's story section.
 *
 * `photo` is null until the picture exists, and the section then shows the name
 * alone, with no empty frame. To add it: save the file as
 * `public/landing/founder.webp` (square, 320 px or more) and put
 * "/landing/founder.webp" here. tests/landing.test.ts fails if the file and this
 * value disagree, in either direction.
 */
export const FOUNDER: {
  name: string
  artistName: string
  photo: string | null
} = {
  name: "Robertino Calcaterra",
  artistName: "ROBERTINOC",
  photo: null,
}
