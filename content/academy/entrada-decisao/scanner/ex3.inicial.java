import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int preco = sc.nextInt();
        int pago = sc.nextInt();
        int troco = pago - preco;
        System.out.println("Troco: R$ " + troco);   // ainda está em centavos
    }
}
