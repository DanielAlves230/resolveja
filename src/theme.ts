/**
 * Identidade visual do ResolveJá.
 * Amarelo de trena + azul-marinho de macacão de obra, sobre fundo cinza-cimento.
 * O amarelo é reservado para o que importa: topo das telas, progresso do pedido e estrelas.
 */
export const colors = {
  tape: '#FFC629', // amarelo trena
  tapeSoft: '#FFF0BF',
  ink: '#14204A', // azul macacão: texto principal e botões
  inkPressed: '#0C1534',
  body: '#36415E',
  muted: '#5D6782',
  concrete: '#E8EBEE', // fundo
  paper: '#FFFFFF',
  line: '#D2D7DE',
  ok: '#137A4B',
  okSoft: '#DDF2E7',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
};

export const fonts = {
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semi: 'Barlow_600SemiBold',
  bold: 'Barlow_700Bold',
  // Condensada, para títulos, números e preços (lembra placa de sinalização).
  title: 'BarlowCondensed_700Bold',
  display: 'BarlowCondensed_800ExtraBold',
  numeral: 'BarlowCondensed_600SemiBold',
};

export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

/** Em janelas estreitas do navegador, o app fica numa coluna do tamanho de um celular. */
export const MAX_APP_WIDTH = 480;

/** A partir desta largura o navegador mostra o layout de computador, com menu lateral. */
export const WIDE_FROM = 960;
export const SIDEBAR_WIDTH = 236;
/** Largura máxima do conteúdo no computador: listas e grades, e telas de formulário. */
export const PAGE_WIDTH = 1160;
export const FORM_WIDTH = 720;
