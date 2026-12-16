## Um relógio dentro do outro

Pense num relógio: o ponteiro dos minutos dá uma volta inteira a cada hora. Laços aninhados funcionam assim: para **cada** volta do laço de fora, o de dentro roda **inteiro**.

```java
for (int linha = 1; linha <= 3; linha++) {
    for (int col = 1; col <= 4; col++) {
        System.out.print("*");
    }
    System.out.println();     // fim da linha
}
```

Isso desenha 3 linhas com 4 asteriscos: o corpo de dentro roda 3 × 4 = 12 vezes.

## Lendo um aninhado

| Laço | Papel | Variável |
|---|---|---|
| de fora | qual linha | `linha` (ou `i`) |
| de dentro | o que vai nessa linha | `col` (ou `j`) |

O `println()` vazio fica **entre** o fim do laço de dentro e o fim do laço de fora: é ele que quebra a linha.

## O de dentro pode depender do de fora

Para um triângulo, a linha 1 tem 1 asterisco, a linha 2 tem 2...: `for (int col = 1; col <= linha; col++)`.

## Custo

Dois laços de 1000 voltas aninhados dão um milhão de execuções. Ainda é rápido, mas a conta cresce depressa: pense antes de aninhar três.

> Dê nomes que digam o papel (linha, col) em vez de i e j quando o desenho ficar confuso.
