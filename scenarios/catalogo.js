import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { buscarProdutos, listarProdutos } from '../services/produtos.js';

// data driven test
const produtos = new SharedArray('produtos', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json')).items;
});

export function catalogo() {
  const produto = produtos[__ITER % produtos.length];
  const res = buscarProdutos(produto.name, produto.categoryId);
  check(res, {
    'busca 200': (r) => r.status === 200,
    'encontrou produtos': (r) => r.status === 200 && r.json('total') > 0,
  });

  const lista = listarProdutos(10);
  check(lista, { 'listar produtos 200': (r) => r.status === 200 });
}
