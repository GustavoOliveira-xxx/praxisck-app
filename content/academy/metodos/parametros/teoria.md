## Dar nome a um pedaço de código

Você já usa métodos prontos: `println`, `nextInt`, `length`. Agora vai criar os seus. Um método é um bloco com nome que você chama quantas vezes quiser:

```java
public class Main {
    static void saudar(String nome) {          // declaração
        System.out.println("Olá, " + nome + "!");
    }

    public static void main(String[] args) {
        saudar("Ada");                         // chamada
        saudar("Grace");
    }
}
```

## Lendo a declaração

| Parte | No exemplo | Significa |
|---|---|---|
| `static` | `static` | pertence à classe; o main consegue chamar direto |
| tipo de retorno | `void` | não devolve nada (veja o próximo assunto) |
| nome | `saudar` | verbo em camelCase |
| parâmetros | `(String nome)` | valores que o método recebe, cada um com tipo |

Métodos ficam **dentro da classe** e **fora do main**, um ao lado do outro.

## Parâmetro e argumento

O **parâmetro** é a variável da declaração (`nome`). O **argumento** é o valor passado na chamada (`"Ada"`). Os argumentos vão na mesma ordem e com tipos compatíveis com os parâmetros.

## Vários parâmetros

`static void linha(char c, int vezes)` recebe dois valores, separados por vírgula. Na chamada: `linha('=', 10);`.

> Por enquanto todos os seus métodos levam `static`. O que significa um método sem static fica para o módulo de orientação a objetos.
