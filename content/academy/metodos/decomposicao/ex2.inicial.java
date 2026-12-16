import java.util.Scanner;

public class Main {
    static double somar(double a, double b) {
        return a + b;
    }

    static double calcular(double a, String op, double b) {
        return somar(a, b);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double a = sc.nextDouble();
        String op = sc.next();
        double b = sc.nextDouble();
        System.out.printf("Resultado: %.2f%n", calcular(a, op, b));
    }
}
