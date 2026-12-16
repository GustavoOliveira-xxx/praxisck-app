import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Total: ");
        int total = sc.nextInt();
        System.out.print("Pessoas: ");
        int pessoas = sc.nextInt();
        System.out.println("Cada um paga: R$ " + total / pessoas);   // divisão inteira
        System.out.println("Sobra: R$ " + total % pessoas);          // resto
    }
}
