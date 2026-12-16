## Quando você sabe quantas vezes

Imprimir de 1 a 100 com cem `println` seria cansativo. O `for` repete um bloco enquanto uma condição for verdadeira, e guarda o contador num lugar só:

```java
for (int i = 1; i <= 5; i++) {
    System.out.println("Volta " + i);
}
```

## As três partes

| Parte | No exemplo | Quando roda |
|---|---|---|
| início | `int i = 1` | uma vez, antes de tudo |
| condição | `i <= 5` | antes de cada volta; se for `false`, o laço acaba |
| passo | `i++` | no fim de cada volta |

A ordem é: início, condição, corpo, passo, condição, corpo, passo... até a condição dar `false`.

## Variações comuns

- Para trás: `for (int i = 10; i >= 1; i--)`
- De dois em dois: `for (int i = 0; i <= 20; i += 2)`
- Até um valor lido: `for (int i = 1; i <= n; i++)`

## Escopo do contador

O `i` declarado dentro do `for` só existe dentro dele. Depois da chave de fechamento, `i` não é mais conhecido.

> Teste de mesa: antes de rodar, escreva numa tabela os valores de `i` em cada volta. É a melhor forma de achar o erro de "uma volta a mais" (ou a menos).
