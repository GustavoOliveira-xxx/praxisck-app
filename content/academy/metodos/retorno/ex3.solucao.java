import java.util.Scanner;

public class Main {
    static boolean ehPrimo(int n) {
        if (n < 2) {
            return false;
        }
        for (int d = 2; (long) d * d <= n; d++) {
            if (n % d == 0) {
                return false;         // sai no primeiro divisor
            }
        }
        return true;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        int conta = 0;
        for (int i = a; i <= b; i++) {
            if (ehPrimo(i)) {
                conta++;
            }
        }
        System.out.println("Primos entre " + a + " e " + b + ": " + conta);
    }
}
