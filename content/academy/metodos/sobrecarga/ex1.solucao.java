import java.util.Scanner;

public class Main {
    static int somar(int a, int b) {
        return a + b;
    }

    static int somar(int a, int b, int c) {
        return somar(a, b) + c;       // reaproveita a de dois
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int x = sc.nextInt();
        int y = sc.nextInt();
        int z = sc.nextInt();
        System.out.println("Soma de dois: " + somar(x, y));
        System.out.println("Soma de três: " + somar(x, y, z));
    }
}
