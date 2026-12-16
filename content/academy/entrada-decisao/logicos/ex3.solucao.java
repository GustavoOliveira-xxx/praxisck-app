import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        int c = sc.nextInt();
        // cada lado menor que a soma dos outros dois (isso já exclui zero e negativos)
        boolean valido = a < b + c && b < a + c && c < a + b;
        if (!valido) {
            System.out.println("Inválido");
        } else if (a == b && b == c) {          // antes do isósceles
            System.out.println("Equilátero");
        } else if (a == b || b == c || a == c) {
            System.out.println("Isósceles");
        } else {
            System.out.println("Escaleno");
        }
    }
}
