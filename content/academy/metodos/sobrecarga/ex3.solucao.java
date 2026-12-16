import java.util.Scanner;

public class Main {
    static int maior(int a, int b) {
        if (a > b) {
            return a;
        }
        return b;
    }

    static int maior(int a, int b, int c) {
        return maior(maior(a, b), c);  // reaproveita a de dois
    }

    static double maior(double a, double b) {
        if (a > b) {
            return a;
        }
        return b;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        int c = sc.nextInt();
        double d1 = sc.nextDouble();
        double d2 = sc.nextDouble();
        System.out.println("Maior dos dois primeiros: " + maior(a, b));
        System.out.println("Maior dos três: " + maior(a, b, c));
        System.out.printf("Maior decimal: %.2f%n", maior(d1, d2));
    }
}
