import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("n: ");
        int n = sc.nextInt();
        long soma = 0;                 // antes do laço, e long
        for (int i = 1; i <= n; i++) {
            soma += i;
        }
        System.out.println("Soma: " + soma);
    }
}
