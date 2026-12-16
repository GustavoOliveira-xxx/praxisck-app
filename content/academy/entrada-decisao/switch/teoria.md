## Quando usar

Quando a decisão compara **uma variável** com vários **valores fixos** (1, 2, 3; "+", "-"; 'S', 'N'), o `switch` fica mais limpo que uma fila de `else if`. Para faixas (`nota >= 7`), continue com `if`.

## O switch clássico

```java
switch (opcao) {
    case 1:
        System.out.println("Novo jogo");
        break;
    case 2:
        System.out.println("Carregar");
        break;
    default:
        System.out.println("Opção inválida");
}
```

O `break` sai do switch. **Sem ele, a execução cai no próximo case** (fall-through) e imprime as duas coisas. O `default` pega qualquer valor que não tenha case.

## A forma com seta (Java 14+)

```java
switch (opcao) {
    case 1 -> System.out.println("Novo jogo");
    case 2 -> System.out.println("Carregar");
    case 3, 4 -> System.out.println("Ajustes");   // vários valores num case
    default -> System.out.println("Opção inválida");
}
```

Com `->` não existe fall-through e não precisa de `break`. Para várias linhas, use chaves: `case 1 -> { ... }`.

## switch que devolve um valor

```java
String nome = switch (dia) {
    case 1 -> "Domingo";
    case 7 -> "Sábado";
    default -> "Dia útil";
};
```

Repare no `;` no final. Esse switch precisa cobrir **todos** os valores possíveis, então o `default` é obrigatório.

Se um case precisa de várias linhas antes de devolver, use um bloco e `yield`:

```java
case 2 -> {
    if (ano % 4 == 0) {
        yield 29;          // devolve e sai do switch
    }
    yield 28;
}
```

## Tipos aceitos

`int`, `char`, `String` e enums. Com String, o case compara o **conteúdo** (como `equals`).
