import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';
import { novoUsuario } from '../helpers/dados.js';
import { registrarUsuario, loginDoUsuario } from '../services/auth.js';
import { adicionarProdutoAoCarrinho, criarPedido } from '../services/loja.js';

// métricas customizadas
const duracaoPedido = new Trend('duracao_pedido', true);
const pedidosCriados = new Counter('pedidos_criados');

export function compra(dados) {
  const usuario = novoUsuario(); // dados dinâmicos
  registrarUsuario(usuario);

  const res = loginDoUsuario(usuario.email, usuario.password);
  check(res, { 'login 200': (r) => r.status === 200 });
  const token = res.json('token'); // reaproveitamento de dados
  sleep(1); // think time

  const item = adicionarProdutoAoCarrinho(token, dados.produtoIds[__ITER % dados.produtoIds.length]);
  check(item, { 'item adicionado 201': (r) => r.status === 201 });
  sleep(1);

  const pedido = criarPedido(token);
  duracaoPedido.add(pedido.timings.duration);
  if (check(pedido, { 'pedido criado 201': (r) => r.status === 201 })) {
    pedidosCriados.add(1);
  }
  sleep(1);
}
