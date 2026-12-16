import java.util.Scanner;

public class Main {
    static double somar(double a, double b) { return a + b; }
    static double subtrair(double a, double b) { return a - b; }
    static double multiplicar(double a, double b) { return a * b; }
    static double dividir(double a, double b) { return a / b; }

    static boolean operadorValido(String op) {
        return op.equals("+") || op.equals("-") || op.equals("*") || op.equals("/");
    }

    static double calcular(double a, String op, double b) {
        switch (op) {
            case "+": return somar(a, b);
            case "-": return subtrair(a, b);
            case "*": return multiplicar(a, b);
            default:  return dividir(a, b);
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double a = sc.nextDouble();
        String op = sc.next();
        double b = sc.nextDouble();
        if (!operadorValido(op)) {
            System.out.println("Erro: operador inválido");
        } else if (op.equals("/") && b == 0) {
            System.out.println("Erro: divisão por zero");
        } else {
            System.out.printf("Resultado: %.2f%n", calcular(a, op, b));
        }
    }
}
