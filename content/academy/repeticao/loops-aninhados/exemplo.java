public class Main {
    public static void main(String[] args) {
        // retângulo 3 x 5
        for (int linha = 1; linha <= 3; linha++) {
            for (int col = 1; col <= 5; col++) {
                System.out.print("#");
            }
            System.out.println();                  // quebra a linha
        }
        System.out.println();

        // todas as combinações de dois dados que somam 7
        for (int a = 1; a <= 6; a++) {
            for (int b = 1; b <= 6; b++) {
                if (a + b == 7) {
                    System.out.println(a + " + " + b);
                }
            }
        }
    }
}
