import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        long fatorial = 1;           // neutro da multiplicação, e long
        for (int i = 1; i <= n; i++) {
            fatorial *= i;
        }
        System.out.println(n + "! = " + fatorial);
    }
}
