/**
 * api/index.js is the only file that knows where the backend lives.
 *
 * In Homework 3 the posts were imported from a json file at build time, so no file
 * ever needed to know an address. Now the data comes over the network, so something
 * has to hold the url and attach the token. Doing it here means the store actions
 * call request('/posts') and never mention a url, a header or a port.
 *
 * The payoff is that moving the backend (a different port, or a deployed address
 * later) is one constant instead of eleven call sites.
 */

/**
 * ### API_URL ###
 * The Express server from node-backend/server.js. Hard-coded on purpose, because
 * during the discussion the backend runs on the same laptop as the Vue dev server,
 * so there is nothing to configure.
 *
 * This is NOT import.meta.env.BASE_URL. BASE_URL is the /wad-ba-project/ prefix that
 * Vite adds to our own assets. The backend is a separate process on a separate port,
 * so it must be written out in full, including http:// and the port.
 */
export const API_URL = 'http://localhost:3000'

/**
 * ### request() ###
 * One wrapper around fetch, so the four rules below are written once and not in every
 * store action.
 *
 * @param {string} path     a path starting with a slash, like '/posts'
 * @param {object} options  method, body (plain object), token
 * @returns {Promise<any>}  the parsed JSON, or null for a 204 response
 */
export async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {}

  // Only set Content-Type when there is a body. A GET that claims to send JSON but
  // sends nothing is legal, but it is noise and some servers reject it.
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  // This is the whole JWT mechanism on the client side: put the token in the
  // Authorization header. The server's authenticateToken reads it back and verifies
  // the signature. Nothing else on the client has to know the token exists.
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  } catch (err) {
    // fetch only rejects on a network failure, which here means the backend is not
    // running. A 401 or a 500 does NOT reject, it resolves with res.ok false, so
    // that case is handled below instead.
    throw new Error('Cannot reach the server. Is the backend running?')
  }

  // 204 means success with no body, which is what DELETE returns. Calling res.json()
  // on it would throw a SyntaxError, so the status is checked first.
  //
  // The .catch(() => null) covers a response that is not JSON at all, for example an
  // Express error page. Without it the caller would get a confusing parse error
  // instead of the real status code below.
  const data = res.status === 204 ? null : await res.json().catch(() => null)

  if (!res.ok) {
    // The backend answers every failure with { error: "..." }, so that message is
    // shown to the user directly. The status code is the fallback for anything that
    // did not come from our own routes.
    throw new Error((data && data.error) || `Request failed (${res.status})`)
  }
  return data
}
