/**
 * What the file picker of this device can do.
 *
 * iOS turns `accept` into the system types it knows and greys out everything
 * else. It has none for `.nml` or `.opus`, and a copy such as "set.nml 4" has no
 * usable extension at all, so there the only picker that works is one with no
 * filter. Sources: docs/qa/telefono-archivos-2026-12.md.
 */
export interface DeviceHints {
  userAgent: string
  maxTouchPoints?: number
}

export function isIosDevice({ userAgent, maxTouchPoints = 0 }: DeviceHints) {
  return (
    /iPhone|iPad|iPod/.test(userAgent) ||
    // iPadOS asks for desktop sites by calling itself a Mac; a Mac has no touch.
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  )
}

/**
 * Whether "choose a folder" really chooses one. iOS has had the property since
 * 11.3 but only honours it from 18.4, and Chrome on Android from 132, so asking
 * whether the property exists is not enough.
 */
export function canPickFolder(
  hints: DeviceHints,
  hasDirectoryProperty: boolean
): boolean {
  if (!hasDirectoryProperty) {
    return false
  }

  const { userAgent } = hints

  if (isIosDevice(hints)) {
    // Safari names itself in "Version/"; an app on the home screen only names
    // the system.
    const version =
      /Version\/(\d+)\.(\d+)/.exec(userAgent) ?? /OS (\d+)_(\d+)/.exec(userAgent)

    if (!version) {
      return false
    }

    const [major, minor] = [Number(version[1]), Number(version[2])]

    return major > 18 || (major === 18 && minor >= 4)
  }

  const androidChrome = /Android.*Chrome\/(\d+)/.exec(userAgent)

  return androidChrome ? Number(androidChrome[1]) >= 132 : true
}
