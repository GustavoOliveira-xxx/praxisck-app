import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Nome: ");
        String nome = sc.nextLine();     // linha inteira, com espaços
        System.out.print("Cidade: ");
        String cidade = sc.nextLine();
        System.out.println("Crachá: " + nome + " | " + cidade);
    }
}
