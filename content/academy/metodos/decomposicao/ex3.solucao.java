import java.util.Scanner;

public class Main {
    static double tarifa(int consumo) {
        if (consumo <= 100) {
            return 0.50;
        } else if (consumo <= 200) {
            return 0.70;
        }
        return 0.90;
    }

    static double percentualBandeira(String cor) {
        switch (cor) {
            case "amarela": return 0.05;
            case "vermelha": return 0.10;
            default: return 0;        // verde
        }
    }

    static void linha(String rotulo, double valor) {
        System.out.printf("%s: R$ %.2f%n", rotulo, valor);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Consumo (kWh): ");
        int consumo = sc.nextInt();
        System.out.print("Bandeira: ");
        String cor = sc.next();
        System.out.println();

        double t = tarifa(consumo);
        double energia = consumo * t;
        double extra = energia * percentualBandeira(cor);

        System.out.printf("Tarifa: R$ %.2f/kWh%n", t);
        linha("Energia", energia);
        linha("Bandeira", extra);
        linha("Total", energia + extra);
    }
}
