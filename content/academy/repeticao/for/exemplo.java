import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Até quanto contar? ");
        int n = sc.nextInt();

        // para frente: 1, 2, ..., n
        for (int i = 1; i <= n; i++) {
            System.out.println("Volta " + i);
        }

        // para trás, de dois em dois
        System.out.print("Pares para trás:");
        for (int i = n * 2; i >= 2; i -= 2) {
            System.out.print(" " + i);
        }
        System.out.println();
    }
}
