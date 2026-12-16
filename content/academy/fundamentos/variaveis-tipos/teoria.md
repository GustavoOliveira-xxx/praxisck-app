## Declarar é dar tipo e nome

```java
int idade = 36;            // inteiro
double altura = 1.65;      // decimal (ponto no código, sempre)
boolean estudante = true;  // true ou false
char inicial = 'A';        // um caractere, aspas simples
String nome = "Ada";       // texto, aspas duplas
```

Em Java o tipo é **fixo**: uma variável `int` nunca vai guardar texto. O javac confere isso antes de rodar.

## Os primitivos que você vai usar

| Tipo | Guarda | Exemplo |
|---|---|---|
| `int` | inteiros até ~2,1 bilhões | `42` |
| `long` | inteiros enormes | `8_000_000_000L` |
| `double` | decimais | `3.14` |
| `boolean` | verdadeiro/falso | `true` |
| `char` | um caractere | `'J'` |

`String` não é primitivo: é uma **classe** (por isso começa com maiúscula), mas se usa quase como um.

## Atribuir, reatribuir e final

`idade = 37;` troca o valor. Uma variável `final` recebe valor uma vez só: `final double PI = 3.14159;`.

## var

`var total = 10;` deixa o javac **deduzir** o tipo (aqui, `int`). O tipo continua fixo; você só não escreveu.

## Nomes

camelCase (`notaFinal`), começando com letra, sem acento de preferência. Nomes bons explicam o que a variável guarda.
