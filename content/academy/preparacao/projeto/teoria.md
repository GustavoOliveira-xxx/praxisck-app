## O esqueleto

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Oi");
    }
}
```

- **class Main**: em Java todo código mora dentro de uma classe. Se a classe é `public`, o arquivo **tem** que se chamar `Main.java` (maiúsculas contam).
- **main**: é a porta de entrada. A JVM procura exatamente `public static void main(String[] args)`. Mudou uma letra (`Main`, `mian`) e ela não acha.
- **chaves { }**: abrem e fecham blocos. A da classe envolve a do método.
- **instruções** terminam com `;`.

## Pastas de um projeto

No Praxis CK um projeto é uma pasta. Os arquivos `.java` podem ficar soltos ou em `src/`. Uma linha `package app;` no topo indica que o arquivo pertence ao pacote `app` e deve ficar numa pasta `app/`. Para começar, não precisa de package.

## Comentários

`// até o fim da linha` e `/* bloco */`. O javac ignora os dois. Use para explicar o porquê, não o óbvio.
