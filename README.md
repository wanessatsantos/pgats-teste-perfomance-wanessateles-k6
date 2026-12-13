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
utils/config.js              endereço da API
test/principal.js            teste completo em carga leve
test/bonus.js                teste completo em carga alta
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

Em `options.scenarios` dos dois testes, os `stages` sobem a carga em 30s, mantêm por 1min e descem em 30s.

```javascript
      stages: [
        { duration: '30s', target: 20 }, 
        { duration: '1m', target: 20 },
        { duration: '30s', target: 0 },  
      ],
```

### 2. Think Time (sleep)

Na função `compra()`, simula a pausa do usuário. O `catalogo()` não usa `sleep`, pois no modelo aberto o ritmo é a taxa de chegada.

```javascript
sleep(1); 
```

### 3. Checks

Nas funções `compra()` (cadastro, login, carrinho e pedido) e `catalogo()` (busca e listagem).

```javascript
  check(res, {
    'Deve buscar produtos com sucesso': (r) => r.status === 200,
    'Deve encontrar produtos': (r) => r.status === 200 && r.json('total') > 0,
  });
```

### 4. Thresholds

Em `options.thresholds`, por endpoint, usando a tag `name` definida em `services/`.

```javascript
'http_req_duration{name:busca}': ['avg<400'],
'http_req_failed{name:busca}': ['rate<=0.01'],
```

### 5. Geração dinâmica de dados

A função `novoUsuario()` de `helpers/dados.js` gera um e-mail único para cada cadastro.

```javascript
const id = `${Date.now()}_${__VU}_${__ITER}`;
email: `user_${id}@teste.com`
```

### 6. Reaproveitamento de dados

Em `compra()`, o token do login é usado no carrinho e no pedido.

```javascript
const token = res.json('token');
// ...
adicionarProdutoAoCarrinho(token, productId);
criarPedido(token);
```

### 7. Variáveis de ambiente

Em `utils/config.js`, importado pelos arquivos de `services/`. Uso: `k6 run -e BASE_URL=http://endereco:porta test/principal.js`.

```javascript
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
```

### 8. Data Driven Test com SharedArray

Nos dois testes, `fixtures/massaDeDados.json` é carregado uma vez e compartilhado entre os usuários virtuais.

```javascript
const produtos = new SharedArray('produtos', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json')).items;
});
```

### 9. Função setup

A função `setup()` roda uma vez antes da carga: verifica a API e busca os IDs dos produtos.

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

Um `Trend` para o tempo de criação do pedido e um `Counter` para os pedidos criados.

```javascript
const duracaoPedido = new Trend('duracao_pedido', true);
const pedidosCriados = new Counter('pedidos_criados');
```

### 11. Modelo fechado (usuários virtuais)

Cenário `fechado`: até 2 usuários no `principal.js` e 20 no `bonus.js`.

```javascript
    fechado: {
      executor: 'ramping-vus',
      exec: 'compra',
```

### 12. Modelo aberto (throughput)

Cenário `aberto`: até 2 iterações por segundo no `principal.js` e 50 no `bonus.js`.

```javascript
    aberto: {
      executor: 'ramping-arrival-rate',
      exec: 'catalogo',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 400,
```

### 13. Modularização

As requisições ficam em `services/`, os dados em `helpers/` e a configuração em `utils/`. Os testes importam essas funções.

```javascript
import { novoUsuario } from '../helpers/dados.js';
import { registrarUsuario, loginDoUsuario } from '../services/auth.js';
import { adicionarProdutoAoCarrinho, criarPedido } from '../services/loja.js';
import { verificarStatus, listarProdutos, buscarProdutos } from '../services/produtos.js';
```

## Endpoints fora do SLO

| Endpoint | Métrica | Encontrado | SLO |
|---|---|---|---|
| `POST /orders` | Taxa de erro | 91,18% (538 de 590) | até 1% |
| `GET /search/products` | Duração média | 1,84 s | até 400 ms |
| `GET /products` | Duração média | 2,01 s | até 400 ms |

Valores de uma execução local do `test/bonus.js`; podem variar entre execuções.