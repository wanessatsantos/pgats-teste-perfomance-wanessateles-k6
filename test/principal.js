import { montarOpcoes } from '../utils/opcoes.js';

export { setup } from '../utils/setup.js';
export { compra } from '../scenarios/compra.js';
export { catalogo } from '../scenarios/catalogo.js';

// 2 usuários virtuais e 2 iterações por segundo
export const options = montarOpcoes(2, 2);
