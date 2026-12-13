import { check, sleep } from 'k6';
import { novoUsuario } from '../helpers/dados.js';
import { registrarUsuario, loginDoUsuario } from '../services/auth.js';
import { adicionarProdutoAoCarrinho, criarPedido } from '../services/loja.js';
import { verificarStatus, listarProdutos } from '../services/produtos.js';


import { Trend, Counter } from 'k6/metrics';

const duracaoPedido = new Trend('duracao_pedido', true);
const pedidosCriados = new Counter('pedidos_criados');

// Configuração do teste de carga
export const options = {

  scenarios: {
     fechado: {
         executor: 'ramping-vus',
         stages: [
         { duration: '30s', target: 20 }, // rampup
         { duration: '1m', target: 20 },
         { duration: '30s', target: 0 },  // rampdown
        ],
     },
    },

  thresholds: {
    checks: ['rate>0.99'],
    'http_req_duration{name:cadastro}': ['avg<400'],
    'http_req_duration{name:login}': ['avg<400'],
    'http_req_duration{name:carrinho}': ['avg<400'],
    'http_req_duration{name:pedido}': ['avg<400'],
    'http_req_failed{name:cadastro}': ['rate<=0.01'],
    'http_req_failed{name:login}': ['rate<=0.01'],
    'http_req_failed{name:carrinho}': ['rate<=0.01'],
    'http_req_failed{name:pedido}': ['rate<=0.01'],
  },
};

// Função de configuração para verificar se a API está no ar e obter os IDs dos produtos
export function setup() {
  if (verificarStatus().status !== 200) {
    throw new Error('A API não está no ar');
  }
  const res = listarProdutos(50);
  return { produtoIds: res.json('items').map((p) => p.id) };
}

export default function compras(dados) {

//Registrando um novo usuário
  const usuario = novoUsuario();
  registrarUsuario(usuario);

//Logando no novo usuário criado e obterno token de autenticação
  const res = loginDoUsuario(usuario.email, usuario.password);
  check(res, { 'login 200': (r) => r.status === 200 });
  const token = res.json('token'); 
  sleep(1);

//Adicionando um produto ao carrinho e criando um pedido com o token de autenticação
  const item = adicionarProdutoAoCarrinho(token, dados.produtoIds[__ITER % dados.produtoIds.length]);
  check(item, { 'item adicionado 201': (r) => r.status === 201 });
  sleep(1);

//Criando um pedido com o token de autenticação
  const pedido = criarPedido(token);
  duracaoPedido.add(pedido.timings.duration);
if (check(pedido, { 'pedido criado 201': (r) => r.status === 201 })) 
{
     pedidosCriados.add(1);
}
  sleep(1);
}

