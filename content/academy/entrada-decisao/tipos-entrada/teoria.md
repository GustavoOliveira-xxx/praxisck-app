## Tokens: como o Scanner enxerga a entrada

Para o Scanner, a entrada é uma fila de **pedaços** separados por espaço ou Enter. `next()`, `nextInt()` e `nextDouble()` pegam **um pedaço**. `nextLine()` pega **o resto da linha atual**.

```java
// digitado: Ada Lovelace
String a = sc.next();      // "Ada"
String b = sc.nextLine();  // " Lovelace" (o resto da linha)
```

## Decimais seguem o idioma do computador

`nextDouble()` usa o idioma do sistema. Num Windows em português (e no Testar do Praxis CK), digite **com vírgula**: `1,75`. Digitar `1.75` dá `InputMismatchException`.

Já `Double.parseDouble(texto)` usa **sempre ponto**, em qualquer idioma. Escolha um dos dois e seja coerente.

## A armadilha do nextLine

```java
int idade = sc.nextInt();     // digitado: 36 e Enter
String nome = sc.nextLine();  // devolve "" !
```

O `nextInt` lê o `36` mas deixa o **Enter** na fila. O `nextLine` seguinte encontra esse Enter e devolve uma linha vazia na hora.

Duas saídas:

1. Chamar um `sc.nextLine();` extra logo depois do `nextInt` para jogar o Enter fora.
2. Ler tudo com `nextLine()` e converter: `int idade = Integer.parseInt(sc.nextLine().trim());`

## Outros leitores

`nextBoolean()` lê `true`/`false`; `nextLong()` lê inteiros grandes. `hasNextInt()` responde se o próximo pedaço é um inteiro, sem consumir nada: vai ser útil com `if`, no próximo assunto.
