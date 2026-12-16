## Um problema grande são vários pequenos

Calcular a conta de luz parece uma tarefa só. Olhando de perto, são várias: descobrir a tarifa pela faixa de consumo, calcular o adicional da bandeira, somar, mostrar. **Decompor** é dar um método para cada uma.

```java
public static void main(String[] args) {
    int consumo = lerConsumo(sc);
    double tarifa = tarifa(consumo);
    double total = total(consumo, tarifa);
    mostrar(total);
}
```

O main vira um resumo que se lê como um texto; os detalhes ficam nos métodos.

## Sinais de que vale separar

| Sinal | O que fazer |
|---|---|
| o mesmo trecho aparece duas vezes | vira um método chamado duas vezes |
| um comentário explica o que um bloco faz | o comentário vira o nome do método |
| o main passou de uma tela | separe por etapas: ler, calcular, mostrar |
| um if gigante decide um valor | um método que devolve esse valor |

## Bons métodos

- Fazem **uma** coisa, e o nome diz qual (verbo: `calcular`, `ler`, `mostrar`; pergunta: `ehValido`).
- Recebem o que precisam por parâmetro e devolvem o resultado com `return`.
- Separam **cálculo** de **entrada e saída**: um método que calcula não imprime. Assim ele serve em outros programas.

## Testando aos pedaços

Com métodos pequenos você testa um de cada vez: chame `tarifa(150)` no main e confira antes de seguir. Quando algo dá errado, o problema está num pedaço pequeno, não num main de cem linhas.

> É assim que a calculadora das missões vai crescer: uma operação por método, um menu que só chama.
