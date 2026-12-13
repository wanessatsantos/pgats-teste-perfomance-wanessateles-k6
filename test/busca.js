import { check} from 'k6';
import { SharedArray } from 'k6/data';
import { buscarProdutos, listarProdutos } from '../services/produtos.js';

export const options = {
  scenarios: {
    aberto: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 400,
      stages: [
        { duration: '30s', target: 50 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    'http_req_duration{name:busca}': ['avg<400'],
    'http_req_duration{name:listar_produtos}': ['avg<400'],
    'http_req_failed{name:busca}': ['rate<=0.01'],
    'http_req_failed{name:listar_produtos}': ['rate<=0.01'],
  },
};

//Carregar os dados de busca do arquivo JSON
const buscas = new SharedArray('buscas', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json')).items;
});

//Função principal do teste de busca
export default function buscarProduto() {
  const busca = buscas[__ITER % buscas.length];
  const res = buscarProdutos(busca.name, busca.categoryId);

  check(res, {
    'busca 200': (r) => r.status === 200,
    'encontrou produtos': (r) => r.json('total') > 0,
  });
  
  listarProdutos(10);

}