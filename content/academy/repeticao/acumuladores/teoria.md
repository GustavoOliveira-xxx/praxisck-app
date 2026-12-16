## Uma variável que lembra

Para somar dez números você não precisa de dez variáveis. Uma variável criada **antes** do laço vai guardando o resultado parcial a cada volta:

```java
int soma = 0;                 // começa no neutro da soma
for (int i = 1; i <= 10; i++) {
    soma += i;                // soma = soma + i
}
```

## Os quatro padrões

| Padrão | Começa com | Em cada volta |
|---|---|---|
| somador | `soma = 0` | `soma += valor` |
| contador | `conta = 0` | `if (condição) conta++` |
| produto | `produto = 1` | `produto *= valor` |
| maior | o primeiro valor lido | `if (valor > maior) maior = valor` |

## A média

Média é **soma / quantidade**. Se os dois forem `int`, a divisão corta a parte decimal. Converta antes: `(double) soma / quantidade`.

## Valor sentinela

Às vezes a quantidade não é informada: a entrada termina com um valor especial, como 0. O laço lê até ver a sentinela, e ela **não entra** na soma.

## Cuidado com o tamanho

`int` vai até 2.147.483.647. Somas e produtos grandes passam disso e "dão a volta" para negativo sem aviso. Use `long` quando o resultado puder crescer muito.

> Onde declarar importa: um acumulador criado dentro do laço volta a zero em cada volta.
