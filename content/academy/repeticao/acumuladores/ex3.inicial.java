import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int fatorial = 0;
        for (int i = 1; i <= n; i++) {
            fatorial *= i;
        }
        System.out.println(n + "! = " + fatorial);
    }
}
