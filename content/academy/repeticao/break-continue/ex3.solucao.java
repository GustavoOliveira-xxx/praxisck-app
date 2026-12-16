import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        if (n < 2) {
            System.out.println(n + " não é primo");
        } else {
            long divisor = 0;
            for (long d = 2; d * d <= n; d++) {   // só até a raiz
                if (n % d == 0) {
                    divisor = d;
                    break;                        // menor divisor achado
                }
            }
            if (divisor == 0) {
                System.out.println(n + " é primo");
            } else {
                System.out.println(n + " não é primo (divisível por " + divisor + ")");
            }
        }
    }
}
