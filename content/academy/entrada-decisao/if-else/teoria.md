## if: só se for verdade

```java
if (nota >= 7) {
    System.out.println("Aprovado");
}
```

A condição entre parênteses precisa dar `true` ou `false`. Se der `true`, o bloco entre `{ }` executa; se der `false`, é pulado.

## else e else if

```java
if (nota >= 7) {
    System.out.println("Aprovado");
} else if (nota >= 5) {
    System.out.println("Recuperação");
} else {
    System.out.println("Reprovado");
}
```

As condições são testadas **de cima para baixo** e só o **primeiro** bloco verdadeiro executa. A ordem importa: se `nota >= 5` viesse antes, um 9 cairia em "Recuperação".

## Comparações

`==` igual, `!=` diferente, `<`, `>`, `<=`, `>=`. Para **String**, use `nome.equals("Ada")`, não `==` (o `==` compara se é o mesmo objeto, não o mesmo texto).

## Cuidados

- Sempre use chaves, mesmo com uma linha só: evita bugs quando alguém acrescenta outra linha.
- **Nunca** ponha `;` logo depois do `if (...)`: o `;` vira o bloco do if e as chaves passam a executar sempre.
- `=` atribui, `==` compara. `if (x = 5)` nem compila.
- Uma variável declarada dentro do bloco só existe dentro dele.
