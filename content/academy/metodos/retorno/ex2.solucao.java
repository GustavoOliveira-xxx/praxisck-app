import java.util.Scanner;

public class Main {
    static int maior(int a, int b) {
        if (a > b) {
            return a;
        }
        return b;                     // empate também cai aqui
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int x = sc.nextInt();
        int y = sc.nextInt();
        int z = sc.nextInt();
        System.out.println("Maior: " + maior(maior(x, y), z));
    }
}
