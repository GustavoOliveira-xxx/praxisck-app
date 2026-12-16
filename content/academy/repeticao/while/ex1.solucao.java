import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Limite: ");
        int limite = sc.nextInt();
        int valor = 1;
        while (valor <= limite) {
            System.out.println(valor);
            valor = valor * 2;      // anda em direção ao fim
        }
    }
}
