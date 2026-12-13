# Teste de performance com K6: API de E-commerce

Testes de performance da [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api).

SLO definido nos thresholds dos requests executados durante a carga: duração média de até **400 ms** e no máximo **1% de erros**. As chamadas feitas apenas no `setup()` não entram nesses thresholds por endpoint.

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
services/auth.js             cadastro e login
services/loja.js             carrinho e pedido
services/produtos.js         status, listagem e busca
utils/config.js              endereço da API
test/compra.js               jornada de compra (modelo fechado)
test/busca.js                catálogo (modelo aberto)
test/cadastro.js             fluxo simples de cadastro e login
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
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=compra.html k6 run test/compra.js
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=busca.html k6 run test/busca.js
```

Windows (PowerShell):

```powershell
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="compra.html"
k6 run test/compra.js
$env:K6_WEB_DASHBOARD_EXPORT="busca.html"
k6 run test/busca.js
```

Cada teste dura cerca de 2 minutos.

### 4. Quando os thresholds falharem

É **esperado**, porque a API tem endpoints fora do SLO. O K6 mostra `✗`, a mensagem `thresholds ... have been crossed` e termina com código de saída 99. O teste rodou até o fim e o relatório HTML pode ser analisado.

Execute os dois comandos separadamente (ou um por linha). Com `&&`, o segundo não rodaria após a falha do primeiro.

Já `connection refused` indica que a API está desligada: nesse caso, o resultado não vale.

## Os 13 requisitos

### 1. Rampup e Rampdown (stages)

Em `options.scenarios` de `test/compra.js` e `test/busca.js`. Ambos sobem em 30s, mantêm a carga por 1min e descem em 30s. Compra usa até 20 VUs; busca aumenta de 1 para 50 iterações por segundo.

```javascript
// test/compra.js: modelo fechado
executor: 'ramping-vus',
stages: [
  { duration: '30s', target: 20 }, // rampup
  { duration: '1m', target: 20 },
  { duration: '30s', target: 0 },  // rampdown
],
```

```javascript
// test/busca.js: modelo aberto
executor: 'ramping-arrival-rate',
startRate: 1,
timeUnit: '1s',
stages: [
  { duration: '30s', target: 50 },
  { duration: '1m', target: 50 },
  { duration: '30s', target: 0 },
],
```

### 2. Think Time (sleep)

Na função principal de `test/compra.js`, simula a pausa do usuário entre as ações. O `busca.js` não usa `sleep`, pois no modelo aberto o ritmo é definido pela taxa de chegada.

```javascript
const token = res.json('token');
sleep(1);
```

### 3. Checks

Validam cada resposta em `test/compra.js` (login, carrinho e pedido) e `test/busca.js` (status e resultado da busca).

```javascript
check(res, {
  'busca 200': (r) => r.status === 200,
  'encontrou produtos': (r) => r.json('total') > 0,
});
```

### 4. Thresholds

Em `options.thresholds` dos dois testes, por endpoint, usando a tag `name` definida em `services/`.

```javascript
'http_req_duration{name:busca}': ['avg<400'],
'http_req_failed{name:busca}': ['rate<=0.01'],
```

### 5. Geração dinâmica de dados

A função `novoUsuario()` de `helpers/dados.js` gera um e-mail único para cada cadastro.

```javascript
const id = `${Date.now()}_${__VU}_${__ITER}`;
return { name: `Usuario ${id}`, email: `user_${id}@teste.com`, password: '123456' };
```

### 6. Reaproveitamento de dados

Em `test/compra.js`, o token devolvido pelo login é usado no carrinho e no pedido.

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

Para usar outro endereço: `k6 run -e BASE_URL=http://endereco:porta test/compra.js`.

### 8. Data Driven Test com SharedArray

Em `test/busca.js`, a massa de `fixtures/massaDeDados.json` é carregada uma vez e compartilhada entre os usuários virtuais. O índice de cada iteração seleciona um produto da massa, voltando ao início quando chega ao fim.

```javascript
const buscas = new SharedArray('buscas', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json')).items;
});
// ...
const busca = buscas[__ITER % buscas.length];
const res = buscarProdutos(busca.name, busca.categoryId);
```

### 9. Função setup

Em `test/compra.js`, roda uma vez antes da carga: verifica se a API está no ar e busca os IDs dos produtos.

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

Em `test/compra.js`: um `Trend` para o tempo de criação do pedido e um `Counter` para os pedidos criados.

```javascript
const duracaoPedido = new Trend('duracao_pedido', true);
const pedidosCriados = new Counter('pedidos_criados');
// ...
duracaoPedido.add(pedido.timings.duration);
pedidosCriados.add(1); // somente quando o pedido é criado
```

### 11. Modelo fechado (usuários virtuais)

Em `test/compra.js`, com até 20 usuários virtuais. Cada um só inicia uma nova iteração ao terminar a anterior.

```javascript
fechado: {
  executor: 'ramping-vus',
  // stages do requisito 1
},
```

### 12. Modelo aberto (throughput)

Em `test/busca.js`, com até 50 iterações por segundo (cada uma faz 2 requisições), mesmo que a API fique lenta.

```javascript
executor: 'ramping-arrival-rate',
startRate: 1,
timeUnit: '1s',
preAllocatedVUs: 50,
maxVUs: 400,
```

### 13. Modularização

Requisições, geração de dados e configuração ficam separadas dos cenários e são importadas por eles.

```javascript
import { novoUsuario } from '../helpers/dados.js';
import { registrarUsuario, loginDoUsuario } from '../services/auth.js';
import { adicionarProdutoAoCarrinho, criarPedido } from '../services/loja.js';
```

## Endpoints fora do SLO

| Endpoint | Métrica | Encontrado | SLO |
|---|---|---|---|
| `POST /orders` | Taxa de erro | 86% | até 1% |
| `GET /search/products` | Duração média | 1,73 s | até 400 ms |
| `GET /products` | Duração média | 848 ms | até 400 ms |

Valores de uma execução local; podem variar entre execuções.