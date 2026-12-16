## Quando você não sabe quantas voltas

No `for` o número de voltas costuma estar claro. Às vezes não está: "divida por 10 enquanto sobrar algo", "dobre até passar de 1000". Para isso existe o `while`:

```java
int valor = 1;
while (valor <= 1000) {
    System.out.println(valor);
    valor = valor * 2;
}
```

## Como ele roda

1. Testa a condição.
2. Se for `true`, executa o corpo e volta ao passo 1.
3. Se for `false`, pula o corpo e segue o programa.

Se a condição já começar falsa, o corpo **não roda nenhuma vez**.

## A regra de ouro

Algo dentro do corpo precisa mudar a condição. Se nada muda, o laço é infinito. Antes de rodar, pergunte: qual variável anda em direção ao fim?

## for e while são primos

Todo `for` pode ser escrito como `while`:

| for | while |
|---|---|
| `for (int i = 0; i < 3; i++) { ... }` | `int i = 0; while (i < 3) { ...; i++; }` |

Use `for` quando há um contador claro e `while` quando a parada depende de outra coisa.

> No Testar, cada caso tem 15 segundos. Um laço infinito termina como "tempo esgotado".
