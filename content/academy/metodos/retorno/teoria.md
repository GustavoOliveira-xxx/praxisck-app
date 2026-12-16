## Perguntar em vez de mandar

Um método `void` **faz** algo (imprime, desenha). Um método com retorno **responde** algo: calcula e devolve um valor para quem chamou.

```java
static int dobro(int x) {
    return x * 2;               // devolve o resultado
}

int d = dobro(21);              // d recebe 42
System.out.println(dobro(5));   // usa direto: 10
```

## As regras do return

| Regra | Detalhe |
|---|---|
| o tipo antes do nome diz o que volta | `int`, `double`, `boolean`, `String`... |
| `return valor;` precisa ser desse tipo | `return "oi";` num método `int` não compila |
| o `return` encerra o método na hora | linhas depois dele não rodam |
| todo caminho precisa de um `return` | um `if` sem `else` pode deixar um caminho sem resposta |

## Retorno boolean

Métodos que respondem "sim ou não" costumam começar com `eh`, `tem` ou `pode`:

```java
static boolean ehPar(int n) {
    return n % 2 == 0;          // a comparação já é um boolean
}
```

E na chamada: `if (ehPar(idade)) { ... }`.

## Imprimir não é devolver

Um método que faz `System.out.println(x)` **mostra** o valor na tela, mas quem chamou não recebe nada. Para usar o resultado numa conta, ele precisa de `return`.

> Prefira métodos que devolvem e deixe o main decidir o que imprimir: eles ficam mais fáceis de reaproveitar e de testar.
