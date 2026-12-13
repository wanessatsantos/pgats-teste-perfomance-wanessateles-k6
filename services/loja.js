import http from 'k6/http';
import { BASE_URL } from '../utils/config.js';


function comToken(token) {
  return { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } };
}

export function adicionarProdutoAoCarrinho(token, productId) {
  return http.post(`${BASE_URL}/cart/items`, JSON.stringify({ productId, quantity: 1 }), { ...comToken(token), tags: { name: 'carrinho' } });
}

export function criarPedido(token) {
  return http.post(`${BASE_URL}/orders`, null, { ...comToken(token), tags: { name: 'pedido' } });
}