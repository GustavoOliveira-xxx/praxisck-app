## Três operadores

| Operador | Lê-se | Dá true quando |
|---|---|---|
| `a && b` | a **e** b | os dois são true |
| `a \|\| b` | a **ou** b | pelo menos um é true |
| `!a` | **não** a | a é false |

```java
boolean podeDirigir = idade >= 18 && temCarteira;
boolean fimDeSemana = dia == 1 || dia == 7;
boolean diaUtil = !fimDeSemana;
```

## Intervalos

Para "entre 18 e 65", escreva as duas comparações ligadas por `&&`:

```java
if (idade >= 18 && idade <= 65) { ... }
```

`18 <= idade <= 65` não compila em Java: a primeira comparação vira `true`/`false`, e não dá para comparar boolean com 65.

## Curto-circuito

O `&&` para assim que encontra um `false`; o `||` para no primeiro `true`. Isso protege contra erros:

```java
if (x != 0 && 10 / x > 1) { ... }   // se x for 0, a divisão nem acontece
```

## Ordem de avaliação

`!` vem primeiro, depois `&&`, depois `||`. Na dúvida, use parênteses: eles deixam a intenção clara para quem lê.

## Negando uma condição composta

`!(a && b)` é o mesmo que `!a || !b`, e `!(a || b)` é o mesmo que `!a && !b`. Útil para escrever "fora do intervalo": `n < 1 || n > 100`.
