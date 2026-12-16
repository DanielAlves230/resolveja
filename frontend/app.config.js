/** Completa o app.json com o que muda conforme onde o site é publicado. */
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    // No GitHub Pages o site fica em /resolveja; no Vercel e no computador, na raiz.
    baseUrl: process.env.EXPO_BASE_URL ?? '',
  },
});
