## break: já achei, pode parar

`break` encerra o laço na hora. O programa continua na primeira linha depois dele.

```java
for (int i = 1; i <= 100; i++) {
    if (i * i > 50) {
        System.out.println("Primeiro quadrado acima de 50: " + i * i);
        break;            // não precisa olhar o resto
    }
}
```

## continue: pula esta volta

`continue` abandona só a volta atual e vai para a próxima. No `for`, o passo (`i++`) ainda acontece.

```java
for (int i = 1; i <= 10; i++) {
    if (i % 2 == 0) {
        continue;         // pares não interessam
    }
    System.out.println(i);
}
```

## Cuidados

| Situação | O que acontece |
|---|---|
| `break` dentro de laços aninhados | sai só do laço mais de dentro |
| `continue` num `while` antes do incremento | o incremento é pulado e o laço pode virar infinito |
| muitos `break` espalhados | o código fica difícil de seguir; prefira uma condição clara |

## Sabendo se achou

Uma variável `boolean achou = false;` antes do laço, marcada como `true` antes do `break`, diz depois do laço se a busca deu certo.

> O `break` do switch é o mesmo comando: ele sai do bloco mais próximo que aceita break.
