import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int original = n;                       // o laço vai zerar n
        int invertido = 0;
        while (n > 0) {
            invertido = invertido * 10 + n % 10;
            n = n / 10;
        }
        System.out.println("Invertido: " + invertido);
        if (invertido == original) {
            System.out.println("Palíndromo: sim");
        } else {
            System.out.println("Palíndromo: não");
        }
    }
}
