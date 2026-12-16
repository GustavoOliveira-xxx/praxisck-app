## O ciclo

1. Você edita `Main.java`.
2. `javac Main.java` confere e gera `Main.class`.
3. `java Main` executa (repare: **sem** `.class` no fim).

Mudou o código? **Compile de novo.** Rodar o `.class` antigo mostra o comportamento antigo. O Praxis CK compila sempre antes de executar e nunca roda uma classe velha depois de um erro.

Desde o Java 11 também existe `java Main.java`: compila em memória e roda, útil para arquivos únicos.

## Entrada pelo teclado

O programa pode **ler** o que a pessoa digita usando `Scanner`:

```java
import java.util.Scanner;

Scanner sc = new Scanner(System.in);
String nome = sc.nextLine();   // lê uma linha inteira
int idade = sc.nextInt();      // lê um número inteiro
```

O `import` vai no topo do arquivo, fora da classe. No Praxis CK, quando o programa espera entrada, digite no campo **stdin** do terminal. Nos exercícios, a entrada de cada caso de teste já é enviada pelo Testar.
