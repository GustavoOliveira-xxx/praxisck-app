import java.util.Scanner;

public class Main {
    static double celsiusParaFahrenheit(double c) {
        return c * 9 / 5 + 32;
    }

    static double fahrenheitParaCelsius(double f) {
        return (f - 32) * 5 / 9;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double valor = sc.nextDouble();
        String unidade = sc.next();
        if (unidade.equalsIgnoreCase("C")) {
            System.out.printf("%.1f C = %.1f F%n", valor, celsiusParaFahrenheit(valor));
        } else {
            System.out.printf("%.1f F = %.1f C%n", valor, fahrenheitParaCelsius(valor));
        }
    }
}
