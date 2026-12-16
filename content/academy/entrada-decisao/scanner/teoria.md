## Um programa que conversa

Até aqui os programas só falavam. Com o `Scanner` eles passam a **ouvir**: o programa para, espera você digitar e apertar Enter, e continua com o valor lido.

```java
import java.util.Scanner;              // 1. trazer a classe

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);   // 2. ligar no teclado
        System.out.print("Seu nome: ");        // 3. perguntar
        String nome = sc.nextLine();           // 4. esperar o Enter
        System.out.println("Oi, " + nome + "!");
    }
}
```

## Os métodos do dia a dia

| Método | Lê | Exemplo digitado |
|---|---|---|
| `nextLine()` | a linha inteira, com espaços | `Ada Lovelace` |
| `nextInt()` | um número inteiro | `36` |
| `nextDouble()` | um número decimal | `1,65` |
| `next()` | uma palavra (até o espaço) | `Ada` |

## print antes, nextAlgo depois

Use `print` (sem `ln`) na pergunta: o cursor fica na mesma linha e a resposta aparece ao lado. Um Scanner só por programa basta; crie no começo do `main` e reaproveite.

## No Praxis CK

- **Executar**: digite no terminal, embaixo do editor, e aperte Enter.
- **Testar**: a entrada vem pronta de cada caso de teste, como se alguém digitasse por você. Por isso as perguntas aparecem coladas na resposta na saída; o avaliador confere o fim de cada linha.

> Números lidos com `nextInt` já chegam como `int`: dá para fazer conta direto.
