import java.util.Scanner;

public class Main {

    static double somar(double a, double b) {
        return a + b;
    }

    static double subtrair(double a, double b) {
        return a - b;
    }

    static double multiplicar(double a, double b) {
        return a * b;
    }

    static double dividir(double a, double b) {
        return a / b;
    }

    static boolean operacaoValida(String op) {
        return op.equals("+") || op.equals("-") || op.equals("*") || op.equals("/");
    }

    static double calcular(double a, String op, double b) {
        return switch (op) {
            case "+" -> somar(a, b);
            case "-" -> subtrair(a, b);
            case "*" -> multiplicar(a, b);
            default -> dividir(a, b);
        };
    }

    /** Lê um número; enquanto vier outra coisa, avisa e pede de novo. */
    static double lerNumero(Scanner sc, String rotulo) {
        System.out.print(rotulo);
        while (!sc.hasNextDouble()) {
            sc.next();                                   // descarta o que não é número
            System.out.println("Número inválido, digite de novo");
            System.out.print(rotulo);
        }
        return sc.nextDouble();
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int contas = 0;
        while (true) {
            System.out.print("Operação (+ - * / ou s para sair): ");
            if (!sc.hasNext()) {
                break;                                   // a entrada acabou: encerra com calma
            }
            String op = sc.next();
            if (op.equalsIgnoreCase("s")) {
                break;
            }
            if (!operacaoValida(op)) {
                System.out.println("Operação inválida");
                continue;
            }
            double a = lerNumero(sc, "Primeiro número: ");
            double b = lerNumero(sc, "Segundo número: ");
            if (op.equals("/") && b == 0) {
                System.out.println("Não dá para dividir por zero");
            } else {
                System.out.printf("Resultado: %.2f%n", calcular(a, op, b));
                contas++;
            }
        }
        System.out.println();
        System.out.println("Contas feitas: " + contas);
        System.out.println("Até a próxima!");
    }
}
