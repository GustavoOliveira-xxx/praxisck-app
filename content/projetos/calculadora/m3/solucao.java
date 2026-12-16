import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int contas = 0;
        while (true) {
            System.out.print("Operação (+ - * / ou s para sair): ");
            String op = sc.next();
            if (op.equals("s")) {
                break;                                   // encerra o laço
            }
            boolean valida = op.equals("+") || op.equals("-") || op.equals("*") || op.equals("/");
            if (!valida) {
                System.out.println("Operação inválida");
                continue;                                // volta para o menu
            }
            System.out.print("Primeiro número: ");
            double a = sc.nextDouble();
            System.out.print("Segundo número: ");
            double b = sc.nextDouble();
            if (op.equals("/") && b == 0) {
                System.out.println("Não dá para dividir por zero");
            } else {
                double r = switch (op) {
                    case "+" -> a + b;
                    case "-" -> a - b;
                    case "*" -> a * b;
                    default -> a / b;
                };
                System.out.printf("Resultado: %.2f%n", r);
                contas++;
            }
        }
        System.out.println("Contas feitas: " + contas);
        System.out.println("Até a próxima!");
    }
}
