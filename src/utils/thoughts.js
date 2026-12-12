export function thoughtTitle(body) {
  return body.split('\n')[0].replace(/^#+\s+/, '').slice(0, 80).trim()
}
