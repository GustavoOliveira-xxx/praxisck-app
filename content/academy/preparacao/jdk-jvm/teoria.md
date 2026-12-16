## Três siglas, uma ideia

Para programar em Java você instala o **JDK** (Java Development Kit). Dentro dele vêm três coisas que importam agora:

- **javac**: o compilador. Lê o seu `Main.java` e gera `Main.class`.
- **java**: o lançador. Liga a **JVM** e manda ela rodar o `.class`.
- **a biblioteca padrão**: `String`, `Scanner`, `Math` e milhares de classes prontas.

O `.class` não é código de máquina do seu processador. É **bytecode**, uma linguagem intermediária que só a JVM entende. Por isso o mesmo `.class` roda no Windows, no Linux e no Mac: cada sistema tem a sua JVM, e o bytecode é igual em todos.

A **JRE** era o pacote "só para rodar" (JVM + biblioteca, sem javac). Hoje quase ninguém instala JRE separada: com o JDK você tem tudo.

## Por que compilar antes?

O javac confere o programa inteiro **antes** de qualquer linha rodar: tipos, nomes, chaves, pontos e vírgulas. Muito erro que no JavaScript só aparece quando a linha executa, no Java aparece na compilação. Parece chato no começo, mas é o javac trabalhando a seu favor.

## No Praxis CK

Quando você aperta **Executar** ou **Testar**, o app chama o `javac` e depois o `java` do JDK escolhido em Ajustes > Java. Nada é simulado: é o mesmo caminho que você faria no terminal.
