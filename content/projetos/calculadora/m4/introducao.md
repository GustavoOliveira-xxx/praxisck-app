## O main está fazendo coisa demais

Ele lê, valida, calcula e mostra. Nesta missão você **decompõe** (módulo 4): cada conta vira um método que recebe os números e **devolve** o resultado, sem imprimir.

| Método | O que faz |
|---|---|
| `somar`, `subtrair`, `multiplicar`, `dividir` | recebem dois `double` e devolvem `double` |
| `operacaoValida(String op)` | devolve `true` para `+ - * /` |
| `calcular(double a, String op, double b)` | escolhe e chama a operação certa |

O comportamento para quem usa **não muda**: os testes de entrada e saída são os mesmos da missão 3.

## O avaliador chama seus métodos

Além de rodar o programa, o teste desta missão chama `Main.somar(2.5, 1.5)` e os outros direto. Se um nome ou tipo estiver diferente, ele avisa qual método não encontrou.
