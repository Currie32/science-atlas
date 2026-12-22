// Small pieces shared by the shoot scripts (step h8), with no side effects on import, so a test can use them.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
/** False only for an http(s) URL on another machine: Node's fetch ignores HTTPS_PROXY, so it cannot check one that Chrome may well reach. */
export function canCheckUrl(url) {
  if (!URL.canParse(url)) return true;
  const u = new URL(url);
  return !/^https?:$/.test(u.protocol) || LOCAL_HOSTS.has(u.hostname);
}

/** A picture under this many bytes is blank (a one-colour PNG always is); BLANK_KB=n changes the limit. */
export const blankBytes = (env = process.env) => (Number(env.BLANK_KB) || 15) * 1024;

/**
 * Takes the shot `name` with `shoot()` (async, returns { png, ... }). About one shot in 100 comes out blank (a load race): let the page
 * settle and take it again, up to two more times (`again()` first, for what has to be re-applied). Returns the last take with `blank`
 * true when it is still blank.
 */
export async function shootUntilNotBlank(name, shoot, { again, limit = blankBytes(), pause = 2000, log = console.log } = {}) {
  let shot;
  for (let take = 0; take < 3; take++) {
    if (take) { log(name, `blank (${shot.png.length} bytes): retake ${take}`); await new Promise(r => setTimeout(r, pause)); await again?.(); }
    shot = await shoot();
    if (shot.png.length >= limit) break;
  }
  return { ...shot, blank: shot.png.length < limit };
}
