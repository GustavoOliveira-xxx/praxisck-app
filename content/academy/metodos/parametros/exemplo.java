public class Main {
    // desenha uma linha com o caractere e o tamanho pedidos
    static void linha(char c, int vezes) {
        for (int i = 0; i < vezes; i++) {
            System.out.print(c);
        }
        System.out.println();
    }

    static void titulo(String texto) {
        linha('=', texto.length() + 4);   // um método chamando outro
        System.out.println("| " + texto + " |");
        linha('=', texto.length() + 4);
    }

    public static void main(String[] args) {
        titulo("Praxis CK");
        titulo("Métodos");
    }
}
