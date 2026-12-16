import java.util.Scanner;

public class Main {
    static void item(String nome, int qtd, double preco) {
        System.out.printf("%s x%d = R$ %.2f%n", nome, qtd, qtd * preco);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        for (int i = 1; i <= 3; i++) {
            String nome = sc.nextLine();
            int qtd = sc.nextInt();
            double preco = sc.nextDouble();
            sc.nextLine();                 // limpa o Enter que sobrou
            item(nome, qtd, preco);
        }
    }
}
