## Agora quem escolhe é o usuário

Uma calculadora de verdade faz **uma** conta, a que o usuário pediu. A entrada passa a ter três partes: o primeiro número, o **símbolo** da operação (`+`, `-`, `*` ou `/`) e o segundo número.

Duas coisas podem dar errado, e o programa precisa responder com educação:

| Situação | Resposta |
|---|---|
| símbolo que não é `+ - * /` | `Operação inválida` |
| dividir por zero | `Não dá para dividir por zero` |

Com `double`, `5 / 0` não dá erro: vira `Infinity`. Por isso a checagem é sua.

## Ordem das perguntas

Primeiro valide a operação, depois o zero, e só então calcule. O `switch` com seta (módulo 2) deixa a escolha da conta curta.
