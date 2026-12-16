## Uma conta só é pouco

Agora a calculadora fica aberta: mostra o menu, faz a conta e **volta para o menu**, até o usuário digitar `s`. No fim, mostra quantas contas deram certo.

A ordem de cada volta muda um pouco:

1. Pergunte a operação primeiro (`+ - * /` ou `s`).
2. Se for `s`, saia do laço.
3. Se for inválida, avise e volte ao menu **sem ler números**.
4. Senão, leia os dois números e calcule.

## Ferramentas

- `while (true)` com `break` quando o `s` chegar;
- `continue` para voltar ao menu depois de uma operação inválida;
- um contador (`contas++`) só quando sai um resultado. Divisão por zero não conta.
