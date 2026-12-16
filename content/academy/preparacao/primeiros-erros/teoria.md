## Ler antes de corrigir

Uma mensagem do javac tem sempre o mesmo formato:

```
Main.java:5: error: ';' expected
        System.out.println("oi")
                                ^
```

- **Main.java:5**: arquivo e linha.
- **error: ';' expected**: o que faltou ou sobrou.
- **^**: onde o javac percebeu o problema (às vezes o erro de verdade está na linha de cima).

Corrija **o primeiro erro** e compile de novo: um erro costuma gerar outros em cascata.

## Os cinco mais comuns

1. `';' expected`: faltou ponto e vírgula.
2. `unclosed string literal`: faltou fechar as aspas.
3. `cannot find symbol`: nome escrito errado (`system` em vez de `System`), variável não declarada ou import faltando.
4. `incompatible types`: valor de um tipo numa variável de outro (`int x = "5";`).
5. `reached end of file while parsing`: faltou fechar uma chave.

O Praxis CK sublinha o erro no editor e o J.J traduz a mensagem. Mas aprender a ler o original vale ouro: é o que você vai ver em qualquer outro lugar.
