import {
  ArrowLeftRight,
  BookOpen,
  Compass,
  Download,
  FileAudio,
  GitCompareArrows,
  HelpCircle,
  LineChart,
  Newspaper,
  Tag,
  Wrench,
} from "lucide-react"

import type { NavEntry } from "@/components/marketing/landing-navbar"
import { outboundHref, STAGELINK_URL } from "@/lib/attribution/utm"
import { localizedPath } from "@/lib/content/locale-routing"
import type { ResolvedSiteCopy } from "@/lib/content/site-copy"

/**
 * The bar's menus, for every page that shows the bar: the landing and /pricing.
 *
 * One list, so the two can't drift. The only difference is where a section link
 * points: on the landing `#story` is on the page; anywhere else it has to carry
 * the landing's address, the way the footer does it.
 */
export function buildPublicNav(
  copy: ResolvedSiteCopy,
  { onLanding }: { onLanding: boolean }
): NavEntry[] {
  const { locale } = copy
  const section = (anchor: string) =>
    onLanding ? anchor : `${localizedPath("/", locale)}${anchor}`

  // Grouped to match the footer: what the product is, and everything around it.
  return [
    {
      kind: "group",
      label: copy.footer.product,
      items: [
        { href: section("#how-it-works"), label: copy.nav.how },
        { href: section("#features"), label: copy.nav.features },
        { href: section("#pricing"), label: copy.pricing.eyebrow },
        { href: section("#story"), label: copy.nav.story },
      ],
    },
    /*
     * Resources was five items while the site published seventy-eight URLs, and
     * the three pages no menu reached were the only ones a stranger can use
     * without an account. Grouped rather than lengthened: ten loose rows in a
     * dropdown get skimmed, four labelled blocks get read.
     *
     * "Try it free" is first because it is the only group that answers "can I
     * see this work before I sign up".
     *
     * `/guide` is deliberately absent: its index is empty — the one guide that
     * exists is `draft: true` — and sending traffic to an empty index is worse
     * than not sending it.
     */
    {
      kind: "group",
      label: copy.footer.resources,
      sections: [
        {
          label: copy.nav.groupTry,
          items: [
            {
              href: localizedPath("/tools/energy-curve", locale),
              label: copy.footer.freeTool,
              icon: LineChart,
            },
            {
              href: localizedPath("/tools/camelot-wheel", locale),
              label: copy.footer.camelotWheel,
              icon: Compass,
            },
            {
              href: localizedPath("/tools/key-bpm-compatibility", locale),
              label: copy.footer.keyBpmChecker,
              icon: GitCompareArrows,
            },
            {
              href: localizedPath("/tools/traktor-rekordbox-converter", locale),
              label: copy.footer.playlistConverter,
              icon: ArrowLeftRight,
            },
            {
              href: localizedPath("/tools", locale),
              label: copy.footer.toolsHub,
              icon: Wrench,
            },
          ],
        },
        {
          label: copy.nav.groupLearn,
          items: [
            { href: localizedPath("/blog", locale), label: copy.footer.blog, icon: Newspaper },
            {
              href: localizedPath("/glossary", locale),
              label: copy.footer.glossary,
              icon: BookOpen,
            },
            {
              href: localizedPath("/harmonic-mixing-cheat-sheet", locale),
              label: copy.footer.harmonicCheatSheet,
              icon: BookOpen,
            },
          ],
        },
        {
          label: copy.nav.groupReference,
          items: [
            {
              href: localizedPath("/import-formats", locale),
              label: copy.footer.importFormats,
              icon: FileAudio,
            },
            {
              href: localizedPath("/energy-tags", locale),
              label: copy.footer.energyTags,
              icon: Tag,
            },
            {
              href: localizedPath("/install", locale),
              label: copy.install.footerLink,
              icon: Download,
            },
          ],
        },
        {
          label: copy.nav.groupPlans,
          items: [
            {
              href: localizedPath("/pricing", locale),
              label: copy.pricing.navLabel,
              icon: Tag,
            },
            { href: section("#faq"), label: copy.nav.faq, icon: HelpCircle },
            {
              href: outboundHref(STAGELINK_URL, {
                medium: "crosspromo",
                campaign: "nav-menu",
              }),
              label: copy.footer.stagelink,
              external: true,
              icon: Compass,
            },
          ],
        },
      ],
    },
    { kind: "link", href: section("#contact"), label: copy.nav.contact },
  ]
}
