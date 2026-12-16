public class Main {
    public static void main(String[] args) {
        // break: primeiro número de 1 a 100 divisível por 7 e por 5
        int achado = -1;
        for (int i = 1; i <= 100; i++) {
            if (i % 7 == 0 && i % 5 == 0) {
                achado = i;
                break;                    // achou, para aqui
            }
        }
        System.out.println("Primeiro múltiplo de 35: " + achado);

        // continue: de 1 a 10, pula os múltiplos de 3
        for (int i = 1; i <= 10; i++) {
            if (i % 3 == 0) {
                continue;                 // pula só esta volta
            }
            System.out.print(i + " ");
        }
        System.out.println();
    }
}
