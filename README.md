# Margem de Fora

Cotador para profissionais brasileiros que apresentam propostas em moeda estrangeira. Informe quanto deseja receber líquido, a moeda da cobrança e os custos da operação; o app estima o valor bruto a cobrar.

![Prévia do Margem de Fora](docs/preview.png)

## O que faz

- Consulta uma taxa de câmbio de referência para a moeda escolhida e mostra a data retornada.
- Calcula o valor bruto necessário considerando uma taxa de plataforma, uma reserva percentual manual e um custo fixo opcional.
- Guarda até dez simulações no armazenamento local do navegador.
- Mantém uma cópia recente da taxa e pode usar a última taxa salva quando a consulta falhar.

## Privacidade e limites

O valor da proposta, a meta líquida, as taxas e o histórico permanecem no navegador. A consulta externa contém somente o par de moedas; nenhum valor, nome ou dado de cliente é enviado. O histórico e o cache podem ser apagados ao limpar os dados do site no navegador.

A taxa exibida é uma referência, não uma cotação garantida por banco ou plataforma. A reserva é definida pelo usuário e não calcula impostos nem substitui orientação contábil ou financeira. A estimativa final deve ser conferida com a instituição que fará a conversão.

Os números iniciais são apenas demonstração; substitua-os pelos dados da sua proposta.

## Rodar localmente

Requer Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run dev
```

Checagens antes de entrega:

```bash
npm run check
npm run lint
npm test
npm run build
```

## System design

O diagrama de arquitetura está em [`docs/system-design.html`](docs/system-design.html). Ele mostra o fluxo local de cálculo, cache e histórico, além da consulta de taxa.

## Stack

React, TypeScript, Vite e Astryx. Frontend local-first, sem conta, backend, Docker ou chave de API.
