## Cada variável tem um território

O **escopo** é o trecho do código em que uma variável existe. A regra é simples: ela vale do ponto em que foi declarada até o `}` que fecha o bloco onde nasceu.

```java
int idade = 20;                 // vale no método inteiro
if (idade >= 18) {
    String msg = "adulto";      // vale só dentro do if
}
System.out.println(msg);        // erro: msg não existe aqui
```

## Três territórios

| Onde nasce | Até onde vale | Exemplo |
|---|---|---|
| dentro de um bloco `{ }` | até o fim do bloco | variável do `if`, contador do `for` |
| no método (ou como parâmetro) | até o fim do método | `int total` no main |
| na classe, com `static` | em todos os métodos da classe | `static int pontos = 0;` |

Um método **não enxerga** as variáveis locais de outro. O main e o seu método podem até ter variáveis com o mesmo nome: são variáveis diferentes.

## O parâmetro recebe uma cópia

Para tipos primitivos (`int`, `double`, `boolean`...), o método recebe uma **cópia** do valor. Mudar o parâmetro lá dentro não muda a variável de quem chamou:

```java
static void dobrar(int x) { x = x * 2; }  // muda só a cópia
int n = 5;
dobrar(n);                                // n continua 5
```

Para devolver um resultado, use `return`.

## Campos static

Uma variável declarada na classe, fora dos métodos, com `static`, é compartilhada por todos os métodos. É útil para um placar ou um contador, mas use com moderação: quanto mais métodos mexem na mesma variável, mais difícil é saber quem mudou o quê.
