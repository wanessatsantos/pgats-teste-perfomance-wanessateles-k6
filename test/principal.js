import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Trend, Counter } from 'k6/metrics';
import { novoUsuario } from '../helpers/dados.js';
import { registrarUsuario, loginDoUsuario } from '../services/auth.js';
import { adicionarProdutoAoCarrinho, criarPedido } from '../services/loja.js';
import { verificarStatus, listarProdutos, buscarProdutos } from '../services/produtos.js';

// Teste principal contemplando todos os requisitos com a carga de 2 usuários virtuais e 2 iterações por segundo

const produtos = new SharedArray('produtos', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json')).items;
});

const duracaoPedido = new Trend('duracao_pedido', true);
const pedidosCriados = new Counter('pedidos_criados');

export const options = {
  scenarios: {
    fechado: {
      executor: 'ramping-vus',
      exec: 'compra',
      stages: [
        { duration: '30s', target: 2 }, 
        { duration: '1m', target: 2 },
        { duration: '30s', target: 0 },  
      ],
    },
    aberto: {
      executor: 'ramping-arrival-rate',
      exec: 'catalogo',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 400,
      stages: [
        { duration: '30s', target: 2 }, 
        { duration: '1m', target: 2 },
        { duration: '30s', target: 0 },  
      ],
    },
  },
  
  thresholds: {
    checks: ['rate>0.99'],
    'http_req_duration{name:cadastro}': ['avg<400'],
    'http_req_failed{name:cadastro}': ['rate<=0.01'],
    'http_req_duration{name:login}': ['avg<400'],
    'http_req_failed{name:login}': ['rate<=0.01'],
    'http_req_duration{name:carrinho}': ['avg<400'],
    'http_req_failed{name:carrinho}': ['rate<=0.01'],
    'http_req_duration{name:pedido}': ['avg<400'],
    'http_req_failed{name:pedido}': ['rate<=0.01'],
    'http_req_duration{name:busca}': ['avg<400'],
    'http_req_failed{name:busca}': ['rate<=0.01'],
    'http_req_duration{name:listar_produtos}': ['avg<400'],
    'http_req_failed{name:listar_produtos}': ['rate<=0.01'],
  },
};

// Função de setup para verificar se a API está no ar e retornar os IDs dos produtos
export function setup() {
  if (verificarStatus().status !== 200) {
    throw new Error('A API não está no ar');
  }
  const res = listarProdutos(50);
  return { produtoIds: res.json('items').map((p) => p.id) };
}

// Jornada de compra
export function compra(dados) {
 //Cadastro de novo usuário com dados dinâmicos
  const usuario = novoUsuario(); 
  const cadastro = registrarUsuario(usuario);
  check(cadastro, { 'Deve cadastrar o usuário com sucesso': (r) => r.status === 201 });

//Login do usuário recém-cadastrado para obter o token de autenticação
  const res = loginDoUsuario(usuario.email, usuario.password);
  check(res, { 'Deve logar com sucesso e retornar 200 com o token': (r) => r.status === 200 });
  const token = res.json('token'); 
  sleep(1); 

  const productId = dados.produtoIds[__ITER % dados.produtoIds.length];
  const item = adicionarProdutoAoCarrinho(token, productId);
  check(item, { 'Deve adicionar o produto ao carrinho com sucesso': (r) => r.status === 201 }); 
  sleep(1);

  const pedido = criarPedido(token);
  duracaoPedido.add(pedido.timings.duration);
  if (check(pedido, { 'Deve criar o pedido com sucesso': (r) => r.status === 201 })) {
    pedidosCriados.add(1);
  }
  sleep(1);
}

// Navegação no catálogo
export function catalogo() {
  const produto = produtos[__ITER % produtos.length];
  const res = buscarProdutos(produto.name, produto.categoryId);
  check(res, {
    'Deve buscar produtos com sucesso': (r) => r.status === 200,
    'Deve encontrar produtos': (r) => r.status === 200 && r.json('total') > 0,
  });

  const lista = listarProdutos(10);
  check(lista, { 'Deve listar produtos com sucesso': (r) => r.status === 200 });
}
