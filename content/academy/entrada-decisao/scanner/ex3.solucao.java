import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int preco = sc.nextInt();
        int pago = sc.nextInt();
        int troco = pago - preco;          // em centavos
        int reais = troco / 100;
        int centavos = troco % 100;
        // %02d: sempre dois dígitos, completando com zero
        System.out.printf("Troco: R$ %d,%02d%n", reais, centavos);
    }
}
