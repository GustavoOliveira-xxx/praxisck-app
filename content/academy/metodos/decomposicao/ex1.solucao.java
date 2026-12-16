import java.util.Scanner;

public class Main {
    static double media(double a, double b, double c) {
        return (a + b + c) / 3;
    }

    static String situacao(double media) {
        if (media >= 7) {
            return "Aprovado";
        }
        if (media >= 5) {
            return "Recuperação";
        }
        return "Reprovado";
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double a = sc.nextDouble();
        double b = sc.nextDouble();
        double c = sc.nextDouble();
        double m = media(a, b, c);
        System.out.printf("Média: %.1f%n", m);
        System.out.println("Situação: " + situacao(m));
    }
}
