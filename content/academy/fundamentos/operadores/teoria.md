## Aritméticos

`+ - * /` e `%` (resto). O detalhe que mais pega: **entre dois int, a divisão é inteira**.

```java
7 / 2      // 3   (int / int)
7 / 2.0    // 3.5 (um dos lados é double)
7 % 2      // 1   (resto)
```

## Precedência

Como na matemática: `*`, `/` e `%` antes de `+` e `-`; mesma prioridade, da esquerda para a direita. Na dúvida, **parênteses**.

```java
(8 + 6 + 7) / 3     // média: os parênteses mandam somar antes
8 + 6 + 7 / 3       // 16: só o 7 foi dividido
```

## Atribuição composta e incremento

`x += 5` é `x = x + 5`. Também existem `-=`, `*=`, `/=`, `%=`. `x++` soma 1.

## Comparação e lógica

Comparações (`== != < > <= >=`) dão `boolean`. Para combinar:

- `&&` (e): os dois lados precisam ser true.
- `||` (ou): basta um.
- `!` (não): inverte.

`&&` e `||` são **curto-circuito**: se o lado esquerdo já decide, o direito nem é avaliado. Precedência: `!` antes de `&&`, que vem antes de `||`.
