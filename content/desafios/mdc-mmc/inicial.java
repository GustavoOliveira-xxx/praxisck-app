import java.util.Scanner;

public class Main {
    static int mdc(int a, int b) {
        return 1;
    }

    static int mmc(int a, int b) {
        return a * b;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        System.out.println("MDC: " + mdc(a, b));
        System.out.println("MMC: " + mmc(a, b));
    }
}
