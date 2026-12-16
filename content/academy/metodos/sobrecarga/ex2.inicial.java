import java.util.Scanner;

public class Main {
    static double area(double lado) {
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double lado = sc.nextDouble();
        double base = sc.nextDouble();
        double altura = sc.nextDouble();
        System.out.printf("Quadrado: %.2f%n", area(lado));
    }
}
