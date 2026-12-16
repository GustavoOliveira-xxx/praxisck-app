## Conversão automática (alargamento)

Um tipo "menor" cabe num "maior" sem perda, e o Java converte sozinho: `int` → `long` → `double`.

```java
int n = 7;
double d = n;   // 7.0, automático
```

## Cast (estreitamento)

De `double` para `int` pode perder informação, então você precisa pedir com **cast**. O cast **corta** a parte decimal, não arredonda:

```java
int i = (int) 9.99;            // 9
long r = Math.round(9.5);      // 10 (arredonda; devolve long)
int r2 = (int) Math.round(9.5);
```

## Texto para número e volta

```java
int idade = Integer.parseInt("36");
double preco = Double.parseDouble("19.90");   // sempre com ponto
String s = String.valueOf(42);                // ou "" + 42
```

`parseInt(" 36")` com espaço lança `NumberFormatException`: use `.trim()` antes.

## char é número

`char` guarda um código: `(int) 'A'` é 65 e `(char) 66` é 'B'.

## Overflow

`int` vai até 2.147.483.647. Passou disso, **dá a volta** para negativo sem aviso. Para contas grandes, use `long`.
