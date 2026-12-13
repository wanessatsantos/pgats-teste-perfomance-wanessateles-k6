// rampup, carga constante e rampdown
function estagios(alvo) {
  return [
    { duration: '30s', target: alvo },
    { duration: '1m', target: alvo },
    { duration: '30s', target: 0 },
  ];
}

export function montarOpcoes(usuarios, taxa) {
  const thresholds = { checks: ['rate>0.99'] };
  const endpoints = ['cadastro', 'login', 'carrinho', 'pedido', 'busca', 'listar_produtos'];
  for (const nome of endpoints) {
    thresholds[`http_req_duration{name:${nome}}`] = ['avg<400'];
    thresholds[`http_req_failed{name:${nome}}`] = ['rate<=0.01'];
  }

  return {
    thresholds,
    scenarios: {
      fechado: { // controla usuários virtuais
        executor: 'ramping-vus',
        exec: 'compra',
        stages: estagios(usuarios),
      },
      aberto: { // controla iterações por segundo
        executor: 'ramping-arrival-rate',
        exec: 'catalogo',
        startRate: 1,
        timeUnit: '1s',
        preAllocatedVUs: 50,
        maxVUs: 400,
        stages: estagios(taxa),
      },
    },
  };
}
