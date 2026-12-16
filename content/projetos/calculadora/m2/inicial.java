import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Primeiro número: ");
        double a = sc.nextDouble();
        // Missão 2: leia a operação (+ - * /) aqui, entre os dois números
        System.out.print("Segundo número: ");
        double b = sc.nextDouble();

        System.out.printf("Soma: %.2f%n", a + b);
        System.out.printf("Subtração: %.2f%n", a - b);
        System.out.printf("Multiplicação: %.2f%n", a * b);
        System.out.printf("Divisão: %.2f%n", a / b);
    }
}
