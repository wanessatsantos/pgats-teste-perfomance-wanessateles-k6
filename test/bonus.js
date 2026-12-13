import { montarOpcoes } from '../utils/opcoes.js';

export { setup } from '../utils/setup.js';
export { compra } from '../scenarios/compra.js';
export { catalogo } from '../scenarios/catalogo.js';

// 20 usuários virtuais e 50 iterações por segundo
export const options = montarOpcoes(20, 50);
