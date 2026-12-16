import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        boolean achou = false;
        int multiplo = 0;
        for (int i = a; i <= b; i++) {
            if (i % 7 == 0) {
                multiplo = i;
                achou = true;
                break;                // não precisa olhar o resto
            }
        }
        if (achou) {
            System.out.println("Primeiro múltiplo de 7: " + multiplo);
        } else {
            System.out.println("Nenhum múltiplo de 7");
        }
    }
}
