import java.util.Scanner;

public class Main {
    static double lerNota(Scanner sc, int numero) {
        System.out.print("Nota " + numero + ": ");
        return sc.nextDouble();
    }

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
        double n1 = lerNota(sc, 1);
        double n2 = lerNota(sc, 2);
        double n3 = lerNota(sc, 3);
        double m = media(n1, n2, n3);
        System.out.printf("%nMédia: %.1f (%s)%n", m, situacao(m));
    }
}
