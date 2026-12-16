## Uma String é um objeto

`String nome = "Ada";` guarda uma **referência** para um objeto de texto. Por ser objeto, ela tem **métodos**:

| Método | Faz | `"Java"` vira |
|---|---|---|
| `length()` | quantidade de caracteres | `4` |
| `toUpperCase()` / `toLowerCase()` | maiúsculas/minúsculas | `"JAVA"` |
| `charAt(i)` | caractere na posição i (começa em 0) | `charAt(0)` = `'J'` |
| `substring(i, f)` | pedaço de i até f-1 | `substring(1, 3)` = `"av"` |
| `indexOf(x)` | primeira posição de x, ou -1 | `indexOf("v")` = `2` |
| `trim()` | tira espaços das pontas | |
| `replace(a, b)` | troca todas as ocorrências | |

## Strings não mudam

`nome.toUpperCase()` **devolve uma String nova**. A original continua igual. Para guardar o resultado: `nome = nome.toUpperCase();`.

## Comparar: equals, nunca ==

`==` compara se são **o mesmo objeto** na memória, não se têm o mesmo texto. Às vezes dá certo por acaso, às vezes não. Para texto use:

```java
senha.equals(confirmacao)          // mesmo texto
resposta.equalsIgnoreCase("SIM")   // ignora maiúsculas
```
