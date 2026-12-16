import java.util.Scanner;

public class Main {
    static void dobrar(int x) {
        x = x * 2;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        dobrar(n);
        System.out.println("Dobro: " + n);
    }
}
