## Três jeitos de imprimir

- `System.out.println(x)`: imprime e **pula linha**.
- `System.out.print(x)`: imprime e **fica na mesma linha**.
- `System.out.printf(formato, valores...)`: imprime com **formatação**; não pula linha sozinho, use `%n`.

## Juntando texto e valores

O `+` entre uma String e outro valor gera uma String nova:

```java
int idade = 20;
System.out.println("Idade: " + idade);   // Idade: 20
```

## Caracteres especiais

Dentro das aspas, a barra invertida inicia um **escape**: `\n` (nova linha), `\t` (tabulação), `\"` (aspas), `\\` (a própria barra).

## printf

| Marcador | Para quê | Exemplo |
|---|---|---|
| `%s` | texto | `"Ada"` |
| `%d` | inteiro | `42` |
| `%.2f` | decimal com 2 casas | `3,50` |
| `%n` | quebra de linha | |

Atenção: o `printf` usa o **idioma do sistema**. Num Windows em português, `%.2f` imprime com **vírgula** (`3,50`). Os testes da Academy rodam em português do Brasil, então esperam vírgula.
