# Teste de performance com K6: API de E-commerce

Testes de performance da [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api).

SLO definido pela atividade para os endpoints: duração média de até **400 ms** e no máximo **1% de erros**. Os thresholds deste projeto avaliam as requisições dos fluxos de compra e catálogo; `/status` é usado somente pelo `setup()`.

## Objetivo

Avaliar o desempenho da API de E-commerce com K6, aplicando os 13 conceitos de teste de performance do trabalho, e identificar os endpoints que não atendem ao SLO, com evidências das métricas obtidas.

## Sumário

- [Objetivo](#objetivo)
- [Estrutura](#estrutura)
- [Como executar](#como-executar)
  - [1. Pré-requisitos](#1-pré-requisitos)
  - [2. Subir a API (terminal 1)](#2-subir-a-api-terminal-1)
  - [3. Rodar os testes (terminal 2, na raiz deste projeto)](#3-rodar-os-testes-terminal-2-na-raiz-deste-projeto)
  - [4. Quando os thresholds falharem](#4-quando-os-thresholds-falharem)
- [Os 13 requisitos](#os-13-requisitos)
  - [1. Rampup e Rampdown (stages)](#1-rampup-e-rampdown-stages)
  - [2. Think Time (sleep)](#2-think-time-sleep)
  - [3. Checks](#3-checks)
  - [4. Thresholds](#4-thresholds)
  - [5. Geração dinâmica de dados](#5-geração-dinâmica-de-dados)
  - [6. Reaproveitamento de dados](#6-reaproveitamento-de-dados)
  - [7. Variáveis de ambiente](#7-variáveis-de-ambiente)
  - [8. Data Driven Test com SharedArray](#8-data-driven-test-com-sharedarray)
  - [9. Função setup](#9-função-setup)
  - [10. Métricas customizadas](#10-métricas-customizadas)
  - [11. Modelo fechado (usuários virtuais)](#11-modelo-fechado-usuários-virtuais)
  - [12. Modelo aberto (throughput)](#12-modelo-aberto-throughput)
  - [13. Modularização](#13-modularização)
- [Endpoints fora do SLO](#endpoints-fora-do-slo)

## Estrutura

```
fixtures/massaDeDados.json   massa de dados das buscas
helpers/dados.js             geração de dados dinâmicos
services/                    requisições (auth.js, loja.js, produtos.js)
scenarios/compra.js          jornada de compra
scenarios/catalogo.js        busca e listagem de produtos
utils/config.js              endereço da API
utils/setup.js               preparação antes da carga
utils/opcoes.js              cargas, stages e thresholds
test/principal.js            todos os requisitos, carga leve
test/bonus.js                carga alta, evidencia o que está fora do SLO
```

## Como executar

### 1. Pré-requisitos

- Git
- Node.js 18 ou superior (com npm)
- [K6](https://grafana.com/docs/k6/latest/set-up/install-k6/) 1.x ou superior

### 2. Subir a API (terminal 1)

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api
cd ecommerce_performance_lab_api
npm install
npm start
```

A API fica em `http://localhost:3000` (Swagger em `/api-docs`). Deixe o terminal aberto.

**Reinicie a API antes de cada teste** (`Ctrl + C` e `npm start`), pois os dados ficam em memória.

### 3. Rodar os testes (terminal 2, na raiz deste projeto)

macOS ou Linux:

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=principal.html k6 run test/principal.js
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=bonus.html k6 run test/bonus.js
```

Windows (PowerShell):

```powershell
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="principal.html"
k6 run test/principal.js
$env:K6_WEB_DASHBOARD_EXPORT="bonus.html"
k6 run test/bonus.js
```

Cada teste dura cerca de 2 minutos. O `principal.js` usa carga leve (2 usuários e 2 iterações por segundo). O `bonus.js` usa 20 usuários e 50 iterações por segundo.

### 4. Quando os thresholds falharem

No `bonus.js`, isso é **esperado**, porque a API tem endpoints fora do SLO. O K6 mostra `✗`, a mensagem `thresholds ... have been crossed` e termina com código de saída 99. O teste rodou até o fim e o relatório HTML pode ser analisado.

Execute um comando por vez. Com `&&`, o segundo não rodaria após uma falha.

Já `connection refused` indica que a API está desligada: nesse caso, o resultado não vale.

## Os 13 requisitos

### 1. Rampup e Rampdown (stages)

Em `estagios()` de `utils/opcoes.js`, usado pelos dois cenários. A carga sobe em 30s, se mantém por 1min e desce em 30s.

```javascript
stages: [
  { duration: '30s', target: alvo }, // rampup
  { duration: '1m', target: alvo },
  { duration: '30s', target: 0 },  // rampdown
],
```

### 2. Think Time (sleep)

Em `scenarios/compra.js`, simula a pausa do usuário entre as ações. O `scenarios/catalogo.js` não usa `sleep`, pois no modelo aberto o ritmo é definido pela taxa de chegada.

```javascript
const token = res.json('token');
sleep(1);
```

### 3. Checks

Validam cada resposta em `scenarios/compra.js` e `scenarios/catalogo.js`.

```javascript
check(res, {
  'busca 200': (r) => r.status === 200,
  'encontrou produtos': (r) => r.status === 200 && r.json('total') > 0,
});
```

### 4. Thresholds

Criados por endpoint em `montarOpcoes()` de `utils/opcoes.js`, usando a tag `name` definida em `services/`.

```javascript
thresholds[`http_req_duration{name:${nome}}`] = ['avg<400'];
thresholds[`http_req_failed{name:${nome}}`] = ['rate<=0.01'];
```

### 5. Geração dinâmica de dados

A função `novoUsuario()` de `helpers/dados.js` gera um e-mail único para cada cadastro.

```javascript
const id = `${Date.now()}_${__VU}_${__ITER}`;
return { name: `Usuario ${id}`, email: `user_${id}@teste.com`, password: '123456' };
```

### 6. Reaproveitamento de dados

Em `scenarios/compra.js`, o token devolvido pelo login é usado no carrinho e no pedido.

```javascript
const token = res.json('token');
// ...
adicionarProdutoAoCarrinho(token, dados.produtoIds[__ITER % dados.produtoIds.length]);
criarPedido(token);
```

### 7. Variáveis de ambiente

Em `utils/config.js`, importado pelos arquivos de `services/`.

```javascript
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
```

Para usar outro endereço: `k6 run -e BASE_URL=http://endereco:porta test/principal.js`.

### 8. Data Driven Test com SharedArray

Em `scenarios/catalogo.js`, a massa de `fixtures/massaDeDados.json` é carregada uma vez e compartilhada entre os usuários virtuais.

```javascript
const produtos = new SharedArray('produtos', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json')).items;
});
// ...
const produto = produtos[__ITER % produtos.length];
const res = buscarProdutos(produto.name, produto.categoryId);
```

### 9. Função setup

Em `utils/setup.js`, roda uma vez antes da carga: verifica se a API está no ar e busca os IDs dos produtos.

```javascript
export function setup() {
  if (verificarStatus().status !== 200) {
    throw new Error('A API não está no ar');
  }
  const res = listarProdutos(50);
  return { produtoIds: res.json('items').map((p) => p.id) };
}
```

### 10. Métricas customizadas

Em `scenarios/compra.js`: um `Trend` para o tempo de criação do pedido e um `Counter` para os pedidos criados.

```javascript
const duracaoPedido = new Trend('duracao_pedido', true);
const pedidosCriados = new Counter('pedidos_criados');
// ...
duracaoPedido.add(pedido.timings.duration);
pedidosCriados.add(1); // somente quando o pedido é criado
```

### 11. Modelo fechado (usuários virtuais)

Em `utils/opcoes.js`, com até 2 usuários no `principal.js` e 20 no `bonus.js`. Cada um só inicia uma nova iteração ao terminar a anterior.

```javascript
fechado: {
  executor: 'ramping-vus',
  exec: 'compra',
  stages: estagios(usuarios),
},
```

### 12. Modelo aberto (throughput)

Em `utils/opcoes.js`, com até 2 iterações por segundo no `principal.js` e 50 no `bonus.js` (cada uma faz 2 requisições), mesmo que a API fique lenta.

```javascript
executor: 'ramping-arrival-rate',
startRate: 1,
timeUnit: '1s',
preAllocatedVUs: 50,
maxVUs: 400,
```

### 13. Modularização

Requisições, cenários, dados e configuração ficam separados. Os arquivos de `test/` apenas os combinam.

```javascript
import { montarOpcoes } from '../utils/opcoes.js';

export { setup } from '../utils/setup.js';
export { compra } from '../scenarios/compra.js';
export { catalogo } from '../scenarios/catalogo.js';
```

## Endpoints fora do SLO

| Endpoint | Métrica | Encontrado | SLO |
|---|---|---|---|
| `POST /orders` | Taxa de erro | 89,49% (528 de 590) | até 1% |
| `GET /search/products` | Duração média | 1,85 s | até 400 ms |
| `GET /products` | Duração média | 2,02 s | até 400 ms |

Valores de uma execução local do `test/bonus.js`; podem variar entre execuções.