import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        String op = sc.next();
        int b = sc.nextInt();
        switch (op) {
            case "+" -> System.out.println("Resultado: " + (a + b));
            default -> System.out.println("Operador inválido");
        }
    }
}
