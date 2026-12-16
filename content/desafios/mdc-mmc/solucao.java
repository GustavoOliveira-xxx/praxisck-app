import java.util.Scanner;

public class Main {
    static int mdc(int a, int b) {
        while (b != 0) {
            int resto = a % b;
            a = b;              // a e b são cópias: mudar aqui não afeta quem chamou
            b = resto;
        }
        return a;
    }

    static int mmc(int a, int b) {
        return a / mdc(a, b) * b;   // divide antes para não estourar
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        System.out.println("MDC: " + mdc(a, b));
        System.out.println("MMC: " + mmc(a, b));
    }
}
