import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("n: ");
        int n = sc.nextInt();
        int soma = 0;
        while (n > 0) {
            soma = soma + n % 10;   // último dígito
            n = n / 10;             // remove o último dígito
        }
        System.out.println("Soma dos dígitos: " + soma);
    }
}
