import java.util.Scanner;

public class Main {
    static void linha(char c, int vezes) {
        System.out.print("[");
        for (int i = 0; i < vezes; i++) {
            System.out.print(c);
        }
        System.out.println("]");
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Caractere: ");
        char c = sc.next().charAt(0);
        System.out.print("Vezes: ");
        int vezes = sc.nextInt();
        linha(c, vezes);
    }
}
