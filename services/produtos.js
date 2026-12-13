import http from 'k6/http';
import { BASE_URL } from '../utils/config.js';

export function buscarProdutos(termo, categoria) {
  return http.get(`${BASE_URL}/search/products?q=${encodeURIComponent(termo)}&category=${encodeURIComponent(categoria)}`, { tags: { name: 'busca' } });
}

export function verificarStatus() {
  return http.get(`${BASE_URL}/status`);
}

export function listarProdutos(limite) {
  return http.get(`${BASE_URL}/products?limit=${limite}`, { tags: { name: 'listar_produtos' } });
}