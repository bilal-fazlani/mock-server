export const DOCS_URL = 'https://mock-server.bilal-fazlani.com'

/** The guide sections the dashboard links to, as paths under DOCS_URL. */
export const DOCS_PATHS = {
  home: '/',
  firstRequest: '/get-started/first-mock/#4-call-it',
  passthrough: '/building/scenarios/#scenarios-the-real-passthrough',
} as const

export type DocsTopic = keyof typeof DOCS_PATHS
