import { verificarStatus, listarProdutos } from '../services/produtos.js';

export function setup() {
  if (verificarStatus().status !== 200) {
    throw new Error('A API não está no ar');
  }
  const res = listarProdutos(50);
  return { produtoIds: res.json('items').map((p) => p.id) };
}
