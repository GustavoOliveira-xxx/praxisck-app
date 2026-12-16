## E se o usuário digitar `abc`?

Até agora, uma letra no lugar do número derruba o programa com `InputMismatchException`. Uma calculadora pronta não cai: ela avisa e pergunta de novo.

## O que muda

- Um método `lerNumero(Scanner sc, String rotulo)` mostra a pergunta e, **enquanto** o próximo item não for número (`sc.hasNextDouble()` dá `false`), descarta-o com `sc.next()`, avisa `Número inválido, digite de novo` e pergunta outra vez.
- Se a entrada **acabar** sem o `s` (por exemplo, a janela fechou o terminal), o programa encerra normalmente: confira `sc.hasNext()` antes de ler a operação.
- `S` maiúsculo também sai.

## Revisão

Releia o seu código como se fosse de outra pessoa: os nomes dizem o que fazem? Alguma conta ficou fora dos métodos? Os testes das missões anteriores continuam valendo.
