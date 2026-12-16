/** Conventional Commits, checado no commit (Husky) e de novo no CI. */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Mensagens em português usam nomes próprios e siglas; o corpo explica o porquê em frases inteiras.
    'subject-case': [0],
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
    'header-max-length': [2, 'always', 100],
  },
};
