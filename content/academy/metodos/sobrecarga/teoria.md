## Um nome, várias versões

`System.out.println` aceita `int`, `double`, `String`, `boolean`... Não são métodos com nomes diferentes: são várias versões de `println`. Isso é **sobrecarga** (overloading).

```java
static int somar(int a, int b)          { return a + b; }
static int somar(int a, int b, int c)   { return a + b + c; }
static double somar(double a, double b) { return a + b; }
```

## Como o Java escolhe

Na compilação, o javac olha os **argumentos** da chamada e escolhe a versão cujos parâmetros combinam:

| Chamada | Versão escolhida |
|---|---|
| `somar(2, 3)` | `somar(int, int)` |
| `somar(2, 3, 4)` | `somar(int, int, int)` |
| `somar(2.5, 1.0)` | `somar(double, double)` |

O que diferencia as versões é a **assinatura**: nome mais a lista de tipos dos parâmetros.

## O que não conta

- O **tipo de retorno** sozinho não diferencia: `int f(int x)` e `double f(int x)` dão erro.
- O **nome** dos parâmetros também não: `f(int a)` e `f(int b)` são a mesma assinatura.

## Reaproveitando

Uma versão pode chamar a outra. Assim a regra fica num lugar só:

```java
static int maior(int a, int b, int c) {
    return maior(maior(a, b), c);   // usa a versão de dois
}
```
