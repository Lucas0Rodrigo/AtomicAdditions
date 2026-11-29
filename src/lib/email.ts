const EMAIL_RE = /^[A-Za-z0-9!#

export function isValidContactEmail(value: string): boolean {
  const email = value.trim()
  const at = email.indexOf('@')
  return email.length <= 254 && at > 0 && at <= 64 && EMAIL_RE.test(email)
}

export function mailtoHref(value: string): string | null {
  const email = value.trim()
  if (!isValidContactEmail(email)) return null
  const at = email.indexOf('@')
  return `mailto:${encodeURIComponent(email.slice(0, at))}@${encodeURIComponent(email.slice(at + 1))}`
}
*+_-]+(?:\.[A-Za-z0-9!#

export function isValidContactEmail(value: string): boolean {
  const email = value.trim()
  const at = email.indexOf('@')
  return email.length <= 254 && at > 0 && at <= 64 && EMAIL_RE.test(email)
}

export function mailtoHref(value: string): string | null {
  const email = value.trim()
  if (!isValidContactEmail(email)) return null
  const at = email.indexOf('@')
  return `mailto:${encodeURIComponent(email.slice(0, at))}@${encodeURIComponent(email.slice(at + 1))}`
}
*+_-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/

export function isValidContactEmail(value: string): boolean {
  const email = value.trim()
  const at = email.indexOf('@')
  return email.length <= 254 && at > 0 && at <= 64 && EMAIL_RE.test(email)
}

export function mailtoHref(value: string): string | null {
  const email = value.trim()
  if (!isValidContactEmail(email)) return null
  const at = email.indexOf('@')
  return `mailto:${encodeURIComponent(email.slice(0, at))}@${encodeURIComponent(email.slice(at + 1))}`
}
