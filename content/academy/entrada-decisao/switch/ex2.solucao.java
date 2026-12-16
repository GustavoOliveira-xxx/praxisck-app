import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        String op = sc.next();             // o operador é texto
        int b = sc.nextInt();
        switch (op) {                      // compara o conteúdo da String
            case "+" -> System.out.println("Resultado: " + (a + b));
            case "-" -> System.out.println("Resultado: " + (a - b));
            case "*" -> System.out.println("Resultado: " + (a * b));
            case "/" -> {
                if (b == 0) {              // protege antes de dividir
                    System.out.println("Divisão por zero");
                } else {
                    System.out.println("Resultado: " + (a / b));
                }
            }
            default -> System.out.println("Operador inválido");
        }
    }
}
