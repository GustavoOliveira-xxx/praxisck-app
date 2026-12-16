import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double preco = Double.parseDouble(sc.nextLine().trim());   // "19.90" → 19.9
        int quantidade = Integer.parseInt(sc.nextLine().trim());
        // %.2f arredonda e usa vírgula em português
        System.out.printf("Total: R$ %.2f%n", preco * quantidade);
    }
}
