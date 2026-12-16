import java.util.Scanner;

public class Main {
    static int somar(int a, int b) {
        return a + b;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int x = sc.nextInt();
        int y = sc.nextInt();
        int z = sc.nextInt();
        System.out.println("Soma de dois: " + somar(x, y));
        // crie a versão de três e mostre a Soma de três
    }
}
