import java.util.Scanner;

public class Main {
    static double tarifa(int consumo) {
        return 0.50;
    }

    static double percentualBandeira(String cor) {
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int consumo = sc.nextInt();
        String cor = sc.next();
        double t = tarifa(consumo);
        System.out.printf("Tarifa: R$ %.2f/kWh%n", t);
    }
}
