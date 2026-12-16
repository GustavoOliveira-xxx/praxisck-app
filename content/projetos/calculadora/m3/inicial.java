import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // Missão 3: repita até o usuário digitar s; pergunte a operação primeiro
        // e conte as contas que deram resultado
        System.out.print("Primeiro número: ");
        double a = sc.nextDouble();
        System.out.print("Operação (+ - * /): ");
        String op = sc.next();
        System.out.print("Segundo número: ");
        double b = sc.nextDouble();

        boolean valida = op.equals("+") || op.equals("-") || op.equals("*") || op.equals("/");
        if (!valida) {
            System.out.println("Operação inválida");
        } else if (op.equals("/") && b == 0) {
            System.out.println("Não dá para dividir por zero");
        } else {
            double r = switch (op) {
                case "+" -> a + b;
                case "-" -> a - b;
                case "*" -> a * b;
                default -> a / b;
            };
            System.out.printf("Resultado: %.2f%n", r);
        }
    }
}
